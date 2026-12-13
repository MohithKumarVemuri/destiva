import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

interface SectionHeaderProps {
  id?: string;
  as?: "h1" | "h2";
  indexLabel?: string;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  actionHref?: string;
  tone?: "light" | "dark";
}

export function SectionHeader({
  id,
  as = "h2",
  indexLabel,
  eyebrow,
  title,
  subtitle,
  actionLabel,
  actionHref,
  tone = "light",
}: SectionHeaderProps) {
  const isDark = tone === "dark";
  const HeadingTag = as;

  return (
    <div
      className={`flex flex-col gap-3 border-b pb-5 sm:flex-row sm:items-end sm:justify-between ${
        isDark
          ? "border-[var(--border-dark)]"
          : "border-[var(--border-subtle)]"
      }`}
    >
      <div className="space-y-1.5">
        {eyebrow || indexLabel ? (
          <div className="flex items-center gap-2.5">
            {indexLabel ? (
              <span
                className={`font-mono-tech rounded-sm px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] ${
                  isDark
                    ? "bg-[var(--accent-lime-soft)] text-[var(--accent-lime)]"
                    : "bg-[var(--surface-midnight)] text-[var(--text-on-dark)]"
                }`}
              >
                {indexLabel}
              </span>
            ) : null}
            {eyebrow ? (
              <p
                className={`font-mono-tech text-[11px] font-semibold uppercase tracking-[0.12em] ${
                  isDark ? "text-[var(--accent-coral)]" : "text-[var(--accent-coral-ink)]"
                }`}
              >
                {eyebrow}
              </p>
            ) : null}
          </div>
        ) : null}
        <HeadingTag
          id={id}
          className={`font-display tracking-tight ${
            as === "h1"
              ? "text-2xl font-extrabold sm:text-4xl"
              : "text-2xl font-bold sm:text-3xl"
          } ${isDark ? "text-[var(--text-on-dark)]" : "text-[var(--text-primary)]"}`}
        >
          {title}
        </HeadingTag>
        {subtitle ? (
          <p
            className={`max-w-2xl text-sm ${
              isDark ? "text-[var(--text-on-dark-muted)]" : "text-[var(--text-secondary)]"
            }`}
          >
            {subtitle}
          </p>
        ) : null}
      </div>

      {actionLabel && actionHref ? (
        <Link
          href={actionHref}
          className={`group inline-flex min-h-[38px] shrink-0 items-center gap-1.5 self-start rounded-lg border px-3.5 py-1.5 font-mono-tech text-[11px] font-semibold uppercase tracking-[0.08em] transition-all sm:self-auto ${
            isDark
              ? "border-[var(--border-dark-strong)] bg-[var(--surface-slate)] text-[var(--text-on-dark)] hover:border-[var(--accent-lime)] hover:text-[var(--accent-lime)]"
              : "border-[var(--border-strong)] bg-[var(--surface-paper)] text-[var(--text-primary)] hover:border-[var(--surface-midnight)] hover:bg-[var(--surface-midnight)] hover:text-[var(--text-on-dark)]"
          }`}
        >
          <span>{actionLabel}</span>
          <ArrowUpRight
            className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        </Link>
      ) : null}
    </div>
  );
}
