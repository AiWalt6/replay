# Private local REPLAY rehearsal

For a plain-language walkthrough of Whisper, Qwen, Q approvals and FFmpeg, see
[Where the AI fits in the local clip workflow](./LOCAL-CLIP-WORKFLOW.md).

This checkout was extracted from the supplied source ZIP on December 2, 2026.
It is not a clone: upstream history, PR #64 and the three full strategic documents
were unavailable. No claim is made that their numbered UB requirements have been
fully mapped or implemented. The screenshot and pasted requirements guide this increment.

## Run

Requirements: Node >=22.13, Python 3.12+, FFmpeg/FFprobe with x264, AAC and the
`subtitles` filter (libass). On this Mac `brew install ffmpeg-full` supplies them;
the launcher detects its Homebrew prefix without changing your shell configuration.

```sh
npm run install:ci
npm run local:fixtures
```

Open <http://127.0.0.1:5173/signin-with-chatgpt?return_to=/app/studio>.
This is the existing loopback-only **simulated** sign-in, not production authentication.
Do not use production accounts, credentials or sensitive media in this mode.
Keep the terminal running. Ctrl+C stops the web server, fixture service and worker.
Port 5173 is fixed and exclusive; the fixture HTTP service binds 127.0.0.1:8789.

The launcher:

1. Refuses production mode and existing standard `.env`/`.dev.vars` files, rather
   than accidentally loading live integrations. Starts children with a minimal environment.
2. Checks Python/FFmpeg prerequisites. Generates a random worker credential in
   memory; it never sends that credential to browser code or saves it in source.
3. Applies the existing 50 migrations with Wrangler's local migration ledger to
   local D1. Restarts apply only pending migrations. R2 is also local.
4. Starts the existing Vite/Vinext app on loopback, the synthetic contract services,
   and the existing Python FFmpeg worker after checking app readiness.

No cloud provisioning, GitHub push, billing setup or streaming destinations are
configured. This is configuration isolation, **not an OS/network sandbox**. The
unchanged application still contains integration setup screens and public links;
do not configure them if you want to remain entirely local.

## Click-through vertical slice

1. Expand **LOCAL FIXTURE MODE - Q private rehearsal** in Studio.
2. Select **Prepare 45-minute podcast fixture**. This is a fixed fixture, not a
   natural-language interpretation or model-generated production plan.
3. Review Show Contract v1; approve or reject the exact action. Approval uses the
   existing Q runtime, policy engine, typed tool registry and approval store.
4. Approval stages three scenes and enables dual format. It preserves the
   current scene, existing media, branding and controls. It does not take to
   program, invite guests, access devices, start recording or publish.
   Editing the production after proposing a plan invalidates client application
   of that plan. Save the production explicitly to retain the staged draft.
5. Use existing device controls/preflight. For a hardware-free pipeline test,
   keep the title scene, then select **15-second rehearsal**. This records real
   browser canvas/audio-stream output, even without camera/microphone permission.
6. Wait for recording to stop. Save one format to the private library using the
   recording controls. This uploads only to the local R2 emulator.
7. Refresh private recordings in the Q panel, choose the saved video, propose
   fixture analysis, and approve. The normal owner-scoped durable media queue
   and FFmpeg worker now extract audio and measure the source.
8. The loopback speech fixture returns visibly marked **synthetic text**, not
   recognized words. The ranking fixture returns visibly marked timecoded
   candidates, not an assessment of your content. At least ten seconds of audio
   supports five fixture segments; shorter media produces fewer. These fixtures
   must never be used to claim model quality.
9. Follow **Review, edit and export private clip drafts**. The existing editor
   supports previewing/editing ranges and titles, saved revisions, portrait or
   landscape, subtitle burn-in, idempotent clip render jobs and social metadata.
   Choose **Render selected clips**, then inspect Background processing. Open the
   resulting clip in the library and download it. No social publishing occurs.
10. Inspect the Q audit JSON link. `chainError: null` means the retained chain
    verifies. The local report uses FFprobe source duration and saved candidate
    counts. It reports zero model calls/tokens and no collected audience metrics.

The intended 45 minutes is a rundown plan, **not** a fabricated recording metric.
A 15-second test is not a 45-minute media or 72-hour playout acceptance test.

