# Meeting Summaries App

Records meetings in the browser, transcribes via Groq Whisper (or AssemblyAI when speaker diarization is needed), summarizes via Claude Haiku, and lets you copy/share/email the result.

## Stack

- **Next.js 14** (App Router) — web app + API routes in one repo
- **TypeScript** + **Tailwind CSS**
- **MediaRecorder API** — browser-native audio capture (works on iOS 14.3+, Android Chrome)
- **Groq Whisper** — speech-to-text, free tier, fast; fallback to OpenAI Whisper; used when the participant count is 1
- **AssemblyAI** — speech-to-text + speaker diarization; used when the participant count is 2+ (see "Speaker diarization" below)
- **Claude Haiku 4.5** (Anthropic) — meeting summarization
- **localStorage** — meeting history, no backend DB
- **PWA** — installable from browser on mobile/desktop

## Running

```bash
npm run dev       # http://localhost:3000
npm run build
npm start
```

## Env vars

Copy `.env.example` → `.env.local` and fill in the keys:

```
GROQ_API_KEY=        # from console.groq.com (free tier)
ANTHROPIC_API_KEY=   # from console.anthropic.com
# OPENAI_API_KEY=    # optional fallback if GROQ_API_KEY is unset
ASSEMBLYAI_API_KEY=  # from assemblyai.com — used for speaker diarization when recording "with others"
```

Both API calls go through Next.js API routes — keys are never exposed to the client.

## Cost

| Step | Service | Cost |
|---|---|---|
| Transcription (1 participant) | Groq Whisper | Free (40 hrs/month) |
| Transcription + diarization (2+ participants) | AssemblyAI | ~$0.15–0.27/hr |
| Summarization | Claude Haiku 4.5 | ~$0.006 per meeting |
| Hosting | Vercel free tier | Free |

## File structure

```
app/
  layout.tsx               — root layout; resolves UI locale and sets <html lang/dir>
  page.tsx                 — main screen (Recorder → ProcessingView → AnalysisOptionsView → SummaryView)
  history/page.tsx         — past meetings list
  summary/[id]/page.tsx    — view one past meeting
  api/
    transcribe/route.ts    — POST audio → Groq Whisper → transcript; or, if `diarize=true`, kicks off an async AssemblyAI job and returns a jobId
    transcribe/status/route.ts — GET ?id=jobId → polls AssemblyAI, returns transcript + speakerCount once the diarization job completes
    analyze/route.ts       — POST transcript (+ speakerCount) → Claude → meeting type + tailored analysis options
    summarize/route.ts     — POST transcript (+ chosen analysisOption) → Claude → structured summary
components/
  Recorder.tsx             — record button, live timer, participant-count stepper
  ProcessingView.tsx       — progress steps UI (transcribing / analyzing / summarizing / done)
  AnalysisOptionsView.tsx  — lets user pick which angle to summarize from
  SummaryView.tsx          — renders summary + Copy/Share/Email/Save actions
  HistoryList.tsx          — list of saved meetings
  LocaleToggle.tsx         — manual UI-language switch (see "UI language" below)
lib/
  storage.ts               — localStorage CRUD for Meeting objects
  whisper.ts               — Groq/OpenAI Whisper client + AssemblyAI diarization client (startDiarizedTranscription / getDiarizedTranscriptionStatus)
  claude.ts                — Anthropic SDK; getAnalysisOptions() + summarizeTranscript()
  errors.ts                — apiError() helper; API routes return stable error codes, never raw upstream text
  i18n/                    — UI chrome translation dictionary, locale resolution, LocaleProvider/useLocale()
proxy.ts                   — resolves UI locale per request (geo/query/cookie) before every page and API route
```

## Flow

