"use client";

import { ArrowLeft, ScanText } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import CaptureZone from "@/components/CaptureZone";
import FlashcardsView from "@/components/FlashcardsView";
import GenerateButton, { type GeneratePhase } from "@/components/GenerateButton";
import ModeSelector from "@/components/ModeSelector";
import PracticeTestView from "@/components/PracticeTestView";
import RecentScans from "@/components/RecentScans";
import StepByStepView from "@/components/StepByStepView";
import StudyGuideView from "@/components/StudyGuideView";
import { compressImage } from "@/lib/compressImage";
import { scanStore } from "@/lib/storage";
import {
  MODES,
  MODE_LABEL,
  MODE_NOUN,
  type GenerateResponse,
  type Mode,
  type PageImage,
  type Scan,
} from "@/lib/types";

const MAX_PAGES = 3;
/** How long "Reading notes..." shows before switching to "Building your study set...". */
const READING_MS = 2400;

function makeId(): string {
  // crypto.randomUUID needs a secure context, which a phone on http://192.168.x.x isn't.
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function messageForStatus(status: number): string {
  if (status === 429) return "High traffic right now—wait 10 seconds and tap Generate again.";
  if (status === 413) return "Those photos are too large to upload. Remove one and try again.";
  return "Something went wrong while generating. Tap Generate to try again.";
}

export default function StudyApp() {
  const recents = useSyncExternalStore(
    scanStore.subscribe,
    scanStore.getSnapshot,
    scanStore.getServerSnapshot,
  );

  const [pages, setPages] = useState<PageImage[]>([]);
  const [mode, setMode] = useState<Mode>("practice_test");
  const [compressing, setCompressing] = useState(false);
  const [phase, setPhase] = useState<GeneratePhase>("idle");
  const [pendingMode, setPendingMode] = useState<Mode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  /** The scan whose results are on screen, or null on the capture screen. */
  const [scan, setScan] = useState<Scan | null>(null);
  /** Id of the scan that the in-memory photos belong to. */
  const [photoOwner, setPhotoOwner] = useState<string | null>(null);

  const requestRef = useRef<AbortController | null>(null);
  const phaseTimer = useRef<number | undefined>(undefined);

  const busy = phase !== "idle";
  const canGenerateMore = scan !== null && photoOwner === scan.id && pages.length > 0;

  // Cancel anything in flight if the app unmounts.
  useEffect(() => {
    return () => {
      requestRef.current?.abort();
      window.clearTimeout(phaseTimer.current);
    };
  }, []);

  /* ---------- Photos ---------- */

  async function addFiles(files: File[]) {
    const room = MAX_PAGES - pages.length;
    if (room <= 0) return;

    setError(null);
    setNotice(
      files.length > room
        ? `A scan holds ${MAX_PAGES} pages, so only the first ${room === 1 ? "photo was" : `${room} photos were`} added.`
        : null,
    );
    setCompressing(true);

    const added: PageImage[] = [];
    for (const file of files.slice(0, room)) {
      try {
        const image = await compressImage(file);
        added.push({
          id: makeId(),
          base64: image.base64,
          mimeType: image.mimeType,
          dataUrl: image.dataUrl,
          thumb: image.thumb,
        });
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Couldn't open that image. Try a different photo.",
        );
      }
    }

    setPages((prev) => [...prev, ...added].slice(0, MAX_PAGES));
    setCompressing(false);
  }

  function removePage(id: string) {
    setPages((prev) => prev.filter((page) => page.id !== id));
    setNotice(null);
    setError(null);
  }

  /* ---------- Generation ---------- */

  async function generate(target: Mode) {
    if (busy || pages.length === 0) return;

    const controller = new AbortController();
    requestRef.current = controller;

    // Keep adding to the open scan when its photos are still in memory;
    // otherwise this is the first set of a brand-new scan.
    const base: Scan =
      scan && photoOwner === scan.id
        ? scan
        : {
            id: makeId(),
            title: "",
            createdAt: Date.now(),
            pageCount: pages.length,
            thumb: pages[0]?.thumb,
            results: {},
          };
    const startedFromCapture = scan === null;

    setError(null);
    setNotice(null);
    setPendingMode(target);
    setPhase("reading");
    phaseTimer.current = window.setTimeout(() => setPhase("building"), READING_MS);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: target,
          images: pages.map(({ base64, mimeType }) => ({ base64, mimeType })),
        }),
        signal: controller.signal,
      });

      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const serverMessage =
          payload && typeof payload === "object" && "error" in payload
            ? (payload as { error: unknown }).error
            : null;
        throw new Error(
          typeof serverMessage === "string" && serverMessage
            ? serverMessage
            : messageForStatus(response.status),
        );
      }

      const result = payload as GenerateResponse | null;
      if (!result || result.mode !== target || !result.data) {
        throw new Error("The answer came back garbled. Tap Generate to try again.");
      }

      const next: Scan = {
        ...base,
        title: base.title || result.data.title,
        results: { ...base.results, [target]: result.data },
      };

      scanStore.upsert(next);
      setPhotoOwner(next.id);
      // If the student opened a different scan while waiting, don't pull them away from it.
      setScan((current) => {
        if (current === null) return startedFromCapture ? next : current;
        return current.id === next.id ? next : current;
      });
      if (startedFromCapture) {
        setMode(target);
        window.scrollTo({ top: 0 });
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(
        err instanceof TypeError
          ? "Can't reach the server. Check your connection and try again."
          : err instanceof Error
            ? err.message
            : messageForStatus(500),
      );
    } finally {
      window.clearTimeout(phaseTimer.current);
      if (requestRef.current === controller) {
        requestRef.current = null;
        setPhase("idle");
        setPendingMode(null);
      }
    }
  }

  /* ---------- Navigation ---------- */

  function cancelRequest() {
    requestRef.current?.abort();
    requestRef.current = null;
    window.clearTimeout(phaseTimer.current);
    setPhase("idle");
    setPendingMode(null);
  }

  function startNewScan() {
    cancelRequest();
    // Photos that were already turned into this scan are done with. Photos the
    // student picked but hasn't generated from yet are kept.
    if (scan && photoOwner === scan.id) {
      setPages([]);
      setPhotoOwner(null);
    }
    setScan(null);
    setMode("practice_test");
    setError(null);
    setNotice(null);
    window.scrollTo({ top: 0 });
  }

  function openScan(target: Scan) {
    if (busy) return;
    const firstReady = MODES.find((m) => target.results[m]);
    setScan(target);
    if (firstReady) setMode(firstReady);
    setError(null);
    setNotice(null);
    window.scrollTo({ top: 0 });
  }

  /* ---------- Results screen ---------- */

  if (scan) {
    const hasResult = Boolean(scan.results[mode]);
    const ready = Object.fromEntries(MODES.map((m) => [m, Boolean(scan.results[m])]));

    return (
      <main className="mx-auto w-full max-w-xl px-4 pb-[max(env(safe-area-inset-bottom),2.5rem)]">
        <header className="sticky top-0 z-10 -mx-4 border-b border-line bg-bg/90 px-4 pb-3 pt-[max(env(safe-area-inset-top),0.75rem)] backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={startNewScan}
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-line-strong bg-surface pl-3 pr-4 text-sm font-semibold hover:bg-surface-2 active:scale-[0.98]"
            >
              <ArrowLeft aria-hidden className="size-4" />
              New Scan
            </button>
            <h1 className="min-w-0 flex-1 truncate text-right text-[0.9375rem] font-semibold">
              {scan.title || "Untitled scan"}
            </h1>
          </div>
          <div className="mt-3">
            <ModeSelector
              variant="row"
              label="Switch mode"
              value={mode}
              onChange={(next) => {
                setMode(next);
                setError(null);
              }}
              ready={ready}
              pending={pendingMode}
            />
          </div>
        </header>

        <div className="pt-5">
          {/* Every generated set stays mounted, so switching tabs keeps your place in a test or deck. */}
          {scan.results.practice_test ? (
            <div hidden={mode !== "practice_test"}>
              <PracticeTestView
                key={`${scan.id}:practice_test`}
                test={scan.results.practice_test}
                active={mode === "practice_test"}
              />
            </div>
          ) : null}
          {scan.results.study_guide ? (
            <div hidden={mode !== "study_guide"}>
              <StudyGuideView key={`${scan.id}:study_guide`} guide={scan.results.study_guide} />
            </div>
          ) : null}
          {scan.results.flashcards ? (
            <div hidden={mode !== "flashcards"}>
              <FlashcardsView
                key={`${scan.id}:flashcards`}
                set={scan.results.flashcards}
                active={mode === "flashcards"}
              />
            </div>
          ) : null}
          {scan.results.step_by_step ? (
            <div hidden={mode !== "step_by_step"}>
              <StepByStepView
                key={`${scan.id}:step_by_step`}
                walkthrough={scan.results.step_by_step}
              />
            </div>
          ) : null}

          {!hasResult ? (
            <section className="rounded-2xl border border-dashed border-line-strong p-6 text-center">
              <h2 className="text-lg font-semibold">
                No {MODE_NOUN[mode]} for this scan yet
              </h2>
              {canGenerateMore ? (
                <>
                  <p className="mx-auto mt-1.5 max-w-[32ch] text-sm text-muted">
                    Uses the {pages.length === 1 ? "photo" : `${pages.length} photos`} you already
                    took. No need to snap {pages.length === 1 ? "it" : "them"} again.
                  </p>
                  <div className="mt-5">
                    <GenerateButton
                      label={`Generate ${MODE_LABEL[mode]}`}
                      phase={pendingMode === mode ? phase : "idle"}
                      disabled={busy}
                      onClick={() => generate(mode)}
                    />
                  </div>
                </>
              ) : (
                <>
                  <p className="mx-auto mt-1.5 max-w-[34ch] text-sm text-muted">
                    Photos aren&apos;t kept after you leave a scan, only the study sets you made
                    from it. Start a new scan to make this one.
                  </p>
                  <button
                    type="button"
                    onClick={startNewScan}
                    className="mt-5 h-12 w-full rounded-xl bg-fg font-semibold text-bg active:scale-[0.99]"
                  >
                    New Scan
                  </button>
                </>
              )}
            </section>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-bad-line bg-bad-soft px-4 py-3 text-sm text-bad"
            >
              {error}
            </p>
          ) : null}
        </div>
      </main>
    );
  }

  /* ---------- Capture screen ---------- */

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-4 pb-[max(env(safe-area-inset-bottom),2rem)] pt-[max(env(safe-area-inset-top),1rem)]">
      <header className="flex h-10 items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-lg bg-accent text-accent-ink">
          <ScanText aria-hidden className="size-4" />
        </span>
        <span className="text-[0.9375rem] font-semibold tracking-tight">SnapStudy</span>
      </header>

      <div className="mt-5 space-y-4">
        <CaptureZone
          pages={pages}
          maxPages={MAX_PAGES}
          compressing={compressing}
          disabled={busy}
          onAddFiles={addFiles}
          onRemove={removePage}
        />

        {notice ? <p className="px-1 text-sm text-muted">{notice}</p> : null}

        <ModeSelector
          label="What to make"
          value={mode}
          onChange={setMode}
          disabled={busy}
        />

        <GenerateButton
          label={
            pages.length === 0 ? "Add a photo to start" : `Generate ${MODE_LABEL[mode]}`
          }
          phase={phase}
          disabled={pages.length === 0 || compressing}
          onClick={() => generate(mode)}
        />

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-bad-line bg-bad-soft px-4 py-3 text-sm text-bad"
          >
            {error}
          </p>
        ) : null}
      </div>

      {recents.length > 0 ? (
        <div className="mt-8">
          <RecentScans scans={recents} onOpen={openScan} onClear={scanStore.clear} />
        </div>
      ) : null}
    </main>
  );
}
