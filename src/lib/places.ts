import { readAISecret } from "./ai-engine";
import { getDbAsync } from "./db";

export interface LandmarkAnchor {
  id: string;
  name: string;
  city: string;
  lat: number;
  lng: number;
  aliases: string[];
}

export const KNOWN_LANDMARKS: LandmarkAnchor[] = [
  {
    id: "lm_gateway",
    name: "Gateway of India, Colaba",
    city: "Mumbai",
    lat: 18.922,
    lng: 72.8347,
    aliases: ["gateway of india", "colaba", "apollo bunder", "south mumbai"],
  },
  {
    id: "lm_bom_airport",
    name: "Chhatrapati Shivaji Maharaj International Airport (BOM)",
    city: "Mumbai",
    lat: 19.0896,
    lng: 72.8656,
    aliases: ["mumbai airport", "bom", "sahar", "t2 mumbai", "chhatrapati shivaji"],
  },
  {
    id: "lm_bkc",
    name: "Bandra Kurla Complex (BKC)",
    city: "Mumbai",
    lat: 19.0653,
    lng: 72.8681,
    aliases: ["bkc", "bandra kurla"],
  },
  {
    id: "lm_acropolis",
    name: "Acropolis Mall, Kasba / EM Bypass",
    city: "Kolkata",
    lat: 22.515,
    lng: 88.3935,
    aliases: ["acropolis", "acropolis mall", "kasba", "ruby crossing"],
  },
  {
    id: "lm_ccu_airport",
    name: "Netaji Subhas Chandra Bose International Airport (CCU)",
    city: "Kolkata",
    lat: 22.6547,
    lng: 88.4467,
    aliases: ["kolkata airport", "ccu", "dum dum airport"],
  },
  {
    id: "lm_pune_kp",
    name: "Koregaon Park / Pune City",
    city: "Pune",
    lat: 18.5362,
    lng: 73.8939,
    aliases: ["pune", "koregaon park", "kalyani nagar", "viman nagar"],
  },
  {
    id: "lm_del_airport",
    name: "Indira Gandhi International Airport (DEL) / Aerocity",
    city: "Delhi",
    lat: 28.5562,
    lng: 77.1,
    aliases: ["delhi airport", "igi", "aerocity"],
  },
];

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export interface PlaceLookupMatch {
  id: string;
  name: string;
  partnerGroup: string;
  tier: string;
  city: string;
  location: string;
  distanceKm: number | null;
  isSojournPartner: boolean;
  source: "sojourn_database" | "google_places_external";
  addressOrCorridor: string;
  hasSojournDiscount: boolean;
  slug?: string;
}

export async function getPlacesIntegrationStatus() {
  const key = await readAISecret("GOOGLE_MAPS_API_KEY", "google_maps_api_key");
  return {
    googleMapsConfigured: Boolean(key),
    mode: key ? "live_google_places" : "database_landmark_matching",
  };
}

/**
 * Retrieves real Sojourn participating properties ranked by distance to detected landmarks
 * or city, and optionally enriches with external Google Places listings (clearly labelled).
 */
