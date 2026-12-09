import { createDbClient, DbClient } from "./db-driver";
import { hashPassword } from "./security";

const globalForDb = globalThis as unknown as {
  __sojournClient?: DbClient;
  __sojournInitPromise?: Promise<void>;
};

export async function getDbAsync(): Promise<DbClient> {
  if (!globalForDb.__sojournClient) {
    globalForDb.__sojournClient = createDbClient();
  }

  if (!globalForDb.__sojournInitPromise) {
    globalForDb.__sojournInitPromise = (async () => {
      const db = globalForDb.__sojournClient!;
      await initializeSchema(db);
      await seedDatabase(db);
    })();
  }

  await globalForDb.__sojournInitPromise;
  return globalForDb.__sojournClient;
}

async function initializeSchema(db: DbClient) {
  const statements = [
    `CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'guest',
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS password_resets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token TEXT UNIQUE NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS membership_plans (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      annual_price_cents INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      surprises_per_year INTEGER NOT NULL DEFAULT 5,
      is_configurable_label TEXT NOT NULL DEFAULT 'Annual Prepaid Plan',
      benefits_json TEXT NOT NULL,
      eligibility_notes TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS memberships (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL,
      plan_id TEXT,
      status TEXT NOT NULL DEFAULT 'registered_non_member',
      started_at TEXT,
      renewal_date TEXT,
      surprises_allocation INTEGER NOT NULL DEFAULT 5,
      surprises_used INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (plan_id) REFERENCES membership_plans(id)
    )`,
    `CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      membership_id TEXT NOT NULL,
      plan_id TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      provider TEXT NOT NULL DEFAULT 'prototype_direct',
      verification_token TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      description TEXT NOT NULL,
      created_at TEXT NOT NULL,
      verified_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (membership_id) REFERENCES memberships(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS guest_profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL,
      onboarding_method TEXT,
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      home_city TEXT,
      preferred_language TEXT DEFAULT 'English',
      age_range TEXT,
      occupation TEXT,
      phone TEXT,
      travel_purpose TEXT,
      travel_companion TEXT,
      travel_frequency TEXT,
      preferred_category TEXT,
      preferred_destinations TEXT,
      preferred_stay_length TEXT,
      summary_bio TEXT,
      sensitive_wellness_consent INTEGER NOT NULL DEFAULT 0,
      share_profile_with_properties INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS guest_preferences (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      category TEXT NOT NULL,
      key_name TEXT NOT NULL,
      value_text TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'manual',
      confidence TEXT NOT NULL DEFAULT 'confirmed',
      temporal_type TEXT NOT NULL DEFAULT 'ongoing',
      is_confirmed INTEGER NOT NULL DEFAULT 1,
      consent_share_with_properties INTEGER NOT NULL DEFAULT 1,
      is_sensitive INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS guest_memories (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      memory_text TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Personal Touch',
      source TEXT NOT NULL DEFAULT 'manual',
      approved INTEGER NOT NULL DEFAULT 1,
      consent_share INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS ai_integrations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      connection_mode TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'disconnected',
      shared_categories_json TEXT NOT NULL,
      consent_granted INTEGER NOT NULL DEFAULT 0,
      connected_at TEXT,
      revoked_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS ai_import_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      method TEXT NOT NULL,
      provider TEXT,
      prompt_generated TEXT,
      raw_input TEXT,
      parsed_items_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending_review',
      created_at TEXT NOT NULL,
      confirmed_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS consent_records (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      consent_type TEXT NOT NULL,
      scope TEXT NOT NULL,
      granted INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS properties (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      location TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL,
      region TEXT NOT NULL,
      category TEXT NOT NULL,
      partner_group TEXT NOT NULL DEFAULT 'Sojourn Collection',
      tier TEXT NOT NULL DEFAULT 'Signature',
      latitude REAL,
      longitude REAL,
      landmark_notes TEXT NOT NULL DEFAULT '',
      has_sojourn_discount INTEGER NOT NULL DEFAULT 1,
      is_demonstration INTEGER NOT NULL DEFAULT 1,
      tagline TEXT NOT NULL,
      description TEXT NOT NULL,
      image_url TEXT NOT NULL,
      gallery_urls_json TEXT NOT NULL,
      amenities_json TEXT NOT NULL,
      room_features_json TEXT NOT NULL,
      rooms_json TEXT NOT NULL DEFAULT '[]',
      dining_highlights_json TEXT NOT NULL,
      wellness_highlights_json TEXT NOT NULL,
      tags_json TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1
    )`,
    `CREATE TABLE IF NOT EXISTS property_services (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      member_only INTEGER NOT NULL DEFAULT 1,
      available INTEGER NOT NULL DEFAULT 1,
      lead_time_hours INTEGER NOT NULL DEFAULT 4,
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS reservations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      property_id TEXT NOT NULL,
      room_type TEXT NOT NULL,
      check_in TEXT NOT NULL,
      check_out TEXT NOT NULL,
      guests_count INTEGER NOT NULL DEFAULT 2,
      status TEXT NOT NULL DEFAULT 'Upcoming',
      notes TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      visitor_session_id TEXT,
      property_id TEXT,
      title TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      sender TEXT NOT NULL,
      content TEXT NOT NULL,
      metadata_json TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS service_requests (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      property_id TEXT,
      target_property_name TEXT,
      service_id TEXT,
      title TEXT NOT NULL,
      details TEXT NOT NULL,
      category TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Submitted',
      staff_notes TEXT DEFAULT '',
      requested_for_date TEXT,
      source TEXT NOT NULL DEFAULT 'concierge',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE SET NULL
    )`,
    `CREATE TABLE IF NOT EXISTS experiences (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      duration TEXT NOT NULL,
      member_exclusive INTEGER NOT NULL DEFAULT 1,
      surprise_eligible INTEGER NOT NULL DEFAULT 0,
      available INTEGER NOT NULL DEFAULT 1,
      image_url TEXT NOT NULL,
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS surprises (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      requires_active_membership INTEGER NOT NULL DEFAULT 1,
      active INTEGER NOT NULL DEFAULT 1
    )`,
    `CREATE TABLE IF NOT EXISTS surprise_redemptions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      surprise_id TEXT NOT NULL,
      property_id TEXT NOT NULL,
      service_request_id TEXT,
      status TEXT NOT NULL DEFAULT 'Awaiting Confirmation',
      notes TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (surprise_id) REFERENCES surprises(id),
      FOREIGN KEY (property_id) REFERENCES properties(id)
    )`,
    `CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS hotel_staff (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL,
      property_id TEXT NOT NULL,
      title TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS admin_users (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL,
      level TEXT NOT NULL DEFAULT 'super_admin',
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value_text TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS server_secrets (
      key TEXT PRIMARY KEY,
      value_text TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS ai_usage_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      provider TEXT NOT NULL,
      model TEXT NOT NULL,
      status TEXT NOT NULL,
      latency_ms INTEGER NOT NULL DEFAULT 0,
      prompt_chars INTEGER NOT NULL DEFAULT 0,
      error_message TEXT,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT,
      actor_role TEXT,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT,
      details_json TEXT,
      created_at TEXT NOT NULL
    )`,
  ];

  for (const stmt of statements) {
    await db.exec(stmt);
  }

  // Safe column upgrades for pre-existing local SQLite databases
  if (db.dialect === "sqlite") {
    const propCols = (await db.all<{ name: string }>("PRAGMA table_info(properties)")).map(
      (c) => c.name,
    );
    const additions: Array<[string, string]> = [
      ["city", "TEXT NOT NULL DEFAULT ''"],
      ["partner_group", "TEXT NOT NULL DEFAULT 'Sojourn Collection'"],
      ["tier", "TEXT NOT NULL DEFAULT 'Signature'"],
      ["latitude", "REAL"],
      ["longitude", "REAL"],
      ["landmark_notes", "TEXT NOT NULL DEFAULT ''"],
      ["has_sojourn_discount", "INTEGER NOT NULL DEFAULT 1"],
      ["rooms_json", "TEXT NOT NULL DEFAULT '[]'"],
    ];
    for (const [col, def] of additions) {
      if (!propCols.includes(col)) {
        await db.exec(`ALTER TABLE properties ADD COLUMN ${col} ${def}`);
      }
    }
  }
}

