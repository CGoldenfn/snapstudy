import { Type, type Schema } from "@google/genai";
import type { Mode } from "@/lib/types";

/**
 * Server-only: the response schema and task prompt for each study mode.
 * Gemini is forced to return JSON matching these schemas exactly.
 */

export const SYSTEM_INSTRUCTION = `You are an expert tutor and exam writer.

You will receive 1 to 3 photos of a student's class notes, textbook pages, or worksheets. They may be handwritten, skewed, shadowed, or partly cut off. Treat the photos as pages of one study session, in order.

How to work:
- Read everything legible across all pages. Work out the subject and the level of the class.
- Build study material grounded in what these pages cover. Use your own knowledge of the topic to make explanations correct and complete, but do not drift into unrelated topics.
- When handwriting is ambiguous, choose the reading that is academically correct.
- If the notes contain an error, teach the correct version.

Output rules:
- Plain text only. No Markdown, no LaTeX, no HTML, no code fences.
- Write math with Unicode characters: x², √, ≤, ≥, ≠, π, ×, ÷, →. Write fractions as a/b with parentheses where needed.
- Write in the same language the notes are written in.
- Be accurate. Never invent facts, dates, or formulas.
- If the photos contain no readable study material, set the title to "No study material found" and return empty lists.`;

export const MODE_PROMPT: Record<Mode, string> = {
  practice_test: `Write a practice test from these pages.

- 8 to 10 multiple-choice questions at the difficulty of a real class test.
- Test understanding, not recall of the notes' wording: apply a concept to a new example, solve the same kind of problem with different numbers, compare two ideas, spot the error in a worked solution, or predict an outcome. No trivial word-matching or fill-in-the-definition questions.
- Each question has exactly 4 options and exactly one correct answer. Make the wrong options plausible by basing them on mistakes students really make.
- Do not use "all of the above" or "none of the above". Do not refer to options by letter or position anywhere.
- correctIndex is the 0-based index of the correct option. Vary its position across questions.
- explanation: 1 to 3 sentences on why the correct answer is right and what trap the most tempting wrong answer falls into.
- Number the questions with id starting at 1.
- title: a short name for the topic, 2 to 6 words.`,

  study_guide: `Write a study guide from these pages.

- title: a short name for the topic, 2 to 6 words.
- tldr: 3 to 5 one-sentence takeaways a student should remember walking into the test.
- keyConcepts: 4 to 8 concepts. heading is a short name. summary is 2 to 4 sentences in plain language. Add example when a concrete worked example or real-world case makes the idea click; leave it out otherwise.
- formulasOrRules: every formula, rule, definition, or date worth memorizing, one per entry, each with a few words on what the symbols or terms mean. Return an empty list if the topic has none.
- commonMistakes: 3 to 5 specific errors students make on this material, each with how to avoid it.`,

  flashcards: `Write flashcards from these pages.

- 10 to 12 high-yield cards covering what is most likely to be tested.
- front: one question or prompt, 20 words or fewer.
- back: the answer, 40 words or fewer, complete enough to check yourself against.
- tag: a 1 to 3 word topic label for the card.
- Prefer "why", "how", and "apply it" prompts over bare "define X" prompts where the material allows.
- One idea per card. No duplicate cards.
- title: a short name for the topic, 2 to 6 words.`,

  step_by_step: `Write a step-by-step walkthrough from these pages.

- If the pages show a problem, exercise, or worksheet: pick the most representative problem and solve it step by step, showing the actual work in each step.
- If the pages are conceptual notes: break the core process or idea into the ordered steps a student should follow to understand or carry it out.
- overview: 1 to 2 sentences stating what is being solved or learned and the overall approach.
- steps: 4 to 8 steps in order. stepNumber starts at 1. title is a short action phrase. explanation is 2 to 4 sentences that show the reasoning, including the actual numbers or terms. takeaway is one sentence naming the rule or habit to remember from that step.
- title: a short name for the topic, 2 to 6 words.`,
};

const practiceTestSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.INTEGER },
          question: { type: Type.STRING },
          options: { type: Type.ARRAY, items: { type: Type.STRING } },
          correctIndex: { type: Type.INTEGER },
          explanation: { type: Type.STRING },
        },
        required: ["id", "question", "options", "correctIndex", "explanation"],
        propertyOrdering: ["id", "question", "options", "correctIndex", "explanation"],
      },
    },
  },
  required: ["title", "questions"],
  propertyOrdering: ["title", "questions"],
};

const studyGuideSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    tldr: { type: Type.ARRAY, items: { type: Type.STRING } },
    keyConcepts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          heading: { type: Type.STRING },
          summary: { type: Type.STRING },
          example: { type: Type.STRING },
        },
        required: ["heading", "summary"],
        propertyOrdering: ["heading", "summary", "example"],
      },
    },
    formulasOrRules: { type: Type.ARRAY, items: { type: Type.STRING } },
    commonMistakes: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ["title", "tldr", "keyConcepts", "formulasOrRules", "commonMistakes"],
  propertyOrdering: ["title", "tldr", "keyConcepts", "formulasOrRules", "commonMistakes"],
};

const flashcardsSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    cards: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          front: { type: Type.STRING },
          back: { type: Type.STRING },
          tag: { type: Type.STRING },
        },
        required: ["front", "back"],
        propertyOrdering: ["front", "back", "tag"],
      },
    },
  },
  required: ["title", "cards"],
  propertyOrdering: ["title", "cards"],
};

const stepByStepSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    overview: { type: Type.STRING },
    steps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          stepNumber: { type: Type.INTEGER },
          title: { type: Type.STRING },
          explanation: { type: Type.STRING },
          takeaway: { type: Type.STRING },
        },
        required: ["stepNumber", "title", "explanation", "takeaway"],
        propertyOrdering: ["stepNumber", "title", "explanation", "takeaway"],
      },
    },
  },
  required: ["title", "overview", "steps"],
  propertyOrdering: ["title", "overview", "steps"],
};

export const MODE_SCHEMA: Record<Mode, Schema> = {
  practice_test: practiceTestSchema,
  study_guide: studyGuideSchema,
  flashcards: flashcardsSchema,
  step_by_step: stepByStepSchema,
};
