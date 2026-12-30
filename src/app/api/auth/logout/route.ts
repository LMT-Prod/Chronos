import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  trustedMutation,
  hashToken,
  SESSION_COOKIE,
  cookieOptions,
} from "@/lib/auth-security";
export async function POST(req: Request) {
  if (!trustedMutation(req))
    return Response.json(
      { error: "Origine de la requête refusée." },
      { status: 403 },
    );
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token)
    await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  const res = NextResponse.json({ success: true });
  res.cookies.set(SESSION_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
  return res;
}
