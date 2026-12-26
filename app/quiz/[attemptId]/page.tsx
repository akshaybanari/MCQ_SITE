"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";

interface QuizQuestion {
  id: string;
  paper: string;
  subject: string;
  topic: string;
  questionType: string;
  difficulty: string;
  stem: string;
  options: [string, string, string, string];
}

const OPTION_LABELS = ["A", "B", "C", "D"] as const;

function formatSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function TestTakingContent() {
  const params = useParams<{ attemptId: string }>();
  const attemptId = params?.attemptId;
  const router = useRouter();

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number | null>>({});
  const [markedForReview, setMarkedForReview] = useState<Record<string, boolean>>({});
  const [timeSpent, setTimeSpent] = useState<Record<string, number>>({});
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeStartRef = useRef<number>(Date.now());
  const submittedRef = useRef<boolean>(false);

  const recordActiveQuestionTime = useCallback(
    (qId: string | undefined, store: Record<string, number>) => {
      if (!qId) return store;
      const elapsed = Math.max(
        0,
        Math.round((Date.now() - activeStartRef.current) / 1000)
      );
      activeStartRef.current = Date.now();
      return {
        ...store,
        [qId]: (store[qId] ?? 0) + elapsed,
      };
    },
    []
  );

  const submitAttempt = useCallback(
    async (force = false) => {
      if (submittedRef.current || isSubmitting || !attemptId) return;

      if (!force) {
        const unanswered = questions.filter(
          (q) => answers[q.id] === undefined || answers[q.id] === null
        ).length;
        if (unanswered > 0) {
          const ok = window.confirm(
            `You have ${unanswered} unanswered question(s). Submit test anyway?`
          );
          if (!ok) return;
        }
      }

      submittedRef.current = true;
      setIsSubmitting(true);
      setError(null);

      const currentQ = questions[currentIndex];
      const finalTimeSpent = recordActiveQuestionTime(currentQ?.id, timeSpent);

      try {
        const payload = {
          answers: questions.map((q) => ({
            questionId: q.id,
            selectedIndex: answers[q.id] ?? null,
            timeSpentSeconds: finalTimeSpent[q.id] ?? 0,
          })),
        };

        const response = await fetch(`/api/quiz/${attemptId}/submit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          const data = await response.json();
          if (response.status === 409) {
            router.replace(`/quiz/${attemptId}/result`);
            return;
          }
          submittedRef.current = false;
          setError(data?.error ?? "Failed to submit test.");
          return;
        }

        router.replace(`/quiz/${attemptId}/result`);
      } catch {
        submittedRef.current = false;
        setError("Network error while submitting test.");
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      answers,
      attemptId,
      currentIndex,
      isSubmitting,
      questions,
      recordActiveQuestionTime,
      router,
      timeSpent,
    ]
  );

  useEffect(() => {
    if (!attemptId) return;
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/quiz/${attemptId}`);
        const data = await response.json();
        if (!response.ok) {
          if (!cancelled) setError(data?.error ?? "Unable to load test.");
          return;
        }

        if (data.submitted) {
          router.replace(`/quiz/${attemptId}/result`);
          return;
        }

        if (!cancelled) {
          const qs = Array.isArray(data.questions) ? data.questions : [];
          setQuestions(qs);
          activeStartRef.current = Date.now();

          if (typeof data.timerSeconds === "number" && data.startedAt) {
            const elapsed = Math.floor(
              (Date.now() - new Date(data.startedAt).getTime()) / 1000
            );
            const left = Math.max(0, data.timerSeconds - elapsed);
            setRemainingSeconds(left);
          }
        }
      } catch {
        if (!cancelled) setError("Network error while loading test.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [attemptId, router]);

  useEffect(() => {
    if (remainingSeconds === null || isLoading) return;
    if (remainingSeconds <= 0) {
      submitAttempt(true);
      return;
    }

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev === null) return null;
        return Math.max(0, prev - 1);
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [remainingSeconds, isLoading, submitAttempt]);

  function navigateTo(nextIdx: number) {
    if (nextIdx < 0 || nextIdx >= questions.length) return;
    const currentQ = questions[currentIndex];
    setTimeSpent((prev) => recordActiveQuestionTime(currentQ?.id, prev));
    setCurrentIndex(nextIdx);
  }

  if (isLoading) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
        Loading test...
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      >
        {error}
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];
  if (!currentQuestion) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
        No questions in this attempt.
      </div>
    );
  }

  const selected = answers[currentQuestion.id] ?? null;
  const isMarked = Boolean(markedForReview[currentQuestion.id]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white px-5 py-3 shadow-sm">
        <div className="text-sm font-medium text-zinc-700">
          Question {currentIndex + 1} of {questions.length}
        </div>
        <div className="flex items-center gap-4">
          {remainingSeconds !== null && (
            <span
              className={`rounded-lg px-3 py-1 text-sm font-semibold ${
                remainingSeconds <= 60
                  ? "bg-red-100 text-red-700"
                  : "bg-zinc-100 text-zinc-900"
              }`}
            >
              Time Left: {formatSeconds(remainingSeconds)}
            </span>
          )}
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => submitAttempt(false)}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-60"
          >
            {isSubmitting ? "Submitting..." : "Submit Test"}
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
        <div className="space-y-5 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-zinc-500">
            <span>
              {currentQuestion.paper} • {currentQuestion.subject} •{" "}
              {currentQuestion.topic}
            </span>
            <span className="rounded bg-zinc-100 px-2 py-0.5 text-zinc-700">
              {currentQuestion.difficulty}
            </span>
          </div>

          <p className="whitespace-pre-line text-base font-medium leading-relaxed text-zinc-900">
            {currentQuestion.stem}
          </p>

          <div className="space-y-2.5">
            {currentQuestion.options.map((optText, idx) => {
              const isSelected = selected === idx;
              return (
                <label
                  key={idx}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 text-sm transition ${
                    isSelected
                      ? "border-zinc-900 bg-zinc-50 font-medium text-zinc-900"
                      : "border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50"
                  }`}
                >
                  <input
                    type="radio"
                    name={`q-${currentQuestion.id}`}
                    checked={isSelected}
                    onChange={() =>
                      setAnswers((prev) => ({
                        ...prev,
                        [currentQuestion.id]: idx,
                      }))
                    }
                    className="mt-0.5"
                  />
                  <span>
                    <strong className="mr-1.5">{OPTION_LABELS[idx]}.</strong>
                    {optText}
                  </span>
                </label>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setMarkedForReview((prev) => ({
                    ...prev,
                    [currentQuestion.id]: !prev[currentQuestion.id],
                  }))
                }
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  isMarked
                    ? "border-amber-400 bg-amber-50 text-amber-800"
                    : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100"
                }`}
              >
                {isMarked ? "Marked for Review" : "Mark for Review"}
              </button>
              <button
                type="button"
                onClick={() =>
                  setAnswers((prev) => ({
                    ...prev,
                    [currentQuestion.id]: null,
                  }))
                }
                className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
              >
                Clear Response
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => navigateTo(currentIndex - 1)}
                className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-100 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={currentIndex === questions.length - 1}
                onClick={() => navigateTo(currentIndex + 1)}
                className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </div>

        <aside className="h-fit space-y-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-zinc-900">
            Question Navigator
          </h2>
          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, idx) => {
              const isCurrent = idx === currentIndex;
              const isAnswered =
                answers[q.id] !== undefined && answers[q.id] !== null;
              const isReview = Boolean(markedForReview[q.id]);

              let style =
                "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100";
              if (isReview) {
                style = "border-amber-400 bg-amber-100 text-amber-900";
              } else if (isAnswered) {
                style = "border-emerald-500 bg-emerald-100 text-emerald-900";
              }
              if (isCurrent) {
                style += " ring-2 ring-zinc-900";
              }

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => navigateTo(idx)}
                  className={`rounded-lg border py-1.5 text-xs font-semibold ${style}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="space-y-1 border-t border-zinc-200 pt-3 text-xs text-zinc-600">
            <div className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded border border-emerald-500 bg-emerald-100" />
              <span>Answered</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded border border-amber-400 bg-amber-100" />
              <span>Marked for Review</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded border border-zinc-300 bg-white" />
              <span>Unanswered</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function QuizAttemptPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
          Loading test...
        </div>
      }
    >
      <TestTakingContent />
    </Suspense>
  );
}
