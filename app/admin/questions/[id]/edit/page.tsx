"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { QuestionForm, type QuestionFormValues } from "@/components/QuestionForm";

function EditQuestionContent() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const [initialData, setInitialData] = useState<QuestionFormValues | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/admin/questions/${id}`);
        const data = await response.json();
        if (!response.ok) {
          if (!cancelled) setError(data?.error ?? "Question not found.");
          return;
        }
        if (!cancelled) {
          const q = data.question;
          setInitialData({
            id: q.id,
            paper: q.paper,
            subject: q.subject,
            topic: q.topic,
            questionType: q.questionType,
            difficulty: q.difficulty,
            stem: q.stem,
            options: q.options,
            correctIndex: q.correctIndex,
            explanations: q.explanations,
            pyqYear: q.pyqYear,
            source: q.source,
          });
        }
      } catch {
        if (!cancelled) setError("Network error while loading question.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (isLoading) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
        Loading question...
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

  return initialData ? (
    <QuestionForm mode="edit" initialData={initialData} />
  ) : null;
}

export default function EditQuestionPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-900">Edit Question</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Update question details, options, or explanations.
        </p>
      </div>
      <Suspense
        fallback={
          <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
            Loading question...
          </div>
        }
      >
        <EditQuestionContent />
      </Suspense>
    </div>
  );
}
