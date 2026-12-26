"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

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
  return "bg-red-500";
}

function getAccuracyBadge(pct: number): string {
  if (pct >= 70) return "bg-emerald-50 text-emerald-800";
  if (pct >= 50) return "bg-amber-50 text-amber-800";
  return "bg-red-50 text-red-700";
}

function AccuracyTrendChart({ data }: { data: TrendPoint[] }) {
  if (data.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-zinc-500">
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
                stroke="#e4e4e7"
                strokeDasharray="4 4"
              />
              <text
                x={padX - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-zinc-500 text-[10px]"
              >
                {tick}%
              </text>
            </g>
          );
        })}

        {points.length > 1 && (
          <polyline
            fill="none"
            stroke="#18181b"
            strokeWidth="2.5"
            points={polyline}
          />
        )}

        {points.map((p) => (
          <g key={p.date}>
            <circle cx={p.x} cy={p.y} r="4" fill="#18181b" />
            <title>
              {`${p.date}: ${p.accuracyPercent}% (${p.correct}/${p.attempted})`}
            </title>
            <text
              x={p.x}
              y={height - 4}
              textAnchor="middle"
              className="fill-zinc-500 text-[10px]"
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

  const fetchOverview = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("days", days);
      if (userId) params.set("userId", userId);

      const response = await fetch(
        `/api/admin/analytics/overview?${params.toString()}`
      );
      const json = await response.json();
      if (!response.ok) {
        setError(json?.error ?? "Failed to load analytics.");
        return;
      }
      setData(json as OverviewData);
    } catch {
      setError("Network error while loading analytics.");
    } finally {
      setIsLoading(false);
    }
  }, [days, userId]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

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
          <h1 className="text-2xl font-semibold text-zinc-900">
            Analytics Dashboard
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Test performance, subject accuracy, topic gaps, and recent user
            attempts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {data && data.users.length > 0 && (
            <select
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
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
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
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
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
          Loading analytics...
        </div>
      ) : data ? (
        <>
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase text-zinc-500">
                Total Attempts
              </p>
              <p className="mt-1 text-2xl font-bold text-zinc-900">
                {data.summary.totalAttempts}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase text-zinc-500">
                Overall Accuracy
              </p>
              <p className="mt-1 text-2xl font-bold text-zinc-900">
                {data.summary.overallAccuracyPercent}%
              </p>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase text-zinc-500">
                Total Correct
              </p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">
                {data.summary.totalCorrect}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase text-zinc-500">
                Total Wrong
              </p>
              <p className="mt-1 text-2xl font-bold text-red-600">
                {data.summary.totalWrong}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase text-zinc-500">
                Questions Answered
              </p>
              <p className="mt-1 text-2xl font-bold text-zinc-900">
                {data.summary.totalQuestionsAttempted}
              </p>
            </div>
          </section>

          <section className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-zinc-900">
                Strongest Subjects
              </h2>
              <p className="text-xs text-zinc-500">
                Top 2 subjects (minimum 3 answered questions)
              </p>
              {strongestSubjects.length === 0 ? (
                <p className="mt-3 text-sm text-zinc-500">
                  Not enough data yet.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {strongestSubjects.map((s) => (
                    <li
                      key={s.subject}
                      className="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2 text-sm"
                    >
                      <span className="font-medium text-emerald-950">
                        {s.subject}
                      </span>
                      <span className="font-semibold text-emerald-800">
                        {s.accuracyPercent}% ({s.correct}/{s.attempted})
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-zinc-900">
                Weakest Subjects
              </h2>
              <p className="text-xs text-zinc-500">
                Bottom 2 subjects (minimum 3 answered questions)
              </p>
              {weakestSubjects.length === 0 ? (
                <p className="mt-3 text-sm text-zinc-500">
                  Not enough data yet.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {weakestSubjects.map((s) => (
                    <li
                      key={s.subject}
                      className="flex items-center justify-between rounded-lg bg-red-50 px-3 py-2 text-sm"
                    >
                      <span className="font-medium text-red-950">
                        {s.subject}
                      </span>
                      <span className="font-semibold text-red-700">
                        {s.accuracyPercent}% ({s.correct}/{s.attempted})
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-zinc-900">
                Subject-wise Performance
              </h2>
              {data.bySubject.length === 0 ? (
                <p className="mt-4 text-sm text-zinc-500">
                  No subject attempts recorded yet.
                </p>
              ) : (
                <div className="mt-4 space-y-4">
                  {data.bySubject.map((s) => (
                    <div key={s.subject} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-zinc-900">
                          {s.subject}{" "}
                          <span className="text-xs text-zinc-500">
                            ({s.paper})
                          </span>
                        </span>
                        <span className="text-xs font-medium text-zinc-700">
                          {s.correct}/{s.attempted} ({s.accuracyPercent}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-100">
                        <div
                          className={`h-full rounded-full ${getAccuracyColor(s.accuracyPercent)}`}
                          style={{ width: `${Math.min(100, s.accuracyPercent)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-zinc-900">
                Accuracy Trend (Last 30 Days)
              </h2>
              <div className="mt-4">
                <AccuracyTrendChart data={data.trend} />
              </div>
            </div>
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-zinc-900">
                Strong vs Weak Topics
              </h2>
              {data.byTopic.length === 0 ? (
                <p className="mt-4 text-sm text-zinc-500">
                  No topic attempts recorded yet.
                </p>
              ) : (
                <div className="mt-4 max-h-72 divide-y divide-zinc-200 overflow-y-auto text-sm">
                  {data.byTopic.map((t) => {
                    const isWeak = t.attempted >= 3 && t.accuracyPercent < 50;
                    return (
                      <div
                        key={`${t.subject}-${t.topic}`}
                        className={`flex items-center justify-between gap-3 py-2.5 ${
                          isWeak ? "bg-red-50/60 px-2 rounded" : ""
                        }`}
                      >
                        <div>
                          <p className="font-medium text-zinc-900">{t.topic}</p>
                          <p className="text-xs text-zinc-500">{t.subject}</p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${getAccuracyBadge(t.accuracyPercent)}`}
                        >
                          {t.accuracyPercent}% ({t.correct}/{t.attempted})
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-6">
              <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-semibold text-zinc-900">
                  Difficulty Breakdown
                </h2>
                {data.byDifficulty.length === 0 ? (
                  <p className="mt-4 text-sm text-zinc-500">
                    No difficulty data yet.
                  </p>
                ) : (
                  <table className="mt-4 w-full text-sm">
                    <thead>
                      <tr className="border-b border-zinc-200 text-left text-xs font-semibold uppercase text-zinc-500">
                        <th className="py-2">Difficulty</th>
                        <th className="py-2">Correct / Attempted</th>
                        <th className="py-2 text-right">Accuracy</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {data.byDifficulty.map((d) => (
                        <tr key={d.difficulty}>
                          <td className="py-2.5 font-medium text-zinc-900">
                            {d.difficulty}
                          </td>
                          <td className="py-2.5 text-zinc-700">
                            {d.correct} / {d.attempted}
                          </td>
                          <td className="py-2.5 text-right font-semibold text-zinc-900">
                            {d.accuracyPercent}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              {data.coverageGaps.length > 0 && (
                <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
                  <h2 className="text-base font-semibold text-zinc-900">
                    Coverage Gaps (0 Attempts)
                  </h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {data.coverageGaps.slice(0, 12).map((gap) => (
                      <span
                        key={`${gap.subject}-${gap.topic}`}
                        className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs text-zinc-700"
                      >
                        {gap.subject}: {gap.topic}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
            <div className="border-b border-zinc-200 px-6 py-4">
              <h2 className="text-base font-semibold text-zinc-900">
                Recent Attempts
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-zinc-200 text-sm">
                <thead className="bg-zinc-50 text-left text-xs font-semibold uppercase tracking-wide text-zinc-600">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">Accuracy</th>
                    <th className="px-4 py-3 text-right">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 bg-white">
                  {data.recentAttempts.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-zinc-500"
                      >
                        No submitted attempts found.
                      </td>
                    </tr>
                  ) : (
                    data.recentAttempts.map((att) => (
                      <tr key={att.id} className="hover:bg-zinc-50">
                        <td className="whitespace-nowrap px-4 py-3 text-zinc-700">
                          {new Date(
                            att.submittedAt ?? att.startedAt
                          ).toLocaleString()}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-medium text-zinc-900">
                          {att.userEmail}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 uppercase text-zinc-600">
                          {att.mode}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-zinc-900">
                          {att.score} / {att.maxScore}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-zinc-700">
                          {att.accuracyPercent}%
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <Link
                            href={`/admin/analytics/attempts/${att.id}`}
                            className="font-medium text-zinc-900 hover:underline"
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
          </section>
        </>
      ) : null}
    </div>
  );
}
