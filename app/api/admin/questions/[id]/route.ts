import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/admin-auth";
import { validateQuestionPayload } from "@/lib/question-validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { errorResponse } = await requireAdminApi();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const question = await prisma.question.findUnique({ where: { id } });

  if (!question) {
    return NextResponse.json({ error: "Question not found." }, { status: 404 });
  }

  return NextResponse.json({ question });
}

export async function PUT(request: Request, context: RouteContext) {
  const { errorResponse } = await requireAdminApi();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const existing = await prisma.question.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Question not found." }, { status: 404 });
  }

  try {
    const body = await request.json();
    const validation = validateQuestionPayload(body);

    if (!validation.valid || !validation.data) {
      return NextResponse.json(
        { error: "Validation failed.", errors: validation.errors },
        { status: 400 }
      );
    }

    const question = await prisma.question.update({
      where: { id },
      data: validation.data,
    });

    return NextResponse.json({ question });
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { errorResponse } = await requireAdminApi();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  try {
    const existing = await prisma.question.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Question not found." },
        { status: 404 }
      );
    }

    await prisma.$transaction([
      prisma.attemptAnswer.deleteMany({ where: { questionId: id } }),
      prisma.question.delete({ where: { id } }),
    ]);

    return NextResponse.json({ success: true });
  } catch (err) {
    const code =
      err && typeof err === "object" && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    if (code === "P2003") {
      return NextResponse.json(
        {
          error:
            "Cannot delete question because it is referenced by existing attempt records.",
        },
        { status: 409 }
      );
    }
    const message =
      err instanceof Error ? err.message : "Failed to delete question.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
