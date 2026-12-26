import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-auth";
import { parseQuestionsCsv } from "@/lib/csv";
import {
  validateQuestionPayload,
  type ValidatedQuestionData,
} from "@/lib/question-validation";

export async function POST(request: Request) {
  const { user, errorResponse } = await requireAdminApi();
  if (errorResponse) return errorResponse;

  const contentType = (request.headers.get("content-type") || "").toLowerCase();
  let items: Array<{ rowNumber: number; payload: unknown }> = [];

  if (contentType.includes("text/csv")) {
    const csvText = await request.text();
    const parsed = parseQuestionsCsv(csvText);
    if (parsed.headerError) {
      return NextResponse.json(
        {
          inserted: 0,
          skipped: 0,
          errors: [{ row: 1, message: parsed.headerError }],
        },
        { status: 400 }
      );
    }
    items = parsed.items;
  } else {
    try {
      const json = await request.json();
      const rawArray = Array.isArray(json)
        ? json
        : Array.isArray(json?.questions)
          ? json.questions
          : null;
      if (!rawArray) {
        return NextResponse.json(
          { error: "Expected a JSON array of questions or text/csv body." },
          { status: 400 }
        );
      }
      items = rawArray.map((payload: unknown, idx: number) => ({
        rowNumber: idx + 1,
        payload,
      }));
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      );
    }
  }

  const validRecords: Array<ValidatedQuestionData & { createdBy: string }> = [];
  const errors: Array<{ row: number; message: string }> = [];

  for (const item of items) {
    const result = validateQuestionPayload(item.payload);
    if (!result.valid || !result.data) {
      errors.push({
        row: item.rowNumber,
        message: result.errors.join(" "),
      });
    } else {
      validRecords.push({
        ...result.data,
        createdBy: user.id,
      });
    }
  }

  let inserted = 0;
  if (validRecords.length > 0) {
    const created = await prisma.question.createMany({
      data: validRecords,
    });
    inserted = created.count;
  }

  return NextResponse.json({
    inserted,
    skipped: errors.length,
    errors,
  });
}
