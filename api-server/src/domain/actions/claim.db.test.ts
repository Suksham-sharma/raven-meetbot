import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const databaseUrl = process.env.TEST_DATABASE_URL;
const describeDb = databaseUrl ? describe : describe.skip;

describeDb("claiming an action", () => {
  const meetingId = "claim-test-meeting";
  let claim: typeof import("./claim");
  let client: typeof import("../../platform/db/client");
  let schema: typeof import("../../platform/db/schema");
  let orm: typeof import("drizzle-orm");
  let actionId: number;

  beforeAll(async () => {
    process.env.DATABASE_URL = databaseUrl;
    claim = await import("./claim");
    client = await import("../../platform/db/client");
    schema = await import("../../platform/db/schema");
    orm = await import("drizzle-orm");
  });

  beforeEach(async () => {
    await client.db.delete(schema.meetings).where(orm.eq(schema.meetings.id, meetingId));
    await client.db.insert(schema.meetings).values({ id: meetingId });
    const [row] = await client.db
      .insert(schema.agentActions)
      .values({
        meetingId,
        kind: "slack_message",
        title: "Post recap",
        payload: { text: "recap" },
        actionHash: "claim-test-hash",
      })
      .returning();
    actionId = row.id;
  });

  afterAll(async () => {
    await client.db.delete(schema.meetings).where(orm.eq(schema.meetings.id, meetingId));
  });

  it("lets only one of many simultaneous approvals through", async () => {
    const claims = await Promise.all(
      Array.from({ length: 10 }, () => claim.moveOpenAction(actionId, "executing"))
    );
    expect(claims.filter(Boolean)).toHaveLength(1);
  });

  it("does not reject an action that is already being sent", async () => {
    await claim.moveOpenAction(actionId, "executing");
    expect(await claim.moveOpenAction(actionId, "rejected")).toBeNull();
  });

  it("makes an interrupted action retryable with a warning", async () => {
    await claim.moveOpenAction(actionId, "executing");
    expect(await claim.failInterruptedActions()).toBe(1);
    const retried = await claim.moveOpenAction(actionId, "executing");
    expect(retried?.result).toEqual({ error: expect.stringContaining("Check whether it arrived") });
  });
});
