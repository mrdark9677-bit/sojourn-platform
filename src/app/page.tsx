import React from "react";
import { getDbAsync } from "@/lib/db";
import {
  ExperienceRecord,
  MembershipPlan,
  PropertyRecord,
  PropertyServiceRecord,
} from "@/lib/types";
import { HomeInteractive } from "@/components/HomeInteractive";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const db = await getDbAsync();

  const rawProps = await db.all<Record<string, unknown>>(
    "SELECT * FROM properties WHERE active = 1",
  );

  const properties: PropertyRecord[] = rawProps.map((row) => ({
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    location: String(row.location),
    country: String(row.country),
    region: String(row.region),
    category: String(row.category),
    is_demonstration: Boolean(row.is_demonstration),
    tagline: String(row.tagline),
    description: String(row.description),
    image_url: String(row.image_url),
    gallery_urls: JSON.parse(String(row.gallery_urls_json || "[]")),
    amenities: JSON.parse(String(row.amenities_json || "[]")),
    room_features: JSON.parse(String(row.room_features_json || "[]")),
    dining_highlights: JSON.parse(String(row.dining_highlights_json || "[]")),
    wellness_highlights: JSON.parse(String(row.wellness_highlights_json || "[]")),
    tags: JSON.parse(String(row.tags_json || "[]")),
    active: Boolean(row.active),
  }));

  const rawServices = await db.all<Record<string, unknown>>(
    "SELECT * FROM property_services WHERE available = 1",
  );

  const services: PropertyServiceRecord[] = rawServices.map((s) => ({
    id: String(s.id),
    property_id: String(s.property_id),
    title: String(s.title),
    category: String(s.category),
    description: String(s.description),
    member_only: Boolean(s.member_only),
    available: Boolean(s.available),
    lead_time_hours: Number(s.lead_time_hours),
  }));

  const rawExperiences = await db.all<Record<string, unknown>>(
    "SELECT * FROM experiences WHERE available = 1",
  );

  const experiences: ExperienceRecord[] = rawExperiences.map((e) => ({
    id: String(e.id),
    property_id: String(e.property_id),
    title: String(e.title),
    category: String(e.category),
    description: String(e.description),
    duration: String(e.duration),
    member_exclusive: Boolean(e.member_exclusive),
    surprise_eligible: Boolean(e.surprise_eligible),
    available: Boolean(e.available),
    image_url: String(e.image_url),
  }));

  const rawPlans = await db.all<Record<string, unknown>>(
    "SELECT * FROM membership_plans WHERE active = 1 ORDER BY annual_price_cents ASC",
  );

  const plans: MembershipPlan[] = rawPlans.map((p) => ({
    id: String(p.id),
    code: String(p.code),
    name: String(p.name),
    tagline: String(p.tagline),
    annual_price_cents: Number(p.annual_price_cents),
    currency: String(p.currency),
    surprises_per_year: Number(p.surprises_per_year),
    is_configurable_label: String(p.is_configurable_label),
    benefits: JSON.parse(String(p.benefits_json || "[]")),
    eligibility_notes: String(p.eligibility_notes),
    active: Boolean(p.active),
  }));

  const settingsRows = await db.all<{ key: string; value_text: string }>(
    "SELECT key, value_text FROM site_settings",
  );
  const settings = Object.fromEntries(settingsRows.map((s) => [s.key, s.value_text]));

  return (
    <HomeInteractive
      properties={properties.slice(0, 6)}
      services={services}
      experiences={experiences}
      plans={plans}
      settings={settings}
    />
  );
}
