# Meeting Summaries App

Records meetings in the browser, transcribes via Groq Whisper (with pyannoteAI for speaker-diarization timing when needed), summarizes via Claude Haiku, and lets you copy/share/email the result.

## Stack

- **Next.js 14** (App Router) — web app + API routes in one repo
- **TypeScript** + **Tailwind CSS**
- **MediaRecorder API** — browser-native audio capture (works on iOS 14.3+, Android Chrome)
- **Groq Whisper** — speech-to-text, free tier, fast; fallback to OpenAI Whisper; used for ALL recordings, diarized or not (see "Speaker diarization" below)
- **pyannoteAI** — speaker-diarization *timing only* (community-1 model); used when the participant count is 2+, merged with Groq's transcript via a custom alignment step. AssemblyAI's old combined transcription+diarization path still exists in `lib/whisper.ts` as an unused rollback fallback — not on the active code path.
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
GROQ_API_KEY=        # from console.groq.com (free tier) — used for ALL transcription, diarized or not
ANTHROPIC_API_KEY=   # from console.anthropic.com
# OPENAI_API_KEY=    # optional fallback if GROQ_API_KEY is unset
PYANNOTE_API_KEY=    # from dashboard.pyannote.ai — speaker diarization timing (community-1 model), used when recording "with others"
ASSEMBLYAI_API_KEY=  # from assemblyai.com — legacy fallback diarization path, not on the active code path (see lib/whisper.ts)
```

Both API calls go through Next.js API routes — keys are never exposed to the client.

## Cost

| Step | Service | Cost |
|---|---|---|
| Transcription (all recordings) | Groq Whisper | Free (40 hrs/month) |
| Diarization timing (2+ participants) | pyannoteAI (community-1) | ~€0.035/hr |
| Summarization | Claude Haiku 4.5 | ~$0.006 per meeting |
| Hosting | Vercel free tier | Free |

AssemblyAI's old combined transcription+diarization cost (~$0.15–0.27/hr) is no longer incurred — that path is an unused rollback fallback (see "Speaker diarization" below).

## File structure

```
app/
  layout.tsx               — root layout; resolves UI locale and sets <html lang/dir>
  page.tsx                 — main screen (Recorder → ProcessingView → AnalysisOptionsView → SummaryView)
  history/page.tsx         — past meetings list
  summary/[id]/page.tsx    — view one past meeting
  api/
    transcribe/route.ts    — POST audio → Groq Whisper → transcript; or, if `diarize=true`, transcribes via Groq (with segment timestamps) and kicks off an async pyannoteAI diarization job in parallel, returning `{jobId, groqSegments}`
    transcribe/status/route.ts — POST `{jobId, groqSegments}` → polls pyannoteAI, and once the job completes, aligns the Groq segments to the pyannoteAI speaker turns and returns transcript + speakerCount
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
  whisper.ts               — Groq/OpenAI Whisper client (transcribeAudio, transcribeWithTimestamps) + pyannoteAI diarization client (startPyannoteDiarization / getPyannoteDiarizationStatus) + alignSegmentsToSpeakers; also retains the old AssemblyAI diarization client as an unused rollback fallback
  claude.ts                — Anthropic SDK; getAnalysisOptions() + summarizeTranscript()
  errors.ts                — apiError() helper; API routes return stable error codes, never raw upstream text
  i18n/                    — UI chrome translation dictionary, locale resolution, LocaleProvider/useLocale()
