import Image from "next/image";
import type { EditorialVisualAsset } from "@/config/editorial-media";

interface EditorialVisualProps {
  asset: EditorialVisualAsset;
  priority?: boolean;
  sizes?: string;
  className?: string;
  imgClassName?: string;
  scrim?: "hero" | "card" | "subtle" | "none";
}

/**
 * Reusable editorial photograph wrapper built on Next/Image.
 * Enforces responsive sizes, lazy below-the-fold loading, focal positioning,
 * and consistent tonal scrims across DESTIVA surfaces.
 */
export function EditorialVisual({
  asset,
  priority = false,
  sizes = "(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw",
  className = "",
  imgClassName = "",
  scrim = "card",
}: EditorialVisualProps) {
  return (
    <div className={`relative overflow-hidden bg-[#101317] ${className}`}>
      <Image
        src={asset.src}
        alt={asset.alt}
        fill
        priority={priority}
        loading={priority ? "eager" : "lazy"}
        sizes={sizes}
        style={{ objectPosition: asset.objectPosition ?? "center center" }}
        className={`object-cover ${imgClassName}`}
      />
      {scrim === "hero" ? (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#101317] via-[#101317]/84 to-[#101317]/35"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101317] via-transparent to-[#101317]/60"
          />
        </>
      ) : null}
      {scrim === "card" ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101317] via-[#101317]/55 to-[#101317]/15"
        />
      ) : null}
      {scrim === "subtle" ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101317]/80 via-[#101317]/20 to-transparent"
        />
      ) : null}
    </div>
  );
}
