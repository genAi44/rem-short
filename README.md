# REM//SHORT — AI YouTube Shorts Generator

Turn a single topic into a finished vertical (1080×1920, 30 fps) YouTube Short —
script, storyboard, animated scenes, voice-over, music, SFX, captions and a
final H.264 MP4 — produced by a pipeline of specialized agents running inside
one Next.js app.

- **Front end:** Next.js 15 (App Router) + React 19 + Tailwind 4
- **Renderer:** Remotion 4 (`@remotion/player` for instant in-browser preview,
  `@remotion/renderer` + `@sparticuz/chromium` for server-side MP4 encodes)
- **Zero API keys required to try it** — the built-in `demo` LLM provider and
  the offline `espeak` voice engine work without any network or credentials.

## Example output

`public/samples/five-seconds-to-awesome.mp4` — a real 5.0 s result produced by
the pipeline on the `demo` provider with zero API keys (kinetic-title hook
scene, generated voice-over, H.264 1080×1920):

<video src="https://raw.githubusercontent.com/genAi44/rem-short/main/public/samples/five-seconds-to-awesome.mp4" controls width="100%"></video>

[Download the MP4 directly](https://raw.githubusercontent.com/genAi44/rem-short/main/public/samples/five-seconds-to-awesome.mp4) if the player doesn't render.

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
```

Or production:

```bash
npm run build
npm start          # binds 0.0.0.0:3000 (PORT env to override)
```

1. Open the home page, type a title (≥ 3 chars), hit **Generate**.
2. The eight agents run in the background (intake → creative direction →
   script → storyboard → scene codegen → voice → sound design → edit →
   quality control); the studio streams progress by polling.
3. Preview every scene instantly in the studio, regenerate anything you don't
   like, then click **Render MP4** and download the finished file.

The demo video lands in `data/projects/<id>/output.mp4` and is served at
`GET /api/projects/<id>/download`.

## Configuration

Everything is editable in **Settings** (`/settings`); nothing is required:

| Setting | Default | Notes |
| --- | --- | --- |
| LLM provider | `demo` (offline) | `openai` (OpenAI-compatible), `anthropic`, `gemini`, `openrouter` and **`freellmapi`** are supported via base URL + key |
| Voice provider | `espeak` (offline) | `elevenlabs`, `kokoro` (OpenAI-compatible TTS) also supported |
| Default length / mood / caption style | 45 s · auto · karaoke | per-project overrides when generating |

LLM keys are stored locally in `data/settings.json` (git-ignored) and are never
sent anywhere except the configured provider.

### FreeLLMAPI (optional, free multi-provider pool)

[FreeLLMAPI](https://github.com/tashfeenahmed/freellmapi) is a local router that
aggregates the free tiers of 80+ LLM providers behind one
**OpenAI-compatible** endpoint (`/v1`, with `/chat/completions`, `/models`,
`/messages`, streaming, tools and structured outputs). To use it:

1. Install and run it — Docker one-liner (`curl -fsSL https://freellmapi.co/install.sh | bash`),
   the Windows/macOS desktop app, or `npx freellmapi` — then open `http://localhost:3001`.
2. On the **Keys** page, add the provider free-tier keys you have and copy the
   unified `freellmapi-…` key from the header.
3. In this app's **Settings → LLM Provider → FreeLLMAPI**, paste that key.
   Leave Base URL blank (defaults to `http://localhost:3001/v1`) or point it at
   your LAN/Docker instance.
4. Pick a model: **`auto`** (default — the router ranks its 1,300+ free
   endpoints by speed/capability/reliability and fails over automatically) or
   **`fusion`** (fans the prompt out to a panel of models and synthesizes one
   answer) — or any exact catalog model id. The **Fetch live model list** link
   pulls the ids your router currently exposes from `/v1/models`.

Nothing else changes: every agent (creative direction, script, storyboard,
scene codegen, QC) uses the same OpenAI-compatible path, and the Demo/Offline
mode remains available alongside.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP port (default `3000`) |
| `REM_SHORT_BASE_URL` | Public base URL of this app (e.g. `https://shorts.example.com`). During server-side rendering, Remotion's browser fetches voice/music over HTTP from this URL. Defaults to `http://127.0.0.1:$PORT` — correct for single-process self-hosting; set it when running behind a reverse proxy or on platforms where `127.0.0.1` isn't routable from the render worker. |
| `REM_SHORT_NSS_LIB_DIR` | Colon-separated extra directories to search for `libnss3.so` / `libnspr4.so` for the bundled serverless Chrome (see below). `data/nss-libs`, `/tmp/nss-libs` and `/tmp/nss-root/lib` are also probed automatically. |

## Rendering on Linux without a system Chrome

Remotion normally downloads **Chrome Headless Shell** from `remotion.media` on
first use. When that host is blocked (CI sandboxes, locked-down networks) or
no system Chrome exists, this app falls back to `@sparticuz/chromium`, a
serverless Chrome build bundled in `node_modules`. No download is needed.

That build needs NSS/NSPR shared libraries that minimal Debian/Ubuntu images
may lack (`libnss3.so`, `libnssutil3.so`, `libsmime3.so`, `libssl3.so`,
`libnspr4.so`, `libplc4.so`, `libplds4.so`). If Chrome fails to launch with
`cannot open shared object file: libnss3.so` (or the network service crashes):

```bash
# Option A: install the system packages (needs root)
apt-get install -y libnss3 libnspr4

# Option B: provide the libraries manually and point REM_SHORT_NSS_LIB_DIR at them
export REM_SHORT_NSS_LIB_DIR=/opt/nss-libs
# or drop them into data/nss-libs (auto-detected; git-ignored) or /tmp/nss-libs
```

On Vercel / AWS Lambda (Amazon Linux) the bundled Chrome works out of the box.
macOS and Windows fall back to the system Chrome automatically.

> **Render speed:** frames are captured with SwiftShader (software WebGL).
> A full 1080×1920 render of a long video is CPU-bound and can take many
> minutes on small machines — comparable in output quality, just slower.
> Short clips render in a couple of minutes.

## Architecture

```
POST /api/generate ──► agents/ (orchestrator pipeline, progress persisted
                        per-step into data/projects/<id>/project.json)
                            │
                            ├─ creativeDirector.ts   angle, tone, audience, palette, hook
                            ├─ scriptWriter.ts       scene-by-scene narration
                            ├─ sceneDirector.ts      storyboard: 16 procedural scene kinds
                            ├─ codeGenerator.ts      scene spec (LLM JSON, or deterministic
                            │                        offline fallback; zod-validated)
                            ├─ tts/                  elevenlabs | kokoro | espeak (offline)
                            ├─ audio/music.ts        procedural mood-matched score (WAV)
                            ├─ audio/sfx.ts          procedural SFX (WAV)
                            └─ qualityControl.ts     pacing/contrast/runtime/variety checks
                                     │
                                     ▼
                        Remotion composition (ShortVideo.tsx)
                          · TransitionSeries + TRANSITION_FRAMES overlaps
                          · CaptionTrack (word-by-word karaoke highlight)
                          · SceneRoot/Background/ParticleField/KineticWords kit
                                     │
GET  /api/projects/<id>/download ◄── data/projects/<id>/output.mp4
```

**Scene kinds (16):** kinetic-title, particle-burst, stat-bars, orbit-map,
flow-diagram, comparison, list-reveal, quote-card, timeline, ring-progress,
wave-terrain, synthwave-grid, keyword-galaxy, big-statement, checklist, end-card.

**Projects store:** plain JSON + assets under `data/` (git-ignored) — no
database. `data/projects/<id>/{project.json, assets/*, output.mp4}`.

## Useful API routes

| Route | Purpose |
| --- | --- |
| `GET /api/health` | liveness + fps/resolution/codec |
| `POST /api/generate` · `GET /api/generate` | create project · list projects |
| `GET /api/projects/<id>` | project state incl. render progress (studio polls this) |
| `POST /api/projects/<id>/render` · `GET …/download` | encode MP4 · download it |
| `POST /api/projects/<id>/regenerate-scene` · `…/regenerate-voice` · `…/retry` · `…/script` | per-scene/per-voice repair, pipeline retry, script export |
| `GET/PUT /api/settings` · `POST /api/settings/test` · `POST /api/settings/test-voice` | settings read/write · provider connectivity checks |
| `GET /api/media/<id>/<file>` | audio/video assets used during preview and render |
| `GET /api/voices` · `GET /api/voice-test` | voice catalog · latest voice-test clip |

## npm scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | dev server (hot reload) |
| `npm run build` / `npm start` | production build / serve |
| `npm run typecheck` | `tsc --noEmit` |

## Notes

- The LLM *generates scene specs, not raw video code* — every frame is
  procedural Remotion, so output is deterministic, fast to preview, and never
  depends on image/video generation.
- If LLM codegen fails validation, the project still completes using a
  validated deterministic template (a warning is recorded on the project).
- `data/projects/verify-e2e/` is a hand-built 2-scene sample produced while
  verifying the render path end to end; delete it freely.
