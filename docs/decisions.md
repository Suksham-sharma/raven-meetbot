# Architecture decisions

Durable reasoning behind how Raven is built. Salvaged from the v2 implementation
plan (`PLAN.md`, retired 2026-08-17) plus decisions taken since. This records
*why*, not *what is done* — `FUTURE_PLAN.md` holds current state.

---

## The retrieval problem

Scale is not the hard part. Hundreds of meetings is roughly 45–90k chunks, which
is trivial for pgvector. The hard part is that "ask across my meetings" is four
different query types, and no single technique serves all four:

| Query type | Example | Machinery |
|---|---|---|
| Local lookup | "what did Sarah say about rate limits?" | hybrid vector search |
| Structured / aggregative | "all my open action items", "every pricing decision" | typed SQL records |
| Synthesis / deep | "how did our auth approach evolve?" | scoped long-context over identified meetings |
| Global / thematic | "themes across all-hands?" | graph aggregation — deferred |

**Structured extraction is the spine, hybrid vector search is the safety net,
scoped long-context is the synthesizer — orchestrated by a small agentic loop.**

---

## D1 — Ingest runs in the api-server codebase

Ingest is a BullMQ worker *process* that reuses the api-server codebase and
shares the Drizzle schema and DB client. It is not a standalone service.

A standalone memory-worker service was explicitly rejected: it would need the
full schema and domain layer, producing two services that both own ingest.

Still holds. See D6 for where the boundary actually falls.

## D2 — OpenAI for generation and embeddings, behind an interface

One AI provider for generation and embeddings (OpenAI, `text-embedding-3-small`),
plus Deepgram for transcription. Both sit behind a swappable `LLMProvider`
interface so the eval can still compare alternatives.

bge-m3 was dropped as the default because it reintroduces a second AI stack for
no measured gain.

## D3 — Four agent tools

`search_structured`, `search_transcript`, `fetch_meeting` (light/full), and
`list_meetings` (date/participant/title browse). Every result carries timestamps
and meeting date so the loop can reason about recency and superseded decisions.

No `decompose` tool — the loop handles multi-step itself.

## D4 — Eval is Ragas plus labelled retrieval metrics

Ragas (Python, dev/CI only) for generation-side metrics: faithfulness, context
precision/recall, answer relevancy. Retrieval metrics (recall@k, MRR, nDCG)
computed from labelled ids. Unit tests for the deterministic pieces.

## D5 — Minimal universal extraction spine

The product serves many meeting types (sales, intro, standup, interview), so
extraction stays a minimal universal spine: `meeting_type` as a soft label, plus
`decisions`, `action_items`, `chapters`, `summary`.

Type-specific intelligence (sales budget and objections, intro asks) is answered
at query time by the agent and retrieval — never baked into per-type tables or
enums. A `key_points`/`kind`-enum approach was rejected as brittle complexity
that grows with every new meeting type.

## D6 — Media processing is a separate service (2026-08-17)

Transcode and diarize are split out of api-server into `media-worker`.

This does not contradict D1. D1 rejected a standalone service for the *memory*
worker, which is deep in the schema — it writes five tables transactionally. The
media workers are the opposite: between them they touch the database with five
`UPDATE meetings` statements against one table, and their real dependency is
ffmpeg.

The forcing issue was concrete. Both workers shell out to ffmpeg, and no image in
the repo installed it, so they only ever ran on a developer laptop where ffmpeg
happened to be on PATH. They need a different base image than a slim API.

`media-worker` talks to Postgres with raw `pg` rather than importing Drizzle and
the schema. Five write statements is the entire contract, and holding it at raw
SQL means the service has no schema to reach for and cannot quietly accrue domain
logic. The cost — column names as string literals, so a rename fails at runtime
rather than compile time — is accepted at this size and covered by an integration
test.

`memory` and `agent` workers stay in api-server per D1.

---

## D7 — Speaker names come from tile lifetimes, not DOM order (2026-09-02)

The 2026-09-02 meeting named Ankur's 64 utterances "Suksham (Presentation)".
Two defects stacked up.

The bot's online bind vote counted every tile that toggled a CSS class in the
previous 3 seconds and demanded a 2x lead. Meet animates the speaking indicator
at roughly 100ms cadence for the whole burst, so in ordinary turn-taking the
previous speaker's tile is still inside the window when the next one starts.
Only the first speaker of a meeting, who talks into a silent room, ever bound.
Every recording on disk has exactly one bind, including two with two audio
sources. The vote is now exclusive: it counts only when exactly one tile is
churning inside a 1 second window. The 3-vote, 2x-lead rule stays, and it now
means something. The self-calibrating ring detector is gone: it ORed over every
learned class, the silence class `gjg47c` is present on every tile, so the
"ring" lit every tile at once and nothing consumed it. In its place the bot logs
a `churn` event whenever the set of churning tiles changes, so the next bind
failure can be diagnosed from the artifact instead of guessed at.

