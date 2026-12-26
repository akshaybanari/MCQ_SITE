"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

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
      <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
        Loading results...
      </div>
    );
  }

  if (error || !attempt) {
    return (
      <div className="space-y-4">
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error ?? "Result not found."}
        </div>
        <Link
          href="/quiz"
          className="inline-block rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white"
        >
          Back to Home
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900">
            Test Result &amp; Explanation Review
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Submitted on {new Date(attempt.submittedAt).toLocaleString()}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/quiz"
            className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-100"
          >
            Back to Home
          </Link>
          <Link
            href="/quiz"
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Take Another Test
          </Link>
        </div>
      </div>

      <section className="grid gap-4 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:grid-cols-5">
        <div>
          <p className="text-xs font-medium uppercase text-zinc-500">Score</p>
          <p className="mt-1 text-2xl font-bold text-zinc-900">
            {attempt.score} / {attempt.maxScore}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium uppercase text-zinc-500">Correct</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {attempt.correctCount}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium uppercase text-zinc-500">Wrong</p>
          <p className="mt-1 text-2xl font-bold text-red-600">
            {attempt.wrongCount}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium uppercase text-zinc-500">
            Unattempted
          </p>
          <p className="mt-1 text-2xl font-bold text-zinc-700">
            {attempt.unattemptedCount}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium uppercase text-zinc-500">
            Accuracy
          </p>
          <p className="mt-1 text-2xl font-bold text-zinc-900">
            {attempt.accuracyPercent}%
          </p>
          <p className="text-xs text-zinc-500">
            Negative marking: 1/3
          </p>
        </div>
      </section>

      <section className="space-y-6">
        {review.map((item, idx) => {
          const userLabel =
            item.selectedIndex !== null
              ? OPTION_LABELS[item.selectedIndex]
              : "Unattempted";
          const correctLabel = OPTION_LABELS[item.correctIndex];

          return (
            <div
              key={item.questionId}
              className="space-y-4 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600">
                <div className="flex flex-wrap items-center gap-2 font-medium">
                  <span className="rounded bg-zinc-100 px-2 py-0.5 text-zinc-900">
                    Q{idx + 1}
                  </span>
                  <span>{item.paper}</span>
                  <span>•</span>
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
                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-medium text-zinc-700">
                    Unattempted
                  </span>
                ) : item.isCorrect ? (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-medium text-emerald-800">
                    Correct
                  </span>
                ) : (
                  <span className="rounded-full bg-red-100 px-2.5 py-0.5 font-medium text-red-700">
                    Wrong
                  </span>
                )}
              </div>

              <p className="whitespace-pre-line text-base font-medium text-zinc-900">
                {item.stem}
              </p>

              <div className="space-y-2">
                {item.options.map((optText, optIdx) => {
                  const isCorrectOpt = optIdx === item.correctIndex;
                  const isUserWrong =
                    item.selectedIndex === optIdx && !isCorrectOpt;

                  let optClass = "border-zinc-200 bg-white text-zinc-800";
                  if (isCorrectOpt) {
                    optClass =
                      "border-emerald-400 bg-emerald-50 text-emerald-950 font-medium";
                  } else if (isUserWrong) {
                    optClass =
                      "border-red-400 bg-red-50 text-red-900 font-medium";
                  }

                  return (
                    <div
                      key={optIdx}
                      className={`rounded-lg border px-3.5 py-2.5 text-sm ${optClass}`}
                    >
                      <strong className="mr-1.5">
                        {OPTION_LABELS[optIdx]}.
                      </strong>
                      {optText}
                    </div>
                  );
                })}
              </div>

              <p className="text-sm font-medium text-zinc-700">
                Your answer: <span className="text-zinc-900">{userLabel}</span>{" "}
                | Correct answer:{" "}
                <span className="text-emerald-700">{correctLabel}</span>
              </p>

              <div className="space-y-2 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-700">
                  Explanations for all options
                </h3>
                <div className="space-y-2 text-sm text-zinc-700">
                  {item.explanations.map((expText, expIdx) => (
                    <p key={expIdx}>
                      <strong className="text-zinc-900">
                        Option {OPTION_LABELS[expIdx]}:
                      </strong>{" "}
                      {expText}
                    </p>
                  ))}
                </div>
              </div>
            </div>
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
        <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
          Loading results...
        </div>
      }
    >
      <ResultReviewContent />
    </Suspense>
  );
}
