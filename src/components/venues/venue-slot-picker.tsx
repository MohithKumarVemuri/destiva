"use client";

import { CalendarDays, CheckCircle2, Clock, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type {
  FacilitySlotViewDto,
  VenueFacilityDto,
} from "@/server/modules/venues/service";

interface VenueSlotPickerProps {
  venueSlug: string;
  facilities: VenueFacilityDto[];
  todayIst: string;
  isAuthenticated: boolean;
}

export function VenueSlotPicker({
  venueSlug,
  facilities,
  todayIst,
  isAuthenticated,
}: VenueSlotPickerProps) {
  const router = useRouter();
  const activeFacilities = facilities.filter((f) => f.isActive);
  const [facilityId, setFacilityId] = useState(activeFacilities[0]?.id ?? "");
  const [slotDate, setSlotDate] = useState(todayIst);
  const [slots, setSlots] = useState<FacilitySlotViewDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookingKey, setBookingKey] = useState<string | null>(null);
  const [confirmedRef, setConfirmedRef] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedFacility = activeFacilities.find((f) => f.id === facilityId);

  const fetchSlots = useCallback(async () => {
    if (!facilityId) {
      setSlots([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(
        `/api/venues/${encodeURIComponent(venueSlug)}/slots?facilityId=${encodeURIComponent(facilityId)}&date=${encodeURIComponent(slotDate)}`,
        { cache: "no-store" },
      );
      if (!res.ok) return;
      const data = (await res.json()) as { slots?: FacilitySlotViewDto[] };
      setSlots(data.slots ?? []);
    } finally {
      setLoading(false);
    }
  }, [venueSlug, facilityId, slotDate]);

  useEffect(() => {
    if (!facilityId) return;
    let active = true;
    async function run() {
      try {
        const res = await fetch(
          `/api/venues/${encodeURIComponent(venueSlug)}/slots?facilityId=${encodeURIComponent(facilityId)}&date=${encodeURIComponent(slotDate)}`,
          { cache: "no-store" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as { slots?: FacilitySlotViewDto[] };
        if (active) setSlots(data.slots ?? []);
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [venueSlug, facilityId, slotDate]);

  async function handleBookSlot(slot: FacilitySlotViewDto) {
    if (!isAuthenticated) {
      router.push(`/auth/login?next=${encodeURIComponent(`/venues/${venueSlug}`)}`);
      return;
    }
    if (bookingKey) return;
    setBookingKey(slot.startAt);
    setError(null);
    setConfirmedRef(null);

    try {
      const res = await fetch("/api/venue/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          facilityId,
          slotDate,
          startTime: slot.startTime,
          endTime: slot.endTime,
          source: "online",
        }),
      });
      if (res.status === 401) {
        router.push(`/auth/login?next=${encodeURIComponent(`/venues/${venueSlug}`)}`);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        reservation?: { reservationRef: string };
        error?: string;
      };
      if (!res.ok || !data.reservation) {
        setError(data.error || "Could not reserve time slot.");
        return;
      }
      setConfirmedRef(data.reservation.reservationRef);
      await fetchSlots();
      router.refresh();
    } finally {
      setBookingKey(null);
    }
  }

  if (activeFacilities.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
        No active facilities are open for online slot bookings at this venue right now.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs font-semibold text-[var(--text-secondary)]">
          Choose court / turf
          <select
            value={facilityId}
            onChange={(e) => setFacilityId(e.target.value)}
            className="mt-1 block min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm font-semibold text-[var(--text-primary)]"
          >
            {activeFacilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} · {f.sportOrActivity} (₹{f.pricePerSlotInr}/{f.slotDurationMinutes}m)
              </option>
            ))}
          </select>
        </label>

        <label className="text-xs font-semibold text-[var(--text-secondary)]">
          Date (IST)
          <input
            type="date"
            min={todayIst}
            value={slotDate}
            onChange={(e) => setSlotDate(e.target.value)}
            className="mt-1 block min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm font-semibold text-[var(--text-primary)]"
          />
        </label>
      </div>

      {selectedFacility ? (
        <p className="text-xs text-[var(--text-secondary)]">
          {selectedFacility.surfaceType ? `${selectedFacility.surfaceType} · ` : ""}
          Capacity up to {selectedFacility.capacityPerSlot} players · Operating{" "}
          {selectedFacility.openTime}–{selectedFacility.closeTime} IST
        </p>
      ) : null}

      {confirmedRef ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#153D32]/30 bg-[#E5EFE8] p-4 text-xs text-[#153D32]">
          <span className="flex items-center gap-2 font-bold">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Slot reserved! Reference: {confirmedRef}
          </span>
          <Link
            href="/bookings"
            className="rounded-full bg-[#101317] px-3.5 py-1.5 font-semibold text-[var(--accent-lime)]"
          >
            View in My Bookings
          </Link>
        </div>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-[#ECC4B9] bg-[var(--status-danger-bg)] p-3 text-xs font-semibold text-[var(--status-danger-fg)]"
        >
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="grid gap-2.5 sm:grid-cols-3">
          <div className="h-20 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
          <div className="h-20 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
          <div className="h-20 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {slots.map((slot) => (
            <div
              key={slot.startAt}
              className={`flex flex-col justify-between gap-2 rounded-xl border p-3.5 text-xs ${
                slot.status === "available"
                  ? "border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-muted)] opacity-65"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tech flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                  <Clock className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
                  {slot.startTime} – {slot.endTime}
                </span>
                <span className="font-mono-tech font-bold text-[var(--text-primary)]">
                  {slot.priceInr === 0 ? "Free" : `₹${slot.priceInr}`}
                </span>
              </div>

              {slot.status === "available" ? (
                <button
                  type="button"
                  disabled={bookingKey !== null}
                  onClick={() => void handleBookSlot(slot)}
                  className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full bg-[#101317] px-3 text-xs font-bold text-[var(--accent-lime)] transition-colors hover:bg-[var(--accent-coral)] hover:text-[#101317] disabled:opacity-50"
                >
                  {bookingKey === slot.startAt ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Reserving...
                    </>
                  ) : isAuthenticated ? (
                    <>
                      <CalendarDays className="h-3.5 w-3.5" />
                      Reserve slot
                    </>
                  ) : (
                    "Sign in to reserve"
                  )}
                </button>
              ) : (
                <span className="font-mono-tech text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                  {slot.status === "reserved"
                    ? "Reserved"
                    : slot.status === "blocked"
                      ? "Unavailable"
                      : "Ended"}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
