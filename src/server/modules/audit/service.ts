import type { AppDatabase } from "@/db";
import { auditLogs } from "@/db/schema";

export interface RecordAuditParams {
  actorUserId?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Appends an immutable audit entry for security-sensitive or admin actions.
 */
export async function recordAuditLog(
  db: AppDatabase,
  params: RecordAuditParams,
): Promise<void> {
  await db.insert(auditLogs).values({
    actorUserId: params.actorUserId ?? null,
    action: params.action,
    targetType: params.targetType,
    targetId: params.targetId ?? null,
    metadata: params.metadata ?? {},
  });
}