proxy.ts                   — resolves UI locale per request (geo/query/cookie) before every page and API route
```

## Flow

1. Record audio, setting the participant-count stepper in `Recorder` (default 2).
   - Count of 1 → `/api/transcribe` (Groq Whisper) → transcript, same as before.
   - Count of 2+ → `/api/transcribe` with `diarize=true` transcribes via Groq (with segment timestamps) and kicks off an async pyannoteAI diarization job in parallel, returning `{jobId, groqSegments}`; the client polls `/api/transcribe/status` (sending `groqSegments` back on every poll, since the app has no server-side session store) until pyannoteAI's job completes, getting back a speaker-labeled transcript (`Speaker A: ...`) and an actual `speakerCount` (auto-detected — the entered count only decides whether to diarize, it isn't passed to pyannoteAI as a hint).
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
transcript (or, with timestamps requested, time-stamped segments with no speaker labels). Real
"who said what" requires a different provider, so diarization is gated on the participant-count
stepper in `Recorder` (default 2), purely to avoid paying for it when it's just one person talking:

- **Count = 1** — unchanged Groq/OpenAI Whisper path (`transcribeAudio`), free tier, plain transcript.
- **Count ≥ 2** — Groq Whisper still does the transcription (via `transcribeWithTimestamps`, requesting
  `response_format: 'verbose_json'` + `timestamp_granularities[]: 'segment'` to get `{start, end, text}`
  segments), because its transcription quality — including for Hebrew — is already trusted from the
  1-participant path. Diarization *timing* (who spoke when, not what they said) comes from a separate
  vendor, **pyannoteAI** (`community-1` model, chosen for cost over the default `precision-2` tier),
  which returns speaker turns (`{speaker, start, end}`) with no transcript text. `lib/whisper.ts`'s
  `alignSegmentsToSpeakers()` then merges the two: each Groq segment is assigned to whichever pyannoteAI
  turn it overlaps most (by duration); a segment with no overlapping turn (a gap) falls back to the
  nearest turn by time distance; consecutive same-speaker segments are grouped into paragraphs; raw
  `SPEAKER_00`/`SPEAKER_01`/... labels are mapped to sequential `A`/`B`/`C`... in order of first
  appearance. Output format (`Speaker A: ...\nSpeaker B: ...`) and derived `speakerCount` are unchanged
  from before, so nothing downstream (Claude prompts, storage) needed to change. The number the user
  entered is only used for this free/paid routing decision — it is *not* forwarded to pyannoteAI as a
  `numSpeakers`/`minSpeakers`/`maxSpeakers` hint, since an incorrect exact count can hurt diarization
  accuracy; actual speaker count is auto-detected.

pyannoteAI's diarization is async (upload → create job → poll), which can exceed a serverless
function's duration for longer recordings, so it's split across two calls instead of blocking one:
`POST /api/transcribe` (with `diarize=true`) runs the Groq transcription and kicks off the pyannoteAI
job in parallel, returning `{jobId, groqSegments}` immediately once both are ready. Because the app
has no server-side session/job store (Vercel serverless + localStorage only, no DB), alignment can't
happen until pyannoteAI's job completes, but the Groq segments it needs have nowhere to live in the
meantime except the client — so `app/page.tsx` holds `groqSegments` in state and resends them on every
poll. It polls `POST /api/transcribe/status` (body `{jobId, groqSegments}`) every few seconds (still
shown as the same "transcribing" step in `ProcessingView`) until pyannoteAI reports `succeeded`, at
which point the route performs the alignment and returns `{status: 'completed', transcript, speakerCount}`.

`speakerCount` flows into `/api/analyze`, which always appends one **fixed** analysis option (not
Claude-generated, so it's available in both locales without an extra API round-trip):
"meeting management feedback" when the (actual, pyannoteAI-detected) `speakerCount > 1`, otherwise
"feedback on this talk" — which covers genuinely solo recordings as well as diarized recordings
where only one speaker was detected. Selecting one of these in `/api/summarize` swaps in a
dedicated system prompt (`MEETING_MANAGEMENT_SYSTEM_PROMPT` / `COMMUNICATION_FEEDBACK_SYSTEM_PROMPT`
in `lib/claude.ts`) that critiques *how the meeting was run* or *how the talk itself could be
improved* (clarity, unfinished/unclear points, content suggestions) — instead of the regular
content summary.

**AssemblyAI fallback**: the old AssemblyAI-based diarization path (`startDiarizedTranscription` /
`getDiarizedTranscriptionStatus` in `lib/whisper.ts`, which did transcription + diarization in one
call) is still present in the codebase but not called from anywhere — an explicit, temporary rollback
safety net while the Groq+pyannoteAI approach is validated against real Hebrew recordings, not a
permanent feature flag. Remove it once the new approach is confirmed to work well, or wire it back up
(swap the imports in `app/api/transcribe/route.ts` and `.../status/route.ts`) if it doesn't.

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