## State and recovery

| State | Location / behavior |
|---|---|
| Browser recordings, scenes, recovery drafts | Existing browser IndexedDB stores; use Save production and download important takes |
| Local D1/R2 and migration ledger | Ignored `.wrangler/state/` |
| Local Q hash-chained audit | Ignored `.qa/local/q-audit.jsonl` |
| Approval/session state | Existing in-memory Q stores; lost on dev-server restart |
| Queue states | Existing D1 `media_jobs`: queued, running, completed, failed, cancelled |
| Worker failure | Existing leases, bounded retries, cancellation and explicit errors |
| Dev-only feature gate | Launcher sets `REPLAY_LOCAL_REHEARSAL=1`; Vite replaces `__REPLAY_LOCAL_REHEARSAL__` with false in builds |

Audit records describe approval and draft/queue execution, **not independently
verified application of browser edits**. A stale browser cannot apply a draft;
an approval may still appear executed because its tool returned an inert draft.
Media job and export results are tracked by the existing queue, not a new
cross-system hash chain. Full durable production orchestration remains future work.

Avoid clearing browser data or local state while a recording/worker is active.
To roll back this increment, stop the launcher and use `npm run dev`: the added
panel, fixtures, token binding and local Q API are disabled. Original Studio
controls remain available without Q. No new database migration was introduced.
For a clean local reset, stop all local services and back up recordings first;
do not delete application data merely to restart.

## Local API and tool registry

Only when the local launcher is enabled:

- `GET /__local/rehearsal`: simulated authenticated local actor; fixture label,
  retained audit entries and chain verification result.
- `POST /__local/rehearsal`: same-origin JSON, <=8 KB, strict input schema.
  - `{action:"plan",productionId:"<uuid>",name:"<1-80 characters>"}`
  - `{action:"analyze",mediaId:"<owned recording id>"}`
  - `{action:"decide",id:"<approval id>",approve:true|false}`
- `studio_prepare_rehearsal`: validates strict Show Contract v1 and returns an
  inert draft only; always requires approval.
- `studio_analyze_rehearsal`: requires approval and delegates to the existing
  `/api/media-jobs` API. Owner/resource checks happen there immediately before
  enqueue. Session/source-derived idempotency keys protect an ambiguous enqueue.

These are **development-only registered capabilities**, not deployed MCP tools.
Production Q's existing gateway, roles, tools, approval UI and APIs are unchanged.
The portable v1 schema is exported by `lib/show-contract.ts`; this first version
only supports private podcast staging, not general professional broadcast contracts.

## Verification commands

```sh
# macOS: ffmpeg-full is keg-only; other systems use their normal libass-enabled FFmpeg
export PATH="$(brew --prefix ffmpeg-full)/bin:$PATH"
npm run test:local
# With npm run local:fixtures still running in a separate terminal:
npm run test:local-e2e
npx tsc --noEmit
npm run build

# Existing independent Q tests; restore its own locked dependencies first if missing
npm --prefix services/replay-agent ci --no-audit --no-fund
npm --prefix services/replay-agent test
```

The focused local suite tests actual SQLite/R2 behavior, real Python/FFmpeg
outputs, caption pixels, audio, dimensions, time ranges, queue leasing, duplicate
execution, cancellation, ownership, approval enforcement, contract preservation,
synthetic service bounds and tamper detection. It does not certify external
integrations, trained model quality, production identity, scaling or broadcast SLAs.

The repeatable E2E command uses the running local app, real HTTP endpoints, local
D1/R2 and the running Python worker. It generates an explicit 12-second test
pattern, exercises approvals, uploads, analysis, review revisions, duplicate
exports and a real captioned portrait output. It writes ignored
`.qa/local/e2e-report.json` and `.qa/local/e2e-portrait.mp4`. The script approves
its own synthetic test actions; this is not evidence that a human reviewed them.

Verified locally: the six focused test files pass, TypeScript and focused ESLint
pass, and the production build succeeds. The HTTP E2E run completed with five
synthetic candidates and a downloaded 720x1280 H.264/AAC captioned clip; FFprobe
verified its duration, dimensions and audio. A regression test covers browser
WebM recordings without container duration metadata.
The browser click-through also completed: a 14.93-second Studio recording was
uploaded, explicitly approved for fixture analysis, reviewed as five synthetic
candidates, and exported through the existing clip editor. Its clip job completed
successfully. The local-only panel leaves recovery notifications in normal flow
so they cannot intercept its approval controls.

