import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserApi } from "@/lib/quiz-auth";

export async function GET() {
  const { errorResponse } = await requireUserApi();
  if (errorResponse) return errorResponse;

  const grouped = await prisma.question.groupBy({
    by: ["paper", "subject", "topic"],
    _count: { _all: true },
    orderBy: [{ paper: "asc" }, { subject: "asc" }, { topic: "asc" }],
  });

  const subjectMap = new Map<
    string,
    {
      subject: string;
      paper: string;
      count: number;
      topics: Array<{ topic: string; count: number }>;
    }
  >();

  let totalQuestions = 0;
  const paperCounts: Record<string, number> = { GS1: 0, CSAT: 0 };

  for (const row of grouped) {
    const cnt = row._count._all;
    totalQuestions += cnt;
    paperCounts[row.paper] = (paperCounts[row.paper] ?? 0) + cnt;

    const existing = subjectMap.get(row.subject);
    if (existing) {
      existing.count += cnt;
      existing.topics.push({ topic: row.topic, count: cnt });
    } else {
      subjectMap.set(row.subject, {
        subject: row.subject,
        paper: row.paper,
        count: cnt,
        topics: [{ topic: row.topic, count: cnt }],
      });
    }
  }

  return NextResponse.json({
    totalQuestions,
    paperCounts,
    subjects: Array.from(subjectMap.values()),
  });
}