1. Record audio, setting the participant-count stepper in `Recorder` (default 2).
   - Count of 1 → `/api/transcribe` (Groq Whisper) → transcript, same as before. AssemblyAI is never called.
   - Count of 2+ → `/api/transcribe` with `diarize=true` kicks off an AssemblyAI job and returns a `jobId`; the client polls `/api/transcribe/status` until it completes, getting back a speaker-labeled transcript (`Speaker A: ...`) and an actual `speakerCount` (auto-detected — the entered count only decides whether to diarize, it isn't passed to AssemblyAI as a hint).
2. Transcript (+ `speakerCount` if diarized) → `/api/analyze` (Claude) → meeting type + 3–4 tailored analysis options (best-effort: on failure, falls straight through to a quick summary). A fixed extra option is always appended — this one isn't Claude-generated: **meeting management feedback** when `speakerCount > 1`, or **feedback on this talk** otherwise (covers both solo recordings and diarized recordings where only one person ended up speaking).
3. User picks an option in `AnalysisOptionsView` → `/api/summarize` (Claude). The two fixed options each use a dedicated system prompt instead of the standard summary prompt — one critiques *how the meeting was run* (facilitation, speaking-time balance), the other critiques *the talk itself* (clarity, unfinished/unclear points, content suggestions) — otherwise the chosen option's label/description is appended to the standard summary prompt to focus it.
4. Result saved to localStorage (including `speakerCount` if known) and shown in `SummaryView`

## Summary format

Claude returns structured Markdown in a single language — whatever language the transcript was spoken in (headers included, e.g. `## Summary` for an English meeting, `## סיכום` for a Hebrew one):

```
## Summary
[2–3 sentence overview]

## Key Points
- ...

## Action Items
- [ ] [who] — [what] — [by when if mentioned]

## Decisions
- ...

## Open Questions
- ...
```

Only sections with content are emitted. This is independent of the UI chrome language below — an English meeting recorded from Israel still gets an English summary.

## Speaker diarization

Groq/OpenAI Whisper don't support speaker diarization at all — they only ever return a flat
transcript string. Real "who said what" requires a different provider, so diarization is gated on
the participant-count stepper in `Recorder` (default 2), purely to avoid paying for it when it's
just one person talking:

- **Count = 1** — unchanged Groq/OpenAI Whisper path, free tier, plain transcript. AssemblyAI is
  never called.
- **Count ≥ 2** — routed through AssemblyAI instead, which returns speaker-labeled `utterances`.
  `lib/whisper.ts` joins these into a `Speaker A: ...\nSpeaker B: ...` transcript and derives a
  `speakerCount` from the distinct speaker labels. The number the user entered is only used for
  this free/paid routing decision — it is *not* forwarded to AssemblyAI as a `speakers_expected`
  hint, since AssemblyAI's own docs warn an incorrect exact count can hurt diarization accuracy;
  actual speaker count is auto-detected.

AssemblyAI transcription is async (upload → create job → poll), which can exceed a serverless
function's duration for longer recordings, so it's split across two calls instead of blocking one:
`POST /api/transcribe` (with `diarize=true`) kicks off the job and returns a `jobId` immediately;
`app/page.tsx` then polls `GET /api/transcribe/status?id=jobId` every few seconds (still shown as
the same "transcribing" step in `ProcessingView`) until AssemblyAI reports `completed`.

`speakerCount` flows into `/api/analyze`, which always appends one **fixed** analysis option (not
Claude-generated, so it's available in both locales without an extra API round-trip):
"meeting management feedback" when the (actual, AssemblyAI-detected) `speakerCount > 1`, otherwise
"feedback on this talk" — which covers genuinely solo recordings as well as diarized recordings
where AssemblyAI only detected one speaker. Selecting one of these in `/api/summarize` swaps in a
dedicated system prompt (`MEETING_MANAGEMENT_SYSTEM_PROMPT` / `COMMUNICATION_FEEDBACK_SYSTEM_PROMPT`
in `lib/claude.ts`) that critiques *how the meeting was run* or *how the talk itself could be
improved* (clarity, unfinished/unclear points, content suggestions) — instead of the regular
content summary.

## UI language (i18n)

App chrome (buttons, labels, loading states, error messages — everything except the AI-generated
summary content above) is Hebrew+RTL in Israel and English+LTR everywhere else, resolved per
request by `proxy.ts` (Next's middleware convention, renamed `proxy` as of Next 16):

1. `?lang=he` / `?lang=en` query param, if present — wins, and persists as the `locale` cookie.
2. Existing `locale` cookie.
3. `x-vercel-ip-country` request header (set by Vercel's edge network) — `IL` → `he`, else `en`.

The resolved locale is written to the `locale` cookie and mirrored onto an `x-app-locale` request
header so Server Components (`app/layout.tsx`, `app/history/page.tsx`) can read it immediately via
`headers()` without waiting for the cookie to round-trip. Client components read it via
`useLocale()` (`lib/i18n/LocaleProvider.tsx`), fed once at the root from the server-resolved value —
no client-side re-detection, so there's no hydration mismatch. Translated strings live in
`lib/i18n/dictionary.ts`.

`x-vercel-ip-country` only exists on Vercel's edge network — locally and on non-Vercel hosts,
geo-detection silently falls back to English. Use `?lang=he` while developing, or click the
`LocaleToggle` in the header, which persists the choice as a cookie either way.

## Quality bar

This app should look and feel like a professional, modern commercial product — not a prototype — in both UI and code. Concretely:

- **UI/UX**: Favor current, high-quality patterns — clean typography, deliberate spacing/hierarchy, subtle motion/transitions, accessible contrast (WCAG AA), and a responsive layout that works as well on mobile as desktop. Avoid dated patterns (default browser form controls, jarring layout shifts, no loading/empty/error states). Every new screen or component needs explicit loading, empty, and error states, not just the happy path.
- **Dependencies**: Don't bump Next.js, React, TypeScript, Tailwind, or the Anthropic/Groq/OpenAI SDKs just because a newer version exists — every upgrade is a deliberate, isolated change: check the changelog/breaking changes first, upgrade one dependency at a time, and run the app (build + manual smoke test of the recording→transcribe→summarize flow) before and after. Never bundle a dependency bump into an unrelated feature/fix PR. New code should still avoid deprecated APIs (e.g. old Next.js `pages/` patterns, legacy middleware conventions) — this is about not destabilizing what already works, not about staying on old APIs by default.
- **Code quality**: Strongly-typed TypeScript throughout — no `any` unless truly unavoidable. Small, single-responsibility functions and components over monoliths. Follow existing naming and file conventions rather than introducing new ones ad hoc.
- **Architecture**: Preserve the existing separation of concerns — `app/api/*` routes stay thin (validate input, delegate to `lib/`, return a response via `lib/errors.ts`), `lib/*` holds business logic and external integrations, `components/*` stay presentational. New features should extend this pattern, not bypass it.
- When in doubt between "quick and working" and "how a top-tier product would do it," default to the latter for anything user-facing or that shapes the architecture.

## Future

- Wrap with Capacitor for native iOS/Android (same codebase)
- Real-time transcription using streaming Whisper
