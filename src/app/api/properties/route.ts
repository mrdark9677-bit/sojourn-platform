import { NextResponse } from "next/server";
import { getDbAsync } from "@/lib/db";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get("slug");
  const db = await getDbAsync();

  if (slug) {
    const row = await db.get<Record<string, unknown>>(
      "SELECT * FROM properties WHERE slug = ? AND active = 1",
      [slug],
    );

    if (!row) {
      return NextResponse.json({ error: "Property not found." }, { status: 404 });
    }

    const services = await db.all(
      "SELECT * FROM property_services WHERE property_id = ? AND available = 1",
      [String(row.id)],
    );

    const experiences = await db.all(
      "SELECT * FROM experiences WHERE property_id = ? AND available = 1",
      [String(row.id)],
    );

    return NextResponse.json({
      property: {
        ...row,
        is_demonstration: Boolean(row.is_demonstration),
        gallery_urls: JSON.parse(String(row.gallery_urls_json || "[]")),
        amenities: JSON.parse(String(row.amenities_json || "[]")),
        room_features: JSON.parse(String(row.room_features_json || "[]")),
        rooms: JSON.parse(String(row.rooms_json || "[]")),
        dining_highlights: JSON.parse(String(row.dining_highlights_json || "[]")),
        wellness_highlights: JSON.parse(String(row.wellness_highlights_json || "[]")),
        tags: JSON.parse(String(row.tags_json || "[]")),
      },
      services,
      experiences,
    });
  }

  const rows = await db.all<Record<string, unknown>>(
    "SELECT * FROM properties WHERE active = 1",
  );
  const services = await db.all("SELECT * FROM property_services WHERE available = 1");
  const experiences = await db.all(
    `SELECT e.*, p.name as property_name, p.location as property_location, p.slug as property_slug
     FROM experiences e
     JOIN properties p ON p.id = e.property_id
     WHERE e.available = 1`,
  );

  const settingsRows = await db.all<{ key: string; value_text: string }>(
    "SELECT key, value_text FROM site_settings",
  );
  const settings = Object.fromEntries(settingsRows.map((s) => [s.key, s.value_text]));

  const properties = rows.map((row) => ({
    ...row,
    is_demonstration: Boolean(row.is_demonstration),
    gallery_urls: JSON.parse(String(row.gallery_urls_json || "[]")),
    amenities: JSON.parse(String(row.amenities_json || "[]")),
    room_features: JSON.parse(String(row.room_features_json || "[]")),
    rooms: JSON.parse(String(row.rooms_json || "[]")),
    dining_highlights: JSON.parse(String(row.dining_highlights_json || "[]")),
    wellness_highlights: JSON.parse(String(row.wellness_highlights_json || "[]")),
    tags: JSON.parse(String(row.tags_json || "[]")),
  }));

  return NextResponse.json({ properties, services, experiences, settings });
}
