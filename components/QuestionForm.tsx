"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "./ui/Button";
import { Card } from "./ui/Card";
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

export interface QuestionFormValues {
  id?: string;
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
}

interface QuestionFormProps {
  mode: "create" | "edit";
  initialData?: QuestionFormValues;
}

const OPTION_LABELS = ["A", "B", "C", "D"] as const;

const INPUT_CLASS =
  "mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20";

export function QuestionForm({ mode, initialData }: QuestionFormProps) {
  const router = useRouter();

  const defaultPaper: PaperType = initialData?.paper ?? "GS1";
  const initialSubjects = getSubjectsForPaper(defaultPaper);
  const defaultSubject = initialData?.subject ?? initialSubjects[0] ?? "";
  const initialTopics = getTopicsForSubject(defaultPaper, defaultSubject);
  const defaultTopic = initialData?.topic ?? initialTopics[0] ?? "";

  const [paper, setPaper] = useState<PaperType>(defaultPaper);
  const [subject, setSubject] = useState<string>(defaultSubject);
  const [topic, setTopic] = useState<string>(defaultTopic);
  const [questionType, setQuestionType] = useState<QuestionTypeValue>(
    initialData?.questionType ?? "STANDARD"
  );
  const [difficulty, setDifficulty] = useState<DifficultyType>(
    initialData?.difficulty ?? "MEDIUM"
  );
  const [stem, setStem] = useState(initialData?.stem ?? "");
  const [options, setOptions] = useState<[string, string, string, string]>(
    initialData?.options ?? ["", "", "", ""]
  );
  const [correctIndex, setCorrectIndex] = useState<number>(
    initialData?.correctIndex ?? 0
  );
  const [explanations, setExplanations] = useState<
    [string, string, string, string]
  >(initialData?.explanations ?? ["", "", "", ""]);
  const [pyqYear, setPyqYear] = useState<string>(
    initialData?.pyqYear ? String(initialData.pyqYear) : ""
  );
  const [source, setSource] = useState<string>(initialData?.source ?? "");

  const [errors, setErrors] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const availableSubjects = getSubjectsForPaper(paper);
  const subjectOptions =
    subject && !availableSubjects.includes(subject)
      ? [subject, ...availableSubjects]
      : availableSubjects;

  const availableTopics = getTopicsForSubject(paper, subject);
  const topicOptions =
    topic && !availableTopics.includes(topic)
      ? [topic, ...availableTopics]
      : availableTopics;

  function handlePaperChange(nextPaper: PaperType) {
    setPaper(nextPaper);
    const nextSubjects = getSubjectsForPaper(nextPaper);
    const nextSubject = nextSubjects[0] ?? "";
    setSubject(nextSubject);
    const nextTopics = getTopicsForSubject(nextPaper, nextSubject);
    setTopic(nextTopics[0] ?? "");
  }

  function handleSubjectChange(nextSubject: string) {
    setSubject(nextSubject);
    const nextTopics = getTopicsForSubject(paper, nextSubject);
    setTopic(nextTopics[0] ?? "");
  }

  function updateOption(index: number, value: string) {
    const next = [...options] as [string, string, string, string];
    next[index] = value;
    setOptions(next);
  }

  function updateExplanation(index: number, value: string) {
    const next = [...explanations] as [string, string, string, string];
    next[index] = value;
    setExplanations(next);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrors([]);
    setIsSubmitting(true);

    const payload = {
      paper,
      subject,
      topic,
      questionType,
      difficulty,
      stem,
      options,
      correctIndex,
      explanations,
      pyqYear: pyqYear.trim() ? Number(pyqYear.trim()) : null,
      source: source.trim() || null,
    };

    try {
      const endpoint =
        mode === "edit" && initialData?.id
          ? `/api/admin/questions/${initialData.id}`
          : "/api/admin/questions";
      const method = mode === "edit" ? "PUT" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        if (Array.isArray(data?.errors) && data.errors.length > 0) {
          setErrors(data.errors);
        } else {
          setErrors([data?.error ?? "Failed to save question."]);
        }
        return;
      }

      router.push("/admin/questions");
      router.refresh();
    } catch {
      setErrors(["Network error while saving question."]);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="p-6 sm:p-8">
      <form onSubmit={handleSubmit} className="space-y-6">
        {errors.length > 0 && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
          >
            <p className="font-semibold">Please fix the following errors:</p>
            <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
              {errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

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
              {subjectOptions.map((s) => (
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
              {topicOptions.map((t) => (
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
              onChange={(e) => setDifficulty(e.target.value as DifficultyType)}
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
              PYQ Year (optional)
            </label>
            <input
              type="number"
              min={1950}
              max={2100}
              value={pyqYear}
              onChange={(e) => setPyqYear(e.target.value)}
              placeholder="e.g. 2023"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Source (optional)
            </label>
            <input
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="e.g. UPSC Prelims"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Question Stem
          </label>
          <textarea
            required
            rows={4}
            value={stem}
            onChange={(e) => setStem(e.target.value)}
            placeholder="Enter the full question text..."
            className={INPUT_CLASS}
          />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-800">
              Options &amp; Correct Answer
            </span>
            <span className="text-xs text-slate-500">
              Select the radio button for the correct option (0–3)
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {OPTION_LABELS.map((label, idx) => {
              const isCorrect = correctIndex === idx;
              return (
                <div
                  key={label}
                  className={`rounded-xl border p-3.5 transition ${
                    isCorrect
                      ? "border-indigo-500 bg-indigo-50/40"
                      : "border-slate-200 bg-slate-50/70"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-semibold text-slate-800">
                      Option {label}
                    </label>
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
                      <input
                        type="radio"
                        name="correctIndex"
                        checked={isCorrect}
                        onChange={() => setCorrectIndex(idx)}
                        className="accent-indigo-600"
                      />
                      Correct ({idx})
                    </label>
                  </div>
                  <input
                    type="text"
                    required
                    value={options[idx]}
                    onChange={(e) => updateOption(idx, e.target.value)}
                    placeholder={`Option ${label} text`}
                    className={INPUT_CLASS}
                  />
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <span className="block text-sm font-semibold text-slate-800">
            Explanations (all 4 mandatory)
          </span>
          <div className="grid gap-3 sm:grid-cols-2">
            {OPTION_LABELS.map((label, idx) => (
              <div key={label}>
                <label className="block text-xs font-medium text-slate-700">
                  Explanation for Option {label}
                </label>
                <textarea
                  required
                  rows={2}
                  value={explanations[idx]}
                  onChange={(e) => updateExplanation(idx, e.target.value)}
                  placeholder={`Why Option ${label} is right or wrong...`}
                  className={INPUT_CLASS}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-5">
          <Link href="/admin/questions">
            <Button variant="secondary">Cancel</Button>
          </Link>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting
              ? "Saving..."
              : mode === "edit"
                ? "Update Question"
                : "Create Question"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