interface SeedProp {
  id: string;
  slug: string;
  name: string;
  location: string;
  city: string;
  country: string;
  region: string;
  category: string;
  partner_group: string;
  tier: string;
  latitude: number;
  longitude: number;
  landmark_notes: string;
  has_sojourn_discount: number;
  tagline: string;
  description: string;
  image_url: string;
  gallery_urls: string[];
  amenities: string[];
  room_features: string[];
  rooms: Array<{ name: string; size: string; notes: string }>;
  dining_highlights: string[];
  wellness_highlights: string[];
  tags: string[];
}

const PARTNER_PROPERTIES_SEED: SeedProp[] = [
  {
    id: "prop_mallorca",
    slug: "amanecer-sanctuary-mallorca",
    name: "Amanecer Sanctuary",
    location: "Deià & Tramuntana Coast, Mallorca",
    city: "Mallorca",
    country: "Spain",
    region: "Mediterranean",
    category: "Coastal Estate",
    partner_group: "Sojourn Signature Collection",
    tier: "Signature",
    latitude: 39.748,
    longitude: 2.648,
    landmark_notes: "Tramuntana cliffside above Deià cove, 40 min from Palma Airport",
    has_sojourn_discount: 1,
    tagline: "Dry-stone stillness suspended above the Balearic horizon.",
    description:
      "Carved into ancient olive terraces along Mallorca's Tramuntana cliffs, Amanecer Sanctuary pairs austere dry-stone architecture with deeply intuitive hospitality.",
    image_url: "/images/property-mallorca.jpg",
    gallery_urls: ["/images/property-mallorca.jpg", "/images/philosophy-detail.jpg", "/images/dining-experience.jpg"],
    amenities: ["Cliffside Saltwater Infinity Pool", "Private Sea Cove Access", "Herbarium & Botanical Apothecary", "Chauffeur Transfer", "Library Lounge", "Private Wine Vault"],
    room_features: ["Quiet Wing Suites", "Sea View Terraces", "Acoustic Stone Insulation", "Custom Pillow Menu", "Dimmable Warm Lighting", "Dedicated Writing Desk"],
    rooms: [
      { name: "Cliffside Limestone Suite", size: "68 sqm", notes: "Upper quiet wing with panoramic Balearic terrace" },
      { name: "Olive Terrace Residence", size: "95 sqm", notes: "Private plunge terrace and study alcove" },
    ],
    dining_highlights: ["Obra Tasting Room (Wood-Fired Balearic)", "Private Cliffside Table for Two", "Organic Estate Breakfast in Suite"],
    wellness_highlights: ["Subterranean Thermal Cistern", "Botanical Oil Massage", "Dawn Cliffside Breathwork"],
    tags: ["peaceful", "quiet", "sea view", "wellness", "culinary", "romantic", "couple", "mediterranean", "retreat", "green tea"],
  },
  {
    id: "prop_kyoto",
    slug: "koen-pavilion-kyoto",
    name: "Kōen Pavilion",
    location: "Higashiyama, Kyoto",
    city: "Kyoto",
    country: "Japan",
    region: "East Asia",
    category: "Architectural Sanctuary",
    partner_group: "Sojourn Signature Collection",
    tier: "Signature",
    latitude: 35.0037,
    longitude: 135.7785,
    landmark_notes: "Higashiyama quiet heritage quarter, 15 min from Kyoto Station",
    has_sojourn_discount: 1,
    tagline: "Charred cedar, moss reflection, and unhurried quietude.",
    description:
      "Tucked behind an unmarked stone threshold in Higashiyama, Kōen Pavilion comprises twelve cedar pavilions arranged around a silent moss and water courtyard.",
    image_url: "/images/property-kyoto.jpg",
    gallery_urls: ["/images/property-kyoto.jpg", "/images/philosophy-detail.jpg", "/images/dining-experience.jpg"],
    amenities: ["Private Courtyard Onsen", "Tea Pavilion", "Silent Reading Room", "Private Chauffeur", "Bespoke Concierge"],
    room_features: ["Shou Sugi Ban Timber Suites", "Garden View", "Floor-Level Platform Beds", "Whisper-Quiet HVAC", "Hinoki Soaking Tub", "Tea Ritual Console"],
    rooms: [
      { name: "Cedar Moss Pavilion", size: "62 sqm", notes: "Private courtyard view with hinoki soaking bath" },
      { name: "Upper Garden Suite", size: "78 sqm", notes: "Acoustic shoji screens and tea ceremony table" },
    ],
    dining_highlights: ["Seasonal Kaiseki Counter (8 Seats)", "Matcha & Sencha Ceremony", "Plant-Forward Tasting Menu"],
    wellness_highlights: ["Private Cedar Hinoki Bathing", "Shiatsu & Meridian Therapy", "Guided Zen Garden Meditation"],
    tags: ["peaceful", "quiet", "zen", "solo", "couple", "wellness", "tea", "sleep", "architecture", "japan"],
  },
  {
    id: "prop_amalfi",
    slug: "villa-solis-ravello",
    name: "Villa Solis",
    location: "Ravello, Amalfi Coast",
    city: "Ravello",
    country: "Italy",
    region: "Mediterranean",
    category: "Cliffside Villa",
    partner_group: "Sojourn Signature Collection",
    tier: "Signature",
    latitude: 40.6489,
    longitude: 14.6127,
    landmark_notes: "High above the Tyrrhenian Sea in Ravello",
    has_sojourn_discount: 1,
    tagline: "Candlelit marble verandas above the Tyrrhenian Sea.",
    description:
      "Perched high above the Amalfi coastline in Ravello, Villa Solis is a restored 17th-century cliffside residence offering panoramic sea terraces and open-air dining.",
    image_url: "/images/property-amalfi.jpg",
    gallery_urls: ["/images/property-amalfi.jpg", "/images/dining-experience.jpg", "/images/hero-sanctuary.jpg"],
    amenities: ["Private Riva Boat Charter", "Terraced Lemon Groves", "Sea-Facing Infinity Pool", "Private Transfer", "Family Connected Villas"],
    room_features: ["Panoramic Sea View", "Upper Floor Privacy", "High-Ceiling Suites", "Workspace Alcove", "Blackout Linen Drapery"],
    rooms: [
      { name: "Tyrrhenian Belvedere Suite", size: "72 sqm", notes: "Uninterrupted sea terrace with acoustic shutters" },
    ],
    dining_highlights: ["La Terrazza Tasting Kitchen", "Private Candlelit Veranda Dining", "Coastal Seafood & Wood-Oven"],
    wellness_highlights: ["Open-Air Sea Breeze Massage", "Citrus Aromatherapy", "Sunset Yoga Terrace"],
    tags: ["sea view", "exceptional dining", "culinary", "family", "romantic", "italy", "cliffside"],
  },
  {
    id: "prop_menorca",
    slug: "casa-mirador-menorca",
    name: "Casa Mirador",
    location: "Binibeca Reserve, Menorca",
    city: "Menorca",
    country: "Spain",
    region: "Mediterranean",
    category: "Private Reserve",
    partner_group: "Sojourn Signature Collection",
    tier: "Signature",
    latitude: 39.825,
    longitude: 4.236,
    landmark_notes: "Protected coastal pine reserve, 18 min from Menorca Airport",
    has_sojourn_discount: 1,
    tagline: "Expansive limestone pavilions built for unhurried family & group stays.",
    description:
      "Set within 40 hectares of protected coastal pine forest in Menorca, Casa Mirador blends private residential warmth with five-star culinary and wellness infrastructure.",
    image_url: "/images/hero-sanctuary.jpg",
    gallery_urls: ["/images/hero-sanctuary.jpg", "/images/property-mallorca.jpg", "/images/dining-experience.jpg"],
    amenities: ["25m Slate Infinity Pool", "Multi-Bedroom Connected Residences", "Private Cove Pier", "Dedicated Workspace Studio"],
    room_features: ["Family Suites", "Interconnecting Residences", "Quiet Ground & Upper Wings", "Private Plunge Pools", "Acoustic Doors"],
    rooms: [
      { name: "Connected Pine Family Residence", size: "145 sqm", notes: "Two interconnecting suites with study room" },
    ],
    dining_highlights: ["Farm-to-Table Estate Kitchen", "Private Chef in Residence", "Allergy-Safe Dedicated Prep"],
    wellness_highlights: ["Coastal Trail Running", "Hydrotherapy Circuit", "Restorative Sound Bath"],
    tags: ["family", "group", "peaceful", "weekend", "sea view", "pool", "wellness", "workspace", "privacy"],
  },
  // India Partner Properties (Mumbai, Pune, Kolkata, Delhi, Bengaluru, Goa)
  {
    id: "prop_taj_palace_mum",
    slug: "taj-mahal-palace-gateway-mumbai",
    name: "The Taj Mahal Palace, Mumbai",
    location: "Apollo Bunder, Colaba, Mumbai",
    city: "Mumbai",
    country: "India",
    region: "India · West",
    category: "Heritage Flagship",
    partner_group: "IHCL",
    tier: "Signature",
    latitude: 18.9217,
    longitude: 72.8332,
    landmark_notes: "Directly overlooking Gateway of India (0.2 km); 55 min from Mumbai Airport (BOM)",
    has_sojourn_discount: 1,
    tagline: "Iconic sea-facing sanctuary steps from the Gateway of India.",
    description:
      "Anchored at Apollo Bunder opposite the Gateway of India, The Taj Mahal Palace blends heritage stillness in the Palace Wing with discreet butler continuity and Arabian Sea vistas.",
    image_url: "/images/hero-sanctuary.jpg",
    gallery_urls: ["/images/hero-sanctuary.jpg", "/images/dining-experience.jpg", "/images/philosophy-detail.jpg"],
    amenities: ["Jiva Spa", "24h Butler & Continuity Desk", "Sea-Facing Pool", "Private Chauffeur Fleet", "Executive Palace Lounge"],
    room_features: ["Sea View Heritage Suites", "Quiet Palace Wing", "Custom Pillow & Linen Ritual", "Writing Desk", "Blackout Drapery"],
    rooms: [
      { name: "Palace Wing Sea-View Room", size: "52 sqm", notes: "Quiet heritage wing overlooking Gateway of India & harbour" },
      { name: "Luxury Grande Suite", size: "98 sqm", notes: "Separate lounge, dining alcove, and bespoke arrival tea calibration" },
    ],
    dining_highlights: ["Wasabi by Morimoto", "Masala Kraft", "Golden Dragon", "Sea Lounge High Tea"],
    wellness_highlights: ["Jiva Indian Thermal Rituals", "Aromatherapy Recovery", "Private Yoga Suite"],
    tags: ["gateway of india", "colaba", "mumbai", "premium", "sea view", "heritage", "quiet", "dining", "wellness"],
  },
  {
    id: "prop_jw_sahar_mum",
    slug: "jw-marriott-sahar-mumbai-airport",
    name: "JW Marriott Mumbai Sahar",
    location: "IA Project Road, Andheri East, Mumbai",
    city: "Mumbai",
    country: "India",
    region: "India · West",
    category: "Airport Sanctuary",
    partner_group: "Marriott International",
    tier: "Signature",
    latitude: 19.1027,
    longitude: 72.8781,
    landmark_notes: "1.5 km (~5 min) from Mumbai Airport (BOM) Terminal 2; 20 min to BKC",
    has_sojourn_discount: 1,
    tagline: "Soundproofed calm five minutes from Mumbai International Airport.",
    description:
      "Designed for seamless arrivals and rapid transit between Terminal 2 and Mumbai's business districts, featuring triple-glazed acoustic suites and Spa by JW.",
    image_url: "/images/philosophy-detail.jpg",
    gallery_urls: ["/images/philosophy-detail.jpg", "/images/dining-experience.jpg"],
    amenities: ["5-Min Airport Transfer", "Spa by JW", "Executive Club Lounge", "Lagoon Pool", "24h In-Room Dining"],
    room_features: ["Triple-Glazed Acoustic Windows", "Ergonomic Work Desk", "Day-Use & Early Check-In Ready", "Rain Shower & Soaking Tub"],
    rooms: [
      { name: "Executive Quiet Wing King", size: "45 sqm", notes: "Soundproofed airport-corridor suite with lounge access" },
      { name: "JW Suite", size: "85 sqm", notes: "Separate living room suited for private pre-flight meetings" },
    ],
    dining_highlights: ["Romano's Italian", "JW Café", "AUTM Bar"],
    wellness_highlights: ["Express Jet-Lag Recovery Massage", "Steam & Hydrotherapy", "24h Fitness Studio"],
    tags: ["mumbai airport", "bom", "airport", "mumbai", "quiet", "business", "day use", "transfer"],
  },
  {
    id: "prop_trident_bkc_mum",
    slug: "trident-bandra-kurla-mumbai",
    name: "Trident Bandra Kurla",
    location: "Bandra Kurla Complex (BKC), Mumbai",
    city: "Mumbai",
    country: "India",
    region: "India · West",
    category: "Business Sanctuary",
    partner_group: "EIH (Oberoi Group)",
    tier: "Signature",
    latitude: 19.0674,
    longitude: 72.8674,
    landmark_notes: "Heart of BKC financial hub; 20 min from Mumbai Airport (BOM)",
    has_sojourn_discount: 1,
    tagline: "Crisp Oberoi service precision in the heart of Bandra Kurla Complex.",
    description:
      "Combining Oberoi hospitality standards with modern architectural restraint right inside BKC, ideal for financial/corporate travel and discreet dining.",
    image_url: "/images/dining-experience.jpg",
    gallery_urls: ["/images/dining-experience.jpg", "/images/philosophy-detail.jpg"],
    amenities: ["Trident Spa", "Private Boardrooms", "Chauffeur Transfer", "Pool & Fitness"],
    room_features: ["Quiet Executive Floors", "Dedicated Study Desk", "Blackout Blinds", "Hypoallergenic Pillows"],
    rooms: [
      { name: "Trident Club Room", size: "42 sqm", notes: "Quiet upper floors with BKC skyline view" },
    ],
    dining_highlights: ["O22 Contemporary Kitchen", "Botticino Italian", "Maya Indian"],
    wellness_highlights: ["Trident Spa Massage", "Thermal Relaxation"],
    tags: ["bkc", "mumbai", "business", "quiet", "dining", "oberoi"],
  },
  {
    id: "prop_jw_pune",
    slug: "jw-marriott-senapati-bapat-pune",
    name: "JW Marriott Pune",
    location: "Senapati Bapat Road, Pune",
    city: "Pune",
    country: "India",
    region: "India · West",
    category: "Urban Retreat",
    partner_group: "Marriott International",
    tier: "Signature",
    latitude: 18.5326,
    longitude: 73.8299,
    landmark_notes: "Quiet hillside edge on SB Road; 35 min from Pune Airport, 15 min to Koregaon Park",
    has_sojourn_discount: 1,
    tagline: "Hill-facing calm and restorative wellness for an unhurried Pune weekend.",
    description:
      "Set beside Chaturshringi hillside along Senapati Bapat Road, JW Marriott Pune pairs tranquil green views, Quan Spa hydrotherapy, and spacious suites suited for relaxing weekend escapes.",
    image_url: "/images/property-mallorca.jpg",
    gallery_urls: ["/images/property-mallorca.jpg", "/images/dining-experience.jpg"],
    amenities: ["Quan Spa", "Outdoor Temperature-Controlled Pool", "Executive Lounge", "Chauffeur Service"],
    room_features: ["Hill-Facing Quiet Suites", "Deep Soaking Tubs", "Warm Dim Lighting", "Writing Desk"],
    rooms: [
      { name: "Hill-View Sanctuary Room", size: "48 sqm", notes: "Peaceful green hill views away from city traffic" },
      { name: "Executive Suite", size: "90 sqm", notes: "Ideal for weekend restoration with separate living space" },
    ],
    dining_highlights: ["Alto Vino Italian", "Shakahari Vegetarian Tasting", "Spice Kitchen"],
    wellness_highlights: ["Quan Spa Ayurvedic & Aromatherapy", "Thermal Steam & Sauna", "Weekend Yoga"],
    tags: ["pune", "relaxing", "weekend", "wellness", "spa", "quiet", "peaceful", "dining"],
  },
  {
    id: "prop_vivanta_kol",
    slug: "vivanta-kolkata-em-bypass",
    name: "Vivanta Kolkata, EM Bypass",
    location: "EM Bypass, Kasba, Kolkata",
    city: "Kolkata",
    country: "India",
    region: "India · East",
    category: "Business Sanctuary",
    partner_group: "IHCL",
    tier: "Premium",
    latitude: 22.5157,
    longitude: 88.4016,
    landmark_notes: "1.4 km (~5 min) from Acropolis Mall; ~45 min from Kolkata Airport (CCU)",
    has_sojourn_discount: 1,
    tagline: "Minutes from Acropolis Mall with streamlined day-use & arrival rituals.",
    description:
      "Positioned directly along EM Bypass beside Kasba and Acropolis Mall, Vivanta Kolkata offers effortless transitions for day-use rest, luggage safekeeping, and evening pre-flight refreshes.",
    image_url: "/images/philosophy-detail.jpg",
    gallery_urls: ["/images/philosophy-detail.jpg", "/images/dining-experience.jpg"],
    amenities: ["Day-Use & Continuous Hold Ready", "Chauffeur Dispatch", "Rooftop Pool", "Fitness Studio"],
    room_features: ["Quiet Business Rooms", "Ergonomic Desk", "High-Speed Enterprise Wi-Fi", "In-Room Tea Setup"],
    rooms: [
      { name: "Superior Quiet Room", size: "34 sqm", notes: "Steps from Acropolis Mall; supports 4–10h day-use holds" },
      { name: "Deluxe Suite", size: "62 sqm", notes: "Dedicated lounge area for private calls between meetings" },
    ],
    dining_highlights: ["Mynt All-Day Dining", "Wink Lounge"],
    wellness_highlights: ["Express Recovery Massage", "Rooftop Pool & Fitness"],
    tags: ["kolkata", "acropolis", "acropolis mall", "em bypass", "day use", "business", "ihcl", "vivanta", "quiet"],
  },
  {
    id: "prop_itc_kol",
    slug: "itc-royal-bengal-kolkata",
    name: "ITC Royal Bengal",
    location: "JBS Haldane Avenue, EM Bypass, Kolkata",
    city: "Kolkata",
    country: "India",
    region: "India · East",
    category: "Signature Luxury",
    partner_group: "ITC Hotels",
    tier: "Signature",
    latitude: 22.5446,
    longitude: 88.3991,
    landmark_notes: "4.2 km (~10–12 min) from Acropolis Mall; ~35 min from Kolkata Airport (CCU)",
    has_sojourn_discount: 1,
    tagline: "Stately quiet-wing suites and Kaya Kalp wellness along EM Bypass.",
    description:
      "A landmark of quiet luxury on EM Bypass, ITC Royal Bengal pairs refined executive floors, acclaimed culinary rooms, and seamless access to both Acropolis Mall and the airport.",
    image_url: "/images/dining-experience.jpg",
    gallery_urls: ["/images/dining-experience.jpg", "/images/hero-sanctuary.jpg"],
    amenities: ["Kaya Kalp The Royal Spa", "Private Club Lounge", "Flight-Tracked Chauffeur", "Multiple Fine Dining Venues"],
    room_features: ["Executive Quiet Wings", "Acoustic Insulation", "Workspace Studio", "Sleep Pillow Menu"],
    rooms: [
      { name: "Towers Executive Room", size: "52 sqm", notes: "Quiet upper-floor wing with bespoke tea calibration" },
      { name: "Royal Suite", size: "110 sqm", notes: "Expansive living room for continuous work & rest holds" },
    ],
    dining_highlights: ["Royal Vega", "Grand Market Pavilion", "Darjeeling Tea Lounge"],
    wellness_highlights: ["Kaya Kalp Spa", "Thermal Circuit", "Sleep Well Menu"],
    tags: ["kolkata", "acropolis", "em bypass", "itc", "quiet", "exceptional dining", "wellness", "luxury"],
  },
  {
    id: "prop_jw_kol",
    slug: "jw-marriott-kolkata",
    name: "JW Marriott Kolkata",
    location: "JBS Haldane Avenue, EM Bypass, Kolkata",
    city: "Kolkata",
    country: "India",
    region: "India · East",
    category: "Signature Luxury",
    partner_group: "Marriott International",
    tier: "Signature",
    latitude: 22.5467,
    longitude: 88.3983,
    landmark_notes: "4.4 km (~10–12 min) from Acropolis Mall; ~35 min from Kolkata Airport (CCU)",
    has_sojourn_discount: 1,
    tagline: "High-floor calm and executive lounge continuity on EM Bypass.",
    description:
      "Offering elevated EM Bypass serenity between Acropolis Mall and the airport corridor, featuring executive lounge access, high-floor quiet rooms, and Spa by JW.",
    image_url: "/images/hero-sanctuary.jpg",
    gallery_urls: ["/images/hero-sanctuary.jpg", "/images/philosophy-detail.jpg"],
    amenities: ["Executive Lounge", "Spa by JW", "Infinity Pool", "Chauffeur Service"],
    room_features: ["High-Floor Quiet Rooms", "Dedicated Desk", "High-Speed Wi-Fi", "Blackout Curtains"],
    rooms: [
      { name: "Executive Lounge King", size: "44 sqm", notes: "Upper floor with lounge & business meeting privileges" },
    ],
    dining_highlights: ["JW Kitchen", "Vintage Asia"],
    wellness_highlights: ["Spa by JW", "Steam & Cold Plunge"],
    tags: ["kolkata", "acropolis", "em bypass", "jw marriott", "business", "quiet", "wellness"],
  },
  {
    id: "prop_lemontree_kol",
    slug: "lemon-tree-premier-new-town-kolkata",
    name: "Lemon Tree Premier, New Town",
    location: "Action Area I, New Town, Kolkata",
    city: "Kolkata",
    country: "India",
    region: "India · East",
    category: "Airport Corridor",
    partner_group: "Lemon Tree Hotels",
    tier: "Premium",
    latitude: 22.579,
    longitude: 88.4598,
    landmark_notes: "~15 min (~8.5 km) from Kolkata Airport (CCU); ~25 min from Acropolis Mall",
    has_sojourn_discount: 0,
    tagline: "Crisp airport-corridor convenience for late-evening departures.",
    description:
      "Ideal when minimising final airport transit time to CCU is top priority, with calm executive rooms and efficient check-in/check-out.",
    image_url: "/images/property-kyoto.jpg",
    gallery_urls: ["/images/property-kyoto.jpg"],
    amenities: ["15-Min Airport Proximity", "Fitness Center", "Business Desk", "24h Dining"],
    room_features: ["Quiet Executive Rooms", "Work Desk", "Rain Shower"],
    rooms: [
      { name: "Executive Room", size: "30 sqm", notes: "Quick transit to CCU Terminal" },
    ],
    dining_highlights: ["Citrus Café"],
    wellness_highlights: ["Fresco Spa"],
    tags: ["kolkata", "kolkata airport", "new town", "ccu", "airport", "lemon tree", "day use"],
  },
];

