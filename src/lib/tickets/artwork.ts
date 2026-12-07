export type TicketArtworkThemeKey =
  | "sports"
  | "music"
  | "adventure"
  | "food"
  | "workshops"
  | "community";

export interface TicketArtworkTheme {
  key: TicketArtworkThemeKey;
  passLabel: string;
  accentColor: string;
  accentInk: string;
  foilGradient: string;
  surfaceTint: string;
  fallbackImage: string;
  motif: "pitch" | "waveform" | "contour" | "culinary" | "atelier" | "circle";
}

const THEMES: Record<TicketArtworkThemeKey, TicketArtworkTheme> = {
  sports: {
    key: "sports",
    passLabel: "STADIUM PASS",
    accentColor: "#C9F36A",
    accentInk: "#101317",
    foilGradient: "linear-gradient(135deg, #101317 0%, #153D32 58%, #202A32 100%)",
    surfaceTint: "rgba(201, 243, 106, 0.14)",
    fallbackImage: "/images/section-night-sports.jpg",
    motif: "pitch",
  },
  music: {
    key: "music",
    passLabel: "SOUNDSTAGE PASS",
    accentColor: "#FF704A",
    accentInk: "#101317",
    foilGradient: "linear-gradient(135deg, #101317 0%, #3A1F2B 55%, #202A32 100%)",
    surfaceTint: "rgba(255, 112, 74, 0.16)",
    fallbackImage: "/images/section-night-music.jpg",
    motif: "waveform",
  },
  adventure: {
    key: "adventure",
    passLabel: "EXPEDITION PASS",
    accentColor: "#7CE8D6",
    accentInk: "#0E171D",
    foilGradient: "linear-gradient(135deg, #0E171D 0%, #163B45 55%, #1E2D36 100%)",
    surfaceTint: "rgba(124, 232, 214, 0.15)",
    fallbackImage: "/demo-posters/sunrise-cycling.jpg",
    motif: "contour",
  },
  food: {
    key: "food",
    passLabel: "CULINARY TABLE",
    accentColor: "#F4B956",
    accentInk: "#161210",
    foilGradient: "linear-gradient(135deg, #161210 0%, #432818 55%, #261D17 100%)",
    surfaceTint: "rgba(244, 185, 86, 0.16)",
    fallbackImage: "/demo-posters/filter-coffee.jpg",
    motif: "culinary",
  },
  workshops: {
    key: "workshops",
    passLabel: "ATELIER PASS",
    accentColor: "#B8A4FF",
    accentInk: "#141219",
    foilGradient: "linear-gradient(135deg, #141219 0%, #2B2440 55%, #202A32 100%)",
    surfaceTint: "rgba(184, 164, 255, 0.16)",
    fallbackImage: "/demo-posters/workshop.jpg",
    motif: "atelier",
  },
  community: {
    key: "community",
    passLabel: "CITY CIRCLE PASS",
    accentColor: "#FF704A",
    accentInk: "#101317",
    foilGradient: "linear-gradient(135deg, #101317 0%, #202A32 58%, #153D32 100%)",
    surfaceTint: "rgba(255, 112, 74, 0.14)",
    fallbackImage: "/demo-posters/community.jpg",
    motif: "circle",
  },
};

export function resolveCategoryThemeKey(categorySlug: string): TicketArtworkThemeKey {
  if (categorySlug === "sports") return "sports";
  if (
    categorySlug === "music-live" ||
    categorySlug === "karaoke-open-mic" ||
    categorySlug === "parties-nightlife"
  ) {
    return "music";
  }
  if (categorySlug === "drives-outdoor") return "adventure";
  if (categorySlug === "food-pop-ups") return "food";
  if (categorySlug === "workshops-learning") return "workshops";
  return "community";
}

export function resolveTicketArtwork(
  categorySlug: string,
  eventPosterUrl?: string | null,
): { theme: TicketArtworkTheme; artworkUrl: string } {
  const key = resolveCategoryThemeKey(categorySlug);
  const baseTheme = THEMES[key];
  const fallbackBySlug =
    categorySlug === "culture-festivals"
      ? "/demo-posters/culture.jpg"
      : baseTheme.fallbackImage;

  return {
    theme: {
      ...baseTheme,
      fallbackImage: fallbackBySlug,
    },
    artworkUrl: eventPosterUrl || fallbackBySlug,
  };
}
