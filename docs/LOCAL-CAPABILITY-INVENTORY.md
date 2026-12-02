# Local capability inventory and first-increment traceability

Evidence: supplied source ZIP, current source paths and local checks on December
2, 2026. Historical deployment claims in existing READMEs are not live service
verification. No live production endpoint, account or cloud resource was changed.

## Architecture

```mermaid
flowchart TD
  User[Simulated local account] --> Studio[Existing Studio and manual controls]
  Studio --> Draft[Local fixture Show Contract proposal]
  Draft --> Q[Existing Q policy / typed tools / approvals]
  Q --> Compiler[Strict deterministic compiler]
  Compiler --> Scenes[Append off-air scenes; preserve program]
  Studio --> Capture[Existing browser recording and recoverable chunks]
  Capture --> Store[Local D1 / R2]
  Q --> Jobs[Existing owner-scoped media job API]
  Store --> Jobs
  Jobs --> FFmpeg[Existing Python / FFmpeg worker]
  FFmpeg --> Speech[Loopback synthetic speech fixture]
  Speech --> Ranking[Loopback synthetic ranking fixture]
  Ranking --> Review[Existing timecoded highlight review]
  Review --> Export[Approved editable clip export / real FFmpeg]
  Q --> Audit[Existing hash-chained audit mechanism]
```

Inference is outside capture/encoding. Studio can record without Q, model
configuration or the local rehearsal panel. This increment has no outbound
provider or cloud credentials and no publishing tool.

## Repository inventory

| Capability | Implementation path | Source status / local evidence | Dependencies / next work |
|---|---|---|---|
| App shell / Studio | `components/Workspace.tsx`, `SceneDesk.tsx`, `Studio.tsx`, `app/[[...slug]]/page.tsx` | Existing Vinext/React implementation; baseline build and types pass | Preserve current high-density design, not a rebuild |
| Capture / scenes / dual format / mixing | `lib/production.ts`, `scene-render.ts`, `dual-recording.ts`, `studio-audio.ts` | Existing browser/runtime paths; rehearsal regression tests | Device permissions and real hardware tests remain user-side |
| Recording persistence | `recording-vault.ts`, `resumable-upload.ts`, `/api/media-uploads` | Existing recoverable chunks and private uploads | Browser eviction/retention still requires operator care |
| Identity / tenant boundaries | `app/chatgpt-auth.ts`, `scripts/vite/sites-vite-plugin.ts`, team/enterprise APIs | Existing production header contract; explicit local simulated identity; storage tests enforce owner boundaries | Production sign-in and multi-tenant live deployment unverified |
| SQL / object storage | `db/schema.ts`, `drizzle/0000` through `0049`, `.openai/hosting.json` | Existing 50 migrations; local D1/R2 | No new migration; no production DB access |
| Q control plane | `services/replay-agent/src/{agent,policy,approvals,registry,audit}.ts` | Existing policy, typed capabilities, approvals and audit reused | Production gateway identity and deployment remain separate |
| Q local fixture adapter | `scripts/local/control-plane.ts`, `rehearsal-plugin.ts` | Added dev-only adapter; real approval/runtime execution, no model inference | Single simulated actor; in-memory sessions/approvals |
| Portable private podcast draft | `lib/show-contract.ts`, `components/LocalRehearsal.tsx` | Added strict v1 subset, consent labels, off-air compiler | Not a universal show compiler, not free-form intent understanding |
| Model gateway / routing | `lib/replay-intelligence.ts`, `services/replay-agent/src/model/`, `services/replay-model/` | Existing adapters/contracts, tested controlled responses | No real evaluated endpoint or five-rung task registry configured locally |
| Media jobs / transcription | `lib/media-jobs.ts`, `/api/job-runner`, `services/media-worker/worker.py` | Existing leased durable queue and actual audio extraction | Speech is synthetic in local demo; live captions are separate browser capability |
| Highlights / editing / social packages | `/api/highlights`, `HighlightReview.tsx`, `ClipEditor.tsx`, `cue-social.ts` | Existing owner-scoped reviews, revisions, rendering and metadata | Fixture ranking only; semantic quality/tracking and social publication unverified |
| Broadcast / delivery / playout | `services/broadcast-engine/`, `services/playout-worker/`, broadcast/engine/playout APIs | Existing deterministic services, not started by local launcher | SFU/encoders/receivers and professional acceptance gates not verified |
| LiveKit / guests | `services/guest-media/`, guest-room APIs, `GuestStudio.tsx` | Existing client, gateway, reconciliation and admission paths | SFU/TURN not configured locally; no guest invitations sent |
| Operations / recovery workers | `services/operations-worker/`, `services/recovery/`, fleet APIs | Source present | No operational/infrastructure execution enabled |
| Clipz / ledger | `app/api/clipz/`, `lib/clipz-*.ts`, existing tests | Existing account/campaign/payment/ledger paths, untouched | No real financial operations or model access to ledger |
| BattleBracket / competition | Q bracket tools, `TournamentDesk.tsx`, deterministic score modules | Existing integration contracts and controlled tests | No live competition outcomes changed; live credentials unconfigured |
| Partner / MCP | `services/replay-agent/src/mcp.ts`, `app/api/network/`, `integrations/` | Existing typed/scoped surfaces | No external agent access configured in this local slice |
| Cloud / feature flags / CI | `deploy/`, `.github/`, `vite.config.ts` | Existing deployment assets retained; local gate added | No deploy or migration executed against cloud |
| Newsroom / radio / unified media graph | Existing production, transcript and media data provide foundations | Full requested product surfaces not verified/implemented by this increment | Inventory requirements and extend existing structures in later reviewed increments |

