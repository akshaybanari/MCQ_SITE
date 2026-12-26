"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  ALL_SUBJECTS,
  DIFFICULTIES,
  type DifficultyType,
  type PaperType,
  type QuestionTypeValue,
} from "@/lib/upsc-taxonomy";

interface QuestionRow {
  id: string;
  paper: PaperType;
  subject: string;
  topic: string;
  questionType: QuestionTypeValue;
  difficulty: DifficultyType;
  stem: string;
  correctIndex: number;
  createdAt: string;
}

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

function getDifficultyBadgeVariant(difficulty: DifficultyType) {
  if (difficulty === "EASY") return "emerald" as const;
  if (difficulty === "MEDIUM") return "amber" as const;
  return "rose" as const;
}

export default function QuestionBankPage() {
  const [questions, setQuestions] = useState<QuestionRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const params = new URLSearchParams();
        params.set("page", String(page));
        params.set("limit", "20");
        if (search.trim()) params.set("search", search.trim());
        if (subject) params.set("subject", subject);
        if (difficulty) params.set("difficulty", difficulty);

        const response = await fetch(
          `/api/admin/questions?${params.toString()}`
        );
        const data = await response.json();
        if (cancelled) return;
        if (!response.ok) {
          setError(data?.error ?? "Failed to load questions.");
          return;
        }
        setError(null);
        setQuestions(data.questions ?? []);
        setTotal(data.total ?? 0);
        setTotalPages(data.totalPages ?? 1);
      } catch {
        if (!cancelled) setError("Network error while loading questions.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [page, search, subject, difficulty, refreshTick]);

  async function handleDelete(id: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this question?"
    );
    if (!confirmed) return;

    try {
      const response = await fetch(`/api/admin/questions/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        let errorMessage = `Failed to delete question (HTTP ${response.status}).`;
        try {
          const data = await response.json();
          if (typeof data?.error === "string" && data.error.trim()) {
            errorMessage = data.error;
          }
        } catch {
          // Non-JSON error response; keep status-based message
        }
        setError(errorMessage);
        return;
      }
      setRefreshTick((t) => t + 1);
    } catch {
      setError("Network error while deleting question.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Question Bank
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {total} {total === 1 ? "question" : "questions"} available
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/questions/ai">
            <Button variant="secondary">AI Draft Generator</Button>
          </Link>
          <Link href="/admin/questions/bulk">
            <Button variant="secondary">Bulk Upload</Button>
          </Link>
          <Link href="/admin/questions/new">
            <Button variant="primary">Add Question</Button>
          </Link>
        </div>
      </div>

      <Card className="grid gap-3 p-4 sm:grid-cols-3">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setPage(1);
            setSearch(e.target.value);
          }}
          placeholder="Search question stem..."
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20"
        />

        <select
          value={subject}
          onChange={(e) => {
            setPage(1);
            setSubject(e.target.value);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20"
        >
          <option value="">All Subjects</option>
          {ALL_SUBJECTS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={difficulty}
          onChange={(e) => {
            setPage(1);
            setDifficulty(e.target.value);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20"
        >
          <option value="">All Difficulties</option>
          {DIFFICULTIES.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </Card>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error}
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-3.5">Paper / Subject</th>
                <th className="px-4 py-3.5">Topic</th>
                <th className="px-4 py-3.5">Difficulty</th>
                <th className="px-4 py-3.5">Stem</th>
                <th className="px-4 py-3.5">Correct</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Loading questions...
                  </td>
                </tr>
              ) : questions.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No questions match your filters.
                  </td>
                </tr>
              ) : (
                questions.map((q) => (
                  <tr
                    key={q.id}
                    className="odd:bg-white even:bg-slate-50/50 hover:bg-indigo-50/30 transition"
                  >
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <Badge variant="indigo">{q.paper}</Badge>
                        <span className="font-medium text-slate-900">
                          {q.subject}
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                      {q.topic}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <Badge variant={getDifficultyBadgeVariant(q.difficulty)}>
                        {q.difficulty}
                      </Badge>
                    </td>
                    <td className="max-w-md truncate px-4 py-3.5 text-slate-700">
                      {q.stem}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-slate-800">
                      {OPTION_LETTERS[q.correctIndex] ?? "?"} ({q.correctIndex})
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          href={`/admin/questions/${q.id}/edit`}
                          className="rounded-md px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(q.id)}
                          className="rounded-md px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          <span>
            Page <strong className="text-slate-900">{page}</strong> of{" "}
            <strong className="text-slate-900">{totalPages}</strong>
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
