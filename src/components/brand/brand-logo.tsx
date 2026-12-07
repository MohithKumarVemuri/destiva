import Link from "next/link";
import { brandConfig } from "@/config/brand";

interface BrandLogoProps {
  href?: string;
  showTagline?: boolean;
  tone?: "dark" | "light";
}

export function BrandLogo({
  href = "/",
  showTagline = false,
  tone = "dark",
}: BrandLogoProps) {
  const isLight = tone === "light";

  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-2.5 rounded-md py-1 pr-1 transition-opacity hover:opacity-90"
    >
      <span
        aria-hidden="true"
        className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-transform duration-300 group-hover:scale-105 ${
          isLight
            ? "border-[rgba(245,242,235,0.2)] bg-[#202A32]"
            : "border-[#101317]/15 bg-[#101317]"
        }`}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M5 5.5H11.5C15.6421 5.5 19 8.41015 19 12C19 15.5899 15.6421 18.5 11.5 18.5H5V5.5Z"
            stroke="#F5F2EB"
            strokeWidth="2.1"
          />
          <circle cx="11.5" cy="12" r="2.3" fill="#FF704A" />
          <line
            x1="5"
            y1="21.5"
            x2="19"
            y2="21.5"
            stroke="#C9F36A"
            strokeWidth="1.9"
          />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={`font-display text-[15px] font-bold tracking-[0.16em] uppercase ${
            isLight ? "text-[#F5F2EB]" : "text-[var(--text-primary)]"
          }`}
        >
          {brandConfig.name}
        </span>
        {showTagline ? (
          <span
            className={`mt-1 text-[11px] font-medium tracking-normal ${
              isLight ? "text-[#9BA7B2]" : "text-[var(--text-muted)]"
            }`}
          >
            {brandConfig.tagline}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
