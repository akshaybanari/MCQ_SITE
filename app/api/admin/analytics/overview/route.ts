import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-auth";

function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function calcAccuracy(correct: number, attempted: number): number {
  return attempted > 0 ? roundTwo((correct / attempted) * 100) : 0;
}

export async function GET(request: Request) {
  const { errorResponse } = await requireAdminApi();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId")?.trim() || "";
  const daysParam = Number(searchParams.get("days") || "90");
  const days =
    Number.isInteger(daysParam) && daysParam > 0 && daysParam <= 3650
      ? daysParam
      : 90;

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);

  const [attempts, allUsers, allQuestionTopics] = await Promise.all([
    prisma.testAttempt.findMany({
      where: {
        submittedAt: { not: null, gte: cutoff },
        ...(userId ? { userId } : {}),
      },
      orderBy: { submittedAt: "desc" },
      include: {
        user: {
          select: { id: true, email: true, name: true },
        },
        answers: {
          include: {
            question: {
              select: {
                paper: true,
                subject: true,
                topic: true,
                difficulty: true,
              },
            },
          },
        },
      },
    }),
    prisma.user.findMany({
      orderBy: { email: "asc" },
      select: { id: true, email: true, name: true },
    }),
    prisma.question.groupBy({
      by: ["subject", "topic"],
    }),
  ]);

  let totalQuestionsAttempted = 0;
  let totalCorrect = 0;
  let totalWrong = 0;
  let totalUnattempted = 0;
  let totalTimeSeconds = 0;

  const subjectMap = new Map<
    string,
    {
      subject: string;
      paper: string;
      attempted: number;
      correct: number;
      wrong: number;
      attemptIds: Set<string>;
    }
  >();

  const topicMap = new Map<
    string,
    { subject: string; topic: string; attempted: number; correct: number }
  >();

  const difficultyMap = new Map<
    string,
    { difficulty: string; attempted: number; correct: number }
  >();

  const userMap = new Map<
    string,
    {
      id: string;
      email: string;
      name: string | null;
      totalAttempts: number;
      attempted: number;
      correct: number;
      wrong: number;
      subjectStats: Map<string, { subject: string; attempted: number; correct: number }>;
    }
  >();

  const trendCutoff = new Date();
  trendCutoff.setDate(trendCutoff.getDate() - 30);
  const trendMap = new Map<string, { date: string; attempted: number; correct: number }>();

  const recentAttempts = [];

  for (const att of attempts) {
    let attCorrect = 0;
    let attWrong = 0;
    let attUnattempted = 0;

    let userEntry = userMap.get(att.user.id);
    if (!userEntry) {
      userEntry = {
        id: att.user.id,
        email: att.user.email,
        name: att.user.name,
        totalAttempts: 0,
        attempted: 0,
        correct: 0,
        wrong: 0,
        subjectStats: new Map(),
      };
      userMap.set(att.user.id, userEntry);
    }
    userEntry.totalAttempts++;

    const submittedDate = att.submittedAt ?? att.startedAt;
    const dateKey = submittedDate.toISOString().slice(0, 10);
    const inTrendWindow = submittedDate >= trendCutoff;

    for (const ans of att.answers) {
      totalTimeSeconds += ans.timeSpentSeconds ?? 0;

      if (ans.selectedIndex === null || ans.selectedIndex === undefined) {
        totalUnattempted++;
        attUnattempted++;
        continue;
      }

      const isCorrect = Boolean(ans.isCorrect);
      totalQuestionsAttempted++;
      if (isCorrect) {
        totalCorrect++;
        attCorrect++;
      } else {
        totalWrong++;
        attWrong++;
      }

      const q = ans.question;

      // By subject
      const subEntry = subjectMap.get(q.subject) ?? {
        subject: q.subject,
        paper: q.paper,
        attempted: 0,
        correct: 0,
        wrong: 0,
        attemptIds: new Set<string>(),
      };
      subEntry.attempted++;
      if (isCorrect) subEntry.correct++;
      else subEntry.wrong++;
      subEntry.attemptIds.add(att.id);
      subjectMap.set(q.subject, subEntry);

      // By topic
      const topicKey = `${q.subject}::${q.topic}`;
      const topEntry = topicMap.get(topicKey) ?? {
        subject: q.subject,
        topic: q.topic,
        attempted: 0,
        correct: 0,
      };
      topEntry.attempted++;
      if (isCorrect) topEntry.correct++;
      topicMap.set(topicKey, topEntry);

      // By difficulty
      const diffEntry = difficultyMap.get(q.difficulty) ?? {
        difficulty: q.difficulty,
        attempted: 0,
        correct: 0,
      };
      diffEntry.attempted++;
      if (isCorrect) diffEntry.correct++;
      difficultyMap.set(q.difficulty, diffEntry);

      // By user
      userEntry.attempted++;
      if (isCorrect) userEntry.correct++;
      else userEntry.wrong++;
      const userSub = userEntry.subjectStats.get(q.subject) ?? {
        subject: q.subject,
        attempted: 0,
        correct: 0,
      };
      userSub.attempted++;
      if (isCorrect) userSub.correct++;
      userEntry.subjectStats.set(q.subject, userSub);

      // Trend (last 30 days)
      if (inTrendWindow) {
        const tEntry = trendMap.get(dateKey) ?? {
          date: dateKey,
          attempted: 0,
          correct: 0,
        };
        tEntry.attempted++;
        if (isCorrect) tEntry.correct++;
        trendMap.set(dateKey, tEntry);
      }
    }

    if (recentAttempts.length < 20) {
      const attAttempted = attCorrect + attWrong;
      recentAttempts.push({
        id: att.id,
        userId: att.user.id,
        userEmail: att.user.email,
        userName: att.user.name,
        startedAt: att.startedAt,
        submittedAt: att.submittedAt,
        score: att.score ?? 0,
        maxScore: att.maxScore ?? 0,
        mode: att.mode,
        correctCount: attCorrect,
        wrongCount: attWrong,
        unattemptedCount: attUnattempted,
        accuracyPercent: calcAccuracy(attCorrect, attAttempted),
      });
    }
  }

  const bySubject = Array.from(subjectMap.values())
    .map((s) => ({
      subject: s.subject,
      paper: s.paper,
      attempted: s.attempted,
      correct: s.correct,
      wrong: s.wrong,
      accuracyPercent: calcAccuracy(s.correct, s.attempted),
      attemptCount: s.attemptIds.size,
    }))
    .sort((a, b) => b.accuracyPercent - a.accuracyPercent);

  const byTopic = Array.from(topicMap.values())
    .map((t) => ({
      subject: t.subject,
      topic: t.topic,
      attempted: t.attempted,
      correct: t.correct,
      accuracyPercent: calcAccuracy(t.correct, t.attempted),
    }))
    .sort((a, b) => b.accuracyPercent - a.accuracyPercent);

  const byDifficulty = Array.from(difficultyMap.values()).map((d) => ({
    difficulty: d.difficulty,
    attempted: d.attempted,
    correct: d.correct,
    accuracyPercent: calcAccuracy(d.correct, d.attempted),
  }));

  const byUser = Array.from(userMap.values()).map((u) => ({
    id: u.id,
    email: u.email,
    name: u.name,
    totalAttempts: u.totalAttempts,
    attempted: u.attempted,
    correct: u.correct,
    wrong: u.wrong,
    accuracyPercent: calcAccuracy(u.correct, u.attempted),
    subjects: Array.from(u.subjectStats.values()).map((s) => ({
      subject: s.subject,
      attempted: s.attempted,
      correct: s.correct,
      accuracyPercent: calcAccuracy(s.correct, s.attempted),
    })),
  }));

  const trend = Array.from(trendMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((t) => ({
      date: t.date,
      attempted: t.attempted,
      correct: t.correct,
      accuracyPercent: calcAccuracy(t.correct, t.attempted),
    }));

  const weakTopics = byTopic
    .filter((t) => t.attempted >= 3)
    .sort((a, b) => a.accuracyPercent - b.accuracyPercent)
    .slice(0, 10);

  const attemptedTopicKeys = new Set(topicMap.keys());
  const coverageGaps = allQuestionTopics
    .filter((qt) => !attemptedTopicKeys.has(`${qt.subject}::${qt.topic}`))
    .map((qt) => ({ subject: qt.subject, topic: qt.topic }));

  return NextResponse.json({
    summary: {
      totalAttempts: attempts.length,
      totalQuestionsAttempted,
      totalCorrect,
      totalWrong,
      totalUnattempted,
      overallAccuracyPercent: calcAccuracy(totalCorrect, totalQuestionsAttempted),
      totalTimeSeconds,
    },
    bySubject,
    byTopic,
    byDifficulty,
    byUser,
    recentAttempts,
    trend,
    weakTopics,
    coverageGaps,
    users: allUsers,
  });
}
