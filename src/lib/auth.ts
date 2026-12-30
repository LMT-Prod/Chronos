import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { SESSION_COOKIE, hashToken } from "./auth-security";
export async function sessionUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { include: { member: true } } },
  });
  if (!session || session.expiresAt <= new Date()) return null;
  if (Date.now() - session.lastSeenAt.getTime() > 60000)
    await db.session.update({
      where: { id: session.id },
      data: { lastSeenAt: new Date() },
    });
  return session.user;
}
