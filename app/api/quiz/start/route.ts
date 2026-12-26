import { NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUserApi } from "@/lib/quiz-auth";
import { PAPERS, type PaperType } from "@/lib/upsc-taxonomy";

const VALID_MODES = ["subject", "topic", "mixed"] as const;
type QuizMode = (typeof VALID_MODES)[number];

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireUserApi();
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

  const mode = typeof body.mode === "string" ? body.mode.trim() : "";
  if (!VALID_MODES.includes(mode as QuizMode)) {
    return NextResponse.json(
      { error: "mode must be subject, topic, or mixed." },
      { status: 400 }
    );
  }

  const rawCount = Number(body.count ?? 10);
  if (!Number.isInteger(rawCount) || rawCount < 5 || rawCount > 50) {
    return NextResponse.json(
      { error: "count must be an integer between 5 and 50." },
      { status: 400 }
    );
  }

  const subject =
    typeof body.subject === "string" && body.subject.trim()
      ? body.subject.trim()
      : null;
  const topic =
    typeof body.topic === "string" && body.topic.trim()
      ? body.topic.trim()
      : null;
  const paperRaw =
    typeof body.paper === "string" && body.paper.trim()
      ? body.paper.trim().toUpperCase()
      : null;

  if (paperRaw && !PAPERS.includes(paperRaw as PaperType)) {
    return NextResponse.json(
      { error: "paper must be GS1 or CSAT." },
      { status: 400 }
    );
  }

  if (mode === "subject" && !subject) {
    return NextResponse.json(
      { error: "subject is required for subject mode." },
      { status: 400 }
    );
  }
  if (mode === "topic" && (!subject || !topic)) {
    return NextResponse.json(
      { error: "subject and topic are required for topic mode." },
      { status: 400 }
    );
  }

  let timerSeconds: number | null = null;
  if (body.timerSeconds !== undefined && body.timerSeconds !== null) {
    const parsedTimer = Number(body.timerSeconds);
    if (!Number.isInteger(parsedTimer) || parsedTimer <= 0) {
      return NextResponse.json(
        { error: "timerSeconds must be a positive integer." },
        { status: 400 }
      );
    }
    timerSeconds = parsedTimer;
  }

  const where: Prisma.QuestionWhereInput = {};
  if (mode === "subject" && subject) {
    where.subject = subject;
  } else if (mode === "topic" && subject && topic) {
    where.subject = subject;
    where.topic = topic;
  } else if (mode === "mixed" && paperRaw) {
    where.paper = paperRaw as PaperType;
  }

  const matching = await prisma.question.findMany({
    where,
    select: {
      id: true,
      paper: true,
      subject: true,
      topic: true,
      questionType: true,
      difficulty: true,
      stem: true,
      options: true,
    },
  });

  if (matching.length === 0) {
    return NextResponse.json(
      { error: "No questions match the selected filters." },
      { status: 400 }
    );
  }

  const selected = shuffleArray(matching).slice(0, rawCount);
  const questionIds = selected.map((q) => q.id);

  const attempt = await prisma.testAttempt.create({
    data: {
      userId: user.id,
      mode,
      configJson: {
        subject,
        topic,
        paper: paperRaw,
        count: selected.length,
        timerSeconds,
        questionIds,
      },
      answers: {
        create: questionIds.map((questionId) => ({
          questionId,
          selectedIndex: null,
          isCorrect: null,
        })),
      },
    },
    select: {
      id: true,
      startedAt: true,
    },
  });

  return NextResponse.json({
    attemptId: attempt.id,
    startedAt: attempt.startedAt,
    timerSeconds,
    questions: selected,
  });
}
