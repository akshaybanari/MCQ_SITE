"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

interface AttemptSummary {
  id: string;
  mode: string;
  startedAt: string;
  submittedAt: string;
  score: number;
  maxScore: number;
  negativeMarking: number;
  correctCount: number;
  wrongCount: number;
  unattemptedCount: number;
  accuracyPercent: number;
}

interface ReviewItem {
  questionId: string;
  paper: string;
  stem: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanations: [string, string, string, string];
  selectedIndex: number | null;
  isCorrect: boolean | null;
  subject: string;
  topic: string;
  difficulty: string;
  questionType: string;
  pyqYear: number | null;
}

const OPTION_LABELS = ["A", "B", "C", "D"] as const;

function AdminAttemptDetailContent() {
  const params = useParams<{ attemptId: string }>();
  const attemptId = params?.attemptId;

  const [userEmail, setUserEmail] = useState<string>("");
  const [attempt, setAttempt] = useState<AttemptSummary | null>(null);
  const [review, setReview] = useState<ReviewItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!attemptId) return;
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setError(null);
      try {
        const response = await fetch(
          `/api/admin/analytics/attempts/${attemptId}`
        );
        const data = await response.json();
        if (!response.ok) {
          if (!cancelled) setError(data?.error ?? "Unable to load attempt.");
          return;
        }
        if (!cancelled) {
          setUserEmail(data.user?.email ?? "");
          setAttempt(data.attempt);
          setReview(Array.isArray(data.review) ? data.review : []);
        }
      } catch {
        if (!cancelled) setError("Network error while loading attempt.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [attemptId]);

  if (isLoading) {
    return (
      <Card className="p-10 text-center text-sm text-slate-500">
        Loading attempt details...
      </Card>
    );
  }

  if (error || !attempt) {
    return (
      <div className="space-y-4">
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error ?? "Attempt not found."}
        </div>
        <Link href="/admin/analytics">
          <Button>Back to Analytics</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Attempt Review ({userEmail})
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Mode: {attempt.mode.toUpperCase()} • Submitted on{" "}
            {new Date(attempt.submittedAt).toLocaleString()}
          </p>
        </div>
        <Link href="/admin/analytics">
          <Button variant="secondary">Back to Analytics</Button>
        </Link>
      </div>

      <Card className="grid gap-4 p-6 sm:grid-cols-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Score
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {attempt.score} / {attempt.maxScore}
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Correct
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">
            {attempt.correctCount}
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Wrong
          </p>
          <p className="mt-1 text-2xl font-bold text-rose-600">
            {attempt.wrongCount}
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Unattempted
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-700">
            {attempt.unattemptedCount}
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Accuracy
          </p>
          <p className="mt-1 text-2xl font-bold text-indigo-600">
            {attempt.accuracyPercent}%
          </p>
        </div>
      </Card>

      <section className="space-y-6">
        {review.map((item, idx) => {
          const userLabel =
            item.selectedIndex !== null
              ? OPTION_LABELS[item.selectedIndex]
              : "Unattempted";
          const correctLabel = OPTION_LABELS[item.correctIndex];

          return (
            <Card key={item.questionId} className="space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <div className="flex flex-wrap items-center gap-2 font-medium">
                  <Badge variant="indigo">Q{idx + 1}</Badge>
                  <Badge variant="neutral">{item.paper}</Badge>
                  <span>{item.subject}</span>
                  <span>•</span>
                  <span>{item.topic}</span>
                  <span>•</span>
                  <span>{item.difficulty}</span>
                  {item.pyqYear && (
                    <>
                      <span>•</span>
                      <span>PYQ {item.pyqYear}</span>
                    </>
                  )}
                </div>

                {item.selectedIndex === null ? (
                  <Badge variant="neutral">Unattempted</Badge>
                ) : item.isCorrect ? (
                  <Badge variant="emerald">Correct</Badge>
                ) : (
                  <Badge variant="rose">Wrong</Badge>
                )}
              </div>

              <p className="whitespace-pre-line text-base font-medium leading-relaxed text-slate-900">
                {item.stem}
              </p>

              <div className="space-y-2">
                {item.options.map((optText, optIdx) => {
                  const isCorrectOpt = optIdx === item.correctIndex;
                  const isUserWrong =
                    item.selectedIndex === optIdx && !isCorrectOpt;

                  let optClass = "border-slate-200 bg-white text-slate-800";
                  if (isCorrectOpt) {
                    optClass =
                      "border-emerald-400 bg-emerald-50 text-emerald-950 font-medium";
                  } else if (isUserWrong) {
                    optClass =
                      "border-rose-400 bg-rose-50 text-rose-900 font-medium";
                  }

                  return (
                    <div
                      key={optIdx}
                      className={`rounded-lg border px-4 py-2.5 text-sm ${optClass}`}
                    >
                      <strong className="mr-1.5">
                        {OPTION_LABELS[optIdx]}.
                      </strong>
                      {optText}
                    </div>
                  );
                })}
              </div>

              <p className="text-sm font-medium text-slate-700">
                User answer:{" "}
                <span className="font-semibold text-slate-900">{userLabel}</span>{" "}
                | Correct answer:{" "}
                <span className="font-semibold text-emerald-700">
                  {correctLabel}
                </span>
              </p>

              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                  Explanations for all options
                </h3>
                <div className="space-y-2 text-sm text-slate-700">
                  {item.explanations.map((expText, expIdx) => (
                    <p key={expIdx}>
                      <strong className="text-slate-900">
                        Option {OPTION_LABELS[expIdx]}:
                      </strong>{" "}
                      {expText}
                    </p>
                  ))}
                </div>
              </div>
            </Card>
          );
        })}
      </section>
    </div>
  );
}

export default function AdminAttemptDetailPage() {
  return (
    <Suspense
      fallback={
        <Card className="p-10 text-center text-sm text-slate-500">
          Loading attempt details...
        </Card>
      }
    >
      <AdminAttemptDetailContent />
    </Suspense>
  );
}
