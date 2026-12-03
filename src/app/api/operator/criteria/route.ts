import { NextRequest, NextResponse } from "next/server";
import { requireOperator, unauthorizedResponse } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { criterionCreateSchema } from "@/lib/validators";

export async function GET() {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const [criteria, scoreCount] = await Promise.all([
    prisma.criterion.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.favoriteRating.count(),
  ]);

  return NextResponse.json({
    criteria,
    hasVotes: scoreCount > 0,
  });
}

export async function POST(request: NextRequest) {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const body = await request.json().catch(() => null);
  const parsed = criterionCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data aspek tidak valid." },
      { status: 400 }
    );
  }

  const created = await prisma.criterion.create({
    data: {
      name: parsed.data.name,
      description: parsed.data.description,
      weight: parsed.data.weight,
      sortOrder: parsed.data.sortOrder,
      isActive: parsed.data.isActive,
    },
  });

  return NextResponse.json({ criterion: created }, { status: 201 });
}
