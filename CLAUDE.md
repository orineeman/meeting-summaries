# Meeting Summaries App

Records meetings in the browser, transcribes via Groq Whisper, summarizes via Claude Haiku, and lets you copy/share/email the result.

## Stack

- **Next.js 14** (App Router) — web app + API routes in one repo
- **TypeScript** + **Tailwind CSS**
- **MediaRecorder API** — browser-native audio capture (works on iOS 14.3+, Android Chrome)
- **Groq Whisper** — speech-to-text, free tier, fast; fallback to OpenAI Whisper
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
```

Both API calls go through Next.js API routes — keys are never exposed to the client.

## Cost

| Step | Service | Cost |
|---|---|---|
| Transcription | Groq Whisper | Free (40 hrs/month) |
| Summarization | Claude Haiku 4.5 | ~$0.006 per meeting |
| Hosting | Vercel free tier | Free |

## File structure

```
app/
  page.tsx                 — main screen (Recorder → ProcessingView → AnalysisOptionsView → SummaryView)
  history/page.tsx         — past meetings list
  summary/[id]/page.tsx    — view one past meeting
  api/
    transcribe/route.ts    — POST audio → Groq Whisper → transcript
    analyze/route.ts       — POST transcript → Claude → meeting type + tailored analysis options
    summarize/route.ts     — POST transcript (+ chosen analysisOption) → Claude → structured summary
components/
  Recorder.tsx             — record button, live timer
  ProcessingView.tsx       — progress steps UI (transcribing / analyzing / summarizing / done)
  AnalysisOptionsView.tsx  — lets user pick which angle to summarize from (RTL/Hebrew UI)
  SummaryView.tsx          — renders summary + Copy/Share/Email/Save actions
  HistoryList.tsx          — list of saved meetings
lib/
  storage.ts               — localStorage CRUD for Meeting objects
  whisper.ts               — Groq/OpenAI Whisper API client
  claude.ts                — Anthropic SDK; getAnalysisOptions() + summarizeTranscript()
```

## Flow

1. Record audio → `/api/transcribe` (Groq Whisper) → transcript
2. Transcript → `/api/analyze` (Claude) → meeting type + 3–4 tailored analysis options (best-effort: on failure, falls straight through to a quick summary)
3. User picks an option in `AnalysisOptionsView` → `/api/summarize` (Claude), with the chosen option's label/description appended to the system prompt to focus the summary
4. Result saved to localStorage and shown in `SummaryView`

## Summary format

Claude returns structured Markdown (language matches the meeting):

```
## Summary / סיכום
[2–3 sentence overview]

## Key Points / נקודות עיקריות
- ...

## Action Items / אקשן איטמס
- [ ] [who] — [what] — [by when if mentioned]

## Decisions / החלטות
- ...

## Open Questions / נושאים פתוחים
- ...
```

Only sections with content are emitted.

## Future

- Wrap with Capacitor for native iOS/Android (same codebase)
- Real-time transcription using streaming Whisper
