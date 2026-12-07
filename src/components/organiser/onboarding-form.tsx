"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { OrganizerProfileDto } from "@/server/modules/organiser/service";
import type { CityWithLocalities } from "@/server/modules/taxonomy/service";

const ORGANIZER_TYPE_LABELS = [
  { value: "community", label: "Community group / meetup host" },
  { value: "venue", label: "Sports venue / facility" },
  { value: "sports_club", label: "Sports club / tournament host" },
  { value: "cultural", label: "Cultural / arts collective" },
  { value: "cafe_hospitality", label: "Café / restaurant / space" },
  { value: "workshop_host", label: "Workshop / class instructor" },
  { value: "other", label: "Other local organiser" },
] as const;

interface OnboardingFormProps {
  existing: OrganizerProfileDto | null;
  cities: CityWithLocalities[];
  defaultCitySlug: string;
  defaultContactName: string;
  defaultContactEmail: string;
}

export function OrganiserOnboardingForm({
  existing,
  cities,
  defaultCitySlug,
  defaultContactName,
  defaultContactEmail,
}: OnboardingFormProps) {
  const router = useRouter();
  const activeCities = cities.filter((c) => c.isActive);

  const [name, setName] = useState(existing?.name ?? "");
  const [contactName, setContactName] = useState(
    existing?.contactName ?? defaultContactName,
  );
  const [contactEmail, setContactEmail] = useState(
    existing?.contactEmail ?? defaultContactEmail,
  );
  const [contactPhone, setContactPhone] = useState(
    existing?.contactPhone ?? "",
  );
  const [organizerType, setOrganizerType] = useState(
    existing?.organizerType ?? "community",
  );
  const [citySlug, setCitySlug] = useState(
    existing?.citySlug ?? defaultCitySlug,
  );
  const [operatingArea, setOperatingArea] = useState(
    existing?.operatingArea ?? "",
  );
  const [websiteUrl, setWebsiteUrl] = useState(existing?.websiteUrl ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [acceptPolicy, setAcceptPolicy] = useState(
    Boolean(existing?.policyAcceptedAt),
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);

    try {
      const res = await fetch("/api/organiser/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          contactName,
          contactEmail,
          contactPhone,
          organizerType,
          citySlug,
          operatingArea,
          websiteUrl,
          description,
          acceptPolicy,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not save organiser profile.");
        return;
      }

      router.push("/organiser");
      router.refresh();
    } catch {
      setError("Network error while saving organiser profile.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-[#ECC4B9] bg-[var(--status-danger-bg)] p-4 text-sm text-[var(--status-danger-fg)]"
        >
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-[var(--text-primary)] sm:col-span-2">
          Organisation or host display name *
          <input
            type="text"
            required
            minLength={2}
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Bezawada Evening Guild"
            className="mt-1.5 block min-h-[42px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
          />
        </label>

        <label className="block text-sm font-medium text-[var(--text-primary)]">
          Organiser type *
          <select
            value={organizerType}
            onChange={(e) => setOrganizerType(e.target.value)}
            className="mt-1.5 block min-h-[42px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
          >
            {ORGANIZER_TYPE_LABELS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm font-medium text-[var(--text-primary)]">
          Primary city *
          <select
            value={citySlug}
            onChange={(e) => setCitySlug(e.target.value)}
            className="mt-1.5 block min-h-[42px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
          >
            {activeCities.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}, {c.state}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm font-medium text-[var(--text-primary)]">
          Contact person *
          <input
            type="text"
            required
            minLength={2}
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            className="mt-1.5 block min-h-[42px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
          />
        </label>

        <label className="block text-sm font-medium text-[var(--text-primary)]">
          Operating neighbourhoods *
          <input
            type="text"
            required
            minLength={2}
            value={operatingArea}
            onChange={(e) => setOperatingArea(e.target.value)}
            placeholder="e.g. Benz Circle, MG Road, Labbipet"
            className="mt-1.5 block min-h-[42px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
          />
        </label>

        <label className="block text-sm font-medium text-[var(--text-primary)]">
          Private verification email *
          <input
            type="email"
            required
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            className="mt-1.5 block min-h-[42px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
          />
          <span className="mt-1 block text-xs font-normal text-[var(--text-muted)]">
            Kept private for verification &amp; support — never shown publicly.
          </span>
        </label>

        <label className="block text-sm font-medium text-[var(--text-primary)]">
          Private contact phone *
          <input
            type="tel"
            required
            minLength={8}
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            placeholder="+91 98765 43210"
            className="mt-1.5 block min-h-[42px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
          />
        </label>

        <label className="block text-sm font-medium text-[var(--text-primary)] sm:col-span-2">
          Website or Instagram profile (optional)
          <input
            type="url"
            value={websiteUrl}
            onChange={(e) => setWebsiteUrl(e.target.value)}
            placeholder="https://instagram.com/yourhandle"
            className="mt-1.5 block min-h-[42px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
          />
        </label>

        <label className="block text-sm font-medium text-[var(--text-primary)] sm:col-span-2">
          About your events or community *
          <textarea
            required
            minLength={20}
            maxLength={1000}
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what activities you host, typical group size, and your local experience."
            className="mt-1.5 block w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
          />
        </label>
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
        <input
          type="checkbox"
          required
          checked={acceptPolicy}
          onChange={(e) => setAcceptPolicy(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 rounded-xs border-[var(--border-strong)] accent-[var(--brand-primary)]"
        />
        <span>
          I confirm all six pilot checklist commitments: my identity and support
          contact are genuine, I hold authority to list this venue or event,
          my photographs, pricing, capacity, and schedules are accurate, and I
          agree to honour DESTIVA&apos;s cancellation and refund rules.
        </span>
      </label>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex min-h-[42px] items-center justify-center rounded-md bg-[var(--brand-primary)] px-6 py-2 text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-inverse)] transition-colors hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
        >
          {pending
            ? "Saving..."
            : existing
              ? "Update organiser profile"
              : "Submit organiser profile"}
        </button>
      </div>
    </form>
  );
}
