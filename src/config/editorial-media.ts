export interface EditorialVisualAsset {
  key: string;
  src: string;
  alt: string;
  objectPosition?: string;
  eyebrow: string;
  title: string;
  caption: string;
}

/**
 * Curated, dark-calibrated editorial visual registry for DESTIVA.
 * Every image is conceptual atmosphere or documentary city photography — never presented
 * as a verified live business listing unless tied to a real verified database record.
 */
export const EDITORIAL_VISUALS: Record<string, EditorialVisualAsset> = {
  hero: {
    key: "hero",
    src: "/images/hero-vijayawada-night.jpg",
    alt: "Twilight view of Prakasam Barrage illuminated across the Krishna River in Vijayawada",
    objectPosition: "center 45%",
    eyebrow: "Prakasam Barrage · Krishna Riverfront",
    title: "Vijayawada After Dusk",
    caption: "Evening city lanes across Benz Circle, MG Road & Krishna Riverfront.",
  },
  sports: {
    key: "sports",
    src: "/images/section-night-sports.jpg",
    alt: "Floodlit synthetic sports turf and courts ready for evening cricket and badminton",
    objectPosition: "center center",
    eyebrow: "Sports & Turfs",
    title: "Floodlit Turfs & Courts",
    caption: "Box cricket arenas, synthetic badminton halls & pickleball rallies.",
  },
  "music-live": {
    key: "music-live",
    src: "/images/section-night-music.jpg",
    alt: "Acoustic guitarist performing under warm courtyard string lights at dusk",
    objectPosition: "center 35%",
    eyebrow: "Music & Live",
    title: "Acoustic Sets & Courtyard Sound",
    caption: "Indie sets, unplugged evenings & intimate listening rooms.",
  },
  "karaoke-open-mic": {
    key: "karaoke-open-mic",
    src: "/images/editorial-karaoke.jpg",
    alt: "Warm spotlight on a vintage brass microphone in an intimate brick-and-timber evening studio",
    objectPosition: "center 35%",
    eyebrow: "Karaoke & Open Mic",
    title: "Open Mic & Sing-Alongs",
    caption: "Spoken word, acoustic jam circles & local stage nights.",
  },
  "meetups-community": {
    key: "meetups-community",
    src: "/images/editorial-meetups.jpg",
    alt: "Friends gathered around a wooden cafe table playing tabletop board games over chai",
    objectPosition: "center center",
    eyebrow: "Meetups & Community",
    title: "Tabletop, Books & Hobby Circles",
    caption: "Zero-pressure neighbourhood clubs around Moghalrajpuram & Labbipet.",
  },
  "drives-outdoor": {
    key: "drives-outdoor",
    src: "/images/editorial-drives.jpg",
    alt: "Cyclists riding along a sunlit riverside road overlooking the bridge at dawn",
    objectPosition: "center 45%",
    eyebrow: "Drives & Outdoor",
    title: "Dawn Rides & Riverfront Trails",
    caption: "Early Krishna bank pelotons, heritage walks & weekend convoys.",
  },
  "food-pop-ups": {
    key: "food-pop-ups",
    src: "/images/editorial-food.jpg",
    alt: "South Indian filter coffee served in gleaming steel davara tumblers on dark stone",
    objectPosition: "center center",
    eyebrow: "Food & Pop-ups",
    title: "Filter Coffee & Supper Tables",
    caption: "Brew tastings, twilight pop-up kitchens & street-food walks.",
  },
  "culture-festivals": {
    key: "culture-festivals",
    src: "/images/editorial-culture.jpg",
    alt: "Classical dancer illuminated by brass oil lamps between carved stone pillars at twilight",
    objectPosition: "center 30%",
    eyebrow: "Culture & Festivals",
    title: "Classical Stage & Local Heritage",
    caption: "Kuchipudi recitals, theatre showcases & seasonal Andhra arts.",
  },
};

export function getEditorialVisualForSlug(slug: string): EditorialVisualAsset {
  return EDITORIAL_VISUALS[slug] ?? EDITORIAL_VISUALS.hero;
}
