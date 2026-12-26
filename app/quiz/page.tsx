"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

interface TopicOption {
  topic: string;
  count: number;
}

interface SubjectOption {
  subject: string;
  paper: string;
  count: number;
  topics: TopicOption[];
}

interface SetupOptionsResponse {
  totalQuestions: number;
  paperCounts: Record<string, number>;
  subjects: SubjectOption[];
}

interface AttemptSummaryRow {
  id: string;
  mode: string;
  startedAt: string;
  submittedAt: string | null;
  score: number | null;
  maxScore: number | null;
  configJson?: {
    subject?: string | null;
    topic?: string | null;
    paper?: string | null;
    count?: number;
  } | null;
}

type QuizMode = "mixed" | "subject" | "topic";
const QUICK_COUNTS = [5, 10, 20, 30, 50] as const;

const MODE_CARDS: Array<{ id: QuizMode; title: string; subtitle: string }> = [
  {
    id: "mixed",
    title: "Full Mixed Test",
    subtitle: "Random mix across GS1 & CSAT",
  },
  {
    id: "subject",
    title: "By Subject",
    subtitle: "Focus on one UPSC subject",
  },
  {
    id: "topic",
    title: "By Topic",
    subtitle: "Drill a specific syllabus topic",
  },
];

export default function QuizHomePage() {
  const router = useRouter();
  const [setup, setSetup] = useState<SetupOptionsResponse | null>(null);
  const [attempts, setAttempts] = useState<AttemptSummaryRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [mode, setMode] = useState<QuizMode>("mixed");
  const [paper, setPaper] = useState<string>("");
  const [subject, setSubject] = useState<string>("");
  const [topic, setTopic] = useState<string>("");
  const [count, setCount] = useState<number>(10);
  const [timerEnabled, setTimerEnabled] = useState<boolean>(true);
  const [isStarting, setIsStarting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setIsLoading(true);
      try {
        const [optRes, attRes] = await Promise.all([
          fetch("/api/quiz/setup-options"),
          fetch("/api/quiz/attempts"),
        ]);
        if (optRes.ok) {
          const optData = (await optRes.json()) as SetupOptionsResponse;
          if (!cancelled) {
            setSetup(optData);
            const firstSub = optData.subjects[0];
            if (firstSub) {
              setSubject(firstSub.subject);
              setTopic(firstSub.topics[0]?.topic ?? "");
            }
          }
        }
        if (attRes.ok) {
          const attData = await attRes.json();
          if (!cancelled) {
            setAttempts(Array.isArray(attData.attempts) ? attData.attempts : []);
          }
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedSubjectObj = setup?.subjects.find((s) => s.subject === subject);
  const availableTopics = selectedSubjectObj?.topics ?? [];

  function handleSubjectChange(nextSubject: string) {
    setSubject(nextSubject);
    const found = setup?.subjects.find((s) => s.subject === nextSubject);
    setTopic(found?.topics[0]?.topic ?? "");
  }

  async function handleStartTest(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIsStarting(true);

    const clampedCount = Math.min(50, Math.max(5, Number(count) || 10));
    const timerSeconds = timerEnabled ? clampedCount * 60 : null;

    try {
      const response = await fetch("/api/quiz/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          paper: mode === "mixed" && paper ? paper : undefined,
          subject: mode !== "mixed" ? subject : undefined,
          topic: mode === "topic" ? topic : undefined,
          count: clampedCount,
          timerSeconds,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data?.error ?? "Unable to start test.");
        return;
      }

      router.push(`/quiz/${data.attemptId}`);
    } catch {
      setError("Network error while starting test.");
    } finally {
      setIsStarting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          UPSC Practice Test Builder
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Configure a timed or untimed MCQ test with official UPSC negative
          marking (1/3 deduction for wrong answers).
        </p>
      </div>

      <Card className="p-6 sm:p-8">
        <form onSubmit={handleStartTest} className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            {MODE_CARDS.map((tab) => {
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`rounded-xl border p-4 text-left transition ${
                    active
                      ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <p
                    className={`text-sm font-semibold ${
                      active ? "text-indigo-900" : "text-slate-900"
                    }`}
                  >
                    {tab.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {tab.subtitle}
                  </p>
                </button>
              );
            })}
          </div>

          {isLoading ? (
            <p className="text-sm text-slate-500">
              Loading available questions...
            </p>
          ) : setup && setup.totalQuestions === 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              No questions are available in the Question Bank yet. Ask an admin
              to add questions first.
            </div>
          ) : (
            <div className="space-y-5">
              {mode === "mixed" && (
                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Paper
                  </label>
                  <select
                    value={paper}
                    onChange={(e) => setPaper(e.target.value)}
                    className="mt-1.5 block w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20"
                  >
                    <option value="">
                      Any ({setup?.totalQuestions ?? 0} questions)
                    </option>
                    <option value="GS1">
                      GS1 ({setup?.paperCounts?.GS1 ?? 0} questions)
                    </option>
                    <option value="CSAT">
                      CSAT ({setup?.paperCounts?.CSAT ?? 0} questions)
                    </option>
                  </select>
                </div>
              )}

              {mode !== "mixed" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-sm font-medium text-slate-700">
                      Subject
                    </label>
                    <select
                      value={subject}
                      onChange={(e) => handleSubjectChange(e.target.value)}
                      className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20"
                    >
                      {setup?.subjects.map((s) => (
                        <option key={s.subject} value={s.subject}>
                          {s.subject} ({s.count})
                        </option>
                      ))}
                    </select>
                  </div>

                  {mode === "topic" && (
                    <div>
                      <label className="block text-sm font-medium text-slate-700">
                        Topic
                      </label>
                      <select
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20"
                      >
                        {availableTopics.map((t) => (
                          <option key={t.topic} value={t.topic}>
                            {t.topic} ({t.count})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Number of Questions (5–50)
                  </label>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    {QUICK_COUNTS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCount(c)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                          count === c
                            ? "border-indigo-600 bg-indigo-600 text-white"
                            : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                    <input
                      type="number"
                      min={5}
                      max={50}
                      value={count}
                      onChange={(e) =>
                        setCount(
                          Math.min(50, Math.max(5, Number(e.target.value) || 5))
                        )
                      }
                      className="w-20 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20"
                    />
                  </div>
                </div>

                <div className="flex items-end">
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-800">
                    <input
                      type="checkbox"
                      checked={timerEnabled}
                      onChange={(e) => setTimerEnabled(e.target.checked)}
                      className="h-4 w-4 accent-indigo-600"
                    />
                    <span>
                      Enable Timer ({count} min / 1 min per question)
                    </span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
            >
              {error}
            </div>
          )}

          <div className="pt-2">
            <Button
              type="submit"
              size="lg"
              disabled={
                isStarting || isLoading || (setup?.totalQuestions ?? 0) === 0
              }
            >
              {isStarting ? "Starting Test..." : "Start Test →"}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="space-y-4 p-6">
        <h2 className="text-lg font-semibold text-slate-900">
          Recent Attempts
        </h2>
        {attempts.length === 0 ? (
          <p className="text-sm text-slate-500">
            You have not taken any tests yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-200">
            {attempts.map((att) => {
              const targetHref = att.submittedAt
                ? `/quiz/${att.id}/result`
                : `/quiz/${att.id}`;
              const labelParts = [att.mode.toUpperCase()];
              if (att.configJson?.subject) labelParts.push(att.configJson.subject);
              if (att.configJson?.topic) labelParts.push(att.configJson.topic);

              return (
                <div
                  key={att.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {labelParts.join(" • ")}
                    </p>
                    <p className="text-xs text-slate-500">
                      {new Date(att.startedAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {att.submittedAt ? (
                      <Badge variant="indigo">
                        Score: {att.score ?? 0} / {att.maxScore ?? 0}
                      </Badge>
                    ) : (
                      <Badge variant="amber">In Progress</Badge>
                    )}
                    <Link
                      href={targetHref}
                      className="text-sm font-semibold text-indigo-600 hover:underline"
                    >
                      {att.submittedAt ? "Review →" : "Resume →"}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
