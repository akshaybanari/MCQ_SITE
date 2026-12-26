"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

interface SubjectStat {
  subject: string;
  paper: string;
  attempted: number;
  correct: number;
  wrong: number;
  accuracyPercent: number;
  attemptCount: number;
}

interface TopicStat {
  subject: string;
  topic: string;
  attempted: number;
  correct: number;
  accuracyPercent: number;
}

interface DifficultyStat {
  difficulty: string;
  attempted: number;
  correct: number;
  accuracyPercent: number;
}

interface RecentAttemptRow {
  id: string;
  userId: string;
  userEmail: string;
  userName: string | null;
  startedAt: string;
  submittedAt: string | null;
  score: number;
  maxScore: number;
  mode: string;
  correctCount: number;
  wrongCount: number;
  accuracyPercent: number;
}

interface TrendPoint {
  date: string;
  attempted: number;
  correct: number;
  accuracyPercent: number;
}

interface UserOption {
  id: string;
  email: string;
  name: string | null;
}

interface OverviewData {
  summary: {
    totalAttempts: number;
    totalQuestionsAttempted: number;
    totalCorrect: number;
    totalWrong: number;
    totalUnattempted: number;
    overallAccuracyPercent: number;
    totalTimeSeconds: number;
  };
  bySubject: SubjectStat[];
  byTopic: TopicStat[];
  byDifficulty: DifficultyStat[];
  recentAttempts: RecentAttemptRow[];
  trend: TrendPoint[];
  weakTopics: TopicStat[];
  coverageGaps: Array<{ subject: string; topic: string }>;
  users: UserOption[];
}

function getAccuracyColor(pct: number): string {
  if (pct >= 70) return "bg-emerald-500";
  if (pct >= 50) return "bg-amber-500";
  return "bg-rose-500";
}

function getAccuracyBadgeVariant(pct: number) {
  if (pct >= 70) return "emerald" as const;
  if (pct >= 50) return "amber" as const;
  return "rose" as const;
}

