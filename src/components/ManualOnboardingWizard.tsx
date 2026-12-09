"use client";

import React, { useState } from "react";
import { ArrowLeft, ArrowRight, Check, ShieldAlert } from "lucide-react";

interface ManualOnboardingWizardProps {
  initialName?: string;
  onSwitchMethod: () => void;
  onComplete: () => void;
}

const SECTION_TITLES = [
  "About You",
  "Your Travel Habits",
  "Your Ideal Room",
  "Food and Dining",
  "Wellness and Comfort",
  "Hospitality Expectations",
  "Personal Touches",
  "Review & Confirm",
];

export function ManualOnboardingWizard({
  initialName = "",
  onSwitchMethod,
  onComplete,
}: ManualOnboardingWizardProps) {
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    // Section 1: About You
    full_name: initialName,
    age_range: "",
    home_city: "",
    occupation: "",
    preferred_language: "English",
    phone: "",
    // Section 2: Travel Habits
    travel_purpose: "Both Leisure & Business",
    travel_companion: "Couple",
    travel_frequency: "4–8 stays per year",
    preferred_category: "Quiet Architectural Sanctuaries",
    preferred_destinations: "",
    preferred_stay_length: "3–5 nights",
    // Section 3: Ideal Room
    room_size: "Spacious suite with distinct lounge",
    floor_pref: "Upper floor, away from lifts",
    view_pref: "Sea or tranquil garden view",
    bed_pref: "King bed, breathable natural linen",
    lighting_pref: "Warm indirect dimmable lighting",
    temperature_pref: "20°C / 68°F",
    pillow_pref: "Medium-firm feather-free",
    noise_sensitivity: "High — quiet wing essential",
    workspace_req: "Dedicated natural-light desk",
    other_room: "",
    // Section 4: Food & Dining
    dietary_pref: "",
    allergies_voluntary: "",
    preferred_cuisines: "",
    dining_pref: "",
    beverage_pref: "Warm Japanese green tea on arrival",
    breakfast_pref: "In-suite seasonal breakfast",
    dining_env: "Quiet corner table, understated lighting",
    // Section 5: Wellness & Comfort
    wellness_exp: "Thermal circuit & quiet recovery",
    fitness_pref: "Morning coastal trail or reformer studio",
    sleep_relax: "Evening herbal infusion & blackout drapery",
    spa_interests: "Deep tissue or botanical aromatherapy",
    accessibility_req: "",
    other_comfort: "",
    sensitive_wellness_consent: false,
    // Section 6: Hospitality Expectations
    service_tone: "Relaxed yet deeply attentive",
    interaction_level: "Discreet — minimal interruption",
    comm_method: "In-app Sojo or discreet message",
    arrival_pref: "Direct suite check-in without lobby delay",
    departure_pref: "Unhurried midday departure when available",
    occasion_pref: "Subtle acknowledgment rather than theatrical gestures",
    valued_most: "",
    // Section 7: Personal Touches
    memorable_stay: "",
    small_details: "",
    dislikes: "",
    wish_hotels_knew: "",
    share_profile_with_properties: true,
  });

  const update = (field: keyof typeof form, value: string | boolean) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const buildStructuredPreferences = () => {
    const entries: Array<{
      category: string;
      key_name: string;
      value_text: string;
      is_sensitive?: boolean;
      consent_share_with_properties?: boolean;
    }> = [
      { category: "Room", key_name: "Suite Scale", value_text: form.room_size },
      { category: "Room", key_name: "Floor & Wing", value_text: form.floor_pref },
      { category: "Room", key_name: "View Preference", value_text: form.view_pref },
      { category: "Room", key_name: "Bed & Linen", value_text: form.bed_pref },
      { category: "Room", key_name: "Lighting", value_text: form.lighting_pref },
      { category: "Room", key_name: "Sleep Temperature", value_text: form.temperature_pref },
      { category: "Room", key_name: "Pillow Preference", value_text: form.pillow_pref },
      { category: "Room", key_name: "Acoustic Sensitivity", value_text: form.noise_sensitivity },
      { category: "Room", key_name: "Workspace", value_text: form.workspace_req },
      { category: "Room", key_name: "Additional Room Notes", value_text: form.other_room },
      { category: "Food & Dining", key_name: "Dietary Preferences", value_text: form.dietary_pref },
      {
        category: "Food & Dining",
        key_name: "Allergies (Voluntary)",
        value_text: form.allergies_voluntary,
        is_sensitive: true,
        consent_share_with_properties: form.sensitive_wellness_consent,
      },
      { category: "Food & Dining", key_name: "Preferred Cuisines", value_text: form.preferred_cuisines },
      { category: "Food & Dining", key_name: "Dining Style", value_text: form.dining_pref },
      { category: "Food & Dining", key_name: "Arrival Beverage", value_text: form.beverage_pref },
      { category: "Food & Dining", key_name: "Breakfast Ritual", value_text: form.breakfast_pref },
      { category: "Food & Dining", key_name: "Dining Environment", value_text: form.dining_env },
      { category: "Wellness", key_name: "Wellness Experiences", value_text: form.wellness_exp },
      { category: "Wellness", key_name: "Fitness Routine", value_text: form.fitness_pref },
      { category: "Wellness", key_name: "Sleep & Relaxation", value_text: form.sleep_relax },
      { category: "Wellness", key_name: "Spa Interests", value_text: form.spa_interests },
      {
        category: "Wellness",
        key_name: "Accessibility & Comfort (Voluntary)",
        value_text: form.accessibility_req,
        is_sensitive: true,
        consent_share_with_properties: form.sensitive_wellness_consent,
      },
      { category: "Wellness", key_name: "Other Comfort Notes", value_text: form.other_comfort },
      { category: "Hospitality", key_name: "Service Tone", value_text: form.service_tone },
      { category: "Hospitality", key_name: "Interaction Style", value_text: form.interaction_level },
      { category: "Hospitality", key_name: "Communication Channel", value_text: form.comm_method },
      { category: "Hospitality", key_name: "Arrival Ritual", value_text: form.arrival_pref },
      { category: "Hospitality", key_name: "Departure Preference", value_text: form.departure_pref },
      { category: "Hospitality", key_name: "Special Occasions", value_text: form.occasion_pref },
      { category: "Hospitality", key_name: "Most Valued", value_text: form.valued_most },
    ];

    return entries.filter((e) => e.value_text && e.value_text.trim().length > 0);
  };

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      const preferences = buildStructuredPreferences();
      const memories = [
        { memory_text: form.memorable_stay, category: "Memorable Stay" },
        { memory_text: form.small_details, category: "Comfort Detail" },
        { memory_text: form.dislikes, category: "To Avoid" },
        { memory_text: form.wish_hotels_knew, category: "Wish Hotels Knew" },
      ].filter((m) => m.memory_text && m.memory_text.trim().length > 0);

      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          onboardingMethod: "manual",
          profile: {
            home_city: form.home_city,
            preferred_language: form.preferred_language,
            age_range: form.age_range,
            occupation: form.occupation,
            phone: form.phone,
            travel_purpose: form.travel_purpose,
            travel_companion: form.travel_companion,
            travel_frequency: form.travel_frequency,
            preferred_category: form.preferred_category,
            preferred_destinations: form.preferred_destinations,
            preferred_stay_length: form.preferred_stay_length,
            summary_bio: `${form.travel_purpose} traveller (${form.travel_companion}) preferring ${form.preferred_category}. ${form.interaction_level}.`,
            sensitive_wellness_consent: form.sensitive_wellness_consent,
            share_profile_with_properties: form.share_profile_with_properties,
          },
          preferences,
          memories,
        }),
      });

      if (!res.ok) {
        const d = await res.json();
        setError(d.error || "Unable to save hospitality profile.");
        return;
      }
      onComplete();
    } catch {
      setError("Network error saving your profile.");
    } finally {
      setSaving(false);
    }
  };

  const InputField = ({
    label,
    field,
    placeholder,
    optional = false,
  }: {
    label: string;
    field: keyof typeof form;
    placeholder?: string;
    optional?: boolean;
  }) => (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-[11px] uppercase tracking-[0.18em] text-[#F2F0E9]/60">
          {label}
        </label>
        {optional && (
          <span className="text-[10px] uppercase tracking-[0.14em] text-[#F2F0E9]/35">
            Optional
          </span>
        )}
      </div>
      <input
        type="text"
        value={String(form[field])}
        onChange={(e) => update(field, e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-[#F2F0E9]/18 bg-[#080808] px-4 py-2.5 text-sm text-[#F2F0E9] placeholder:text-[#F2F0E9]/30 focus:border-[#D6AC32] focus:outline-none"
      />
    </div>
  );

  return (
    <div className="space-y-8">
      {/* Header + Progress */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F2F0E9]/10 pb-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#D6AC32]">
            Step {step + 1} of {SECTION_TITLES.length} · Manual Hospitality Profile
          </p>
          <h2 className="mt-1 font-serif-editorial text-3xl md:text-4xl text-[#F2F0E9]">
            {SECTION_TITLES[step]}
          </h2>
        </div>
        <button
          type="button"
          onClick={onSwitchMethod}
          className="self-start text-xs uppercase tracking-[0.16em] text-[#F2F0E9]/60 hover:text-[#D6AC32] cursor-pointer"
        >
          Switch to AI Onboarding →
        </button>
      </div>

      {/* Progress Bar */}
      <div className="grid grid-cols-8 gap-1.5">
        {SECTION_TITLES.map((title, i) => (
          <button
            key={title}
            type="button"
            onClick={() => setStep(i)}
            title={title}
            className={`h-1.5 rounded-full transition-colors cursor-pointer ${
              i <= step ? "bg-[#D6AC32]" : "bg-[#F2F0E9]/15"
            }`}
          />
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-[#D6AC32]/50 bg-[#D6AC32]/10 p-4 text-sm text-[#F2F0E9]">
          {error}
        </div>
      )}

      {/* Sections */}
      <div className="rounded-2xl border border-[#F2F0E9]/12 bg-[#F2F0E9]/[0.02] p-6 md:p-8 space-y-5">
        {step === 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <InputField label="Full Name" field="full_name" placeholder="Your full name" />
            <InputField label="Home City" field="home_city" placeholder="e.g., Zurich, London, Tokyo" />
            <InputField label="Preferred Language" field="preferred_language" placeholder="English" />
            <InputField label="Contact Telephone" field="phone" placeholder="+41 ..." optional />
            <InputField label="Age Range" field="age_range" placeholder="e.g., 35–44" optional />
            <InputField label="Occupation" field="occupation" placeholder="e.g., Architect" optional />
          </div>
        )}

        {step === 1 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <InputField label="Travel Purpose" field="travel_purpose" placeholder="Leisure, business, or both" />
            <InputField label="Typical Companions" field="travel_companion" placeholder="Solo, couple, family, or group" />
            <InputField label="Travel Frequency" field="travel_frequency" placeholder="e.g., 6 stays per year" />
            <InputField label="Preferred Sanctuary Category" field="preferred_category" placeholder="Coastal estate, architectural ryokan..." />
            <InputField label="Preferred Destinations" field="preferred_destinations" placeholder="e.g., Mediterranean, Kyoto, Alps" />
            <InputField label="Typical Length of Stay" field="preferred_stay_length" placeholder="e.g., 4–6 nights" />
          </div>
        )}

        {step === 2 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <InputField label="Room Size Preference" field="room_size" />
            <InputField label="Floor & Wing" field="floor_pref" />
            <InputField label="View Preference" field="view_pref" />
            <InputField label="Bed Preference" field="bed_pref" />
            <InputField label="Lighting Preference" field="lighting_pref" />
            <InputField label="Temperature Preference" field="temperature_pref" />
            <InputField label="Pillow Preference" field="pillow_pref" />
            <InputField label="Noise Sensitivity" field="noise_sensitivity" />
            <InputField label="Workspace Requirements" field="workspace_req" />
            <InputField label="Other Room Preferences" field="other_room" placeholder="e.g., Bathtub, blackout curtains" optional />
          </div>
        )}

        {step === 3 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <InputField label="Dietary Preferences" field="dietary_pref" placeholder="e.g., Plant-forward, pescatarian" optional />
            <InputField label="Allergies / Restrictions (Voluntary)" field="allergies_voluntary" placeholder="Optional — shared only with consent" optional />
            <InputField label="Preferred Cuisines" field="preferred_cuisines" placeholder="e.g., Mediterranean, Japanese kaiseki" optional />
            <InputField label="Dining Preferences" field="dining_pref" placeholder="e.g., Seasonal tasting menus, unhurried pacing" optional />
            <InputField label="Beverage Preferences" field="beverage_pref" />
            <InputField label="Breakfast Preferences" field="breakfast_pref" />
            <div className="md:col-span-2">
              <InputField label="Dining Environment" field="dining_env" />
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div className="rounded-xl border border-[#D6AC32]/30 bg-[#D6AC32]/8 p-4 flex items-start gap-3 text-xs text-[#F2F0E9]/80 leading-relaxed">
              <ShieldAlert className="h-4 w-4 text-[#D6AC32] shrink-0 mt-0.5" strokeWidth={1.5} />
              <div>
                <p className="font-medium text-[#F2F0E9]">
                  Optional Comfort & Wellness Privacy Notice
                </p>
                <p className="mt-1">
                  Health-related or accessibility notes are strictly optional. Sojourn is a hospitality continuity platform—not a medical diagnosis or treatment platform. Only provide what is useful for a requested hospitality service.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <InputField label="Preferred Wellness Experiences" field="wellness_exp" optional />
              <InputField label="Fitness Preferences" field="fitness_pref" optional />
              <InputField label="Sleep & Relaxation" field="sleep_relax" optional />
              <InputField label="Spa Interests" field="spa_interests" optional />
              <InputField label="Accessibility Requirements (Voluntary)" field="accessibility_req" placeholder="Optional" optional />
              <InputField label="Other Comfort Requirements" field="other_comfort" optional />
            </div>

            <label className="flex items-center gap-3 pt-2 text-xs text-[#F2F0E9]/80 cursor-pointer">
              <input
                type="checkbox"
                checked={form.sensitive_wellness_consent}
                onChange={(e) => update("sensitive_wellness_consent", e.target.checked)}
                className="accent-[#D6AC32] h-4 w-4"
              />
              I explicitly consent to sharing voluntary allergy, dietary, or accessibility comfort notes with participating properties where I have an active stay or request.
            </label>
          </div>
        )}

        {step === 5 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <InputField label="Service Tone (Formal vs Relaxed)" field="service_tone" />
            <InputField label="Interaction Style (Discreet vs Interactive)" field="interaction_level" />
            <InputField label="Preferred Communication Method" field="comm_method" />
            <InputField label="Arrival Preferences" field="arrival_pref" />
            <InputField label="Departure Preferences" field="departure_pref" />
            <InputField label="Special Occasion Preferences" field="occasion_pref" />
            <div className="md:col-span-2">
              <InputField label="What Do You Value Most in a Hotel?" field="valued_most" placeholder="e.g., Quiet mornings, thoughtful lighting, consistency" optional />
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-5">
            <div>
              <label className="block text-[11px] uppercase tracking-[0.18em] text-[#F2F0E9]/60 mb-1.5">
                What makes a hotel stay memorable for you?
              </label>
              <textarea
                rows={2}
                value={form.memorable_stay}
                onChange={(e) => update("memorable_stay", e.target.value)}
                placeholder="e.g., Walking into a calm, prepared suite without a lengthy reception process..."
                className="w-full rounded-xl border border-[#F2F0E9]/18 bg-[#080808] px-4 py-2.5 text-sm text-[#F2F0E9] focus:border-[#D6AC32] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.18em] text-[#F2F0E9]/60 mb-1.5">
                What small details make you feel comfortable?
              </label>
              <textarea
                rows={2}
                value={form.small_details}
                onChange={(e) => update("small_details", e.target.value)}
                placeholder="e.g., Ceramic kettle with loose-leaf green tea, dim bedside reading lamps..."
                className="w-full rounded-xl border border-[#F2F0E9]/18 bg-[#080808] px-4 py-2.5 text-sm text-[#F2F0E9] focus:border-[#D6AC32] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.18em] text-[#F2F0E9]/60 mb-1.5">
                What do you dislike about typical hotel experiences?
              </label>
              <textarea
                rows={2}
                value={form.dislikes}
                onChange={(e) => update("dislikes", e.target.value)}
                placeholder="e.g., Bright overhead lights, noisy hallways, repetitive intake questions..."
                className="w-full rounded-xl border border-[#F2F0E9]/18 bg-[#080808] px-4 py-2.5 text-sm text-[#F2F0E9] focus:border-[#D6AC32] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.18em] text-[#F2F0E9]/60 mb-1.5">
                Is there anything you wish hotels already knew about you?
              </label>
              <textarea
                rows={2}
                value={form.wish_hotels_knew}
                onChange={(e) => update("wish_hotels_knew", e.target.value)}
                className="w-full rounded-xl border border-[#F2F0E9]/18 bg-[#080808] px-4 py-2.5 text-sm text-[#F2F0E9] focus:border-[#D6AC32] focus:outline-none"
              />
            </div>
          </div>
        )}

        {step === 7 && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <p className="text-sm text-[#F2F0E9]/75">
                Review your hospitality preferences before saving. You may jump back to any section to edit.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[380px] overflow-y-auto pr-1">
              {buildStructuredPreferences().map((pref) => (
                <div
                  key={`${pref.category}-${pref.key_name}`}
                  className="rounded-xl border border-[#F2F0E9]/12 bg-[#080808] p-3.5"
                >
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#D6AC32]">
                    {pref.category} · {pref.key_name}
                  </p>
                  <p className="mt-1 text-sm text-[#F2F0E9]">{pref.value_text}</p>
                </div>
              ))}
            </div>

            <label className="flex items-center gap-3 pt-2 text-xs text-[#F2F0E9]/85 cursor-pointer">
              <input
                type="checkbox"
                checked={form.share_profile_with_properties}
                onChange={(e) => update("share_profile_with_properties", e.target.checked)}
                className="accent-[#D6AC32] h-4 w-4"
              />
              Allow Sojourn to share my confirmed non-sensitive preferences with participating sanctuaries where I stay or request service.
            </label>
          </div>
        )}
      </div>

      {/* Navigation Buttons */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => (step > 0 ? setStep(step - 1) : onSwitchMethod())}
          className="inline-flex items-center gap-2 rounded-full border border-[#F2F0E9]/20 px-5 py-2.5 text-xs uppercase tracking-[0.18em] text-[#F2F0E9]/80 hover:border-[#D6AC32] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
          {step === 0 ? "Back to Options" : "Previous"}
        </button>

        <div className="flex items-center gap-3">
          {step < SECTION_TITLES.length - 1 && (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
              className="text-xs uppercase tracking-[0.16em] text-[#F2F0E9]/50 hover:text-[#F2F0E9] px-3 cursor-pointer"
            >
              Skip Section
            </button>
          )}

          {step < SECTION_TITLES.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
              className="inline-flex items-center gap-2 rounded-full bg-[#D6AC32] px-6 py-2.5 text-xs font-medium uppercase tracking-[0.18em] text-[#080808] hover:bg-[#F2F0E9] transition-colors cursor-pointer"
            >
              Continue
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-2 rounded-full bg-[#D6AC32] px-7 py-3 text-xs font-medium uppercase tracking-[0.2em] text-[#080808] hover:bg-[#F2F0E9] transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Check className="h-4 w-4" strokeWidth={1.6} />
              {saving ? "Saving Profile..." : "Create My Sojourn Profile"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
