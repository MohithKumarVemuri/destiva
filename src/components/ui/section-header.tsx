import { ArrowRight } from "lucide-react";
import Link from "next/link";

interface SectionHeaderProps {
  id?: string;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  actionHref?: string;
}

export function SectionHeader({
  id,
  eyebrow,
  title,
  subtitle,
  actionLabel,
  actionHref,
}: SectionHeaderProps) {
  return (
    <div className="flex flex-col gap-2 border-b border-[var(--border-subtle)] pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? (
          <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--accent-coral)]">
            {eyebrow}
          </p>
        ) : null}
        <h2
          id={id}
          className="mt-0.5 font-display text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl"
        >
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {subtitle}
          </p>
        ) : null}
      </div>

      {actionLabel && actionHref ? (
        <Link
          href={actionHref}
          className="inline-flex shrink-0 items-center gap-1.5 self-start text-xs font-semibold uppercase tracking-[0.06em] text-[var(--brand-primary)] transition-colors hover:text-[var(--accent-coral)] sm:self-auto"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}
