import { NextResponse } from "next/server";
import { ROLE_PERMISSIONS } from "@/lib/rbac";
import { currentUser } from "@/lib/server/auth";

export async function GET() {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Autentifikatsiya talab etiladi" }, { status: 401 });
  return NextResponse.json({ id: u.id, fullName: u.fullName, role: u.role, permissions: ROLE_PERMISSIONS[u.role] });
}
