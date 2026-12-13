"use client";

import { CheckCircle2, ImagePlus, Loader2, Trash2, UploadCloud } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ChangeEvent } from "react";
import { LocalityAutocomplete } from "@/components/ui/locality-autocomplete";
import type { OrganizerEventEditableDto } from "@/server/modules/organiser/service";
import type {
  CategoryNode,
  CityWithLocalities,
} from "@/server/modules/taxonomy/service";

const EVENT_TYPE_OPTIONS = [
  { value: "one_time", label: "One-time event" },
  { value: "sports_slot", label: "Sports session / turf slot" },
  { value: "meetup", label: "Community meetup" },
  { value: "class_workshop", label: "Workshop / class" },
  { value: "drive", label: "Drive / cycling / outdoor" },
  { value: "party", label: "Music / party / nightlife" },
  { value: "tournament", label: "Tournament" },
  { value: "recurring", label: "Recurring series" },
  { value: "other", label: "Other local activity" },
] as const;

function toIstLocalInputValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const istMs = date.getTime() + 5.5 * 60 * 60 * 1000;
  const ist = new Date(istMs);
  return ist.toISOString().slice(0, 16);
}

function defaultIstLocalValue(daysAhead: number, hour: number): string {
  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const d = new Date(
    Date.UTC(
      istNow.getUTCFullYear(),
      istNow.getUTCMonth(),
      istNow.getUTCDate() + daysAhead,
      hour,
      0,
      0,
    ),
  );
  return d.toISOString().slice(0, 16);
}

function istLocalToIso(value: string): string {
  // Value is YYYY-MM-DDTHH:mm in Asia/Kolkata (+05:30)
  return new Date(`${value}:00+05:30`).toISOString();
}

interface EventFormProps {
  mode: "create" | "edit";
  initialEvent?: OrganizerEventEditableDto;
  categories: CategoryNode[];
  cities: CityWithLocalities[];
  defaultCitySlug: string;
  canPublishDirectly: boolean;
}

