import { Request, Response } from "express";
import { BadRequestError, UnauthorizedError } from "../../platform/utils/AppError";
import { asyncHandler } from "../../platform/utils/asyncHandler";
import { meetQueue } from "../../platform/queues";
import { assertMeetingQuota } from "../../domain/auth/quota";

export const joinMeet = asyncHandler(async (req: Request, res: Response) => {
  const ownerId = req.userId;
  if (!ownerId) throw new UnauthorizedError();

  const { url, botName, maxDurationMinutes, title } = req.body;
  if (!url) throw new BadRequestError("Meeting URL is required");
  if (title != null && typeof title !== "string") throw new BadRequestError("title must be a string");
  if (title?.length > 200) throw new BadRequestError("title too long");
  await assertMeetingQuota(ownerId);

  const job = await meetQueue.add("join-meet", {
    url,
    botName: botName || "Shadow NoteTaker",
    maxDurationMinutes: maxDurationMinutes || null,
    ownerId,
    title: title?.trim() || null,
    scheduledStartMs: null,
    calendarScheduleId: null,
  });

  res.status(200).json({
    message: "Bot dispatched to join meeting",
    jobId: job.id,
  });
});
