import type {
  AvailabilityMode,
  CategoryAccent,
  EventStatus,
  EventType,
  IndoorOutdoorMode,
  PriceMode,
  VerificationStatus,
} from "@/db/schema";

export type EventAvailabilityCode =
  | "available"
  | "few_spots_left"
  | "sold_out"
  | "registration_closed"
  | "enquiry_only"
  | "request_only"
  | "cancelled"
  | "completed";

export interface EventAvailabilitySummary {
  code: EventAvailabilityCode;
  label: string;
  canBook: boolean;
  /** Remaining spots is non-null ONLY when capacityReliable is true and capacity is known */
  remainingSpots: number | null;
}

export type DatePreset = "today" | "tomorrow" | "weekend" | "custom";
export type PriceFilter = "all" | "free" | "paid";
export type IndoorOutdoorFilter = "all" | "indoor" | "outdoor";
export type DiscoverySortOption =
  | "recommended"
  | "popular"
  | "soonest"
  | "nearest"
  | "price_asc";

export interface DiscoverySearchParams {
  q?: string;
  citySlug?: string;
  localitySlug?: string | null;
  categorySlug?: string | null;
  datePreset?: DatePreset | null;
  dateFrom?: string | null;
  dateTo?: string | null;
  priceMode?: PriceFilter;
  minPrice?: number | null;
  maxPrice?: number | null;
  indoorOutdoor?: IndoorOutdoorFilter;
  availableOnly?: boolean;
  sort?: DiscoverySortOption;
  limit?: number;
  offset?: number;
}

export interface PublicCategoryRef {
  id: string;
  name: string;
  slug: string;
  accentToken: CategoryAccent;
  iconName: string;
}

export interface PublicEventCardDto {
  id: string;
  slug: string;
  title: string;
  summary: string;
  eventType: EventType;
  status: EventStatus;
  startAt: string;
  endAt: string;
  timezone: string;
  venueName: string;
  cityName: string;
  citySlug: string;
  localityName: string | null;
  localitySlug: string | null;
  indoorOutdoor: IndoorOutdoorMode;
  priceMode: PriceMode;
  priceAmountInr: number | null;
  availability: EventAvailabilitySummary;
  category: PublicCategoryRef;
  subcategory: PublicCategoryRef | null;
  organizer: {
    id: string;
    name: string;
    slug: string;
    verificationStatus: VerificationStatus;
    isVerified: boolean;
  };
  posterUrl: string | null;
  isDemoContent: boolean;
  isSaved: boolean;
}

export interface PublicEventMediaDto {
  id: string;
  storagePath: string;
  altText: string | null;
  mediaType: "poster" | "gallery";
}

export interface PublicEventDetailDto extends PublicEventCardDto {
  description: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  mapUrl: string | null;
  feeNotes: string | null;
  capacity: number | null;
  capacityReliable: boolean;
  availabilityMode: AvailabilityMode;
  registrationOpenAt: string | null;
  registrationCloseAt: string | null;
  ageRestriction: string | null;
  eligibilityNotes: string | null;
  includedItems: string | null;
  whatToBring: string | null;
  rulesAndSafety: string | null;
  accessibilityDetails: string | null;
  cancellationPolicy: string | null;
  cancellationReason: string | null;
  supportContact: string | null;
  organizerDescription: string | null;
  organizerType: string;
  media: PublicEventMediaDto[];
}

export interface HomeFeedSections {
  happeningToday: PublicEventCardDto[];
  thisWeekend: PublicEventCardDto[];
  nearYou: PublicEventCardDto[];
  popular: PublicEventCardDto[];
  sportsAndTurfs: PublicEventCardDto[];
  musicAndNightlife: PublicEventCardDto[];
  communityAndOutdoor: PublicEventCardDto[];
  freeEvents: PublicEventCardDto[];
  localityCounts: Record<string, number>;
}
