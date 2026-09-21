// R2 rejects CompleteMultipartUpload with InvalidPart unless every non-trailing
// part is exactly the same length, which S3 does not require. Parts are cut to
// an exact size rather than "whatever had accumulated when we crossed it".
export class PartBuffer {
  private chunks: Buffer[] = [];
  private bytes = 0;

  constructor(private readonly partSize: number) {}

  get size(): number {
    return this.bytes;
  }

  push(data: Buffer): void {
    this.chunks.push(data);
    this.bytes += data.length;
  }

  hasFullPart(): boolean {
    return this.bytes >= this.partSize;
  }

  takePart(): Buffer {
    return this.take(this.partSize);
  }

  takeRemainder(): Buffer {
    return this.take(this.bytes);
  }

  private take(size: number): Buffer {
    const merged = Buffer.concat(this.chunks, this.bytes);
    const part = merged.subarray(0, size);
    const rest = merged.subarray(size);
    this.chunks = rest.length ? [rest] : [];
    this.bytes = rest.length;
    return part;
  }
}
