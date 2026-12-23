import { and, eq, inArray } from "drizzle-orm";
import { db } from "../../platform/db/client";
import { agentActions } from "../../platform/db/schema";

type AgentAction = typeof agentActions.$inferSelect;

export const OPEN_STATUSES = ["proposed", "failed"];

const INTERRUPTED =
  "Raven stopped while sending this. Check whether it arrived before you try again.";

export async function moveOpenAction(
  id: number,
  status: "executing" | "rejected"
): Promise<AgentAction | null> {
  const [moved] = await db
    .update(agentActions)
    .set({ status })
    .where(and(eq(agentActions.id, id), inArray(agentActions.status, OPEN_STATUSES)))
    .returning();
  return moved ?? null;
}

export async function failInterruptedActions(): Promise<number> {
  const interrupted = await db
    .update(agentActions)
    .set({ status: "failed", result: { error: INTERRUPTED } })
    .where(eq(agentActions.status, "executing"))
    .returning({ id: agentActions.id });
  return interrupted.length;
}
