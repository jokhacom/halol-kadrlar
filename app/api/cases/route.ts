import { NextResponse } from "next/server";
import { db } from "@/lib/server/db";
import { requirePermission } from "@/lib/server/guard";

export async function GET() {
  const g = await requirePermission("cases:view", "GET /api/cases");
  if (g.error) return g.error;
  return NextResponse.json(db().cases);
}