## How to request and rank clips

### Real English speech and ranking (local, no API key)

Stop the fixture launcher before running `npm run local:models`. This mode uses
the same Studio, local library, approvals and FFmpeg worker. It needs `whisper-cli`
and `llama-server` on PATH (Homebrew: whisper-cpp and llama.cpp), plus the two
weights below in `.qa/local/models/`. This Mac already has both. For another
machine download these exact files and check SHA-256 before use:

| Save as | Pinned upstream file | SHA-256 |
|---|---|---|
| `whisper.bin` | [Whisper base.en](https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-base.en.bin) | `a03779c86df3323075f5e796cb2ce5029f00ec8869eee3fdfb897afe36c6d002` |
| `qwen.gguf` | [Qwen2.5-1.5B-Instruct Q4_K_M](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/91cad51170dc346986eccefdc2dd33a9da36ead9/qwen2.5-1.5b-instruct-q4_k_m.gguf) | `6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e` |

1. In Studio enable the microphone yourself and record 30–90 seconds in English,
   or upload a non-sensitive narrated video. Save the recording to the local library.
2. Expand **LOCAL MODEL MODE - Q private rehearsal**, refresh recordings, select
   the source, **Propose local model analysis**, then **Approve exact action**.
   Whisper recognizes words unless the recording already has saved subtitles.
   Qwen selects and scores moments; times come from the transcript cues, not
   made-up model timestamps. An empty list is a valid model result.
3. Open the review and preview each candidate. Check the hook, whether the
   clip makes sense by itself, the captions and where it ends. Edit the title
   and times, deselect weak clips, choose portrait/landscape, then render.
   **Background processing** shows the export; the MP4 stays in the local library.
4. On macOS `npm run test:local-e2e -- --open-models` (with the FFmpeg PATH above)
   synthesizes an original spoken greenhouse report with `say` rather than using
   your devices. It tests recognized keywords, descending scores, valid cuts,
   revision conflicts and the actual portrait export. Results are saved to
   `.qa/local/model-report.json` and `.qa/local/model-portrait.mp4`. Its automatic
   selection is a pipeline check, not a human quality rating.

The model adapter and inference engine listen only on loopback (8090 and 8791);
the speech bridge is on 8789. Old fixture reviews do not become genuine predictions
when switching modes. Start with short clips; the speech bridge caps WAV input at
32 MiB. No free-form Q chat, cloud publishing or long-broadcast certification is
implied. Restart with `npm run local:fixtures` to use the deterministic fixtures.

### Fixture-only mode

The current local Q panel is a fixed, approval-gated rehearsal, **not free-form
LLM chat**. Use **Propose fixture analysis**, approve, then follow **Review, edit
and export private clip drafts**. The existing clip screen also exposes
**Automatic highlights → Find highlights**. Its scores and explanations remain
synthetic while this launcher is running.

With real transcription and model endpoints configured separately, that existing
workflow sends timed transcript chunks and measured audiovisual signals to the
model. It validates time ranges and scores, sorts by editorial confidence,
deduplicates overlapping candidates and retains up to 20 suggestions. Scores
are not predicted audience views. Review ranges, select clips and render exports;
the model does not cut or publish media itself. Custom conversational requests
such as “find five 30-second moments and explain the ranking” are not yet wired
to this local panel.

The initial existing Q suite on this Mac had one pre-existing sandbox-test
failure: macOS adds `__CF_USER_TEXT_ENCODING` to a child environment that its
Linux-oriented assertion expected to contain no such variable. PostgreSQL tests
are skipped without the separately configured PostgreSQL test database.
The local demo does not enable any code-execution sandbox.

## Real-service activation later

The fixture launcher intentionally does not load real provider configuration.
Use a separate development setup and the existing service READMEs when credentials
are available. See [local-environment.example](./local-environment.example) for names
only; never put secrets in frontend variables. Preserve the current HTTPS-only
model adapters. No Azure service or cloud migration is needed for this local slice.
