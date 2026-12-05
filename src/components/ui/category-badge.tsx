import { createElement } from "react";
import {
  Activity,
  Bike,
  BookOpen,
  Circle,
  CircleDot,
  Compass,
  Disc,
  Feather,
  Grid,
  Landmark,
  Mic,
  Music,
  Shield,
  Smile,
  Sparkles,
  Target,
  Trophy,
  Users,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import type { CategoryAccent } from "@/db/schema";

const ICON_MAP: Record<string, LucideIcon> = {
  trophy: Trophy,
  music: Music,
  mic: Mic,
  sparkles: Sparkles,
  users: Users,
  compass: Compass,
  utensils: Utensils,
  landmark: Landmark,
  "book-open": BookOpen,
  smile: Smile,
  grid: Grid,
  "circle-dot": CircleDot,
  feather: Feather,
  disc: Disc,
  shield: Shield,
  circle: Circle,
  target: Target,
  bike: Bike,
  activity: Activity,
};

const ACCENT_CLASSES: Record<
  CategoryAccent,
  { badge: string; iconWrap: string }
> = {
  forest: {
    badge:
      "border-[#C8D8CE] bg-[var(--bg-secondary)] text-[var(--brand-primary)]",
    iconWrap: "bg-[var(--brand-primary)] text-[var(--text-inverse)]",
  },
  amber: {
    badge:
      "border-[#E6CE97] bg-[var(--accent-gold-soft)] text-[var(--accent-gold-ink)]",
    iconWrap: "bg-[var(--accent-gold)] text-[var(--text-primary)]",
  },
  teal: {
    badge:
      "border-[#C8D8CE] bg-[var(--bg-secondary)] text-[var(--brand-primary)]",
    iconWrap: "bg-[#1D5446] text-[var(--text-inverse)]",
  },
  terracotta: {
    badge:
      "border-[#F0C7B9] bg-[var(--accent-coral-soft)] text-[var(--accent-coral-ink)]",
    iconWrap: "bg-[var(--accent-coral)] text-white",
  },
  indigo: {
    badge:
      "border-[#CED5E3] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]",
    iconWrap: "bg-[var(--accent-indigo)] text-white",
  },
  neutral: {
    badge:
      "border-[var(--border-subtle)] bg-[var(--bg-muted)] text-[var(--text-secondary)]",
    iconWrap: "bg-[var(--text-secondary)] text-white",
  },
};

export function getCategoryIcon(iconName: string): LucideIcon {
  return ICON_MAP[iconName] ?? Compass;
}

export function getCategoryAccentClasses(accentToken: CategoryAccent) {
  return ACCENT_CLASSES[accentToken] ?? ACCENT_CLASSES.neutral;
}

interface CategoryIconTileProps {
  iconName: string;
  accentToken: CategoryAccent;
  size?: "sm" | "md";
}

export function CategoryIconTile({
  iconName,
  accentToken,
  size = "md",
}: CategoryIconTileProps) {
  const styles = getCategoryAccentClasses(accentToken);
  const dims = size === "sm" ? "h-8 w-8 rounded-md" : "h-10 w-10 rounded-lg";
  const iconDims = size === "sm" ? "h-4 w-4" : "h-5 w-5";

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center ${dims} ${styles.iconWrap}`}
    >
      {createElement(getCategoryIcon(iconName), { className: iconDims })}
    </span>
  );
}
