"use client";

import { CheckCircle2, MapPin, PlusCircle, Tag } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type {
  CategoryNode,
  CityWithLocalities,
} from "@/server/modules/taxonomy/service";

export function AdminPlatformSettings({
  categories,
  cities,
}: {
  categories: CategoryNode[];
  cities: CityWithLocalities[];
}) {
  const router = useRouter();
  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [catDesc, setCatDesc] = useState("");

  const [locCitySlug, setLocCitySlug] = useState(
    cities.find((c) => c.isActive)?.slug ?? "vijayawada",
  );
  const [locName, setLocName] = useState("");
  const [locSlug, setLocSlug] = useState("");

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submitCategory(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/admin/moderation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "create_category",
          name: catName,
          slug: catSlug,
          description: catDesc,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not save category.");
        return;
      }
      setCatName("");
      setCatSlug("");
      setCatDesc("");
      setMessage("Category saved and audit-logged.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function submitLocality(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/admin/moderation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "create_locality",
          citySlug: locCitySlug,
          name: locName,
          slug: locSlug,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not save locality.");
        return;
      }
      setLocName("");
      setLocSlug("");
      setMessage("Locality saved and audit-logged.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
      <div>
        <h2 className="font-heading text-lg font-bold text-[var(--text-primary)]">
          Platform Settings · Categories &amp; Localities
        </h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Manage active discovery categories and neighbourhood hubs cleanly with audit trail logging.
        </p>
      </div>

      {message ? (
        <div className="flex items-center gap-2 rounded-lg border border-[#153D32]/25 bg-[#E5EFE8] px-3.5 py-2.5 text-xs font-semibold text-[#153D32]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {message}
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-[#ECC4B9] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--status-danger-fg)]"
        >
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={submitCategory}
          className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5"
        >
          <h3 className="flex items-center gap-1.5 font-heading text-sm font-bold text-[var(--text-primary)]">
            <Tag className="h-4 w-4 text-[var(--accent-coral)]" />
            Add / Update Category ({categories.length} top-level)
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              minLength={2}
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Category name (e.g. Comedy)"
              className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-white px-3 text-xs"
            />
            <input
              type="text"
              required
              pattern="^[a-z0-9-]+$"
              value={catSlug}
              onChange={(e) => setCatSlug(e.target.value.toLowerCase())}
              placeholder="slug (e.g. comedy)"
              className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-white px-3 text-xs"
            />
          </div>
          <input
            type="text"
            required
            minLength={6}
            value={catDesc}
            onChange={(e) => setCatDesc(e.target.value)}
            placeholder="Short category description"
            className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 text-xs"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#101317] px-4 text-xs font-semibold text-[var(--accent-lime)] hover:bg-[var(--accent-coral)] hover:text-[#101317]"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Save category
          </button>
        </form>

        <form
          onSubmit={submitLocality}
          className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5"
        >
          <h3 className="flex items-center gap-1.5 font-heading text-sm font-bold text-[var(--text-primary)]">
            <MapPin className="h-4 w-4 text-[var(--accent-coral)]" />
            Add / Update Neighbourhood Locality
          </h3>
          <select
            value={locCitySlug}
            onChange={(e) => setLocCitySlug(e.target.value)}
            className="min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 text-xs font-medium"
          >
            {cities.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name} ({c.localities.length} localities)
              </option>
            ))}
          </select>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              minLength={2}
              value={locName}
              onChange={(e) => setLocName(e.target.value)}
              placeholder="Locality name (e.g. Currency Nagar)"
              className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-white px-3 text-xs"
            />
            <input
              type="text"
              required
              pattern="^[a-z0-9-]+$"
              value={locSlug}
              onChange={(e) => setLocSlug(e.target.value.toLowerCase())}
              placeholder="slug (e.g. currency-nagar)"
              className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-white px-3 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#101317] px-4 text-xs font-semibold text-[var(--accent-lime)] hover:bg-[var(--accent-coral)] hover:text-[#101317]"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Save locality
          </button>
        </form>
      </div>
    </section>
  );
}
