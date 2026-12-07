import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { CheckoutFlowClient } from "@/components/checkout/checkout-flow-client";
import { getServerEnv } from "@/config/env";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { requirePageRole } from "@/server/modules/auth/page-guard";
import { formatEventSchedule } from "@/server/modules/discovery/availability";
import { getCheckoutPageSummary } from "@/server/modules/payments/ledger";

async function CheckoutContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ qty?: string }>;
}) {
  await connection();
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const { user } = await requirePageRole(undefined, `/checkout/${slug}`);

  const db = await getDb();
  await ensureSeeded(db);

  const env = getServerEnv();
  const qtyParam = Number(query.qty ?? "1");
  const summary = await getCheckoutPageSummary(db, {
    userId: user.userId,
    eventSlug: slug,
    quantity: Number.isFinite(qtyParam) ? qtyParam : 1,
    allowDemoContent: env.ENABLE_DEMO_SEED && env.NODE_ENV !== "production",
  });

  if (!summary) {
    notFound();
  }

  const { dateLabel, timeRangeLabel } = formatEventSchedule(
    summary.event.startAt.toISOString(),
    summary.event.endAt.toISOString(),
    summary.event.timezone,
  );

  return (
    <CheckoutFlowClient
      event={{
        id: summary.event.id,
        slug: summary.event.slug,
        title: summary.event.title,
        summary: summary.event.summary,
        scheduleLabel: `${dateLabel} · ${timeRangeLabel}`,
        venueName: summary.event.venueName,
        address: summary.event.address,
        posterUrl: summary.event.posterUrl,
        organizerName: summary.event.organizerName,
        priceMode: summary.event.priceMode,
        unitPriceInr: summary.event.unitPriceInr,
        remainingSpots: summary.event.remainingSpots,
        capacityReliable: summary.event.capacityReliable,
      }}
      gatewayMode={summary.gatewayMode}
      initialQuantity={Number.isFinite(qtyParam) ? qtyParam : 1}
      defaultAttendeeName={user.displayName}
      hasProfileAvatar={Boolean(user.avatarUrl)}
      platformFeeBps={env.PAYMENT_PLATFORM_FEE_BPS}
      taxOnFeeBps={env.PAYMENT_TAX_ON_FEE_BPS}
      cancellationPolicy={summary.cancellationPolicy}
      existingBooking={
        summary.existingBooking
          ? {
              id: summary.existingBooking.id,
              bookingRef: summary.existingBooking.bookingRef,
              status: summary.existingBooking.status,
              paymentStatus: summary.existingBooking.paymentStatus,
              quantity: summary.existingBooking.quantity,
              gatewayOrderId: summary.existingBooking.gatewayOrderId,
            }
          : null
      }
    />
  );
}

export default function EventCheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ qty?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto h-96 max-w-5xl animate-pulse rounded-2xl bg-[var(--bg-muted)]" />
      }
    >
      <CheckoutContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
