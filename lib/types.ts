export const MODES = [
  "practice_test",
  "study_guide",
  "flashcards",
  "step_by_step",
] as const;

export type Mode = (typeof MODES)[number];

export const MODE_LABEL: Record<Mode, string> = {
  practice_test: "Practice Test",
  study_guide: "Study Guide",
  flashcards: "Flashcards",
  step_by_step: "Step-by-Step",
};

/** Lower-case noun used inside sentences and button labels. */
export const MODE_NOUN: Record<Mode, string> = {
  practice_test: "practice test",
  study_guide: "study guide",
  flashcards: "flashcards",
  step_by_step: "step-by-step",
};

export function isMode(value: unknown): value is Mode {
  return typeof value === "string" && (MODES as readonly string[]).includes(value);
}

/* ---------- Generated study sets ---------- */

export interface PracticeQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface PracticeTest {
  title: string;
  questions: PracticeQuestion[];
}

export interface KeyConcept {
  heading: string;
  summary: string;
  example?: string;
}

export interface StudyGuide {
  title: string;
  tldr: string[];
  keyConcepts: KeyConcept[];
  formulasOrRules: string[];
  commonMistakes: string[];
}

export interface Flashcard {
  front: string;
  back: string;
  tag?: string;
}

export interface FlashcardSet {
  title: string;
  cards: Flashcard[];
}

export interface Step {
  stepNumber: number;
  title: string;
  explanation: string;
  takeaway: string;
}

export interface StepByStep {
  title: string;
  overview: string;
  steps: Step[];
}

export interface ResultMap {
  practice_test: PracticeTest;
  study_guide: StudyGuide;
  flashcards: FlashcardSet;
  step_by_step: StepByStep;
}

/* ---------- API contract ---------- */

export interface ImagePayload {
  base64: string;
  mimeType: string;
}

export interface GenerateRequest {
  images: ImagePayload[];
  mode: Mode;
}

export type GenerateResponse = {
  [M in Mode]: { mode: M; data: ResultMap[M] };
}[Mode];

export interface GenerateError {
  error: string;
}

/* ---------- Client state ---------- */

/** A photo after on-device compression, held in memory only. */
export interface PageImage extends ImagePayload {
  id: string;
  /** Full compressed image as a data URL, used for the thumbnail preview. */
  dataUrl: string;
  /** Tiny JPEG data URL that is small enough to keep in localStorage. */
  thumb: string;
}

/** One scan = one set of photos plus every format generated from it. */
export interface Scan {
  id: string;
  title: string;
  createdAt: number;
  pageCount: number;
  thumb?: string;
  results: Partial<ResultMap>;
}
