import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserApi } from "@/lib/quiz-auth";

export async function GET() {
  const { user, errorResponse } = await requireUserApi();
  if (errorResponse) return errorResponse;

  const attempts = await prisma.testAttempt.findMany({
    where: { userId: user.id },
    orderBy: { startedAt: "desc" },
    take: 10,
    select: {
      id: true,
      mode: true,
      startedAt: true,
      submittedAt: true,
      score: true,
      maxScore: true,
      configJson: true,
    },
  });

  return NextResponse.json({ attempts });
}
