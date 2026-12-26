import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserApi } from "@/lib/quiz-auth";

type RouteContext = { params: Promise<{ attemptId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { user, errorResponse } = await requireUserApi();
  if (errorResponse) return errorResponse;

  const { attemptId } = await context.params;
  const attempt = await prisma.testAttempt.findUnique({
    where: { id: attemptId },
    select: {
      id: true,
      userId: true,
      mode: true,
      startedAt: true,
      submittedAt: true,
      configJson: true,
      answers: {
        select: {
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

  if (attempt.submittedAt) {
    return NextResponse.json({
      submitted: true,
      attemptId: attempt.id,
    });
  }

  const config =
    attempt.configJson && typeof attempt.configJson === "object"
      ? (attempt.configJson as Record<string, unknown>)
      : {};
  const questionIds = Array.isArray(config.questionIds)
    ? (config.questionIds as string[])
    : [];
  const timerSeconds =
    typeof config.timerSeconds === "number" ? config.timerSeconds : null;

  const byId = new Map(attempt.answers.map((a) => [a.question.id, a.question]));
  const orderedQuestions =
    questionIds.length > 0
      ? questionIds
          .map((id) => byId.get(id))
          .filter((q): q is NonNullable<typeof q> => Boolean(q))
      : attempt.answers.map((a) => a.question);

  return NextResponse.json({
    submitted: false,
    attemptId: attempt.id,
    mode: attempt.mode,
    startedAt: attempt.startedAt,
    timerSeconds,
    questions: orderedQuestions,
  });
}
