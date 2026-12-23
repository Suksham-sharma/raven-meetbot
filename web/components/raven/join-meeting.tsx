"use client";

import * as React from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { AllowanceReached, useAllowance } from "@/components/raven/allowance";
import { ApiError, type ReplyMode } from "@/lib/api";
import { cn } from "@/lib/cn";
import { useBotStatus, useJoinMeet } from "@/lib/queries";

const REPLY_OPTIONS: { value: ReplyMode; label: string }[] = [
  { value: "off", label: "Stay quiet" },
  { value: "voice", label: "Answer out loud" },
  { value: "chat", label: "Answer in chat" },
];

export function JoinMeetingDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [url, setUrl] = React.useState("");
  const [replies, setReplies] = React.useState<ReplyMode>("off");
  const [liveNotes, setLiveNotes] = React.useState(false);
  const [err, setErr] = React.useState("");
  const [jobId, setJobId] = React.useState<string | null>(null);
  const [reached, setReached] = React.useState(false);
  const join = useJoinMeet();
  const status = useBotStatus(jobId ?? "", Boolean(jobId));
  const allowance = useAllowance();
  const blocked = reached || Boolean(allowance?.exhausted);

  function reset() {
    setUrl("");
    setReplies("off");
    setLiveNotes(false);
    setErr("");
    setJobId(null);
    setReached(false);
  }

  function close() {
    onOpenChange(false);
    setTimeout(reset, 200);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!url.trim()) {
      setErr("Paste a Google Meet link");
      return;
    }
    try {
      const res = await join.mutateAsync({ url: url.trim(), replies, liveNotes });
      setJobId(res.jobId);
    } catch (ex) {
      if (ex instanceof ApiError && ex.reason === "quota_exhausted") {
        setReached(true);
        return;
      }
      setErr(ex instanceof Error ? ex.message : String(ex));
    }
  }

  const last = status.data?.timeline?.at(-1);
  const latest = last?.state;
  const failed = latest === "error" || latest === "kicked" || latest === "timeout";

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      title="Join a meeting"
      description={
        jobId || blocked
          ? undefined
          : "Raven joins as a visible participant. Everyone in the call can see it."
      }
    >
      {blocked && !jobId ? (
        <AllowanceReached limit={allowance?.limit ?? 0} onDone={close} />
      ) : !jobId ? (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            label="Meet link"
            placeholder="https://meet.google.com/abc-defg-hij"
            error={err || undefined}
            autoFocus
          />
          <fieldset>
            <legend className="text-[13.5px] font-medium text-ink-1">
              When someone says &ldquo;Hey Raven&rdquo;
            </legend>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
              {REPLY_OPTIONS.map((option) => (
                <label key={option.value} className="flex cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    name="replies"
                    value={option.value}
                    checked={replies === option.value}
                    onChange={() => setReplies(option.value)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-[17px] shrink-0 place-items-center rounded-full border bg-paper",
                      "peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent",
                      replies === option.value ? "border-accent" : "border-ink-3",
                    )}
                  >
                    {replies === option.value && (
                      <span className="size-[7px] rounded-full bg-accent" />
                    )}
                  </span>
                  <span className="text-[14px] text-ink-1">{option.label}</span>
                </label>
              ))}
            </div>
            {replies !== "off" && (
              <p className="mt-2 text-[13px] text-ink-3">
                Anyone in the call can ask about your past meetings.
              </p>
            )}
          </fieldset>
          <label className="flex cursor-pointer items-start gap-2.5">
            <Checkbox checked={liveNotes} onCheckedChange={setLiveNotes} className="mt-0.5" />
            <span>
              <span className="block text-[14px] text-ink-1">Post notes in the Meet chat</span>
              <span className="mt-0.5 block text-[13px] text-ink-3">
                Decisions and to-dos as they happen, and a summary at the end.
              </span>
            </span>
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={close}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={join.isPending}
            >
              Dispatch bot
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-4">
          <div>
            <p className="text-[14.5px] text-ink-1">
              {failed ? "Raven couldn't join this call." : "Raven is on its way in."}
            </p>
            <p className="mt-1 text-[13px] text-ink-3">
              {failed
                ? (last?.reason ?? "Try sending it again.")
                : `${status.data?.status ?? "queued"}${latest ? ` · ${latest}` : ""}`}
            </p>
          </div>

          {status.data?.timeline && status.data.timeline.length > 0 && (
            <ol className="flex flex-col gap-1.5 border-l border-rule-lo pl-3.5">
              {status.data.timeline.slice(-4).map((t) => (
                <li
                  key={t.timestamp}
                  className="flex items-baseline justify-between gap-3 text-[13px]"
                >
                  <span className="text-ink-2">{t.state}</span>
                  <span className="font-mono text-[11px] tabular-nums text-ink-3">
                    {new Date(t.timestamp).toLocaleTimeString()}
                  </span>
                </li>
              ))}
            </ol>
          )}

          {status.error && (
            <p className="text-[13px] text-live">
              {(status.error as Error).message}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={reset}>
              Join another
            </Button>
            <Button variant="primary" size="sm" onClick={close}>
              Done
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
