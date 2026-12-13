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
        className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-transform duration-300 group-hover:scale-105 ${
          isLight
            ? "border-[rgba(245,243,238,0.18)] bg-[#14171C] shadow-inner shadow-black/40"
            : "border-[#101114]/15 bg-[#101114]"
        }`}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 28 28"
          fill="none"
          aria-hidden="true"
        >
          {/* Architectural D Portal */}
          <path
            d="M6.5 6H13.5C18.1944 6 22 9.58172 22 14C22 18.4183 18.1944 22 13.5 22H6.5V6Z"
            stroke="#F5F3EE"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Inner Portal Arc */}
          <path
            d="M10.5 10H13.5C15.7091 10 17.5 11.7909 17.5 14C17.5 16.2091 15.7091 18 13.5 18H10.5V10Z"
            stroke="rgba(245, 243, 238, 0.32)"
            strokeWidth="1.2"
          />
          {/* Urban Vermilion Compass Beacon */}
          <circle cx="13.5" cy="14" r="2.6" fill="#E64A19" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={`font-display text-[15px] font-extrabold tracking-[0.18em] uppercase ${
            isLight ? "text-[#F5F3EE]" : "text-[var(--text-primary)]"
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
