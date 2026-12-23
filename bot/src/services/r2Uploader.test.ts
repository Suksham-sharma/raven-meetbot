import { beforeEach, describe, expect, it, vi } from "vitest";

const { sent } = vi.hoisted(() => ({ sent: [] as { name: string; input: any }[] }));

vi.mock("@aws-sdk/client-s3", () => {
  const command = (name: string) =>
    class {
      name = name;
      constructor(public input: unknown) {}
    };
  return {
    S3Client: class {
      async send(cmd: { name: string; input: unknown }) {
        sent.push({ name: cmd.name, input: cmd.input });
        return cmd.name === "create" ? { UploadId: "upload-1" } : { ETag: "etag" };
      }
    },
    CreateMultipartUploadCommand: command("create"),
    UploadPartCommand: command("part"),
    CompleteMultipartUploadCommand: command("complete"),
    AbortMultipartUploadCommand: command("abort"),
  };
});

import R2Uploader from "./r2Uploader";

const names = () => sent.map((s) => s.name);

describe("R2Uploader.complete", () => {
  beforeEach(() => {
    sent.length = 0;
  });

  it("uploads a chunk that was queued right before complete", async () => {
    const uploader = new R2Uploader("meeting.speakers.jsonl");
    await uploader.init();
    void uploader.addChunk(Buffer.from("line\n"));

    await expect(uploader.complete()).resolves.toBe("meeting.speakers.jsonl");

    expect(names()).toEqual(["create", "part", "complete"]);
    expect(sent[1].input.Body.toString()).toBe("line\n");
  });

  it("rejects instead of reporting a key when nothing was written", async () => {
    const uploader = new R2Uploader("empty.jsonl");
    await uploader.init();

    await expect(uploader.complete()).rejects.toThrow("Nothing was uploaded");

    expect(names()).toEqual(["create", "abort"]);
  });
});
