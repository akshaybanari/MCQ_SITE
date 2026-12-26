import { NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-auth";
import { validateQuestionPayload } from "@/lib/question-validation";
import { DIFFICULTIES, type DifficultyType } from "@/lib/upsc-taxonomy";

export async function GET(request: Request) {
  const { errorResponse } = await requireAdminApi();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const subject = searchParams.get("subject")?.trim() || "";
  const topic = searchParams.get("topic")?.trim() || "";
  const difficulty = searchParams.get("difficulty")?.trim().toUpperCase() || "";
  const search = searchParams.get("search")?.trim() || "";

  const pageParam = Number(searchParams.get("page") || "1");
  const limitParam = Number(searchParams.get("limit") || "20");
  const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;
  const limit =
    Number.isInteger(limitParam) && limitParam > 0 && limitParam <= 100
      ? limitParam
      : 20;

  const where: Prisma.QuestionWhereInput = {};
  if (subject) where.subject = subject;
  if (topic) where.topic = topic;
  if (difficulty && DIFFICULTIES.includes(difficulty as DifficultyType)) {
    where.difficulty = difficulty as DifficultyType;
  }
  if (search) {
    where.stem = { contains: search, mode: "insensitive" };
  }

  const [questions, total] = await Promise.all([
    prisma.question.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.question.count({ where }),
  ]);

  return NextResponse.json({
    questions,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireAdminApi();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const validation = validateQuestionPayload(body);

    if (!validation.valid || !validation.data) {
      return NextResponse.json(
        { error: "Validation failed.", errors: validation.errors },
        { status: 400 }
      );
    }

    const question = await prisma.question.create({
      data: {
        ...validation.data,
        createdBy: user.id,
      },
    });

    return NextResponse.json({ question }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }
}
