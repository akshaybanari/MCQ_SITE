import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserApi } from "@/lib/quiz-auth";
import { calculateMixedAttemptScore } from "@/lib/scoring";

type RouteContext = { params: Promise<{ attemptId: string }> };

export async function GET(_request: Request, context: RouteContext) {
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
              subject: true,
              topic: true,
              questionType: true,
              difficulty: true,
              stem: true,
              options: true,
              correctIndex: true,
              explanations: true,
              pyqYear: true,
              source: true,
            },
          },
        },
      },
    },
  });

  if (!attempt) {
    return NextResponse.json({ error: "Attempt not found." }, { status: 404 });
  }
  if (attempt.userId !== user.id && user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!attempt.submittedAt) {
    return NextResponse.json(
      { error: "Attempt has not been submitted yet." },
      { status: 409 }
    );
  }

  const config =
    attempt.configJson && typeof attempt.configJson === "object"
      ? (attempt.configJson as Record<string, unknown>)
      : {};
  const questionIds = Array.isArray(config.questionIds)
    ? (config.questionIds as string[])
    : [];

  const answerByQuestionId = new Map(
    attempt.answers.map((a) => [a.questionId, a])
  );
  const orderedAnswers =
    questionIds.length > 0
      ? questionIds
          .map((id) => answerByQuestionId.get(id))
          .filter((a): a is NonNullable<typeof a> => Boolean(a))
      : attempt.answers;

  const scoreSummary = calculateMixedAttemptScore(
    orderedAnswers.map((a) => ({
      paper: a.question.paper,
      selectedIndex: a.selectedIndex,
      correctIndex: a.question.correctIndex,
    }))
  );

  const review = orderedAnswers.map((a) => ({
    questionId: a.question.id,
    paper: a.question.paper,
    stem: a.question.stem,
    options: a.question.options,
    correctIndex: a.question.correctIndex,
    explanations: a.question.explanations,
    selectedIndex: a.selectedIndex,
    isCorrect: a.isCorrect,
    timeSpentSeconds: a.timeSpentSeconds,
    subject: a.question.subject,
    topic: a.question.topic,
    difficulty: a.question.difficulty,
    questionType: a.question.questionType,
    pyqYear: a.question.pyqYear,
    source: a.question.source,
  }));

  return NextResponse.json({
    attempt: {
      id: attempt.id,
      mode: attempt.mode,
      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,
      score: attempt.score ?? scoreSummary.rawScore,
      maxScore: attempt.maxScore ?? scoreSummary.maxScore,
      negativeMarking: attempt.negativeMarking ?? 1 / 3,
      correctCount: scoreSummary.correctCount,
      wrongCount: scoreSummary.wrongCount,
      unattemptedCount: scoreSummary.unattemptedCount,
      accuracyPercent: scoreSummary.accuracyPercent,
    },
    review,
  });
}