export async function seedDatabase(db: DbClient) {
  const existingUser = await db.get<{ c: number }>("SELECT COUNT(*) as c FROM users");
  const now = new Date().toISOString();

  // Always ensure all participating properties & plans exist idempotently (safe for upgrades & Postgres cold starts)
  await upsertPlansAndProperties(db, now);

  if (existingUser && Number(existingUser.c) > 0) {
    return;
  }

  // Seed Surprises
  const insertSurpriseSql = `
    INSERT INTO surprises (id, code, title, category, description, requires_active_membership, active)
    VALUES (?, ?, ?, ?, ?, 1, 1)
    ON CONFLICT (id) DO NOTHING
  `;
  await db.run(insertSurpriseSql, ["surp_welcome", "WELCOME_ARRANGEMENT", "Personalised Welcome Arrangement", "Arrival", "Bespoke botanical florals or architectural scent matched to your subtle sensory preferences."]);
  await db.run(insertSurpriseSql, ["surp_beverage", "PREFERRED_BEVERAGE", "Preferred Beverage Ritual", "Culinary", "Artisanal green tea, single-origin pour-over, or sommelier vintage waiting upon arrival."]);
  await db.run(insertSurpriseSql, ["surp_dessert", "SPECIAL_DESSERT", "Chef's Private Patisserie Creation", "Dining", "An off-menu dessert crafted around your dietary preferences and celebration notes."]);
  await db.run(insertSurpriseSql, ["surp_wellness", "WELLNESS_MOMENT", "Curated Wellness Recovery Moment", "Wellness", "Complimentary private thermal circuit extension or bespoke aromatherapy bath preparation."]);
  await db.run(insertSurpriseSql, ["surp_local", "LOCAL_EXPERIENCE", "Private Local Artisan Encounter", "Local Culture", "An unadvertised studio visit, sunset boat transfer, or private library access arranged by property hosts."]);

  // Seed Demo Users
  const insertUserSql = `
    INSERT INTO users (id, email, password_hash, full_name, role, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (id) DO NOTHING
  `;
  await db.run(insertUserSql, ["usr_member_elena", "elena.vance@sojourn-demo.com", hashPassword("SojournMember!2026"), "Elena Vance", "member", now]);
  await db.run(insertUserSql, ["usr_guest_marcus", "marcus.chen@sojourn-demo.com", hashPassword("SojournGuest!2026"), "Marcus Chen", "guest", now]);
  await db.run(insertUserSql, ["usr_staff_mallorca", "staff.mallorca@sojourn-demo.com", hashPassword("SojournStaff!2026"), "Mateo Ferrer", "hotel_staff", now]);
  await db.run(insertUserSql, ["usr_admin_sojourn", "admin@sojourn-demo.com", hashPassword("SojournAdmin!2026"), "Claire Laurent", "admin", now]);

  await db.run(
    "INSERT INTO hotel_staff (id, user_id, property_id, title, active) VALUES (?, ?, ?, ?, 1) ON CONFLICT (id) DO NOTHING",
    ["staff_1", "usr_staff_mallorca", "prop_mallorca", "Head of Guest Continuity — Amanecer Sanctuary"],
  );

  await db.run(
    "INSERT INTO admin_users (id, user_id, level) VALUES (?, ?, ?) ON CONFLICT (id) DO NOTHING",
    ["adm_1", "usr_admin_sojourn", "super_admin"],
  );

  const nextYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  await db.run(
    `INSERT INTO memberships (id, user_id, plan_id, status, started_at, renewal_date, surprises_allocation, surprises_used, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
    ["mem_elena", "usr_member_elena", "plan_wellness", "active", now.slice(0, 10), nextYear, 5, 1, now],
  );
  await db.run(
    `INSERT INTO memberships (id, user_id, plan_id, status, started_at, renewal_date, surprises_allocation, surprises_used, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
    ["mem_marcus", "usr_guest_marcus", null, "registered_non_member", null, null, 5, 0, now],
  );

  await db.run(
    `INSERT INTO payments (id, user_id, membership_id, plan_id, amount_cents, currency, provider, verification_token, status, description, created_at, verified_at)
     VALUES (?, ?, ?, ?, ?, 'INR', 'prototype_direct', 'activated_via_proceed', 'verified', 'Wellness — Annual Membership', ?, ?)
     ON CONFLICT (id) DO NOTHING`,
    ["pay_elena_1", "usr_member_elena", "mem_elena", "plan_wellness", 20400000, now, now],
  );

  await db.run(
    `INSERT INTO guest_profiles (id, user_id, onboarding_method, onboarding_completed, home_city, preferred_language, age_range, occupation, phone, travel_purpose, travel_companion, travel_frequency, preferred_category, preferred_destinations, preferred_stay_length, summary_bio, sensitive_wellness_consent, share_profile_with_properties, updated_at)
     VALUES (?, ?, 'manual', 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)
     ON CONFLICT (id) DO NOTHING`,
    [
      "prof_elena",
      "usr_member_elena",
      "Mumbai",
      "English",
      "35–44",
      "Architectural Curator",
      "+91 98200 12900",
      "Both Leisure & Business",
      "Couple",
      "6–10 stays per year",
      "Quiet Architectural Sanctuaries",
      "Mumbai, Pune, Kolkata, Mediterranean Coast, Kyoto",
      "3–6 nights",
      "Prefers calm architectural spaces, warm indirect lighting, loose-leaf green tea on arrival, and discreet recognition.",
      now,
    ],
  );

  const insertPrefSql = `
    INSERT INTO guest_preferences (id, user_id, category, key_name, value_text, source, confidence, temporal_type, is_confirmed, consent_share_with_properties, is_sensitive, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 'confirmed', 'ongoing', 1, ?, ?, ?, ?)
    ON CONFLICT (id) DO NOTHING
  `;
  await db.run(insertPrefSql, ["pref_e1", "usr_member_elena", "Room", "Floor & Wing", "Upper floor, quiet wing away from lifts", "manual", 1, 0, now, now]);
  await db.run(insertPrefSql, ["pref_e2", "usr_member_elena", "Room", "View Preference", "Uninterrupted sea or moss garden view", "manual", 1, 0, now, now]);
  await db.run(insertPrefSql, ["pref_e3", "usr_member_elena", "Room", "Temperature & Lighting", "20.5°C sleep temperature; warm dim lighting (2700K)", "manual", 1, 0, now, now]);
  await db.run(insertPrefSql, ["pref_e4", "usr_member_elena", "Room", "Pillow Preference", "Medium-firm natural latex, hypoallergenic linen", "manual", 1, 0, now, now]);
  await db.run(insertPrefSql, ["pref_e5", "usr_member_elena", "Food & Dining", "Arrival Beverage", "Warm Japanese gyokuro green tea — no sugar", "manual", 1, 0, now, now]);
  await db.run(insertPrefSql, ["pref_e6", "usr_member_elena", "Food & Dining", "Dietary Notes", "Pescatarian; avoids shellfish", "manual", 1, 1, now, now]);
  await db.run(insertPrefSql, ["pref_e7", "usr_member_elena", "Hospitality", "Service Style", "Discreet, unhurried recognition without scripted greetings", "manual", 1, 0, now, now]);
  await db.run(insertPrefSql, ["pref_e8", "usr_member_elena", "Wellness", "Wellness Ritual", "Evening thermal bath or quiet infrared recovery", "ai_import", 1, 0, now, now]);

  await db.run(
    `INSERT INTO guest_memories (id, user_id, memory_text, category, source, approved, consent_share, created_at)
     VALUES (?, ?, ?, ?, 'manual', 1, 1, ?) ON CONFLICT (id) DO NOTHING`,
    ["mem_note_1", "usr_member_elena", "Dislikes fluorescent overhead lighting and unsolicited turn-down chocolates.", "Personal Touch", now],
  );

  await db.run(
    `INSERT INTO consent_records (id, user_id, consent_type, scope, granted, created_at)
     VALUES (?, ?, 'property_profile_sharing', 'Share confirmed non-sensitive & consented preferences with staying properties', 1, ?)
     ON CONFLICT (id) DO NOTHING`,
    ["cons_elena_1", "usr_member_elena", now],
  );

  const checkIn = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const checkOut = new Date(Date.now() + 19 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  await db.run(
    `INSERT INTO reservations (id, user_id, property_id, room_type, check_in, check_out, guests_count, status, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 2, 'Upcoming', 'Upper Cliffside Limestone Suite — pre-arrival calibration requested.', ?)
     ON CONFLICT (id) DO NOTHING`,
    ["res_elena_1", "usr_member_elena", "prop_mallorca", "Cliffside Limestone Suite", checkIn, checkOut, now],
  );

  await db.run(
    `INSERT INTO service_requests (id, user_id, property_id, target_property_name, service_id, title, details, category, status, staff_notes, requested_for_date, source, created_at, updated_at)
     VALUES (?, ?, ?, 'Amanecer Sanctuary', ?, ?, ?, ?, 'Awaiting Confirmation', ?, ?, 'concierge', ?, ?)
     ON CONFLICT (id) DO NOTHING`,
    [
      "req_elena_1",
      "usr_member_elena",
      "prop_mallorca",
      "svc_prop_mallorca_tea",
      "Gyokuro Green Tea & 20.5°C Suite Calibration",
      "Please prepare warm gyokuro green tea for arrival at 16:00 and calibrate Suite lighting to warm dim.",
      "Arrival",
      "Received by Amanecer Guest Continuity desk; tea steeped 15 min prior to chauffeur arrival.",
      checkIn,
      now,
      now,
    ],
  );

  await db.run(
    `INSERT INTO surprise_redemptions (id, user_id, surprise_id, property_id, service_request_id, status, notes, created_at)
     VALUES (?, ?, 'surp_beverage', 'prop_mallorca', 'req_elena_1', 'Confirmed', 'Single-cultivar Uji gyokuro sourced for arrival.', ?)
     ON CONFLICT (id) DO NOTHING`,
    ["sred_elena_1", "usr_member_elena", now],
  );

  await db.run(
    `INSERT INTO notifications (id, user_id, title, body, read, created_at)
     VALUES (?, ?, ?, ?, 0, ?) ON CONFLICT (id) DO NOTHING`,
    [
      "notif_1",
      "usr_member_elena",
      "Amanecer Sanctuary has received your arrival brief",
      "Your saved room calibration and green tea preference are queued for your upcoming stay.",
      now,
    ],
  );

  const insertSettingSql =
    "INSERT INTO site_settings (key, value_text, updated_at) VALUES (?, ?, ?) ON CONFLICT (key) DO NOTHING";
  await db.run(insertSettingSql, ["hero_headline", "Hospitality, Beyond the Ordinary.", now]);
  await db.run(insertSettingSql, ["hero_subcopy", "An invitation to experience a more personal way of travelling, staying and belonging.", now]);
  await db.run(insertSettingSql, ["membership_headline", "More Than a Membership. A More Personal Way to Stay.", now]);
  await db.run(insertSettingSql, ["annual_surprises_default", "5", now]);
  await db.run(insertSettingSql, ["ai_active_provider", "gemini", now]);
  await db.run(insertSettingSql, ["ai_gemini_model", "gemini-2.5-flash", now]);
  await db.run(insertSettingSql, ["ai_openai_model", "gpt-4o-mini", now]);
}

async function upsertPlansAndProperties(db: DbClient, now: string) {
  // Plans
  const planSql = `
    INSERT INTO membership_plans (id, code, name, tagline, annual_price_cents, currency, surprises_per_year, is_configurable_label, benefits_json, eligibility_notes, active, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    ON CONFLICT (id) DO NOTHING
  `;
  await db.run(planSql, [
    "plan_getaway",
    "GETAWAY",
    "Getaway",
    "Explain yourself once. Carried across weekend escapes all year.",
    13600000,
    "INR",
    5,
    "Annual Prepaid Plan · Configurable",
    JSON.stringify([
      "Living Hospitality Profile shared across participating properties",
      "Sojo AI Concierge for room, dining, and arrival coordination",
      "5 Personalised Surprises per membership year",
      "Quiet-wing & saved sleep-ritual calibration prior to arrival",
      "Consent-led sharing — edit or revoke per stay in one tap",
    ]),
    "One annual plan. Click Proceed to begin your membership.",
    now,
  ]);
  await db.run(planSql, [
    "plan_wellness",
    "WELLNESS",
    "Wellness",
    "Restorative sanctuaries calibrated to your sleep, tea, and recovery rituals.",
    20400000,
    "INR",
    5,
    "Annual Prepaid Plan · Configurable",
    JSON.stringify([
      "Everything in Getaway with priority thermal & spa scheduling",
      "Pre-arrival lighting, acoustic, pillow & dietary calibration",
      "5 Curated Personalised Surprises tailored to wellness & dining",
      "48-hour post-stay check-in that continuously refines your profile",
      "Seamless continuity across participating sanctuary collections",
    ]),
    "One annual plan. Click Proceed to begin your membership.",
    now,
  ]);
  await db.run(planSql, [
    "plan_corporate",
    "CORPORATE",
    "Corporate",
    "Effortless recognition across every city and business stay all year.",
    27200000,
    "INR",
    5,
    "Annual Prepaid Plan · Configurable",
    JSON.stringify([
      "All Wellness privileges plus dedicated workspace & transfer coordination",
      "Zero-form direct arrival and priority departure flexibility",
      "5 Bespoke Personalised Surprises across business & leisure stays",
      "Companion or executive itinerary profile linking",
      "Cross-group recognition across every participating hotel partner",
    ]),
    "One annual plan. Click Proceed to begin your membership.",
    now,
  ]);

  // Upsert all Partner Properties with location coordinates & rooms
  const propSql = `
    INSERT INTO properties (id, slug, name, location, city, country, region, category, partner_group, tier, latitude, longitude, landmark_notes, has_sojourn_discount, is_demonstration, tagline, description, image_url, gallery_urls_json, amenities_json, room_features_json, rooms_json, dining_highlights_json, wellness_highlights_json, tags_json, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    ON CONFLICT (id) DO UPDATE SET
      city = excluded.city,
      partner_group = excluded.partner_group,
      tier = excluded.tier,
      latitude = excluded.latitude,
      longitude = excluded.longitude,
      landmark_notes = excluded.landmark_notes,
      has_sojourn_discount = excluded.has_sojourn_discount,
      rooms_json = excluded.rooms_json
  `;

  for (const p of PARTNER_PROPERTIES_SEED) {
    await db.run(propSql, [
      p.id,
      p.slug,
      p.name,
      p.location,
      p.city,
      p.country,
      p.region,
      p.category,
      p.partner_group,
      p.tier,
      p.latitude,
      p.longitude,
      p.landmark_notes,
      p.has_sojourn_discount,
      p.tagline,
      p.description,
      p.image_url,
      JSON.stringify(p.gallery_urls),
      JSON.stringify(p.amenities),
      JSON.stringify(p.room_features),
      JSON.stringify(p.rooms),
      JSON.stringify(p.dining_highlights),
      JSON.stringify(p.wellness_highlights),
      JSON.stringify(p.tags),
    ]);

    const svcSql = `
      INSERT INTO property_services (id, property_id, title, category, description, member_only, available, lead_time_hours)
      VALUES (?, ?, ?, ?, ?, 1, 1, ?)
      ON CONFLICT (id) DO NOTHING
    `;
    await db.run(svcSql, [`svc_${p.id}_tea`, p.id, "In-Suite Welcome Tea & Beverage Ritual", "Arrival", "Prepared to your exact temperature and botanical preference prior to check-in.", 2]);
    await db.run(svcSql, [`svc_${p.id}_room`, p.id, "Pre-Arrival Room Calibration", "Room Comfort", "Lighting warmth, room temperature, pillow firmness, and quiet-wing assignment configured prior to arrival.", 4]);
    await db.run(svcSql, [`svc_${p.id}_transfer`, p.id, "Flight-Tracked Private Chauffeur Transfer", "Arrival & Departure", "Door-to-door airport transfer with live flight delay and early-arrival tracking.", 8]);
    await db.run(svcSql, [`svc_${p.id}_dining`, p.id, "Quiet Table & Dietary-Tailored Dining", "Dining", "Acoustic corner table reservation with kitchen briefed on saved allergies and preferences.", 4]);
    await db.run(svcSql, [`svc_${p.id}_wellness`, p.id, "Private Wellness & Recovery Session", "Wellness", "Tailored thermal, spa, or recovery ritual matched to your comfort profile.", 6]);
  }

  // Experiences
  const expSql = `
    INSERT INTO experiences (id, property_id, title, category, description, duration, member_exclusive, surprise_eligible, available, image_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, ?)
    ON CONFLICT (id) DO NOTHING
  `;
  await db.run(expSql, ["exp_1", "prop_mallorca", "Twilight Olive Grove Tasting", "Culinary", "Four-course candlelit pairing beneath 400-year-old Tramuntana olive trees.", "2.5 Hours", 1, "/images/dining-experience.jpg"]);
  await db.run(expSql, ["exp_2", "prop_kyoto", "Private Dawn Matcha & Moss Meditation", "Wellness", "Guided stillness in the inner courtyard before the sanctuary awakens.", "90 Minutes", 1, "/images/philosophy-detail.jpg"]);
  await db.run(expSql, ["exp_3", "prop_amalfi", "Ravello Cliffside Candlelit Table", "Culinary", "Reserved oceanfront stone terrace table with bespoke coastal menu.", "3 Hours", 1, "/images/property-amalfi.jpg"]);
  await db.run(expSql, ["exp_4", "prop_menorca", "Private Coastal Architecture & Pine Trail", "Wellness", "Guided dawn walk along Menorca's untouched limestone coves followed by cold plunge.", "2 Hours", 0, "/images/hero-sanctuary.jpg"]);
  await db.run(expSql, ["exp_5", "prop_taj_palace_mum", "Harbour-View Heritage Tea Ritual", "Culinary", "Curated single-estate Darjeeling service overlooking the Gateway of India.", "90 Minutes", 1, "/images/philosophy-detail.jpg"]);
  await db.run(expSql, ["exp_6", "prop_jw_pune", "Quan Spa Hillside Thermal Recovery", "Wellness", "Restorative hydrotherapy and Ayurvedic massage for weekend stays.", "2 Hours", 1, "/images/property-mallorca.jpg"]);
}
