"use client";

import { useState } from "react";
import Link from "next/link";

const SAMPLE_CSV = `paper,subject,topic,questionType,difficulty,stem,optionA,optionB,optionC,optionD,correctIndex,explanationA,explanationB,explanationC,explanationD,pyqYear,source
GS1,Polity & Governance,Fundamental Rights & DPSP,STANDARD,MEDIUM,"Which Article of the Indian Constitution abolishes untouchability?",Article 14,Article 15,Article 17,Article 21,2,"Article 14 deals with equality before law.","Article 15 prohibits discrimination on specific grounds.","Article 17 abolishes untouchability and forbids its practice in any form.","Article 21 protects life and personal liberty.",2020,UPSC Prelims
CSAT,Basic Numeracy,Percentages & Ratios,STANDARD,EASY,"If 20% of a number is 40, what is 50% of that number?",80,100,120,160,1,"80 is 40% of the number.","20% = 40 implies the number is 200, so 50% = 100.","120 is 60% of the number.","160 is 80% of the number.",,Practice Set`;

interface BulkResult {
  inserted: number;
  skipped: number;
  errors: Array<{ row: number; message: string }>;
}

export default function BulkUploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BulkResult | null>(null);

  function handleDownloadTemplate() {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "upsc-questions-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) {
      setError("Please select a .csv or .json file.");
      return;
    }

    setIsUploading(true);
    setError(null);
    setResult(null);

    try {
      const text = await file.text();
      const isJson =
        file.name.toLowerCase().endsWith(".json") ||
        file.type.includes("application/json");

      const response = await fetch("/api/admin/questions/bulk", {
        method: "POST",
        headers: {
          "Content-Type": isJson ? "application/json" : "text/csv",
        },
        body: text,
      });

      const data = await response.json();
      if (!response.ok && typeof data?.inserted !== "number") {
        setError(data?.error ?? "Bulk upload failed.");
        return;
      }

      setResult(data as BulkResult);
    } catch {
      setError("Network error while uploading file.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900">Bulk Upload</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Import UPSC MCQs from a CSV or JSON file.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadTemplate}
          className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-100"
        >
          Download CSV template
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
      >
        <div>
          <label
            htmlFor="bulk-file"
            className="block text-sm font-medium text-zinc-700"
          >
            Select CSV or JSON file
          </label>
          <input
            id="bulk-file"
            type="file"
            accept=".csv,.json,text/csv,application/json"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="mt-2 block w-full text-sm text-zinc-700 file:mr-4 file:rounded-lg file:border-0 file:bg-zinc-900 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-zinc-800"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={isUploading}
            className="rounded-lg bg-zinc-900 px-5 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-60"
          >
            {isUploading ? "Uploading..." : "Upload & Import"}
          </button>
          <Link
            href="/admin/questions"
            className="text-sm font-medium text-zinc-700 hover:underline"
          >
            View Question Bank
          </Link>
        </div>
      </form>

      {result && (
        <div className="space-y-4 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-zinc-900">
            Import Summary
          </h2>
          <div className="flex flex-wrap gap-4 text-sm">
            <span className="rounded-lg bg-emerald-50 px-3 py-1.5 font-medium text-emerald-800">
              Inserted: {result.inserted}
            </span>
            <span className="rounded-lg bg-amber-50 px-3 py-1.5 font-medium text-amber-800">
              Skipped: {result.skipped}
            </span>
          </div>

          {result.errors.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-red-700">Row Errors</h3>
              <ul className="max-h-60 space-y-1 overflow-y-auto rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {result.errors.map((err, idx) => (
                  <li key={idx}>
                    Row {err.row}: {err.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="space-y-3 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-zinc-900">
          CSV Format &amp; Columns
        </h2>
        <p className="text-xs text-zinc-600">
          Required columns:{" "}
          <code className="rounded bg-zinc-100 px-1 py-0.5">
            paper,subject,topic,questionType,difficulty,stem,optionA,optionB,optionC,optionD,correctIndex,explanationA,explanationB,explanationC,explanationD,pyqYear,source
          </code>
        </p>
        <pre className="overflow-x-auto rounded-lg bg-zinc-900 p-4 text-xs text-zinc-100">
          {SAMPLE_CSV}
        </pre>
      </div>
    </div>
  );
}
