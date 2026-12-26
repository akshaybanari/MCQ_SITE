"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  DIFFICULTIES,
  PAPERS,
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  getSubjectsForPaper,
  getTopicsForSubject,
  type DifficultyType,
  type PaperType,
  type QuestionTypeValue,
} from "@/lib/upsc-taxonomy";

interface DraftItem {
  localId: string;
  paper: PaperType;
  subject: string;
  topic: string;
  questionType: QuestionTypeValue;
  difficulty: DifficultyType;
  stem: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanations: [string, string, string, string];
  pyqYear: number | null;
  source: string | null;
  published: boolean;
  publishing: boolean;
  error: string | null;
}

const OPTION_LABELS = ["A", "B", "C", "D"] as const;

const INPUT_CLASS =
  "mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 disabled:bg-slate-100";

export default function AiDraftGeneratorPage() {
  const defaultPaper: PaperType = "GS1";
  const defaultSubject = getSubjectsForPaper(defaultPaper)[0] ?? "";
  const defaultTopic = getTopicsForSubject(defaultPaper, defaultSubject)[0] ?? "";

  const [paper, setPaper] = useState<PaperType>(defaultPaper);
  const [subject, setSubject] = useState<string>(defaultSubject);
  const [topic, setTopic] = useState<string>(defaultTopic);
  const [difficulty, setDifficulty] = useState<DifficultyType>("MEDIUM");
  const [questionType, setQuestionType] =
    useState<QuestionTypeValue>("STANDARD");
  const [count, setCount] = useState<number>(3);
  const [pyqYear, setPyqYear] = useState<string>("");
  const [notes, setNotes] = useState<string>("");

  const [isGenerating, setIsGenerating] = useState(false);
  const [isPublishingAll, setIsPublishingAll] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [rejectedCount, setRejectedCount] = useState<number>(0);
  const [drafts, setDrafts] = useState<DraftItem[]>([]);

  const subjects = getSubjectsForPaper(paper);
  const topics = getTopicsForSubject(paper, subject);

  function handlePaperChange(nextPaper: PaperType) {
    setPaper(nextPaper);
    const nextSubject = getSubjectsForPaper(nextPaper)[0] ?? "";
    setSubject(nextSubject);
    setTopic(getTopicsForSubject(nextPaper, nextSubject)[0] ?? "");
  }

  function handleSubjectChange(nextSubject: string) {
    setSubject(nextSubject);
    setTopic(getTopicsForSubject(paper, nextSubject)[0] ?? "");
  }

  async function handleGenerate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsGenerating(true);
    setApiError(null);
    setRejectedCount(0);

    try {
      const response = await fetch("/api/admin/questions/ai-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paper,
          subject,
          topic,
          difficulty,
          questionType,
          count,
          notes: notes.trim() || undefined,
          pyqYear: pyqYear.trim() ? Number(pyqYear.trim()) : null,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setApiError(data?.error ?? "Failed to generate drafts.");
        return;
      }

      const incoming = Array.isArray(data?.drafts) ? data.drafts : [];
      setRejectedCount(typeof data?.rejected === "number" ? data.rejected : 0);
      setDrafts(
        incoming.map(
          (
            d: Omit<DraftItem, "localId" | "published" | "publishing" | "error">,
            idx: number
          ) => ({
            ...d,
            localId: `${Date.now()}-${idx}`,
            published: false,
            publishing: false,
            error: null,
          })
        )
      );
    } catch {
      setApiError("Network error while contacting AI draft endpoint.");
    } finally {
      setIsGenerating(false);
    }
  }

  function updateDraft(localId: string, updater: (d: DraftItem) => DraftItem) {
    setDrafts((prev) => prev.map((d) => (d.localId === localId ? updater(d) : d)));
  }

  function handleDiscard(localId: string) {
    setDrafts((prev) => prev.filter((d) => d.localId !== localId));
  }

  async function publishSingleDraft(draft: DraftItem): Promise<boolean> {
    updateDraft(draft.localId, (d) => ({ ...d, publishing: true, error: null }));

    try {
      const response = await fetch("/api/admin/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paper: draft.paper,
          subject: draft.subject,
          topic: draft.topic,
          questionType: draft.questionType,
          difficulty: draft.difficulty,
          stem: draft.stem,
          options: draft.options,
          correctIndex: draft.correctIndex,
          explanations: draft.explanations,
          pyqYear: draft.pyqYear,
          source: draft.source,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        const msg = Array.isArray(data?.errors)
          ? data.errors.join(" ")
          : data?.error ?? "Failed to publish question.";
        updateDraft(draft.localId, (d) => ({
          ...d,
          publishing: false,
          error: msg,
        }));
        return false;
      }

      updateDraft(draft.localId, (d) => ({
        ...d,
        publishing: false,
        published: true,
        error: null,
      }));
      return true;
    } catch {
      updateDraft(draft.localId, (d) => ({
        ...d,
        publishing: false,
        error: "Network error while publishing.",
      }));
      return false;
    }
  }

  async function handlePublishAll() {
    setIsPublishingAll(true);
    const pending = drafts.filter((d) => !d.published);
    for (const draft of pending) {
      await publishSingleDraft(draft);
    }
    setIsPublishingAll(false);
  }

  const unpublishedCount = drafts.filter((d) => !d.published).length;
  const publishedCount = drafts.filter((d) => d.published).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            AI Draft Generator
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Generate UPSC-style MCQ drafts with Gemini, review or edit, and
            publish to the Question Bank.
          </p>
        </div>
        <Link href="/admin/questions">
          <Button variant="secondary">Back to Question Bank</Button>
        </Link>
      </div>

      <Card className="p-6">
        <form onSubmit={handleGenerate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Paper
              </label>
              <select
                value={paper}
                onChange={(e) => handlePaperChange(e.target.value as PaperType)}
                className={INPUT_CLASS}
              >
                {PAPERS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Subject
              </label>
              <select
                value={subject}
                onChange={(e) => handleSubjectChange(e.target.value)}
                className={INPUT_CLASS}
              >
                {subjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Topic
              </label>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className={INPUT_CLASS}
              >
                {topics.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Difficulty
              </label>
              <select
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(e.target.value as DifficultyType)
                }
                className={INPUT_CLASS}
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Question Type
              </label>
              <select
                value={questionType}
                onChange={(e) =>
                  setQuestionType(e.target.value as QuestionTypeValue)
                }
                className={INPUT_CLASS}
              >
                {QUESTION_TYPES.map((qt) => (
                  <option key={qt} value={qt}>
                    {QUESTION_TYPE_LABELS[qt]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Count (1–10)
              </label>
              <input
                type="number"
                min={1}
                max={10}
                required
                value={count}
                onChange={(e) =>
                  setCount(
                    Math.min(10, Math.max(1, Number(e.target.value) || 1))
                  )
                }
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                PYQ Year (optional)
              </label>
              <input
                type="number"
                min={1950}
                max={2100}
                value={pyqYear}
                onChange={(e) => setPyqYear(e.target.value)}
                placeholder="e.g. 2024"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Notes / Syllabus Focus (optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Focus on Money Bill vs Financial Bill under Articles 110 and 117..."
              className={INPUT_CLASS}
            />
          </div>

          {apiError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
            >
              {apiError}
            </div>
          )}

          <div>
            <Button type="submit" disabled={isGenerating}>
              {isGenerating ? "Generating..." : "Generate Drafts"}
            </Button>
          </div>
        </form>
      </Card>

      {(drafts.length > 0 || rejectedCount > 0) && (
        <Card className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-semibold text-slate-900">
              Drafts: {drafts.length}
            </span>
            {publishedCount > 0 && (
              <Badge variant="emerald">Published: {publishedCount}</Badge>
            )}
            {rejectedCount > 0 && (
              <Badge variant="amber">
                Rejected invalid drafts: {rejectedCount}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-3">
            {publishedCount > 0 && (
              <Link
                href="/admin/questions"
                className="text-sm font-semibold text-indigo-600 hover:underline"
              >
                View Question Bank →
              </Link>
            )}
            {unpublishedCount > 0 && (
              <Button
                variant="success"
                size="sm"
                disabled={isPublishingAll}
                onClick={handlePublishAll}
              >
                {isPublishingAll
                  ? "Publishing All..."
                  : `Publish All Valid (${unpublishedCount})`}
              </Button>
            )}
          </div>
        </Card>
      )}

      <div className="space-y-4">
        {drafts.map((draft, idx) => (
          <Card
            key={draft.localId}
            className={`space-y-4 p-6 ${
              draft.published ? "border-emerald-300 bg-emerald-50/20" : ""
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600">
                <Badge variant="indigo">Draft #{idx + 1}</Badge>
                <Badge variant="neutral">{draft.paper}</Badge>
                <span>{draft.subject}</span>
                <span>•</span>
                <span>{draft.topic}</span>
                <span>•</span>
                <span>{draft.difficulty}</span>
              </div>

              <div className="flex items-center gap-2">
                {draft.published ? (
                  <Badge variant="emerald">Published</Badge>
                ) : (
                  <>
                    <Button
                      size="sm"
                      disabled={draft.publishing || isPublishingAll}
                      onClick={() => publishSingleDraft(draft)}
                    >
                      {draft.publishing ? "Publishing..." : "Publish to Bank"}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={draft.publishing || isPublishingAll}
                      onClick={() => handleDiscard(draft.localId)}
                    >
                      Discard
                    </Button>
                  </>
                )}
              </div>
            </div>

            {draft.error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {draft.error}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Question Stem
              </label>
              <textarea
                rows={3}
                disabled={draft.published}
                value={draft.stem}
                onChange={(e) =>
                  updateDraft(draft.localId, (d) => ({
                    ...d,
                    stem: e.target.value,
                  }))
                }
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {OPTION_LABELS.map((label, optIdx) => (
                <div
                  key={label}
                  className={`rounded-xl border p-3 ${
                    draft.correctIndex === optIdx
                      ? "border-indigo-400 bg-indigo-50/40"
                      : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">
                      Option {label}
                    </span>
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
                      <input
                        type="radio"
                        name={`correct-${draft.localId}`}
                        disabled={draft.published}
                        checked={draft.correctIndex === optIdx}
                        onChange={() =>
                          updateDraft(draft.localId, (d) => ({
                            ...d,
                            correctIndex: optIdx,
                          }))
                        }
                        className="accent-indigo-600"
                      />
                      Correct ({optIdx})
                    </label>
                  </div>
                  <input
                    type="text"
                    disabled={draft.published}
                    value={draft.options[optIdx]}
                    onChange={(e) =>
                      updateDraft(draft.localId, (d) => {
                        const nextOpts = [...d.options] as [
                          string,
                          string,
                          string,
                          string,
                        ];
                        nextOpts[optIdx] = e.target.value;
                        return { ...d, options: nextOpts };
                      })
                    }
                    className={INPUT_CLASS}
                  />
                </div>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {OPTION_LABELS.map((label, expIdx) => (
                <div key={label}>
                  <label className="block text-xs font-medium text-slate-700">
                    Explanation for Option {label}
                  </label>
                  <textarea
                    rows={2}
                    disabled={draft.published}
                    value={draft.explanations[expIdx]}
                    onChange={(e) =>
                      updateDraft(draft.localId, (d) => {
                        const nextExps = [...d.explanations] as [
                          string,
                          string,
                          string,
                          string,
                        ];
                        nextExps[expIdx] = e.target.value;
                        return { ...d, explanations: nextExps };
                      })
                    }
                    className={INPUT_CLASS}
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Source (optional)
              </label>
              <input
                type="text"
                disabled={draft.published}
                value={draft.source ?? ""}
                onChange={(e) =>
                  updateDraft(draft.localId, (d) => ({
                    ...d,
                    source: e.target.value || null,
                  }))
                }
                className={INPUT_CLASS}
              />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
