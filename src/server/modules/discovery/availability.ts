import type {
  AvailabilityMode,
  EventStatus,
  PriceMode,
} from "@/db/schema";
import type {
  DatePreset,
  EventAvailabilitySummary,
} from "./types";

export interface AvailabilityInput {
  status: EventStatus;
  capacity: number | null;
  registeredCount: number;
  capacityReliable: boolean;
  availabilityMode: AvailabilityMode;
  priceMode: PriceMode;
  registrationOpenAt: Date | null;
  registrationCloseAt: Date | null;
}

/**
 * Derives transparent availability state on the server.
 * Never claims exact spots left unless `capacityReliable` is true.
 */
export function deriveEventAvailability(
  event: AvailabilityInput,
  now: Date = new Date(),
): EventAvailabilitySummary {
  if (event.status === "cancelled") {
    return {
      code: "cancelled",
      label: "Cancelled",
      canBook: false,
      remainingSpots: null,
    };
  }

  if (event.status === "completed") {
    return {
      code: "completed",
      label: "Completed",
      canBook: false,
      remainingSpots: null,
    };
  }

  const remaining =
    event.capacityReliable && event.capacity !== null
      ? Math.max(0, event.capacity - event.registeredCount)
      : null;

  if (event.status === "full" || (remaining !== null && remaining <= 0)) {
    return {
      code: "sold_out",
      label: "Sold out",
      canBook: false,
      remainingSpots: remaining !== null ? 0 : null,
    };
  }

  if (event.registrationCloseAt && now > event.registrationCloseAt) {
    return {
      code: "registration_closed",
      label: "Registration closed",
      canBook: false,
      remainingSpots: null,
    };
  }

  if (event.registrationOpenAt && now < event.registrationOpenAt) {
    return {
      code: "registration_closed",
      label: "Registration opens soon",
      canBook: false,
      remainingSpots: null,
    };
  }

  if (event.availabilityMode === "enquiry_only" || event.priceMode === "enquiry") {
    return {
      code: "enquiry_only",
      label: "Enquiry only",
      canBook: true,
      remainingSpots: null,
    };
  }

  if (event.availabilityMode === "request_only") {
    return {
      code: "request_only",
      label: "Request to book",
      canBook: true,
      remainingSpots: null,
    };
  }

  if (remaining !== null && event.capacity !== null) {
    const lowThreshold = Math.max(2, Math.ceil(event.capacity * 0.2));
    if (remaining <= lowThreshold) {
      return {
        code: "few_spots_left",
        label: `Few spots left (${remaining})`,
        canBook: true,
        remainingSpots: remaining,
      };
    }
  }

  return {
    code: "available",
    label: "Available",
    canBook: true,
    remainingSpots: remaining,
  };
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function istDayStartUtc(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month, day, 0, 0, 0, 0) - IST_OFFSET_MS);
}

/**
 * Resolves inclusive [start, end] UTC boundaries for a local IST date preset or custom date range.
 */
export function resolveDateFilterRange(
  preset: DatePreset | null | undefined,
  dateFrom?: string | null,
  dateTo?: string | null,
  now: Date = new Date(),
): { start: Date; end: Date } | null {
  const nowIst = new Date(now.getTime() + IST_OFFSET_MS);
  const year = nowIst.getUTCFullYear();
  const month = nowIst.getUTCMonth();
  const day = nowIst.getUTCDate();
  const dayOfWeek = nowIst.getUTCDay(); // 0=Sun .. 6=Sat

  if (preset === "today") {
    return {
      start: istDayStartUtc(year, month, day),
      end: new Date(istDayStartUtc(year, month, day + 1).getTime() - 1),
    };
  }

  if (preset === "tomorrow") {
    return {
      start: istDayStartUtc(year, month, day + 1),
      end: new Date(istDayStartUtc(year, month, day + 2).getTime() - 1),
    };
  }

  if (preset === "weekend") {
    let satOffset: number;
    let sunOffset: number;
    if (dayOfWeek === 6) {
      satOffset = 0;
      sunOffset = 1;
    } else if (dayOfWeek === 0) {
      satOffset = 0;
      sunOffset = 0;
    } else {
      satOffset = 6 - dayOfWeek;
      sunOffset = satOffset + 1;
    }
    return {
      start: istDayStartUtc(year, month, day + satOffset),
      end: new Date(istDayStartUtc(year, month, day + sunOffset + 1).getTime() - 1),
    };
  }

  if (dateFrom || dateTo) {
    const parseYmd = (ymd: string): [number, number, number] | null => {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
      if (!match) return null;
      return [Number(match[1]), Number(match[2]) - 1, Number(match[3])];
    };

    const parsedFrom = dateFrom ? parseYmd(dateFrom) : null;
    const parsedTo = dateTo ? parseYmd(dateTo) : null;

    if (parsedFrom && parsedTo) {
      return {
        start: istDayStartUtc(parsedFrom[0], parsedFrom[1], parsedFrom[2]),
        end: new Date(
          istDayStartUtc(parsedTo[0], parsedTo[1], parsedTo[2] + 1).getTime() - 1,
        ),
      };
    }

    if (parsedFrom) {
      return {
        start: istDayStartUtc(parsedFrom[0], parsedFrom[1], parsedFrom[2]),
        end: new Date(
          istDayStartUtc(parsedFrom[0], parsedFrom[1], parsedFrom[2] + 1).getTime() - 1,
        ),
      };
    }

    if (parsedTo) {
      return {
        start: istDayStartUtc(year, month, day),
        end: new Date(
          istDayStartUtc(parsedTo[0], parsedTo[1], parsedTo[2] + 1).getTime() - 1,
        ),
      };
    }
  }

  return null;
}

/**
 * Great-circle distance in km (Haversine) used ONLY when real coordinates are available.
 */
export function computeDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

export function formatInrPrice(
  priceMode: PriceMode,
  priceAmountInr: number | null,
): string {
  if (priceMode === "free" || priceAmountInr === 0) {
    return "Free";
  }
  if (priceMode === "enquiry" || priceAmountInr === null) {
    return "By enquiry";
  }
  return `₹${priceAmountInr.toLocaleString("en-IN")}`;
}

export function formatEventSchedule(
  startAtIso: string,
  endAtIso: string,
  timezone = "Asia/Kolkata",
): { dateLabel: string; timeRangeLabel: string } {
  const start = new Date(startAtIso);
  const end = new Date(endAtIso);

  const dateLabel = new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: timezone,
  }).format(start);

  const timeFmt = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: timezone,
  });

  return {
    dateLabel,
    timeRangeLabel: `${timeFmt.format(start)} – ${timeFmt.format(end)}`,
  };
}
