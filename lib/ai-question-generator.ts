import { GoogleGenAI, Type } from "@google/genai";
import {
  validateQuestionPayload,
  type ValidatedQuestionData,
} from "./question-validation";
import type {
  DifficultyType,
  PaperType,
  QuestionTypeValue,
} from "./upsc-taxonomy";

export class MissingGeminiApiKeyError extends Error {
  constructor() {
    super("GEMINI_API_KEY not configured");
    this.name = "MissingGeminiApiKeyError";
  }
}

export interface GenerateQuestionDraftsParams {
  paper: PaperType;
  subject: string;
  topic: string;
  difficulty: DifficultyType;
  questionType: QuestionTypeValue;
  count: number;
  notes?: string;
  pyqYear?: number | null;
}

export interface GenerateQuestionDraftsResult {
  drafts: ValidatedQuestionData[];
  rejected: number;
}

const QUESTION_TYPE_GUIDANCE: Record<QuestionTypeValue, string> = {
  STANDARD:
    "Use a crisp, conceptual UPSC Prelims question stem testing deep understanding or subtle factual distinctions.",
  STATEMENT_BASED:
    'Include 2 or 3 numbered statements in the stem (e.g., "1. ...\\n2. ...") followed by a UPSC-style question such as "Which of the statements given above is/are correct?" and options like "1 only", "2 only", "Both 1 and 2", "Neither 1 nor 2" (or 3-statement equivalents).',
  ASSERTION_REASON:
    'Format the stem with "Assertion (A): ..." followed by "Reason (R): ..." and use the standard 4 UPSC Assertion-Reason options.',
  MATCH_THE_FOLLOWING:
    "Present pairs or two lists to match in the stem, and provide 4 distinct matching combinations as options.",
};

function buildPrompt(params: GenerateQuestionDraftsParams): string {
  const notesSection = params.notes?.trim()
    ? `\nAdditional context / syllabus focus:\n${params.notes.trim()}\n`
    : "";
  const pyqSection = params.pyqYear
    ? `\nTarget reference year style: ${params.pyqYear}\n`
    : "";

  return `You are an expert UPSC Civil Services Prelims question setter.
Generate exactly ${params.count} high-quality MCQ(s) for:
- Paper: ${params.paper}
- Subject: ${params.subject}
- Topic: ${params.topic}
- Difficulty: ${params.difficulty}
- Question Type: ${params.questionType}
${pyqSection}${notesSection}
Strict formatting and quality rules:
1. ${QUESTION_TYPE_GUIDANCE[params.questionType]}
2. Provide EXACTLY 4 options in the "options" array. Do NOT prefix options with "A)", "B)", "1.", etc.
3. Exactly one option must be unambiguously correct ("correctIndex" integer 0, 1, 2, or 3). The other 3 must be plausible UPSC-level distractors.
4. Provide EXACTLY 4 explanations in the "explanations" array. Each explanation must specifically explain why that corresponding option (0 through 3) is right or wrong. Do not write generic filler.
5. Optionally include a short "source" string (e.g., "NCERT Class XI", "Indian Polity - Laxmikanth", or "AI Draft").
6. Return STRICT JSON only (an array of ${params.count} objects) with no markdown fences or extra commentary.`;
}

function stripCodeFences(text: string): string {
  const trimmed = text.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

export async function generateQuestionDrafts(
  params: GenerateQuestionDraftsParams
): Promise<GenerateQuestionDraftsResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new MissingGeminiApiKeyError();
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const ai = new GoogleGenAI({ apiKey });

  const response = await ai.models.generateContent({
    model,
    contents: buildPrompt(params),
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            stem: { type: Type.STRING },
            options: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            correctIndex: { type: Type.INTEGER },
            explanations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            source: { type: Type.STRING },
          },
          required: ["stem", "options", "correctIndex", "explanations"],
        },
      },
    },
  });

  const rawText = response.text ?? "";
  const cleaned = stripCodeFences(rawText);
  const parsed: unknown = JSON.parse(cleaned);

  if (!Array.isArray(parsed)) {
    throw new Error("Gemini did not return a JSON array.");
  }

  const drafts: ValidatedQuestionData[] = [];
  let rejected = 0;

  for (const item of parsed) {
    const obj =
      item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const validation = validateQuestionPayload({
      paper: params.paper,
      subject: params.subject,
      topic: params.topic,
      difficulty: params.difficulty,
      questionType: params.questionType,
      pyqYear: params.pyqYear ?? null,
      stem: obj.stem,
      options: obj.options,
      correctIndex: obj.correctIndex,
      explanations: obj.explanations,
      source: typeof obj.source === "string" ? obj.source : "AI Draft",
    });

    if (validation.valid && validation.data) {
      drafts.push(validation.data);
    } else {
      rejected++;
    }
  }

  return { drafts, rejected };
}
