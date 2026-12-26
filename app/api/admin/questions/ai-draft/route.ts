import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-auth";
import {
  MissingGeminiApiKeyError,
  generateQuestionDrafts,
} from "@/lib/ai-question-generator";
import {
  DIFFICULTIES,
  PAPERS,
  QUESTION_TYPES,
  type DifficultyType,
  type PaperType,
  type QuestionTypeValue,
} from "@/lib/upsc-taxonomy";

export async function POST(request: Request) {
  const { errorResponse } = await requireAdminApi();
  if (errorResponse) return errorResponse;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const paper =
    typeof body.paper === "string" ? body.paper.trim().toUpperCase() : "";
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const topic = typeof body.topic === "string" ? body.topic.trim() : "";
  const difficulty =
    typeof body.difficulty === "string"
      ? body.difficulty.trim().toUpperCase()
      : "MEDIUM";
  const questionType =
    typeof body.questionType === "string"
      ? body.questionType.trim().toUpperCase()
      : "STANDARD";
  const count = Number(body.count ?? 1);
  const notes = typeof body.notes === "string" ? body.notes : undefined;

  let pyqYear: number | null = null;
  if (
    body.pyqYear !== undefined &&
    body.pyqYear !== null &&
    String(body.pyqYear).trim() !== ""
  ) {
    const parsedYear = Number(body.pyqYear);
    if (!Number.isInteger(parsedYear) || parsedYear < 1950 || parsedYear > 2100) {
      return NextResponse.json(
        { error: "pyqYear must be a valid 4-digit year." },
        { status: 400 }
      );
    }
    pyqYear = parsedYear;
  }

  if (!PAPERS.includes(paper as PaperType)) {
    return NextResponse.json(
      { error: "paper must be GS1 or CSAT." },
      { status: 400 }
    );
  }
  if (!subject || !topic) {
    return NextResponse.json(
      { error: "subject and topic are required." },
      { status: 400 }
    );
  }
  if (!DIFFICULTIES.includes(difficulty as DifficultyType)) {
    return NextResponse.json(
      { error: "Invalid difficulty." },
      { status: 400 }
    );
  }
  if (!QUESTION_TYPES.includes(questionType as QuestionTypeValue)) {
    return NextResponse.json(
      { error: "Invalid questionType." },
      { status: 400 }
    );
  }
  if (!Number.isInteger(count) || count < 1 || count > 10) {
    return NextResponse.json(
      { error: "count must be an integer between 1 and 10." },
      { status: 400 }
    );
  }

  try {
    const result = await generateQuestionDrafts({
      paper: paper as PaperType,
      subject,
      topic,
      difficulty: difficulty as DifficultyType,
      questionType: questionType as QuestionTypeValue,
      count,
      notes,
      pyqYear,
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof MissingGeminiApiKeyError) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY not configured" },
        { status: 500 }
      );
    }

    const message =
      err instanceof Error ? err.message : "Failed to generate drafts via Gemini.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
