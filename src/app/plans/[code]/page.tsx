import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { GroupPlanClient } from "@/components/growth/group-plan-client";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import { getPublicGroupPlanView } from "@/server/modules/growth/social-groups";

async function GroupPlanContent({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  await connection();
  const [{ code }, db, session] = await Promise.all([
    params,
    getDb(),
    getCurrentSession(),
  ]);
  await ensureSeeded(db);

  const plan = await getPublicGroupPlanView(db, {
    planCode: code.toUpperCase(),
    viewerUserId: session?.user.userId,
  });

  if (!plan) {
    notFound();
  }

  return <GroupPlanClient plan={plan} />;
}

export default function GroupPlanPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto h-72 max-w-4xl animate-pulse rounded-2xl bg-[var(--bg-muted)]" />
      }
    >
      <GroupPlanContent params={params} />
    </Suspense>
  );
}