The media-worker's elimination handed unbound diarized labels the leftover
participant names in tile insertion order, and the participant roster included
the screen-share tile. The presentation tile came before Ankur's in the DOM, so
it won. The parser now keeps a lifetime per tile (`tile` to `tile-`), marks
presentation tiles, and elimination picks the unbound human tile whose lifetime
overlaps the label's utterances the most. The presentation tile lived 21 seconds;
Ankur's lived the whole meeting. Re-run on the same artifact, Speaker 1 resolves
to Ankur Singh, 65 utterances, and the keyterms passed to Deepgram drop the
presentation name.

Binding also runs offline now, in `churnBind.ts`. The bot logs `csrc` plus
`churn`, and the media-worker lays both on a 250ms grid and fills a 2x2 table
per source and tile: hot and churning, hot and quiet, cold and churning, cold
and quiet. The score is the phi coefficient of that table, which is what
separates "this tile animates when this source is loud" from "this tile
animates all the time". A source binds when the leading tile scores at least
0.4, leads the runner-up by 0.15, and has at least 5 seconds of hot ticks. Each
tile goes to at most one source. An offline bind overrides the bot's online one,
which stays as the fallback for artifacts recorded before churn logging. The
thresholds were chosen against synthetic conversations, including a 2 second
indicator lag and a tile that churns for the whole meeting; no real artifact
with `churn` events existed when this was written, so the first such recording
should be checked against the logged phi values.

---

## D8 — "Hey Raven" is answered through the orchestrator (2026-12-23)

The bot listens for the wake phrase in the live Deepgram transcript, asks, and
speaks the reply through its own microphone track. It is off unless the person
sending the bot turns it on for that call, because anyone in the call can then
ask about that person's past meetings.

The bot container holds no API token and no owner id. It prints the question;
the orchestrator adds the owner from the job, waits on the `in-call-ask` queue,
and writes the reply into the container with a Docker exec. The `agent` worker
process answers, so that worker must be running.

- In-call answers are read-only. A request to add or send something is declined
  aloud and still reaches the notes through the transcript.
- An answer with no citation, and no basis in the live call, is not spoken.
- Only speech from before the wake phrase goes in as live context. Including the
  question itself made the model treat it as a topic of this call and refuse.
- Raven's own voice is not in the recording, so the transcript holds the
  question without the answer.
- The bot searches before the model runs and hands it the results. Letting the
  model choose its own searches took 5 to 8 seconds an answer; this takes 2 to 3.
- Speech goes to Deepgram as raw PCM. The same audio in a WebM container came
  back up to 2.4 seconds late.
- Raven stops talking when the incoming audio gets loud, measured on the PCM
  itself. Meet's own speaking indicator lagged by about 3 seconds.
- With notes on, the bot asks for new decisions and to-dos every 15 seconds and
  posts them in the Meet chat, where everyone in the call can see them.

## Failure modes

| Failure | Covered by |
|---|---|
| Citation clock skew — Deepgram transcript `t=0` ≠ recording `t=0` | Per-meeting `recording_offset_s`, verified and set at ingest |
| Extraction hallucination (evidence quote absent from transcript) | Quote-guard drops it, with a unit test |
| Empty retrieval / unknown answer | Cite-or-refuse guard, plus an eval case for "not in my meetings" |
| Agentic loop non-termination | Bounded iterations and token budget |
| Ingest job crash | BullMQ retry and idempotent upsert; no resumability, by design |
| Embedding model or dimension drift | `reindex` from R2; eval catches quality regression |

Clock skew was the critical gap in the original plan — a silent wrong-clip
failure with no test. It is now corrected per-meeting rather than assumed away.

---

## Deliberately not built

- **mem0 / supermemory as the engine** — fact-memory for chat agents; a poor fit
  for time-linked cited meeting decisions.
- **Custom-trained sequence models** — a category error. "Memory" here is
  storage and retrieval (DB + embeddings + LLM), not neural sequence memory.
- **Resumable ingest / state machine** — re-run on failure; no search impact at
  this scale.
- **Per-row version tracking with selective backfill** — replaced by an
  idempotent `reindex` from R2.
- **Full tracing infrastructure (Langfuse/OTel)** — lightweight logging of
  retrieved chunks and answers during the eval loop is enough for now.
- **GraphRAG / knowledge graph** — only wins on global-theme questions. Revisit
  LazyGraphRAG if that becomes core.
- **Per-type extraction tables and `kind` enums** — see D5.
- **Dedicated vector DB, sharding, streaming ingest, local Whisper** — pgvector
  and Deepgram are correct at this size.
