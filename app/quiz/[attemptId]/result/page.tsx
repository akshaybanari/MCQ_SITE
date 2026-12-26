"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

interface AttemptResultSummary {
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

function ResultReviewContent() {
  const params = useParams<{ attemptId: string }>();
  const attemptId = params?.attemptId;

  const [attempt, setAttempt] = useState<AttemptResultSummary | null>(null);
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
        const response = await fetch(`/api/quiz/${attemptId}/result`);
        const data = await response.json();
        if (!response.ok) {
          if (!cancelled) setError(data?.error ?? "Unable to load results.");
          return;
        }
        if (!cancelled) {
          setAttempt(data.attempt);
          setReview(Array.isArray(data.review) ? data.review : []);
        }
      } catch {
        if (!cancelled) setError("Network error while loading results.");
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
        Loading results...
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
          {error ?? "Result not found."}
        </div>
        <Link href="/quiz">
          <Button>Back to Home</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Test Result &amp; Explanation Review
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Submitted on {new Date(attempt.submittedAt).toLocaleString()}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/quiz">
            <Button variant="secondary">Back to Home</Button>
          </Link>
          <Link href="/quiz">
            <Button variant="primary">Take Another Test</Button>
          </Link>
        </div>
      </div>

      <Card className="grid gap-4 p-6 sm:grid-cols-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Score
          </p>
          <p className="mt-1.5 text-3xl font-bold text-slate-900">
            {attempt.score}{" "}
            <span className="text-lg font-medium text-slate-500">
              / {attempt.maxScore}
            </span>
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Correct
          </p>
          <div className="mt-2">
            <Badge variant="emerald" className="px-3 py-1 text-sm font-bold">
              {attempt.correctCount} Correct
            </Badge>
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Wrong
          </p>
          <div className="mt-2">
            <Badge variant="rose" className="px-3 py-1 text-sm font-bold">
              {attempt.wrongCount} Wrong
            </Badge>
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Unattempted
          </p>
          <div className="mt-2">
            <Badge variant="neutral" className="px-3 py-1 text-sm font-bold">
              {attempt.unattemptedCount} Skipped
            </Badge>
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Accuracy
          </p>
          <p className="mt-1.5 text-2xl font-bold text-indigo-600">
            {attempt.accuracyPercent}%
          </p>
          <p className="text-xs text-slate-500">Negative marking: 1/3</p>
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
                  <span>•</span>
                  <span>{item.questionType}</span>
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
                      className={`rounded-xl border px-4 py-3 text-sm ${optClass}`}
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
                Your answer:{" "}
                <span className="font-semibold text-slate-900">{userLabel}</span>{" "}
                | Correct answer:{" "}
                <span className="font-semibold text-emerald-700">
                  {correctLabel}
                </span>
              </p>

              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                  Explanations for all options
                </h3>
                <div className="space-y-2 text-sm text-slate-700">
                  {item.explanations.map((expText, expIdx) => (
                    <p key={expIdx} className="leading-relaxed">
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

export default function QuizResultPage() {
  return (
    <Suspense
      fallback={
        <Card className="p-10 text-center text-sm text-slate-500">
          Loading results...
        </Card>
      }
    >
      <ResultReviewContent />
    </Suspense>
  );
}
