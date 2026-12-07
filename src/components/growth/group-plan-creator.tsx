"use client";

import { ArrowUpRight, Loader2, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface GroupPlanCreatorProps {
  eventId: string;
  eventSlug: string;
  eventTitle: string;
  isAuthenticated: boolean;
}

export function GroupPlanCreator({
  eventId,
  eventSlug,
  eventTitle,
  isAuthenticated,
}: GroupPlanCreatorProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(`${eventTitle.slice(0, 42)} Crew`);
  const [maxParticipants, setMaxParticipants] = useState(6);
  const [paymentMode, setPaymentMode] = useState<
    "individual_checkout" | "host_covered"
  >("individual_checkout");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdPath, setCreatedPath] = useState<string | null>(null);

  if (createdPath) {
    return (
      <div className="space-y-2 rounded-xl border border-[#C9F36A]/35 bg-[#153D32]/55 p-3.5 text-xs text-[#F5F2EB]">
        <p className="font-bold text-[var(--accent-lime)]">
          Group plan ready to share
        </p>
        <p className="text-[11px] text-[#CBD3DA]">
          Privacy-safe link created without exposing private bookings.
        </p>
        <Link
          href={createdPath}
          className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-full bg-[var(--accent-lime)] px-3 text-xs font-bold text-[#101317] hover:bg-white"
        >
          Open &amp; Share Plan Lobby
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isAuthenticated) {
      router.push(
        `/auth/login?next=${encodeURIComponent(`/events/${eventSlug}`)}`,
      );
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/growth/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId,
          title,
          maxParticipants,
          paymentMode,
          note: note.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        plan?: { sharePath: string };
        error?: string;
      };
      if (!res.ok || !data.plan) {
        setError(data.error || "Unable to create group plan.");
        return;
      }
      setCreatedPath(data.plan.sharePath);
      router.refresh();
    } catch {
      setError("Network error while creating group plan.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-2 pt-1">
      {!open ? (
        <button
          type="button"
          onClick={() => {
            if (!isAuthenticated) {
              router.push(
                `/auth/login?next=${encodeURIComponent(`/events/${eventSlug}`)}`,
              );
              return;
            }
            setOpen(true);
          }}
          className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-dark-strong)] bg-[#1B222A] px-4 py-2 text-xs font-semibold text-[#F5F2EB] transition-colors hover:border-[var(--accent-lime)]"
        >
          <Users className="h-3.5 w-3.5 text-[var(--accent-lime)]" aria-hidden="true" />
          Plan with friends (Group invite)
        </button>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-2.5 rounded-xl border border-[var(--border-dark-strong)] bg-[#1B222A] p-3.5 text-xs text-[#F5F2EB]"
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[var(--accent-lime)]">
              Create group plan
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[11px] text-[#CBD3DA] hover:text-white"
            >
              Close
            </button>
          </div>

          <input
            type="text"
            required
            minLength={3}
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Group plan title"
            className="block min-h-[34px] w-full rounded-lg border border-[var(--border-dark)] bg-[#101317] px-2.5 text-xs text-[#F5F2EB]"
          />

          <div className="grid grid-cols-2 gap-2">
            <select
              value={maxParticipants}
              onChange={(e) => setMaxParticipants(Number(e.target.value))}
              className="min-h-[34px] rounded-lg border border-[var(--border-dark)] bg-[#101317] px-2 text-xs text-[#F5F2EB]"
            >
              {[2, 4, 6, 8, 10, 12].map((n) => (
                <option key={n} value={n}>
                  Up to {n} friends
                </option>
              ))}
            </select>

            <select
              value={paymentMode}
              onChange={(e) =>
                setPaymentMode(
                  e.target.value as "individual_checkout" | "host_covered",
                )
              }
              className="min-h-[34px] rounded-lg border border-[var(--border-dark)] bg-[#101317] px-2 text-xs text-[#F5F2EB]"
            >
              <option value="individual_checkout">Each books own pass</option>
              <option value="host_covered">Host coordinates passes</option>
            </select>
          </div>

          <input
            type="text"
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional meet-at-gate note"
            className="block min-h-[34px] w-full rounded-lg border border-[var(--border-dark)] bg-[#101317] px-2.5 text-xs text-[#F5F2EB]"
          />

          {error ? (
            <p role="alert" className="text-[11px] text-red-300">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-full bg-[var(--accent-lime)] px-3 text-xs font-bold text-[#101317] hover:bg-white disabled:opacity-60"
          >
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Create shareable group link
          </button>
        </form>
      )}
    </div>
  );
}
