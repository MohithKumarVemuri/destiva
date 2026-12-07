import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { RegisterForm } from "@/components/auth/auth-forms";
import { BrandLogo } from "@/components/brand/brand-logo";
import { brandConfig } from "@/config/brand";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { getSafeNextPath } from "@/lib/supabase/config";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import { resolveActiveLocationContext } from "@/server/modules/preferences/location-cookies";

interface RegisterPageProps {
  searchParams: Promise<{ next?: string; ref?: string }>;
}

async function RegisterContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; ref?: string }>;
}) {
  await connection();
  const params = await searchParams;
  const db = await getDb();
  await ensureSeeded(db);

  const session = await getCurrentSession();
  if (session) {
    redirect(getSafeNextPath(params.next));
  }

  const { selectedCity } = await resolveActiveLocationContext(db, null);

  return (
    <div className="mx-auto max-w-md overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] shadow-lg">
      <div className="border-b border-[var(--border-dark)] bg-[#101317] p-6 text-[#F5F2EB] sm:px-8 sm:py-7">
        <BrandLogo tone="light" />
        <h1 className="mt-4 font-display text-2xl font-bold text-[#F5F2EB]">
          Join {brandConfig.name}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-on-dark-muted)]">
          {brandConfig.tagline} Create your account for{" "}
          {selectedCity?.name ?? "Vijayawada"}.
        </p>
      </div>

      <div className="p-6 sm:p-8">
        <RegisterForm
          nextPath={params.next}
          initialReferralCode={params.ref}
          cityName={selectedCity?.name ?? "Vijayawada"}
          citySlug={selectedCity?.slug ?? brandConfig.defaultCitySlug}
          localities={selectedCity?.localities ?? []}
        />
      </div>
    </div>
  );
}

export default function RegisterPage({ searchParams }: RegisterPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto h-96 max-w-md animate-pulse rounded-xl bg-[var(--bg-muted)]" />
      }
    >
      <RegisterContent searchParams={searchParams} />
    </Suspense>
  );
}