export async function searchRealWorldHotelsNearQuery(query: string): Promise<{
  landmark: LandmarkAnchor | null;
  partnerMatches: PlaceLookupMatch[];
  externalPlaces: PlaceLookupMatch[];
  usedGooglePlacesApi: boolean;
}> {
  const db = await getDbAsync();
  const q = query.toLowerCase();

  const landmark =
    KNOWN_LANDMARKS.find((lm) => lm.aliases.some((alias) => q.includes(alias))) || null;

  const props = await db.all<Record<string, unknown>>(
    `SELECT id, slug, name, location, city, country, region, category, partner_group, tier, latitude, longitude, landmark_notes, has_sojourn_discount
     FROM properties WHERE active = 1`,
  );

  // Filter & rank participating Sojourn properties
  const cityHint =
    landmark?.city.toLowerCase() ||
    (["mumbai", "pune", "kolkata", "delhi", "bengaluru", "bangalore", "goa", "mallorca", "kyoto", "ravello", "menorca"].find(
      (c) => q.includes(c),
    ) || "");
  const normalizedCity = cityHint === "bangalore" ? "bengaluru" : cityHint;

  const scored: Array<{ item: PlaceLookupMatch; sortScore: number }> = [];

  for (const p of props) {
    const pCity = String(p.city || "").toLowerCase();
    const pLoc = String(p.location || "").toLowerCase();
    const pName = String(p.name || "");
    const lat = p.latitude != null ? Number(p.latitude) : null;
    const lng = p.longitude != null ? Number(p.longitude) : null;

    let dist: number | null = null;
    if (landmark && lat != null && lng != null) {
      dist = haversineKm(landmark.lat, landmark.lng, lat, lng);
    }

    const cityMatch =
      normalizedCity &&
      (pCity.includes(normalizedCity) || pLoc.includes(normalizedCity));

    if (normalizedCity && !cityMatch) continue;

    const sortScore = dist !== null ? dist : cityMatch ? 1 : 999;

    scored.push({
      sortScore,
      item: {
        id: String(p.id),
        slug: String(p.slug),
        name: pName,
        partnerGroup: String(p.partner_group || "Sojourn Collection"),
        tier: String(p.tier || "Signature"),
        city: String(p.city || ""),
        location: String(p.location || ""),
        distanceKm: dist,
        isSojournPartner: true,
        source: "sojourn_database",
        addressOrCorridor: String(p.landmark_notes || p.location || ""),
        hasSojournDiscount: Boolean(p.has_sojourn_discount),
      },
    });
  }

  scored.sort((a, b) => a.sortScore - b.sortScore);
  const partnerMatches = scored.slice(0, 5).map((s) => s.item);

  // Optional live Google Places Text Search (New) or Legacy API if GOOGLE_MAPS_API_KEY is configured
  const googleKey = await readAISecret("GOOGLE_MAPS_API_KEY", "google_maps_api_key");
  const externalPlaces: PlaceLookupMatch[] = [];
  let usedGooglePlacesApi = false;

  if (googleKey && (landmark || normalizedCity)) {
    try {
      const searchText = landmark
        ? `luxury hotels near ${landmark.name}`
        : `hotels in ${normalizedCity}`;
      const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": googleKey,
          "X-Goog-FieldMask":
            "places.id,places.displayName,places.formattedAddress,places.location,places.rating",
        },
        body: JSON.stringify({ textQuery: searchText, maxResultCount: 4 }),
      });

      if (res.ok) {
        usedGooglePlacesApi = true;
        const data = (await res.json()) as {
          places?: Array<{
            id: string;
            displayName?: { text?: string };
            formattedAddress?: string;
            location?: { latitude?: number; longitude?: number };
          }>;
        };

        for (const place of data.places || []) {
          const pName = place.displayName?.text || "Hotel";
          const alreadyPartner = partnerMatches.some(
            (pm) =>
              pm.name.toLowerCase().includes(pName.toLowerCase()) ||
              pName.toLowerCase().includes(pm.name.split(",")[0].toLowerCase()),
          );
          if (alreadyPartner) continue;

          const pLat = place.location?.latitude;
          const pLng = place.location?.longitude;
          const dist =
            landmark && pLat != null && pLng != null
              ? haversineKm(landmark.lat, landmark.lng, pLat, pLng)
              : null;

          externalPlaces.push({
            id: `gplace_${place.id}`,
            name: pName,
            partnerGroup: "External Google Places Listing (Non-Partner)",
            tier: "External",
            city: landmark?.city || normalizedCity,
            location: place.formattedAddress || "",
            distanceKm: dist,
            isSojournPartner: false,
            source: "google_places_external",
            addressOrCorridor: place.formattedAddress || "",
            hasSojournDiscount: false,
          });
        }
      }
    } catch {
      usedGooglePlacesApi = false;
    }
  }

  return {
    landmark,
    partnerMatches,
    externalPlaces,
    usedGooglePlacesApi,
  };
}
