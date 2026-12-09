export type UserRole = "guest" | "member" | "hotel_staff" | "admin";

export type MembershipStatus =
  | "visitor"
  | "registered_non_member"
  | "payment_pending"
  | "active"
  | "expired"
  | "suspended";

export type ServiceRequestStatus =
  | "Submitted"
  | "Awaiting Confirmation"
  | "Confirmed"
  | "In Progress"
  | "Completed"
  | "Unavailable";

export type PreferenceSource = "manual" | "ai_import" | "ai_connected";
export type PreferenceConfidence = "confirmed" | "pattern" | "temporary" | "suggestion" | "unknown";
export type TemporalType = "ongoing" | "temporary";

export interface UserRecord {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  created_at: string;
}

export interface MembershipPlan {
  id: string;
  code: string;
  name: string;
  tagline: string;
  annual_price_cents: number;
  currency: string;
  surprises_per_year: number;
  is_configurable_label: string;
  benefits: string[];
  eligibility_notes: string;
  active: boolean;
}

export interface MembershipRecord {
  id: string;
  user_id: string;
  plan_id: string | null;
  status: MembershipStatus;
  started_at: string | null;
  renewal_date: string | null;
  surprises_allocation: number;
  surprises_used: number;
  plan_name?: string;
  annual_price_cents?: number;
  currency?: string;
}

export interface GuestPreferenceItem {
  id: string;
  user_id: string;
  category: string;
  key_name: string;
  value_text: string;
  source: PreferenceSource;
  confidence: PreferenceConfidence;
  temporal_type: TemporalType;
  is_confirmed: boolean;
  consent_share_with_properties: boolean;
  is_sensitive: boolean;
  created_at: string;
  updated_at: string;
}

export interface PropertyRecord {
  id: string;
  slug: string;
  name: string;
  location: string;
  country: string;
  region: string;
  category: string;
  is_demonstration: boolean;
  tagline: string;
  description: string;
  image_url: string;
  gallery_urls: string[];
  amenities: string[];
  room_features: string[];
  dining_highlights: string[];
  wellness_highlights: string[];
  tags: string[];
  active: boolean;
  city?: string | null;
  partner_group?: string | null;
  tier?: string | null;
  landmark_notes?: string | null;
  has_sojourn_discount?: boolean | number;
  rooms?: Array<{ name: string; size?: string; view?: string; notes?: string }>;
}

export interface PropertyServiceRecord {
  id: string;
  property_id: string;
  title: string;
  category: string;
  description: string;
  member_only: boolean;
  available: boolean;
  lead_time_hours: number;
}

export interface ExperienceRecord {
  id: string;
  property_id: string;
  property_name?: string;
  title: string;
  category: string;
  description: string;
  duration: string;
  member_exclusive: boolean;
  surprise_eligible: boolean;
  available: boolean;
  image_url: string;
}

export interface ServiceRequestRecord {
  id: string;
  user_id: string;
  user_name?: string;
  user_email?: string;
  property_id: string;
  property_name?: string;
  service_id: string | null;
  title: string;
  details: string;
  category: string;
  status: ServiceRequestStatus;
  staff_notes: string;
  requested_for_date: string | null;
  source: "concierge" | "property" | "surprise" | "member_portal";
  created_at: string;
  updated_at: string;
}
