"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Bulk Upload
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Import UPSC MCQs from a CSV or JSON file with per-row validation.
          </p>
        </div>
        <Button variant="secondary" onClick={handleDownloadTemplate}>
          Download CSV template
        </Button>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 p-6">
            <label
              htmlFor="bulk-file"
              className="block text-sm font-semibold text-slate-800"
            >
              Select CSV or JSON file
            </label>
            <p className="mt-1 text-xs text-slate-500">
              Supported formats: .csv (UTF-8, quoted fields supported) or .json
              array.
            </p>
            <input
              id="bulk-file"
              type="file"
              accept=".csv,.json,text/csv,application/json"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="mt-3 block w-full text-sm text-slate-700 file:mr-4 file:rounded-lg file:border-0 file:bg-indigo-600 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-indigo-700"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
            >
              {error}
            </div>
          )}

          <div className="flex items-center gap-3">
            <Button type="submit" disabled={isUploading}>
              {isUploading ? "Uploading..." : "Upload & Import"}
            </Button>
            <Link
              href="/admin/questions"
              className="text-sm font-medium text-indigo-600 hover:underline"
            >
              View Question Bank →
            </Link>
          </div>
        </form>
      </Card>

      {result && (
        <Card className="space-y-4 p-6">
          <h2 className="text-lg font-semibold text-slate-900">
            Import Summary
          </h2>
          <div className="flex flex-wrap gap-3">
            <Badge variant="emerald">Inserted: {result.inserted}</Badge>
            <Badge variant="amber">Skipped: {result.skipped}</Badge>
          </div>

          {result.errors.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-rose-700">
                Row Errors
              </h3>
              <ul className="max-h-60 space-y-1 overflow-y-auto rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {result.errors.map((err, idx) => (
                  <li key={idx}>
                    Row {err.row}: {err.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      )}

      <Card className="space-y-3 p-6">
        <h2 className="text-base font-semibold text-slate-900">
          CSV Format &amp; Columns
        </h2>
        <p className="text-xs text-slate-600">
          Required columns:{" "}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800">
            paper,subject,topic,questionType,difficulty,stem,optionA,optionB,optionC,optionD,correctIndex,explanationA,explanationB,explanationC,explanationD,pyqYear,source
          </code>
        </p>
        <pre className="overflow-x-auto rounded-lg bg-slate-900 p-4 text-xs text-slate-100">
          {SAMPLE_CSV}
        </pre>
      </Card>
    </div>
  );
}