export function OrganiserEventForm({
  mode,
  initialEvent,
  categories,
  cities,
  defaultCitySlug,
  canPublishDirectly,
}: EventFormProps) {
  const router = useRouter();
  const activeCities = cities.filter((c) => c.isActive);

  const [title, setTitle] = useState(initialEvent?.title ?? "");
  const [summary, setSummary] = useState(initialEvent?.summary ?? "");
  const [description, setDescription] = useState(
    initialEvent?.description ?? "",
  );
  const [categoryId, setCategoryId] = useState(
    initialEvent?.categoryId ?? categories[0]?.id ?? "",
  );
  const [subcategoryId, setSubcategoryId] = useState(
    initialEvent?.subcategoryId ?? "",
  );
  const [eventType, setEventType] = useState<string>(
    initialEvent?.eventType ?? "one_time",
  );
  const [startLocal, setStartLocal] = useState(
    initialEvent
      ? toIstLocalInputValue(initialEvent.startAt)
      : defaultIstLocalValue(1, 18),
  );
  const [endLocal, setEndLocal] = useState(
    initialEvent
      ? toIstLocalInputValue(initialEvent.endAt)
      : defaultIstLocalValue(1, 20),
  );
  const [registrationCloseLocal, setRegistrationCloseLocal] = useState(
    initialEvent?.registrationCloseAt
      ? toIstLocalInputValue(initialEvent.registrationCloseAt)
      : "",
  );

  const [citySlug, setCitySlug] = useState(
    initialEvent?.citySlug ?? defaultCitySlug,
  );
  const [localitySlug, setLocalitySlug] = useState(
    initialEvent?.localitySlug ?? "",
  );
  const [venueName, setVenueName] = useState(initialEvent?.venueName ?? "");
  const [address, setAddress] = useState(initialEvent?.address ?? "");
  const [indoorOutdoor, setIndoorOutdoor] = useState<string>(
    initialEvent?.indoorOutdoor ?? "unspecified",
  );

  const [priceMode, setPriceMode] = useState<"free" | "paid" | "enquiry">(
    initialEvent?.priceMode ?? "free",
  );
  const [priceAmountInr, setPriceAmountInr] = useState(
    initialEvent?.priceAmountInr ? String(initialEvent.priceAmountInr) : "",
  );
  const [feeNotes, setFeeNotes] = useState(initialEvent?.feeNotes ?? "");
  const [capacity, setCapacity] = useState(
    initialEvent?.capacity ? String(initialEvent.capacity) : "",
  );
  const [capacityReliable, setCapacityReliable] = useState(
    initialEvent?.capacityReliable ?? false,
  );
  const [availabilityMode, setAvailabilityMode] = useState<string>(
    initialEvent?.availabilityMode ?? "instant",
  );

  const [ageRestriction, setAgeRestriction] = useState(
    initialEvent?.ageRestriction ?? "",
  );
  const [includedItems, setIncludedItems] = useState(
    initialEvent?.includedItems ?? "",
  );
  const [whatToBring, setWhatToBring] = useState(
    initialEvent?.whatToBring ?? "",
  );
  const [rulesAndSafety, setRulesAndSafety] = useState(
    initialEvent?.rulesAndSafety ?? "",
  );
  const [accessibilityDetails, setAccessibilityDetails] = useState(
    initialEvent?.accessibilityDetails ?? "",
  );
  const [cancellationPolicy, setCancellationPolicy] = useState(
    initialEvent?.cancellationPolicy ?? "",
  );
  const [supportContact, setSupportContact] = useState(
    initialEvent?.supportContact ?? "",
  );

  const [posterUrl, setPosterUrl] = useState<string>(
    initialEvent?.posterUrl ?? "",
  );
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<
    "idle" | "uploading" | "uploaded" | "error"
  >(initialEvent?.posterUrl ? "uploaded" : "idle");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [otherLocality, setOtherLocality] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mediaRightsConfirmed, setMediaRightsConfirmed] = useState(
    Boolean(initialEvent?.status && initialEvent.status !== "draft"),
  );

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const subcategories = selectedCategory?.subcategories ?? [];
  const selectedCity =
    activeCities.find((c) => c.slug === citySlug) ?? activeCities[0];
  const localities = selectedCity?.localities ?? [];

  async function handlePosterUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      setUploadStatus("error");
      setUploadError("Only JPG, PNG, and WebP images are supported.");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setUploadStatus("error");
      setUploadError("Image exceeds the 4 MB limit. Please compress or choose a smaller file.");
      return;
    }

    setUploadingPoster(true);
    setUploadStatus("uploading");
    setUploadError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/uploads/poster", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.url) {
        setUploadStatus("error");
        setUploadError(data.error || "Failed to upload poster.");
        return;
      }
      setPosterUrl(data.url);
      setUploadStatus("uploaded");
    } catch {
      setUploadStatus("error");
      setUploadError("Network error while uploading poster. Please try again.");
    } finally {
      setUploadingPoster(false);
    }
  }

  async function submitWithStatus(
    targetStatus: "draft" | "pending_review" | "published",
  ) {
    if (saving || uploadingPoster) return;
    if (targetStatus !== "draft" && !mediaRightsConfirmed) {
      setError(
        "Confirm photo/content permission and cancellation policy compliance before submitting or publishing.",
      );
      return;
    }
    setSaving(true);
    setError(null);

    const normalizedAddress =
      !localitySlug && otherLocality.trim() && !address.toLowerCase().includes(otherLocality.trim().toLowerCase())
        ? `${address.trim()} (${otherLocality.trim()})`
        : address;

    try {
      const payload = {
        title,
        summary,
        description,
        categoryId,
        subcategoryId: subcategoryId || null,
        eventType,
        startAt: istLocalToIso(startLocal),
        endAt: istLocalToIso(endLocal),
        registrationCloseAt: registrationCloseLocal
          ? istLocalToIso(registrationCloseLocal)
          : null,
        citySlug,
        localitySlug: localitySlug || null,
        venueName,
        address: normalizedAddress,
        indoorOutdoor,
        priceMode,
        priceAmountInr:
          priceMode === "paid" && priceAmountInr
            ? Number(priceAmountInr)
            : priceMode === "free"
              ? 0
              : null,
        feeNotes,
        capacity: capacity.trim() ? Number(capacity.trim()) : null,
        capacityReliable,
        availabilityMode,
        ageRestriction,
        includedItems,
        whatToBring,
        rulesAndSafety,
        accessibilityDetails,
        cancellationPolicy,
        supportContact,
        posterUrl: posterUrl || null,
        targetStatus,
      };

      const endpoint =
        mode === "create"
          ? "/api/organiser/events"
          : `/api/organiser/events/${initialEvent?.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not save event listing.");
        return;
      }

      router.push("/organiser");
      router.refresh();
    } catch {
      setError("Network error while saving event listing.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-[#ECC4B9] bg-[var(--status-danger-bg)] p-4 text-sm text-[var(--status-danger-fg)]"
        >
          {error}
        </div>
      ) : null}

      {/* 1. Poster Upload */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
        <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
          Experience poster
        </h2>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Upload a JPG, PNG, or WebP image (max 4 MB). Displayed at 16:10 on
          discovery cards.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 sm:items-center">
          <div className="aspect-[16/10] overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-muted)]">
            {posterUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={posterUrl}
                alt="Experience poster preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
                <ImagePlus className="h-6 w-6" aria-hidden="true" />
                <span>No poster uploaded</span>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-muted)]">
                {uploadingPoster ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--brand-primary)]" />
                ) : (
                  <UploadCloud className="h-4 w-4 text-[var(--brand-primary)]" />
                )}
                <span>
                  {uploadingPoster
                    ? "Uploading to storage..."
                    : posterUrl
                      ? "Replace poster"
                      : "Upload poster image"}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePosterUpload}
                  disabled={uploadingPoster}
                  className="sr-only"
                />
              </label>

              {posterUrl ? (
                <button
                  type="button"
                  disabled={uploadingPoster}
                  onClick={() => {
                    setPosterUrl("");
                    setUploadStatus("idle");
                    setUploadError(null);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--status-danger-fg)] hover:bg-[var(--status-danger-bg)] disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Remove
                </button>
              ) : null}
            </div>

            {uploadStatus === "uploaded" && posterUrl ? (
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#153D32]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Poster uploaded and ready for publishing
              </p>
            ) : null}

            {uploadError ? (
              <p role="alert" className="text-xs font-medium text-[var(--status-danger-fg)]">
                {uploadError}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {/* 2. Core Details */}
      <section className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
        <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
          Experience details
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-[var(--text-primary)] sm:col-span-2">
            Title *
            <input
              type="text"
              required
              minLength={4}
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Friday Night Acoustic Jam — Labbipet"
              className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm"
            />
          </label>

          <label className="block text-sm font-medium text-[var(--text-primary)] sm:col-span-2">
            Short summary *
            <input
              type="text"
              required
              minLength={12}
              maxLength={280}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="One or two clear lines shown on discovery cards."
              className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm"
            />
          </label>

          <label className="block text-sm font-medium text-[var(--text-primary)] sm:col-span-2">
            Full description *
            <textarea
              required
              minLength={24}
              maxLength={5000}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what attendees can expect, schedule flow, and who it suits."
              className="mt-1.5 block w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-sm"
            />
          </label>

          <label className="block text-sm font-medium text-[var(--text-primary)]">
            Category *
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setSubcategoryId("");
              }}
              className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          {subcategories.length > 0 ? (
            <label className="block text-sm font-medium text-[var(--text-primary)]">
              Subcategory
              <select
                value={subcategoryId}
                onChange={(e) => setSubcategoryId(e.target.value)}
                className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm"
              >
                <option value="">General {selectedCategory?.name}</option>
                {subcategories.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="block text-sm font-medium text-[var(--text-primary)]">
              Activity format *
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm"
              >
                {EVENT_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          {subcategories.length > 0 ? (
            <label className="block text-sm font-medium text-[var(--text-primary)]">
              Activity format *
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm"
              >
                {EVENT_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label className="block text-sm font-medium text-[var(--text-primary)]">
            Setting
            <select
              value={indoorOutdoor}
              onChange={(e) => setIndoorOutdoor(e.target.value)}
              className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm"
            >
              <option value="unspecified">Not specified</option>
              <option value="indoor">Indoor</option>
              <option value="outdoor">Outdoor</option>
              <option value="hybrid">Indoor &amp; Outdoor</option>
            </select>
          </label>
        </div>
      </section>

      {/* 3. Schedule & Location */}
      <section className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
        <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
          Date, time &amp; venue (IST)
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-[var(--text-primary)]">
            Starts at *
            <input
              type="datetime-local"
              required
              value={startLocal}
              onChange={(e) => setStartLocal(e.target.value)}
              className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm"
            />
          </label>

          <label className="block text-sm font-medium text-[var(--text-primary)]">
            Ends at *
            <input
              type="datetime-local"
              required
              value={endLocal}
              onChange={(e) => setEndLocal(e.target.value)}
              className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm"
            />
          </label>

          <label className="block text-sm font-medium text-[var(--text-primary)] sm:col-span-2">
            Registration closing deadline (optional, IST)
            <input
              type="datetime-local"
              value={registrationCloseLocal}
              onChange={(e) => setRegistrationCloseLocal(e.target.value)}
              className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm"
            />
            <span className="mt-1 block text-xs font-normal text-[var(--text-muted)]">
              Leave blank to allow registrations up until the event ends.
            </span>
          </label>

          <label className="block text-sm font-medium text-[var(--text-primary)]">
            City *
            <select
              value={citySlug}
              onChange={(e) => {
                setCitySlug(e.target.value);
                setLocalitySlug("");
                setOtherLocality("");
              }}
              className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm"
            >
              {activeCities.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <div className="block text-sm font-medium text-[var(--text-primary)]">
            <span className="mb-1.5 block">Neighbourhood / locality</span>
            <LocalityAutocomplete
              localities={localities}
              cityName={selectedCity?.name ?? "Vijayawada"}
              value={localitySlug}
              onChange={(slug) => setLocalitySlug(slug)}
              allowOtherLocation
              otherLocationValue={otherLocality}
              onOtherLocationChange={setOtherLocality}
              placeholder="Search Benz Circle, Patamata, Gunadala..."
            />
          </div>

          <label className="block text-sm font-medium text-[var(--text-primary)]">
            Venue name *
            <input
              type="text"
              required
              minLength={2}
              value={venueName}
              onChange={(e) => setVenueName(e.target.value)}
              placeholder="e.g. Benz Circle Box Turf Arena"
              className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm"
            />
          </label>

          <label className="block text-sm font-medium text-[var(--text-primary)]">
            Full address *
            <input
              type="text"
              required
              minLength={5}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, landmark, locality, pincode"
              className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm"
            />
          </label>
        </div>
      </section>

      {/* 4. Pricing, Capacity & Rules */}
      <section className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
        <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
          Pricing, capacity &amp; guidelines
        </h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block text-sm font-medium text-[var(--text-primary)]">
            Pricing mode *
            <select
              value={priceMode}
              onChange={(e) =>
                setPriceMode(e.target.value as "free" | "paid" | "enquiry")
              }
              className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm"
            >
              <option value="free">Free</option>
              <option value="paid">Paid (INR ₹)</option>
              <option value="enquiry">By enquiry</option>
            </select>
          </label>

          {priceMode === "paid" ? (
            <label className="block text-sm font-medium text-[var(--text-primary)]">
              Price per spot (₹) *
              <input
                type="number"
                required
                min={1}
                max={100000}
                value={priceAmountInr}
                onChange={(e) => setPriceAmountInr(e.target.value)}
                placeholder="e.g. 350"
                className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm"
              />
            </label>
          ) : null}

          <label className="block text-sm font-medium text-[var(--text-primary)]">
            Availability mode *
            <select
              value={availabilityMode}
              onChange={(e) => setAvailabilityMode(e.target.value)}
              className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm"
            >
              <option value="instant">Instant registration</option>
              <option value="request_only">Request to book</option>
              <option value="enquiry_only">Enquiry only</option>
            </select>
          </label>

          <label className="block text-sm font-medium text-[var(--text-primary)]">
            Total capacity (optional)
            <input
              type="number"
              min={1}
              max={10000}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              placeholder="e.g. 24"
              className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm"
            />
          </label>

          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[var(--text-secondary)] sm:col-span-2 sm:pt-6">
            <input
              type="checkbox"
              checked={capacityReliable}
              onChange={(e) => setCapacityReliable(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--brand-primary)]"
            />
            <span>
              Remaining spots count is tracked reliably on this platform
              (uncheck if also taking walk-ins/DMs)
            </span>
          </label>
        </div>

        <div className="grid gap-4 pt-2 sm:grid-cols-2">
          <label className="block text-xs font-medium text-[var(--text-secondary)]">
            Fee / payment notes
            <input
              type="text"
              value={feeNotes}
              onChange={(e) => setFeeNotes(e.target.value)}
              placeholder="e.g. Includes equipment and water"
              className="mt-1 block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
            />
          </label>

          <label className="block text-xs font-medium text-[var(--text-secondary)]">
            Age restriction
            <input
              type="text"
              value={ageRestriction}
              onChange={(e) => setAgeRestriction(e.target.value)}
              placeholder="e.g. 16+ years or All ages"
              className="mt-1 block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
            />
          </label>

          <label className="block text-xs font-medium text-[var(--text-secondary)]">
            What is included
            <input
              type="text"
              value={includedItems}
              onChange={(e) => setIncludedItems(e.target.value)}
              className="mt-1 block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
            />
          </label>

          <label className="block text-xs font-medium text-[var(--text-secondary)]">
            What to bring
            <input
              type="text"
              value={whatToBring}
              onChange={(e) => setWhatToBring(e.target.value)}
              className="mt-1 block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
            />
          </label>

          <label className="block text-xs font-medium text-[var(--text-secondary)]">
            Rules &amp; safety notes
            <input
              type="text"
              value={rulesAndSafety}
              onChange={(e) => setRulesAndSafety(e.target.value)}
              className="mt-1 block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
            />
          </label>

          <label className="block text-xs font-medium text-[var(--text-secondary)]">
            Accessibility details
            <input
              type="text"
              value={accessibilityDetails}
              onChange={(e) => setAccessibilityDetails(e.target.value)}
              className="mt-1 block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
            />
          </label>

          <label className="block text-xs font-medium text-[var(--text-secondary)]">
            Cancellation &amp; refund policy
            <input
              type="text"
              value={cancellationPolicy}
              onChange={(e) => setCancellationPolicy(e.target.value)}
              className="mt-1 block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
            />
          </label>

          <label className="block text-xs font-medium text-[var(--text-secondary)]">
            Public support contact (email or desk)
            <input
              type="text"
              value={supportContact}
              onChange={(e) => setSupportContact(e.target.value)}
              placeholder="e.g. help@yourgroup.in"
              className="mt-1 block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)]"
            />
          </label>
        </div>
      </section>

      {/* 5. Save / Submit / Publish Actions */}
      <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5">
        <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-[var(--text-primary)]">
          <input
            type="checkbox"
            checked={mediaRightsConfirmed}
            onChange={(e) => setMediaRightsConfirmed(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--border-strong)] accent-[var(--brand-primary)]"
          />
          <span>
            <strong>Content &amp; media permission:</strong> I confirm I hold rights or written venue/host permission for the poster and event details above, prices and capacity are accurate, and attendees will receive the stated cancellation policy.
          </span>
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
          <p className="text-xs text-[var(--text-secondary)]">
            {canPublishDirectly
              ? "Your organiser profile is verified — you can save a draft, submit for review, or publish directly."
              : "Your organiser profile is awaiting verification. You can save drafts or submit listings for review."}
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={saving || uploadingPoster}
              onClick={() => submitWithStatus("draft")}
              className="inline-flex min-h-[40px] items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)] disabled:opacity-60"
            >
              Save as draft
            </button>

            <button
              type="button"
              disabled={saving || uploadingPoster}
              onClick={() => submitWithStatus("pending_review")}
              className="inline-flex min-h-[40px] items-center rounded-md border border-[var(--brand-primary)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--brand-primary)] hover:opacity-90 disabled:opacity-60"
            >
              Submit for review
            </button>

            <button
              type="button"
              disabled={saving || uploadingPoster || !canPublishDirectly}
              title={
                canPublishDirectly
                  ? "Publish to discovery feed"
                  : "Verified organiser status required to publish directly"
              }
              onClick={() => submitWithStatus("published")}
              className="inline-flex min-h-[40px] items-center rounded-md bg-[var(--brand-primary)] px-5 py-2 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {saving ? "Saving..." : uploadingPoster ? "Uploading..." : "Publish now"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
