# SnapStudy

Snap a photo of your notes, a textbook page, or a worksheet and get a practice test, study guide, flashcards, or a step-by-step walkthrough. Mobile-first Next.js PWA powered by Gemini through the `@google/genai` SDK.

## Run it

You need Node.js 20.9 or newer.

```bash
# 1. Install dependencies (includes @google/genai and lucide-react)
npm install

# 2. Create your env file, then paste your key after GEMINI_API_KEY=
cp .env.example .env.local        # Windows: copy .env.example .env.local

# 3. Start the app
npm run dev
```

Open http://localhost:3000. Get a free API key at https://aistudio.google.com/apikey.

In Cursor: **File → Open Folder**, pick this folder, open the terminal (`` Ctrl+` ``), and run the three commands above.

If you are adding this to an existing Next.js project instead, the only two packages to add are:

```bash
npm install @google/genai lucide-react
```

## Environment variables

| Variable | Required | What it does |
| --- | --- | --- |
| `GEMINI_API_KEY` | Yes | Your Gemini key. Read only on the server; never sent to the browser. |
| `GEMINI_MODEL` | No | Model to use. Defaults to `gemini-3.5-flash`. |
| `GEMINI_FALLBACK_MODEL` | No | Second model to try if the first is unknown, overloaded, or erroring. |

Restart `npm run dev` after changing `.env.local`.

Google retires and renames Gemini models fairly often. If you see "Gemini doesn't recognize the model", set `GEMINI_MODEL` to a current one from https://ai.google.dev/gemini-api/docs/models.

## Try it on your phone

Phone and computer on the same Wi-Fi:

```bash
npm run dev -- -H 0.0.0.0
```

Then open `http://<your-computer's-IP>:3000` on the phone (the terminal prints the Network address). `next.config.ts` already allows private-network addresses in development. For a tunnel such as ngrok, add its hostname: `ALLOWED_DEV_ORIGINS=your-name.ngrok-free.app npm run dev`.

**Snap Photo** opens the rear camera directly. **Upload Image** opens the photo library and accepts several photos at once.

## Share it with friends (Add to Home Screen)

Installing as an app needs a public HTTPS address, so deploy it first. The quickest route is Vercel: push this folder to GitHub, import the repo at https://vercel.com/new, and add `GEMINI_API_KEY` under Environment Variables.

- **iPhone (Safari):** Share → Add to Home Screen
- **Android (Chrome):** menu (⋮) → Add to Home screen / Install app

Everyone who uses your deployment shares your key's rate limit. When the limit is hit, the app shows "High traffic right now—wait 10 seconds and tap Generate again."

## How it works

1. **Capture.** Up to 3 photos per scan, from the camera or the library.
2. **Compress on the phone.** `lib/compressImage.ts` redraws each photo on a `<canvas>` at a maximum width of 1200px and re-encodes it as JPEG at 0.82 quality. A 12 MP photo drops from several MB to a few hundred KB or less before upload.
3. **Generate.** `app/api/generate/route.ts` sends the photos to Gemini with `responseMimeType: "application/json"` and a `responseSchema` specific to the chosen mode, so the model can only answer in the expected shape. The response is then validated and cleaned in `lib/server/normalize.ts` (answer options are also shuffled there so the correct answer isn't always in the same spot).
4. **Study.** Each mode has its own interactive view. The compressed photos stay in memory, so **Switch Mode** can generate another format without retaking them.
5. **Recent scans.** The last 5 scans are saved to `localStorage` (the generated sets and a tiny thumbnail, not the full photos), so a refresh doesn't lose a test. A scan reopened after a refresh shows the formats already made; making a new format needs a new scan because the photos are gone.

## Project layout

```
app/
  layout.tsx              Fonts, metadata, viewport, PWA tags
  page.tsx                Renders the app
  globals.css             Theme tokens (dark + light), flip-card and viewfinder CSS
  api/generate/route.ts   Gemini call, validation, error handling
components/
  StudyApp.tsx            Screen state: capture flow, generation, results, recents
  CaptureZone.tsx         Snap Photo / Upload Image, thumbnails
  ModeSelector.tsx        Segmented mode pills and the Switch Mode tab bar
  GenerateButton.tsx      CTA with the two-step loading state
  PracticeTestView.tsx    Answer cards, feedback, score, Retry Missed Questions
  StudyGuideView.tsx      Collapsible sections, Copy Notes
  FlashcardsView.tsx      3D flip deck, swipe/keyboard, Still Learning / Got It
  StepByStepView.tsx      Numbered progression cards
  RecentScans.tsx         Recent scans pill bar
lib/
  types.ts                Shared types and the API contract
  compressImage.ts        Canvas resize + JPEG compression
  storage.ts              localStorage store for recent scans
  server/modes.ts         Prompts and response schemas per mode
  server/normalize.ts     Output validation
public/
  manifest.json           PWA manifest
  icons/                  App icons (regenerate with scripts/make-icons.py)
```

## Keyboard shortcuts (desktop)

- **Practice test:** `1`–`4` or `A`–`D` to answer, `Enter` or `→` for the next question
- **Flashcards:** `←` `→` to move, `Space` to flip, `1` Still Learning, `2` Got It

## Scripts

```bash
npm run dev      # development server
npm run build    # production build
npm start        # run the production build
npm run lint     # ESLint
```

## Notes

- There is no service worker, so the installed app needs a connection (it needs one to reach Gemini anyway).
- Pinch-zoom is disabled (`maximum-scale=1`) for the native-app feel. Remove `maximumScale` in `app/layout.tsx` to allow zooming.
- The typeface is Instrument Sans, self-hosted from `app/fonts/` under the SIL Open Font License (`app/fonts/OFL.txt`).