## Traceability for this increment

The numbered UB-01..UB-32 and competitive subrequirements cannot be truthfully
mapped without the contents of inaccessible PR #64. The following references the
user's pasted numbered sections, not invented UB identifiers.

| Pasted requirement | Code / reused mechanism | Regression evidence / boundary |
|---|---|---|
| 3, 17: preserve Studio and manual takeover | SceneDesk adds gated panel only; compiler preserves active scene and existing assets | `tests/local-rehearsal.mjs`; original Studio remains usable |
| 6, 11, 12: typed execution and human approval | Existing `AgentRuntime`, `PolicyEngine`, `ApprovalService` | Local tests: no execution before approval, cross-tenant refusal, duplicate refusal |
| 10: Show Contract / deterministic compiler | `showContractSchema`, `compileShowContract` | Wrong production, unknown commands, publishing request, capacity and preservation tests |
| 8 hops 5/7/8: speech, highlights, reviewed export | Existing media worker / queue / highlights APIs | `tests/highlight-worker.mjs`, `media-worker.mjs`, `storage-jobs.mjs`; speech/ranking are fixtures |
| 13: audit / traceability | Existing canonical hashing, JSONL audit and chain verification | Local tests detect tampering; no complete media-to-Q audit correlation yet |
| 18: private demonstration | `npm run local:fixtures`, dev-only UI and local services | Actual capture, queue and rendering; explicit synthetic intelligence labels |
| 19: AI unavailable / failures | Original recording controls; existing model failure and durable-queue tests | Intelligence, rehearsal, media-worker and storage-job suites |
| 14: incremental cloud work | No change to deployment assets or provider adapters | Local D1/R2 only; Azure/GCP services not invoked |

## Approval matrix and trust boundaries

| Operation | Authority in this slice |
|---|---|
| Propose fixed contract | Simulated authenticated local actor; typed request, rate-limited Q tools |
| Return an inert approved draft | Existing Q exact-argument approval, 15-minute expiry, once-only execution |
| Apply draft in browser | Separate deterministic compile; same production snapshot; recording/edit locks rechecked |
| Access camera/microphone / invite guests | Manual original Studio controls and browser consent; never Q fixture |
| Start/stop recording | Manual original Studio controls |
| Queue analysis | Explicit Q approval; original media API rechecks owner/resource/limits; idempotency key |
| Edit/export clips | Existing user-driven highlight review and normal API authorization |
| Publishing / payments / competition results / cloud changes | Not registered in this local adapter |

Threat model: transcripts and provider outputs are untrusted data; strict output
validation/time bounds and existing media-job ownership/lease checks remain
authoritative. The fixture provider has no network tool. Local API checks host,
loopback peer, injected local identity, origin, JSON schema and body size. Fixture
HTTP endpoints require a random bearer token and deny browser-origin requests.
The simulated local account is not a multi-user security boundary; any trusted
local process can use the development cookie. Do not expose ports or tunnel them.

Audit read verifies the retained chain, but does not detect deleting the entire
file without a separately stored external checkpoint. This is not a certified
tamper-proof evidence store. No raw media or credentials are written to Q audit;
production names and asset IDs may appear, so use non-sensitive test data.

Detection catalog for **future** work (not deployed): correlate repeated denied
tools, cross-tenant requests, publishing attempts, inference failures, anomalous
token/cost usage, egress violations and revoked credentials. Existing Q audit
events provide a foundation; this increment does not add a SIEM/detection engine.

## Remaining roadmap / acceptance gates

1. Obtain full strategic documents and engineering scope; map exact UB IDs.
2. Configure development-only real model and speech endpoints; measure quality,
   prompt-injection behavior, latency and cost using consented evaluation data.
3. Extend the existing durable Q stores for cross-service resumable workflows;
   bind browser application evidence, job IDs and exports into workflow history.
4. Expand the strict Show Contract subset into capability-negotiated planning,
   authorization and rehearsal, without LLMs in the real-time media pipeline.
5. Validate LiveKit/TURN guests, real devices, distribution rights, private
   receivers, process/network faults and AI-disabled continuity.
6. Only then activate enterprise/partner/Clipz/BattleBracket intelligence and
   professional broadcast pilots behind evaluated capability gates.

72-hour continuous playout, live model evaluation, real external publishing,
professional failover/latency/receiver integrity, cost-per-channel-hour, load,
regional isolation and production security certification are **not passed** by
these local tests. There is no claim of completion of the full platform vision.
