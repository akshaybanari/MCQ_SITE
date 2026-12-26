"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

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
  const [markedForReview, setMarkedForReview] = useState<
    Record<string, boolean>
  >({});
  const [timeSpent, setTimeSpent] = useState<Record<string, number>>({});
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeStartRef = useRef<number>(0);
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

      const unanswered = questions.filter(
        (q) => answers[q.id] === undefined || answers[q.id] === null
      ).length;

      if (!force && unanswered > 0) {
        setShowConfirmModal(true);
        return;
      }

      setShowConfirmModal(false);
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
      const id = setTimeout(() => {
        submitAttempt(true);
      }, 0);
      return () => clearTimeout(id);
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
      <Card className="p-10 text-center text-sm text-slate-500">
        Loading test...
      </Card>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
      >
        {error}
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];
  if (!currentQuestion) {
    return (
      <Card className="p-10 text-center text-sm text-slate-500">
        No questions in this attempt.
      </Card>
    );
  }

  const selected = answers[currentQuestion.id] ?? null;
  const isMarked = Boolean(markedForReview[currentQuestion.id]);
  const answeredCount = questions.filter(
    (q) => answers[q.id] !== undefined && answers[q.id] !== null
  ).length;
  const unansweredCount = questions.length - answeredCount;
  const isLastQuestion = currentIndex === questions.length - 1;

  return (
    <div className="space-y-6">
      {/* Sticky Top Progress & Timer Bar */}
      <Card className="sticky top-16 z-20 flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="font-semibold text-slate-900">
            Question {currentIndex + 1} of {questions.length}
          </span>
          <Badge variant="indigo">
            Answered {answeredCount} of {questions.length}
          </Badge>
        </div>

        {remainingSeconds !== null && (
          <div
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${
              remainingSeconds <= 60
                ? "bg-rose-100 text-rose-700"
                : "bg-slate-100 text-slate-900"
            }`}
          >
            Time Left: {formatSeconds(remainingSeconds)}
          </div>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_270px]">
        <div className="space-y-5">
          <Card className="space-y-6 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600">
                <Badge variant="indigo">{currentQuestion.paper}</Badge>
                <span>{currentQuestion.subject}</span>
                <span>•</span>
                <span>{currentQuestion.topic}</span>
              </div>
              <Badge variant="neutral">{currentQuestion.difficulty}</Badge>
            </div>

            <p className="whitespace-pre-line text-base font-medium leading-relaxed text-slate-900 sm:text-lg">
              {currentQuestion.stem}
            </p>

            <div className="space-y-3">
              {currentQuestion.options.map((optText, idx) => {
                const isSelected = selected === idx;
                return (
                  <label
                    key={idx}
                    className={`flex cursor-pointer items-start gap-3.5 rounded-xl border p-4 text-sm transition sm:text-base ${
                      isSelected
                        ? "border-indigo-600 bg-indigo-50/70 font-medium text-slate-900 ring-1 ring-indigo-600"
                        : "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50"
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
                      className="sr-only"
                    />
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition ${
                        isSelected
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-300 bg-slate-50 text-slate-600"
                      }`}
                    >
                      {OPTION_LABELS[idx]}
                    </span>
                    <span className="leading-relaxed">{optText}</span>
                  </label>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant={isMarked ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() =>
                    setMarkedForReview((prev) => ({
                      ...prev,
                      [currentQuestion.id]: !prev[currentQuestion.id],
                    }))
                  }
                  className={
                    isMarked
                      ? "border-amber-400 bg-amber-50 text-amber-800 hover:bg-amber-100"
                      : ""
                  }
                >
                  {isMarked ? "Marked for Review" : "Mark for Review"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setAnswers((prev) => ({
                      ...prev,
                      [currentQuestion.id]: null,
                    }))
                  }
                >
                  Clear Response
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  disabled={currentIndex === 0}
                  onClick={() => navigateTo(currentIndex - 1)}
                >
                  ← Previous
                </Button>
                {!isLastQuestion ? (
                  <Button onClick={() => navigateTo(currentIndex + 1)}>
                    Next →
                  </Button>
                ) : (
                  <Button
                    variant="success"
                    disabled={isSubmitting}
                    onClick={() => submitAttempt(false)}
                  >
                    {isSubmitting ? "Submitting..." : "Submit Test"}
                  </Button>
                )}
              </div>
            </div>
          </Card>

          {/* Bottom Submit Section at the end of the question flow */}
          <Card className="flex flex-wrap items-center justify-between gap-4 border-indigo-200 bg-indigo-50/40 p-5">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Answered {answeredCount} of {questions.length} questions
              </p>
              <p className="text-xs text-slate-600">
                {unansweredCount === 0
                  ? "All questions answered. Ready to submit."
                  : `${unansweredCount} question(s) still unanswered.`}
              </p>
            </div>
            <Button
              variant="primary"
              size="lg"
              disabled={isSubmitting}
              onClick={() => submitAttempt(false)}
            >
              {isSubmitting ? "Submitting..." : "Submit Test"}
            </Button>
          </Card>
        </div>

        {/* Question Navigator Sidebar */}
        <aside className="h-fit lg:sticky lg:top-36">
          <Card className="space-y-4 p-5">
            <h2 className="text-sm font-semibold text-slate-900">
              Question Navigator
            </h2>
            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const isCurrent = idx === currentIndex;
                const isAnswered =
                  answers[q.id] !== undefined && answers[q.id] !== null;
                const isReview = Boolean(markedForReview[q.id]);

                let style =
                  "border-slate-300 bg-white text-slate-700 hover:bg-slate-50";
                if (isReview) {
                  style = "border-amber-400 bg-amber-100 text-amber-900";
                } else if (isAnswered) {
                  style = "border-emerald-500 bg-emerald-100 text-emerald-900";
                }
                if (isCurrent) {
                  style += " ring-2 ring-indigo-600 ring-offset-1";
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => navigateTo(idx)}
                    className={`rounded-lg border py-1.5 text-xs font-semibold transition ${style}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5 border-t border-slate-200 pt-3 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <span className="inline-block h-3 w-3 rounded border border-emerald-500 bg-emerald-100" />
                <span>Answered ({answeredCount})</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-block h-3 w-3 rounded border border-amber-400 bg-amber-100" />
                <span>Marked for Review</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-block h-3 w-3 rounded border border-slate-300 bg-white" />
                <span>Unanswered ({unansweredCount})</span>
              </div>
            </div>
          </Card>
        </aside>
      </div>

      {/* Confirmation Modal for Unanswered Questions */}
      {showConfirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4 backdrop-blur-xs"
        >
          <Card className="w-full max-w-md space-y-4 p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">
              Submit test with unanswered questions?
            </h3>
            <p className="text-sm text-slate-600">
              You have answered{" "}
              <strong className="text-slate-900">{answeredCount}</strong> of{" "}
              <strong className="text-slate-900">{questions.length}</strong>{" "}
              questions ({unansweredCount} unanswered). Unanswered questions
              receive 0 marks.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="secondary"
                onClick={() => setShowConfirmModal(false)}
              >
                Review Questions
              </Button>
              <Button
                variant="primary"
                disabled={isSubmitting}
                onClick={() => submitAttempt(true)}
              >
                {isSubmitting ? "Submitting..." : "Confirm & Submit"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

export default function QuizAttemptPage() {
  return (
    <Suspense
      fallback={
        <Card className="p-10 text-center text-sm text-slate-500">
          Loading test...
        </Card>
      }
    >
      <TestTakingContent />
    </Suspense>
  );
}