function AccuracyTrendChart({ data }: { data: TrendPoint[] }) {
  if (data.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-slate-500">
        No submitted attempts in the last 30 days.
      </p>
    );
  }

  const width = 640;
  const height = 220;
  const padX = 40;
  const padY = 24;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;

  const points = data.map((d, idx) => {
    const x =
      data.length === 1
        ? padX + chartW / 2
        : padX + (idx / (data.length - 1)) * chartW;
    const y = padY + chartH - (d.accuracyPercent / 100) * chartH;
    return { ...d, x, y };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-56 w-full min-w-[480px]"
        role="img"
        aria-label="Accuracy trend over the last 30 days"
      >
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = padY + chartH - (tick / 100) * chartH;
          return (
            <g key={tick}>
              <line
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray="4 4"
              />
              <text
                x={padX - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 text-[10px]"
              >
                {tick}%
              </text>
            </g>
          );
        })}

        {points.length > 1 && (
          <polyline
            fill="none"
            stroke="#4f46e5"
            strokeWidth="2.5"
            points={polyline}
          />
        )}

        {points.map((p) => (
          <g key={p.date}>
            <circle cx={p.x} cy={p.y} r="4.5" fill="#4f46e5" stroke="#ffffff" strokeWidth="1.5" />
            <title>
              {`${p.date}: ${p.accuracyPercent}% (${p.correct}/${p.attempted})`}
            </title>
            <text
              x={p.x}
              y={height - 4}
              textAnchor="middle"
              className="fill-slate-500 text-[10px]"
            >
              {p.date.slice(5)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [userId, setUserId] = useState("");
  const [days, setDays] = useState("90");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const params = new URLSearchParams();
        params.set("days", days);
        if (userId) params.set("userId", userId);

        const response = await fetch(
          `/api/admin/analytics/overview?${params.toString()}`
        );
        const json = await response.json();
        if (cancelled) return;
        if (!response.ok) {
          setError(json?.error ?? "Failed to load analytics.");
          return;
        }
        setError(null);
        setData(json as OverviewData);
      } catch {
        if (!cancelled) setError("Network error while loading analytics.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [days, userId]);

  const qualifiedSubjects = (data?.bySubject ?? []).filter(
    (s) => s.attempted >= 3
  );
  const strongestSubjects = qualifiedSubjects.slice(0, 2);
  const weakestSubjects = [...qualifiedSubjects]
    .sort((a, b) => a.accuracyPercent - b.accuracyPercent)
    .slice(0, 2);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Analytics Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Test performance, subject accuracy, topic gaps, and recent user
            attempts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {data && data.users.length > 0 && (
            <select
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20"
            >
              <option value="">All Users</option>
              {data.users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.email}
                </option>
              ))}
            </select>
          )}

          <select
            value={days}
            onChange={(e) => setDays(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20"
          >
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="365">Last 365 days</option>
          </select>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error}
        </div>
      )}

      {isLoading ? (
        <Card className="p-10 text-center text-sm text-slate-500">
          Loading analytics...
        </Card>
      ) : data ? (
        <>
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Card className="p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Total Attempts
              </p>
              <p className="mt-1.5 text-2xl font-bold text-slate-900">
                {data.summary.totalAttempts}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Overall Accuracy
              </p>
              <p className="mt-1.5 text-2xl font-bold text-indigo-600">
                {data.summary.overallAccuracyPercent}%
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Total Correct
              </p>
              <p className="mt-1.5 text-2xl font-bold text-emerald-600">
                {data.summary.totalCorrect}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Total Wrong
              </p>
              <p className="mt-1.5 text-2xl font-bold text-rose-600">
                {data.summary.totalWrong}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Questions Answered
              </p>
              <p className="mt-1.5 text-2xl font-bold text-slate-900">
                {data.summary.totalQuestionsAttempted}
              </p>
            </Card>
          </section>

          <section className="grid gap-4 md:grid-cols-2">
            <Card className="p-6">
              <h2 className="text-base font-semibold text-slate-900">
                Strongest Subjects
              </h2>
              <p className="text-xs text-slate-500">
                Top 2 subjects (minimum 3 answered questions)
              </p>
              {strongestSubjects.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  Not enough data yet.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {strongestSubjects.map((s) => (
                    <li
                      key={s.subject}
                      className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm"
                    >
                      <span className="font-medium text-emerald-950">
                        {s.subject}
                      </span>
                      <Badge variant="emerald">
                        {s.accuracyPercent}% ({s.correct}/{s.attempted})
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="p-6">
              <h2 className="text-base font-semibold text-slate-900">
                Weakest Subjects
              </h2>
              <p className="text-xs text-slate-500">
                Bottom 2 subjects (minimum 3 answered questions)
              </p>
              {weakestSubjects.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  Not enough data yet.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {weakestSubjects.map((s) => (
                    <li
                      key={s.subject}
                      className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm"
                    >
                      <span className="font-medium text-rose-950">
                        {s.subject}
                      </span>
                      <Badge variant="rose">
                        {s.accuracyPercent}% ({s.correct}/{s.attempted})
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <Card className="p-6">
              <h2 className="text-base font-semibold text-slate-900">
                Subject-wise Performance
              </h2>
              {data.bySubject.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">
                  No subject attempts recorded yet.
                </p>
              ) : (
                <div className="mt-4 space-y-4">
                  {data.bySubject.map((s) => (
                    <div key={s.subject} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-900">
                          {s.subject}{" "}
                          <span className="text-xs text-slate-500">
                            ({s.paper})
                          </span>
                        </span>
                        <span className="text-xs font-semibold text-slate-700">
                          {s.correct}/{s.attempted} ({s.accuracyPercent}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all ${getAccuracyColor(s.accuracyPercent)}`}
                          style={{
                            width: `${Math.min(100, s.accuracyPercent)}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-6">
              <h2 className="text-base font-semibold text-slate-900">
                Accuracy Trend (Last 30 Days)
              </h2>
              <div className="mt-4">
                <AccuracyTrendChart data={data.trend} />
              </div>
            </Card>
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <Card className="p-6">
              <h2 className="text-base font-semibold text-slate-900">
                Strong vs Weak Topics
              </h2>
              {data.byTopic.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">
                  No topic attempts recorded yet.
                </p>
              ) : (
                <div className="mt-4 max-h-72 divide-y divide-slate-200 overflow-y-auto text-sm">
                  {data.byTopic.map((t) => {
                    const isWeak = t.attempted >= 3 && t.accuracyPercent < 50;
                    return (
                      <div
                        key={`${t.subject}-${t.topic}`}
                        className={`flex items-center justify-between gap-3 py-2.5 ${
                          isWeak ? "rounded bg-rose-50/70 px-2" : ""
                        }`}
                      >
                        <div>
                          <p className="font-medium text-slate-900">{t.topic}</p>
                          <p className="text-xs text-slate-500">{t.subject}</p>
                        </div>
                        <Badge
                          variant={getAccuracyBadgeVariant(t.accuracyPercent)}
                        >
                          {t.accuracyPercent}% ({t.correct}/{t.attempted})
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <div className="space-y-6">
              <Card className="p-6">
                <h2 className="text-base font-semibold text-slate-900">
                  Difficulty Breakdown
                </h2>
                {data.byDifficulty.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">
                    No difficulty data yet.
                  </p>
                ) : (
                  <table className="mt-4 w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase text-slate-500">
                        <th className="py-2">Difficulty</th>
                        <th className="py-2">Correct / Attempted</th>
                        <th className="py-2 text-right">Accuracy</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.byDifficulty.map((d) => (
                        <tr key={d.difficulty}>
                          <td className="py-2.5 font-medium text-slate-900">
                            {d.difficulty}
                          </td>
                          <td className="py-2.5 text-slate-700">
                            {d.correct} / {d.attempted}
                          </td>
                          <td className="py-2.5 text-right font-semibold text-slate-900">
                            {d.accuracyPercent}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Card>

              {data.coverageGaps.length > 0 && (
                <Card className="p-6">
                  <h2 className="text-base font-semibold text-slate-900">
                    Coverage Gaps (0 Attempts)
                  </h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {data.coverageGaps.slice(0, 12).map((gap) => (
                      <Badge
                        key={`${gap.subject}-${gap.topic}`}
                        variant="neutral"
                      >
                        {gap.subject}: {gap.topic}
                      </Badge>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          </section>

          <Card className="overflow-hidden">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Recent Attempts
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">Accuracy</th>
                    <th className="px-4 py-3 text-right">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {data.recentAttempts.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-slate-500"
                      >
                        No submitted attempts found.
                      </td>
                    </tr>
                  ) : (
                    data.recentAttempts.map((att) => (
                      <tr
                        key={att.id}
                        className="odd:bg-white even:bg-slate-50/50 hover:bg-indigo-50/30 transition"
                      >
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                          {new Date(
                            att.submittedAt ?? att.startedAt
                          ).toLocaleString()}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                          {att.userEmail}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Badge variant="indigo">
                            {att.mode.toUpperCase()}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                          {att.score} / {att.maxScore}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Badge
                            variant={getAccuracyBadgeVariant(
                              att.accuracyPercent
                            )}
                          >
                            {att.accuracyPercent}%
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <Link
                            href={`/admin/analytics/attempts/${att.id}`}
                            className="font-semibold text-indigo-600 hover:underline"
                          >
                            View Detail →
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      ) : null}
    </div>
  );
}
