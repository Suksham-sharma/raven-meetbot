const NOT_A_NAME = new Set([
  "devices",
  "names",
  "shadow note",
  "backgrounds and effects",
  "enter full screen",
  "open in new window",
  "remove this tile",
  "show in a tile",
  "zoom in",
  "pin",
  "unpin",
  "mute",
  "you",
]);
const PRESENTATION = /\((presentation|présentation|präsentation|presentación)\)\s*$/i;

interface Sample {
  t: number;
  id: number;
  lvl: number;
}

interface TrackerEvent {
  type: string;
  t: number;
  id?: number;
  pid?: string;
  names?: string[];
  entries?: { id: number; lvl: number }[];
}

export class LiveSpeakers {
  private samples: Sample[] = [];
  private bound = new Map<number, string>();
  private tiles = new Map<string, string>();
  private loudest = new Map<string, number>();

  constructor(private readonly ownNames: string[]) {}

  handle(line: string): void {
    const event = JSON.parse(line) as TrackerEvent;
    if (event.type === "tile" && event.pid) {
      const name = this.personIn(event.names);
      if (name) this.tiles.set(event.pid, name);
    } else if (event.type === "tile-" && event.pid) {
      this.tiles.delete(event.pid);
    } else if (event.type === "bind" && event.id !== undefined) {
      const name = this.personIn(event.names);
      if (name) this.bound.set(event.id, name);
    } else if (event.type === "csrc") {
      for (const { id, lvl } of event.entries ?? []) this.samples.push({ t: event.t, id, lvl });
    }
  }

  nameBetween(startMs: number, endMs: number): string | null {
    const id = this.loudestBetween(startMs, endMs);
    const bound = id === null ? undefined : this.bound.get(id);
    if (bound) return bound;
    const others = new Set(this.tiles.values());
    return others.size === 1 ? [...others][0] : null;
  }

  private loudestBetween(startMs: number, endMs: number): number | null {
    const key = `${startMs}-${endMs}`;
    const known = this.loudest.get(key);
    if (known !== undefined) return known;
    const totals = new Map<number, number>();
    for (const { t, id, lvl } of this.samples) {
      if (t >= startMs && t <= endMs) totals.set(id, (totals.get(id) ?? 0) + lvl);
    }
    const [top] = [...totals].sort((a, b) => b[1] - a[1]);
    if (!top) return null;
    this.loudest.set(key, top[0]);
    return top[0];
  }

  private personIn(names: string[] = []): string | null {
    const own = this.ownNames.map((n) => n.toLowerCase());
    return (
      names.find((raw) => {
        const name = raw.trim().toLowerCase();
        return (
          name &&
          !NOT_A_NAME.has(name) &&
          !own.includes(name) &&
          !name.startsWith("more options for ") &&
          !PRESENTATION.test(name)
        );
      }) ?? null
    );
  }
}
