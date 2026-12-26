import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserApi } from "@/lib/quiz-auth";
import { calculateMixedAttemptScore } from "@/lib/scoring";

type RouteContext = { params: Promise<{ attemptId: string }> };

interface SubmittedAnswerInput {
  questionId: string;
  selectedIndex: number | null;
  timeSpentSeconds?: number;
}

export async function POST(request: Request, context: RouteContext) {
  const { user, errorResponse } = await requireUserApi();
  if (errorResponse) return errorResponse;

  const { attemptId } = await context.params;
  const attempt = await prisma.testAttempt.findUnique({
    where: { id: attemptId },
    include: {
      answers: {
        include: {
          question: {
            select: {
              id: true,
              paper: true,
              correctIndex: true,
            },
          },
        },
      },
    },
  });

  if (!attempt) {
    return NextResponse.json({ error: "Attempt not found." }, { status: 404 });
  }
  if (attempt.userId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (attempt.submittedAt) {
    return NextResponse.json(
      { error: "Attempt has already been submitted." },
      { status: 409 }
    );
  }

  let body: { answers?: unknown };
  try {
    body = (await request.json()) as { answers?: unknown };
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const submittedList = Array.isArray(body.answers) ? body.answers : [];
  const submittedMap = new Map<string, SubmittedAnswerInput>();

  for (const item of submittedList) {
    if (!item || typeof item !== "object") continue;
    const raw = item as Record<string, unknown>;
    if (typeof raw.questionId !== "string") continue;

    let selectedIndex: number | null = null;
    if (raw.selectedIndex !== null && raw.selectedIndex !== undefined) {
      const idx = Number(raw.selectedIndex);
      if (Number.isInteger(idx) && idx >= 0 && idx <= 3) {
        selectedIndex = idx;
      }
    }

    const timeSpentSeconds =
      typeof raw.timeSpentSeconds === "number" &&
      Number.isFinite(raw.timeSpentSeconds) &&
      raw.timeSpentSeconds >= 0
        ? Math.round(raw.timeSpentSeconds)
        : undefined;

    submittedMap.set(raw.questionId, {
      questionId: raw.questionId,
      selectedIndex,
      timeSpentSeconds,
    });
  }

  const scoringItems = attempt.answers.map((ans) => {
    const incoming = submittedMap.get(ans.questionId);
    const selectedIndex = incoming ? incoming.selectedIndex : null;
    return {
      answerId: ans.id,
      questionId: ans.questionId,
      paper: ans.question.paper,
      correctIndex: ans.question.correctIndex,
      selectedIndex,
      isCorrect:
        selectedIndex === null
          ? null
          : selectedIndex === ans.question.correctIndex,
      timeSpentSeconds: incoming?.timeSpentSeconds ?? null,
    };
  });

  const summary = calculateMixedAttemptScore(
    scoringItems.map((item) => ({
      paper: item.paper,
      selectedIndex: item.selectedIndex,
      correctIndex: item.correctIndex,
    }))
  );

  const negativeMarking = 1 / 3;

  await prisma.$transaction([
    ...scoringItems.map((item) =>
      prisma.attemptAnswer.update({
        where: { id: item.answerId },
        data: {
          selectedIndex: item.selectedIndex,
          isCorrect: item.isCorrect,
          timeSpentSeconds: item.timeSpentSeconds,
        },
      })
    ),
    prisma.testAttempt.update({
      where: { id: attempt.id },
      data: {
        submittedAt: new Date(),
        score: summary.rawScore,
        maxScore: summary.maxScore,
        negativeMarking,
      },
    }),
  ]);

  return NextResponse.json({
    attemptId: attempt.id,
    score: summary.rawScore,
    maxScore: summary.maxScore,
    correctCount: summary.correctCount,
    wrongCount: summary.wrongCount,
    unattemptedCount: summary.unattemptedCount,
    accuracyPercent: summary.accuracyPercent,
    negativeMarking,
  });
}
