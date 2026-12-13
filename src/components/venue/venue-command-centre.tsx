"use client";

import {
  BadgeCheck,
  BarChart3,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Lock,
  Plus,
  RefreshCw,
  Settings,
  Unlock,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { CityWithLocalities } from "@/server/modules/taxonomy/service";
import type {
  FacilitySlotViewDto,
  VenueAnalyticsDto,
  VenueProfileDto,
  VenueReservationDto,
} from "@/server/modules/venues/service";

interface VenueCommandCentreProps {
  venues: VenueProfileDto[];
  reservations: VenueReservationDto[];
  analytics: VenueAnalyticsDto;
  cities: CityWithLocalities[];
  todayIst: string;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export function VenueCommandCentre({
  venues,
  reservations,
  analytics,
  cities,
  todayIst,
}: VenueCommandCentreProps) {
  const router = useRouter();
  const activeCities = cities.filter((c) => c.isActive);

  const [selectedVenueId, setSelectedVenueId] = useState<string>(
    venues[0]?.id ?? "",
  );
  const selectedVenue = venues.find((v) => v.id === selectedVenueId) ?? null;

  const [activeTab, setActiveTab] = useState<
    "schedule" | "reservations" | "facilities" | "profile"
  >(selectedVenue ? "schedule" : "profile");

  // Schedule state
  const [selectedFacilityId, setSelectedFacilityId] = useState<string>(
    selectedVenue?.facilities[0]?.id ?? "",
  );
  const [slotDate, setSlotDate] = useState<string>(todayIst);
  const [slots, setSlots] = useState<FacilitySlotViewDto[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Walk-in & Block quick forms
  const [pendingSlotAction, setPendingSlotAction] = useState<{
    mode: "walk_in" | "block";
    startTime: string;
    endTime: string;
  } | null>(null);
  const [walkInName, setWalkInName] = useState("");
  const [walkInContact, setWalkInContact] = useState("");
  const [blockReason, setBlockReason] = useState<
    "temporary_closure" | "maintenance" | "walk_in_hold" | "private_event"
  >("temporary_closure");
  const [blockNotes, setBlockNotes] = useState("");
  const [busy, setBusy] = useState(false);

  // Add Facility form
  const [facName, setFacName] = useState("");
  const [facSport, setFacSport] = useState("Box Cricket");
  const [facSurface, setFacSurface] = useState("");
  const [facDuration, setFacDuration] = useState("60");
  const [facPrice, setFacPrice] = useState("800");
  const [facCapacity, setFacCapacity] = useState("14");
  const [facOpen, setFacOpen] = useState("06:00");
  const [facClose, setFacClose] = useState("22:00");

  // Venue profile form
  const [vName, setVName] = useState(selectedVenue?.name ?? "");
  const [vDesc, setVDesc] = useState(selectedVenue?.description ?? "");
  const [vAddr, setVAddr] = useState(selectedVenue?.address ?? "");
  const [vCitySlug, setVCitySlug] = useState(
    selectedVenue?.citySlug ?? activeCities[0]?.slug ?? "vijayawada",
  );
  const [vLocSlug, setVLocSlug] = useState(selectedVenue?.localitySlug ?? "");
  const [vEmail, setVEmail] = useState(selectedVenue?.contactEmail ?? "");
  const [vPhone, setVPhone] = useState(selectedVenue?.contactPhone ?? "");
  const [vAmenitiesText, setVAmenitiesText] = useState(
    selectedVenue?.amenities.join(", ") ?? "Floodlights, Drinking water, Parking",
  );
  const [vOpen, setVOpen] = useState(
    selectedVenue?.operatingHours.open ?? "06:00",
  );
  const [vClose, setVClose] = useState(
    selectedVenue?.operatingHours.close ?? "22:00",
  );
  const [vDays, setVDays] = useState<string[]>(
    selectedVenue?.operatingHours.days ?? [...WEEKDAYS],
  );
  const [vPolicy, setVPolicy] = useState(
    selectedVenue?.cancellationPolicy ??
      "Full slot release permitted up to 2 hours before start time.",
  );

  // Sync forms cleanly if switching venues
  function handleSelectVenue(nextId: string) {
    setSelectedVenueId(nextId);
    const v = venues.find((item) => item.id === nextId);
    if (!v) return;
    setSelectedFacilityId(v.facilities[0]?.id ?? "");
    setVName(v.name);
    setVDesc(v.description ?? "");
    setVAddr(v.address);
    setVCitySlug(v.citySlug);
    setVLocSlug(v.localitySlug ?? "");
    setVEmail(v.contactEmail ?? "");
    setVPhone(v.contactPhone ?? "");
    setVAmenitiesText(v.amenities.join(", "));
    setVOpen(v.operatingHours.open);
    setVClose(v.operatingHours.close);
    setVDays(v.operatingHours.days);
    setVPolicy(v.cancellationPolicy ?? "");
  }

  const loadSchedule = useCallback(async () => {
    if (!selectedVenue || !selectedFacilityId) {
      setSlots([]);
      return;
    }
    setSlotsLoading(true);
    try {
      const res = await fetch(
        `/api/venues/${encodeURIComponent(selectedVenue.slug)}/slots?facilityId=${encodeURIComponent(selectedFacilityId)}&date=${encodeURIComponent(slotDate)}`,
        { cache: "no-store" },
      );
      if (!res.ok) return;
      const data = (await res.json()) as { slots?: FacilitySlotViewDto[] };
      setSlots(data.slots ?? []);
    } finally {
      setSlotsLoading(false);
    }
  }, [selectedVenue, selectedFacilityId, slotDate]);

  useEffect(() => {
    if (!selectedVenue || !selectedFacilityId) return;
    let active = true;
    async function run() {
      if (!selectedVenue) return;
      try {
        const res = await fetch(
          `/api/venues/${encodeURIComponent(selectedVenue.slug)}/slots?facilityId=${encodeURIComponent(selectedFacilityId)}&date=${encodeURIComponent(slotDate)}`,
          { cache: "no-store" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as { slots?: FacilitySlotViewDto[] };
        if (active) setSlots(data.slots ?? []);
      } catch {
        // Ignore silent load errors
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [selectedVenue, selectedFacilityId, slotDate]);

  async function submitSlotAction(e: FormEvent) {
    e.preventDefault();
    if (!pendingSlotAction || !selectedVenue || !selectedFacilityId || busy) return;
    setBusy(true);
    setActionMsg(null);
    setActionError(null);

    try {
      if (pendingSlotAction.mode === "walk_in") {
        const res = await fetch("/api/venue/reservations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            facilityId: selectedFacilityId,
            slotDate,
            startTime: pendingSlotAction.startTime,
            endTime: pendingSlotAction.endTime,
            customerName: walkInName.trim(),
            customerContact: walkInContact.trim() || undefined,
            source: "walk_in",
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          reservation?: { reservationRef: string };
          error?: string;
        };
        if (!res.ok || !data.reservation) {
          setActionError(data.error || "Could not create walk-in reservation.");
          return;
        }
        setActionMsg(
          `Walk-in reservation ${data.reservation.reservationRef} confirmed.`,
        );
        setWalkInName("");
        setWalkInContact("");
      } else {
        const res = await fetch("/api/venue/blocks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            venueId: selectedVenue.id,
            facilityId: selectedFacilityId,
            slotDate,
            startTime: pendingSlotAction.startTime,
            endTime: pendingSlotAction.endTime,
            reason: blockReason,
            notes: blockNotes.trim() || undefined,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          setActionError(data.error || "Could not apply closure block.");
          return;
        }
        setActionMsg("Temporary closure / block saved.");
        setBlockNotes("");
      }

      setPendingSlotAction(null);
      await loadSchedule();
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleUnblock(blockId: string) {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/venue/blocks/${blockId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setActionError("Could not remove slot block.");
        return;
      }
      setActionMsg("Slot reopened for bookings.");
      await loadSchedule();
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelReservation(resId: string, ref: string) {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/venue/reservations/${resId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Cancelled by venue desk" }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setActionError(data.error || "Could not cancel reservation.");
        return;
      }
      setActionMsg(`Reservation ${ref} cancelled and slot reopened.`);
      await loadSchedule();
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleAddFacility(e: FormEvent) {
    e.preventDefault();
    if (!selectedVenue || busy) return;
    setBusy(true);
    setActionMsg(null);
    setActionError(null);

    try {
      const res = await fetch("/api/venue/facilities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          venueId: selectedVenue.id,
          name: facName,
          sportOrActivity: facSport,
          surfaceType: facSurface || undefined,
          slotDurationMinutes: Number(facDuration),
          pricePerSlotInr: Number(facPrice),
          capacityPerSlot: Number(facCapacity),
          openTime: facOpen,
          closeTime: facClose,
          isActive: true,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        facility?: { id: string; name: string };
        error?: string;
      };
      if (!res.ok || !data.facility) {
        setActionError(data.error || "Could not add facility.");
        return;
      }
      setActionMsg(`Facility "${data.facility.name}" added.`);
      setFacName("");
      setFacSurface("");
      setSelectedFacilityId(data.facility.id);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleFacilityActive(
    fac: VenueProfileDto["facilities"][number],
  ) {
    if (!selectedVenue || busy) return;
    setBusy(true);
    setActionError(null);
    try {
      const res = await fetch("/api/venue/facilities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          facilityId: fac.id,
          venueId: selectedVenue.id,
          name: fac.name,
          sportOrActivity: fac.sportOrActivity,
          surfaceType: fac.surfaceType ?? undefined,
          description: fac.description ?? undefined,
          slotDurationMinutes: fac.slotDurationMinutes,
          pricePerSlotInr: fac.pricePerSlotInr,
          capacityPerSlot: fac.capacityPerSlot,
          openTime: fac.openTime,
          closeTime: fac.closeTime,
          isActive: !fac.isActive,
        }),
      });
      if (!res.ok) {
        setActionError("Could not update facility status.");
        return;
      }
      setActionMsg(
        `${fac.name} ${fac.isActive ? "paused" : "reactivated"}.`,
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveVenueProfile(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setActionMsg(null);
    setActionError(null);
    try {
      const amenities = vAmenitiesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch("/api/venue/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          venueId: selectedVenue?.id,
          name: vName,
          description: vDesc,
          address: vAddr,
          citySlug: vCitySlug,
          localitySlug: vLocSlug || null,
          contactEmail: vEmail,
          contactPhone: vPhone,
          amenities,
          operatingHours: {
            open: vOpen,
            close: vClose,
            days: vDays.length > 0 ? vDays : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
          },
          cancellationPolicy: vPolicy,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        venue?: { id: string; name: string };
        error?: string;
      };
      if (!res.ok || !data.venue) {
        setActionError(data.error || "Could not save venue profile.");
        return;
      }
      setActionMsg(`Venue profile "${data.venue.name}" saved.`);
      setSelectedVenueId(data.venue.id);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const cityObj =
    activeCities.find((c) => c.slug === vCitySlug) ?? activeCities[0];
  const localitiesList = cityObj?.localities ?? [];
  const venueReservationsList = selectedVenue
    ? reservations.filter((r) => r.venueId === selectedVenue.id)
    : [];

  return (
    <div className="space-y-6">
      {/* Venue Selector + Status */}
      {selectedVenue ? (
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-dark-strong)] bg-[#101317] p-5 text-[#F5F2EB] sm:flex-row sm:items-center sm:p-6">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-lime-soft)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-lime)]">
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                Venue Operations Console
              </span>
              {selectedVenue.verificationStatus === "verified" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--status-success-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--status-success-fg)]">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Verified venue
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--status-warning-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--status-warning-fg)]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  Verification: {selectedVenue.verificationStatus.replace("_", " ")}
                </span>
              )}
              {selectedVenue.isDemoContent ? (
                <span className="font-mono-tech rounded-full border border-[var(--accent-coral)]/40 bg-[var(--accent-coral)]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent-coral)]">
                  Sample Venue
                </span>
              ) : null}
            </div>

            <h1 className="font-display text-2xl font-bold text-[#F5F2EB]">
              {selectedVenue.name}
            </h1>
            <p className="text-xs text-[var(--text-on-dark-muted)]">
              {selectedVenue.address} · Hours {selectedVenue.operatingHours.open}–
              {selectedVenue.operatingHours.close} IST
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {venues.length > 1 ? (
              <select
                aria-label="Switch managed venue"
                value={selectedVenue.id}
                onChange={(e) => handleSelectVenue(e.target.value)}
                className="min-h-[38px] rounded-full border border-[var(--border-dark-strong)] bg-[#202A32] px-3.5 text-xs font-semibold text-[#F5F2EB]"
              >
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            ) : null}
            <Link
              href={`/venues/${selectedVenue.slug}`}
              className="rounded-full border border-[var(--border-dark-strong)] bg-[#202A32] px-4 py-2 text-xs font-semibold text-[var(--accent-lime)] hover:border-[var(--accent-lime)]"
            >
              Public booking view
            </Link>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-[var(--border-dark-strong)] bg-[#101317] p-6 text-[#F5F2EB]">
          <h1 className="font-display text-2xl font-bold">
            Create your DESTIVA Venue Profile
          </h1>
          <p className="mt-1 text-sm text-[var(--text-on-dark-muted)]">
            Set up address, operating hours, sports pitches/courts, and conflict-free
            slot scheduling.
          </p>
        </div>
      )}

      {/* Honest Analytics Strip */}
      {selectedVenue ? (
        <section className="space-y-3" aria-label="Venue operational insights">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[var(--text-primary)]">
              <BarChart3 className="h-4 w-4 text-[var(--accent-coral)]" aria-hidden="true" />
              Venue Analytics &amp; Slot Occupancy
            </h2>
            <p className="font-mono-tech text-[11px] text-[var(--text-muted)]">
              Real bookings: {analytics.realConfirmedReservations} · Demo:{" "}
              {analytics.demoConfirmedReservations}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4">
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                Active Facilities
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">
                {analytics.activeFacilities} / {analytics.totalFacilities}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4">
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                Confirmed Slots
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">
                {analytics.totalConfirmedReservations}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {analytics.onlineCount} online · {analytics.walkInCount} walk-in
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4">
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                7-Day Occupancy
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold text-[#153D32] tabular-nums">
                {analytics.next7DaysOccupancyPercent}%
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4">
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                Cancellation Rate
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">
                {analytics.cancellationRatePercent}%
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {analytics.cancelledReservations} cancelled
              </p>
            </div>
            <div className="col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4 lg:col-span-1">
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                Settled Revenue
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">
                ₹{analytics.settledRevenueInr}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {analytics.revenueNote}
              </p>
            </div>
          </div>

          {analytics.popularTimeSlots.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
              <span className="font-semibold text-[var(--text-primary)]">
                Popular slots:
              </span>
              {analytics.popularTimeSlots.map((s) => (
                <span
                  key={s.label}
                  className="font-mono-tech rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px]"
                >
                  {s.label} ({s.bookings})
                </span>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Feedback Banner */}
      {actionMsg ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#153D32]/25 bg-[#E5EFE8] px-4 py-3 text-xs font-semibold text-[#153D32]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {actionMsg}
        </div>
      ) : null}
      {actionError ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-[#ECC4B9] bg-[var(--status-danger-bg)] px-4 py-3 text-xs font-semibold text-[var(--status-danger-fg)]"
        >
          <XCircle className="h-4 w-4 shrink-0" />
          {actionError}
        </div>
      ) : null}

      {/* Command Tabs */}
      {selectedVenue ? (
        <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3">
          {[
            { key: "schedule", label: "Slot Schedule & Closures", icon: CalendarDays },
            {
              key: "reservations",
              label: `Reservations (${venueReservationsList.length})`,
              icon: Clock,
            },
            {
              key: "facilities",
              label: `Facilities (${selectedVenue.facilities.length})`,
              icon: Building2,
            },
            { key: "profile", label: "Profile & Hours", icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() =>
                  setActiveTab(
                    tab.key as "schedule" | "reservations" | "facilities" | "profile",
                  )
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[#101317] text-[var(--accent-lime)]"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* TAB 1: Slot Schedule & Temporary Closures */}
      {selectedVenue && activeTab === "schedule" ? (
        <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">
                Facility
                <select
                  value={selectedFacilityId}
                  onChange={(e) => setSelectedFacilityId(e.target.value)}
                  className="mt-1 block min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)]"
                >
                  {selectedVenue.facilities.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.sportOrActivity} · ₹{f.pricePerSlotInr})
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-semibold text-[var(--text-secondary)]">
                Date (IST)
                <input
                  type="date"
                  value={slotDate}
                  onChange={(e) => setSlotDate(e.target.value)}
                  className="mt-1 block min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)]"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={() => void loadSchedule()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${slotsLoading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              Refresh grid
            </button>
          </div>

          {pendingSlotAction ? (
            <form
              onSubmit={submitSlotAction}
              className="space-y-3 rounded-xl border border-[var(--accent-coral)] bg-[#FFFDF9] p-4"
            >
              <p className="text-xs font-bold text-[var(--text-primary)]">
                {pendingSlotAction.mode === "walk_in"
                  ? `Record Walk-in Booking · ${slotDate} (${pendingSlotAction.startTime}–${pendingSlotAction.endTime})`
                  : `Temporary Closure / Block · ${slotDate} (${pendingSlotAction.startTime}–${pendingSlotAction.endTime})`}
              </p>
              {pendingSlotAction.mode === "walk_in" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    minLength={2}
                    placeholder="Customer / team name *"
                    value={walkInName}
                    onChange={(e) => setWalkInName(e.target.value)}
                    className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-white px-3 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Phone or note (optional)"
                    value={walkInContact}
                    onChange={(e) => setWalkInContact(e.target.value)}
                    className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-white px-3 text-xs"
                  />
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <select
                    value={blockReason}
                    onChange={(e) =>
                      setBlockReason(
                        e.target.value as
                          | "temporary_closure"
                          | "maintenance"
                          | "walk_in_hold"
                          | "private_event",
                      )
                    }
                    className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-white px-3 text-xs"
                  >
                    <option value="temporary_closure">Temporary closure</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="walk_in_hold">Walk-in hold</option>
                    <option value="private_event">Private event</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Reason note (optional)"
                    value={blockNotes}
                    onChange={(e) => setBlockNotes(e.target.value)}
                    className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-white px-3 text-xs"
                  />
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-full bg-[#101317] px-4 py-1.5 text-xs font-bold text-[var(--accent-lime)]"
                >
                  {busy ? "Saving..." : "Confirm"}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingSlotAction(null)}
                  className="rounded-full border border-[var(--border-subtle)] bg-white px-4 py-1.5 text-xs font-semibold"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : null}

          {selectedVenue.facilities.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
              Add a court, turf, or studio under Facilities first to manage time slots.
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {slots.map((slot) => (
                <div
                  key={slot.startAt}
                  className={`flex flex-col justify-between gap-2 rounded-xl border p-3.5 text-xs ${
                    slot.status === "reserved"
                      ? "border-[#153D32]/30 bg-[#E5EFE8]/65"
                      : slot.status === "blocked"
                        ? "border-[#ECC4B9] bg-[var(--status-danger-bg)]"
                        : slot.status === "past"
                          ? "border-[var(--border-subtle)] bg-[var(--bg-muted)] opacity-60"
                          : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech font-bold text-[var(--text-primary)]">
                      {slot.startTime} – {slot.endTime}
                    </span>
                    <span className="font-mono-tech text-[11px] font-semibold">
                      ₹{slot.priceInr}
                    </span>
                  </div>

                  {slot.status === "reserved" ? (
                    <div className="space-y-0.5 text-[11px] text-[#153D32]">
                      <p className="font-bold">
                        Reserved · {slot.customerName ?? "Guest"}
                      </p>
                      <p className="font-mono-tech">
                        {slot.reservationRef} ({slot.source?.replace("_", "-")})
                      </p>
                    </div>
                  ) : slot.status === "blocked" ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[var(--status-danger-fg)]">
                        Blocked: {slot.blockReason?.replace("_", " ")}
                      </span>
                      {slot.blockId ? (
                        <button
                          type="button"
                          onClick={() => void handleUnblock(slot.blockId!)}
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-[10px] font-semibold text-[var(--text-primary)]"
                        >
                          <Unlock className="h-3 w-3" />
                          Reopen
                        </button>
                      ) : null}
                    </div>
                  ) : slot.status === "past" ? (
                    <p className="text-[11px] text-[var(--text-muted)]">Past slot</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setPendingSlotAction({
                            mode: "walk_in",
                            startTime: slot.startTime,
                            endTime: slot.endTime,
                          })
                        }
                        className="rounded-full bg-[#101317] px-2.5 py-1 text-[11px] font-bold text-[var(--accent-lime)] hover:bg-[var(--accent-coral)] hover:text-[#101317]"
                      >
                        Walk-in
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingSlotAction({
                            mode: "block",
                            startTime: slot.startTime,
                            endTime: slot.endTime,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)]"
                      >
                        <Lock className="h-3 w-3" />
                        Block
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {/* TAB 2: Reservations Ledger */}
      {selectedVenue && activeTab === "reservations" ? (
        <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5">
          <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
            Facility Reservations
          </h2>
          {venueReservationsList.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
              No facility slot reservations yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {venueReservationsList.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-tech font-bold text-[var(--text-primary)]">
                        {r.reservationRef}
                      </span>
                      <span
                        className={`font-mono-tech rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          r.status === "confirmed"
                            ? "bg-[var(--status-success-bg)] text-[var(--status-success-fg)]"
                            : "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]"
                        }`}
                      >
                        {r.status}
                      </span>
                      <span className="font-mono-tech rounded-full bg-[#101317] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-lime)]">
                        {r.source.replace("_", "-")}
                      </span>
                    </div>
                    <p className="font-bold text-[var(--text-primary)]">
                      {r.customerName} — {r.facilityName}
                    </p>
                    <p className="text-[var(--text-secondary)]">
                      {r.slotDate} · {r.startTime}–{r.endTime} IST · ₹{r.priceInr} (
                      {r.paymentStatus.replace(/_/g, " ")})
                    </p>
                  </div>

                  {r.status === "confirmed" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handleCancelReservation(r.id, r.reservationRef)
                      }
                      className="rounded-full border border-[#ECC4B9] bg-[var(--status-danger-bg)] px-3.5 py-1.5 text-xs font-semibold text-[var(--status-danger-fg)] hover:opacity-90"
                    >
                      Cancel &amp; release
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {/* TAB 3: Facilities & Pricing */}
      {selectedVenue && activeTab === "facilities" ? (
        <section className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5">
          <div className="space-y-3">
            <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
              Courts, Turfs &amp; Bookable Spaces
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {selectedVenue.facilities.map((f) => (
                <div
                  key={f.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--text-primary)]">
                        {f.name}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          f.isActive
                            ? "bg-[var(--status-success-bg)] text-[var(--status-success-fg)]"
                            : "bg-[var(--bg-muted)] text-[var(--text-muted)]"
                        }`}
                      >
                        {f.isActive ? "Active" : "Paused"}
                      </span>
                    </div>
                    <p className="text-[var(--text-secondary)]">
                      {f.sportOrActivity}
                      {f.surfaceType ? ` · ${f.surfaceType}` : ""}
                    </p>
                    <p className="font-mono-tech text-[11px] font-semibold">
                      ₹{f.pricePerSlotInr} / {f.slotDurationMinutes}m slot · Hours{" "}
                      {f.openTime}–{f.closeTime}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleToggleFacilityActive(f)}
                    className="w-fit rounded-full border border-[var(--border-subtle)] bg-white px-3 py-1 text-[11px] font-semibold text-[var(--text-primary)]"
                  >
                    {f.isActive ? "Pause bookings" : "Activate bookings"}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleAddFacility}
            className="space-y-3 border-t border-[var(--border-subtle)] pt-4"
          >
            <h3 className="flex items-center gap-1.5 font-heading text-sm font-bold text-[var(--text-primary)]">
              <Plus className="h-4 w-4 text-[var(--accent-coral)]" />
              Add new court / turf / space
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                minLength={2}
                placeholder="Facility name (e.g. Court 2) *"
                value={facName}
                onChange={(e) => setFacName(e.target.value)}
                className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs"
              />
              <input
                type="text"
                required
                placeholder="Activity (e.g. Box Cricket) *"
                value={facSport}
                onChange={(e) => setFacSport(e.target.value)}
                className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs"
              />
              <input
                type="text"
                placeholder="Surface / setup notes"
                value={facSurface}
                onChange={(e) => setFacSurface(e.target.value)}
                className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs"
              />
              <label className="text-[11px] text-[var(--text-secondary)]">
                Duration (min)
                <select
                  value={facDuration}
                  onChange={(e) => setFacDuration(e.target.value)}
                  className="mt-1 block min-h-[38px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs"
                >
                  <option value="30">30 minutes</option>
                  <option value="60">60 minutes</option>
                  <option value="90">90 minutes</option>
                  <option value="120">120 minutes</option>
                </select>
              </label>
              <label className="text-[11px] text-[var(--text-secondary)]">
                Price per slot (₹)
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={facPrice}
                  onChange={(e) => setFacPrice(e.target.value)}
                  className="mt-1 block min-h-[38px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs"
                />
              </label>
              <label className="text-[11px] text-[var(--text-secondary)]">
                Players per slot
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={facCapacity}
                  onChange={(e) => setFacCapacity(e.target.value)}
                  className="mt-1 block min-h-[38px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs"
                />
              </label>
              <label className="text-[11px] text-[var(--text-secondary)]">
                Opens at (HH:00 / HH:30)
                <input
                  type="text"
                  value={facOpen}
                  onChange={(e) => setFacOpen(e.target.value)}
                  className="mt-1 block min-h-[38px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs"
                />
              </label>
              <label className="text-[11px] text-[var(--text-secondary)]">
                Closes at (HH:00 / HH:30)
                <input
                  type="text"
                  value={facClose}
                  onChange={(e) => setFacClose(e.target.value)}
                  className="mt-1 block min-h-[38px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="rounded-full bg-[#101317] px-5 py-2 text-xs font-bold text-[var(--accent-lime)] hover:bg-[var(--accent-coral)] hover:text-[#101317]"
            >
              Add Facility
            </button>
          </form>
        </section>
      ) : null}

      {/* TAB 4 (or default when creating first venue): Venue Profile & Hours */}
      {!selectedVenue || activeTab === "profile" ? (
        <form
          onSubmit={handleSaveVenueProfile}
          className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5 sm:p-6"
        >
          <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
            Venue Profile, Hours &amp; Cancellation Policy
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-[var(--text-primary)] sm:col-span-2">
              Venue name *
              <input
                type="text"
                required
                minLength={2}
                value={vName}
                onChange={(e) => setVName(e.target.value)}
                className="mt-1 block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm"
              />
            </label>

            <label className="block text-xs font-semibold text-[var(--text-primary)]">
              City *
              <select
                value={vCitySlug}
                onChange={(e) => {
                  setVCitySlug(e.target.value);
                  setVLocSlug("");
                }}
                className="mt-1 block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm"
              >
                {activeCities.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-semibold text-[var(--text-primary)]">
              Neighbourhood / Locality
              <select
                value={vLocSlug}
                onChange={(e) => setVLocSlug(e.target.value)}
                className="mt-1 block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm"
              >
                <option value="">Select locality</option>
                {localitiesList.map((loc) => (
                  <option key={loc.id} value={loc.slug}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-semibold text-[var(--text-primary)] sm:col-span-2">
              Street address *
              <input
                type="text"
                required
                minLength={5}
                value={vAddr}
                onChange={(e) => setVAddr(e.target.value)}
                className="mt-1 block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm"
              />
            </label>

            <label className="block text-xs font-semibold text-[var(--text-primary)]">
              Contact email *
              <input
                type="email"
                required
                value={vEmail}
                onChange={(e) => setVEmail(e.target.value)}
                className="mt-1 block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm"
              />
            </label>

            <label className="block text-xs font-semibold text-[var(--text-primary)]">
              Contact phone *
              <input
                type="tel"
                required
                minLength={8}
                value={vPhone}
                onChange={(e) => setVPhone(e.target.value)}
                className="mt-1 block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm"
              />
            </label>

            <label className="block text-xs font-semibold text-[var(--text-primary)]">
              Daily open time (HH:00 / HH:30) *
              <input
                type="text"
                required
                value={vOpen}
                onChange={(e) => setVOpen(e.target.value)}
                className="mt-1 block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm"
              />
            </label>

            <label className="block text-xs font-semibold text-[var(--text-primary)]">
              Daily close time (HH:00 / HH:30) *
              <input
                type="text"
                required
                value={vClose}
                onChange={(e) => setVClose(e.target.value)}
                className="mt-1 block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm"
              />
            </label>

            <div className="sm:col-span-2">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Operating days
              </p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {WEEKDAYS.map((day) => {
                  const selected = vDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() =>
                        setVDays((prev) =>
                          prev.includes(day)
                            ? prev.filter((d) => d !== day)
                            : [...prev, day],
                        )
                      }
                      className={`inline-flex min-h-[36px] items-center rounded-md px-3.5 text-xs font-semibold transition-colors ${
                        selected
                          ? "bg-[#101317] text-[var(--accent-lime)]"
                          : "border border-[var(--border-subtle)] bg-white text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block text-xs font-semibold text-[var(--text-primary)] sm:col-span-2">
              Amenities (comma separated)
              <input
                type="text"
                value={vAmenitiesText}
                onChange={(e) => setVAmenitiesText(e.target.value)}
                className="mt-1 block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm"
              />
            </label>

            <label className="block text-xs font-semibold text-[var(--text-primary)] sm:col-span-2">
              Description *
              <textarea
                required
                minLength={15}
                rows={3}
                value={vDesc}
                onChange={(e) => setVDesc(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-sm"
              />
            </label>

            <label className="block text-xs font-semibold text-[var(--text-primary)] sm:col-span-2">
              Slot cancellation policy
              <input
                type="text"
                value={vPolicy}
                onChange={(e) => setVPolicy(e.target.value)}
                className="mt-1 block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-[var(--accent-coral)] px-6 py-2 text-xs font-bold text-[#101317] transition-colors hover:bg-[var(--accent-coral-hover)] disabled:opacity-60"
          >
            {busy ? "Saving..." : "Save venue profile"}
          </button>
        </form>
      ) : null}
    </div>
  );
}
