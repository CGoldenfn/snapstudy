import type {
  Flashcard,
  FlashcardSet,
  KeyConcept,
  Mode,
  PracticeQuestion,
  PracticeTest,
  ResultMap,
  Step,
  StepByStep,
  StudyGuide,
} from "@/lib/types";

/**
 * Server-only: turn the model's parsed JSON into exactly the shape the UI
 * expects. The response schema already constrains the output; this is the
 * belt-and-braces pass that guarantees the client never renders a broken
 * question (out-of-range answer index, empty option, missing text).
 *
 * Each normalizer returns null when nothing usable came back.
 */

type Dict = Record<string, unknown>;

function asDict(value: unknown): Dict | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Dict)
    : null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function textList(value: unknown): string[] {
  return Array.isArray(value) ? value.map(text).filter(Boolean) : [];
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function titleOf(root: Dict, fallback: string): string {
  return text(root.title) || fallback;
}

/** Fisher–Yates. Models over-pick certain answer positions; shuffling evens it out. */
function shuffleOptions(
  options: string[],
  correctIndex: number,
): { options: string[]; correctIndex: number } {
  const order = options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    options: order.map((i) => options[i]),
    correctIndex: order.indexOf(correctIndex),
  };
}

function normalizePracticeTest(raw: unknown): PracticeTest | null {
  const root = asDict(raw);
  if (!root) return null;

  const questions: PracticeQuestion[] = [];
  for (const item of list(root.questions)) {
    const q = asDict(item);
    if (!q) continue;

    const question = text(q.question);
    const rawOptions = list(q.options).map(text);
    const rawIndex = typeof q.correctIndex === "number" ? Math.trunc(q.correctIndex) : -1;
    if (!question || rawIndex < 0 || rawIndex >= rawOptions.length) continue;

    const correctText = rawOptions[rawIndex];
    if (!correctText) continue;

    // Drop empty options and exact duplicates, keeping the correct one.
    const seen = new Set<string>();
    const options: string[] = [];
    let correctIndex = -1;
    rawOptions.forEach((option, i) => {
      if (!option) return;
      const key = option.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      if (i === rawIndex) correctIndex = options.length;
      options.push(option);
    });
    if (correctIndex === -1) correctIndex = options.indexOf(correctText);
    if (options.length < 2 || correctIndex === -1) continue;

    const shuffled = shuffleOptions(options, correctIndex);
    questions.push({
      id: questions.length + 1,
      question,
      options: shuffled.options,
      correctIndex: shuffled.correctIndex,
      explanation: text(q.explanation),
    });
  }

  if (questions.length === 0) return null;
  return { title: titleOf(root, "Practice test"), questions };
}

function normalizeStudyGuide(raw: unknown): StudyGuide | null {
  const root = asDict(raw);
  if (!root) return null;

  const keyConcepts: KeyConcept[] = [];
  for (const item of list(root.keyConcepts)) {
    const c = asDict(item);
    if (!c) continue;
    const heading = text(c.heading);
    const summary = text(c.summary);
    if (!heading || !summary) continue;
    const example = text(c.example);
    keyConcepts.push(example ? { heading, summary, example } : { heading, summary });
  }

  const tldr = textList(root.tldr);
  if (keyConcepts.length === 0 && tldr.length === 0) return null;

  return {
    title: titleOf(root, "Study guide"),
    tldr,
    keyConcepts,
    formulasOrRules: textList(root.formulasOrRules),
    commonMistakes: textList(root.commonMistakes),
  };
}

function normalizeFlashcards(raw: unknown): FlashcardSet | null {
  const root = asDict(raw);
  if (!root) return null;

  const cards: Flashcard[] = [];
  for (const item of list(root.cards)) {
    const c = asDict(item);
    if (!c) continue;
    const front = text(c.front);
    const back = text(c.back);
    if (!front || !back) continue;
    const tag = text(c.tag);
    cards.push(tag ? { front, back, tag } : { front, back });
  }

  if (cards.length === 0) return null;
  return { title: titleOf(root, "Flashcards"), cards };
}

function normalizeStepByStep(raw: unknown): StepByStep | null {
  const root = asDict(raw);
  if (!root) return null;

  const steps: Step[] = [];
  for (const item of list(root.steps)) {
    const s = asDict(item);
    if (!s) continue;
    const title = text(s.title);
    const explanation = text(s.explanation);
    if (!title || !explanation) continue;
    steps.push({
      stepNumber: steps.length + 1,
      title,
      explanation,
      takeaway: text(s.takeaway),
    });
  }

  if (steps.length === 0) return null;
  return {
    title: titleOf(root, "Step-by-step"),
    overview: text(root.overview),
    steps,
  };
}

const NORMALIZERS: { [M in Mode]: (raw: unknown) => ResultMap[M] | null } = {
  practice_test: normalizePracticeTest,
  study_guide: normalizeStudyGuide,
  flashcards: normalizeFlashcards,
  step_by_step: normalizeStepByStep,
};

export function normalizeResult<M extends Mode>(mode: M, raw: unknown): ResultMap[M] | null {
  return NORMALIZERS[mode](raw);
}
