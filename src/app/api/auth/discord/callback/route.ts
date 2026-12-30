import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  appOrigin,
  configured,
  constantEqual,
  cookieOptions,
  newToken,
  hashToken,
  SESSION_COOKIE,
  STATE_COOKIE,
} from "@/lib/auth-security";
function redirect(error?: string) {
  const res = NextResponse.redirect(
    new URL(error ? "/?authError=" + error : "/", appOrigin()),
  );
  res.cookies.set(STATE_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
  return res;
}
export async function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  const state = (await cookies()).get(STATE_COOKIE)?.value;
  const received = query.get("state");
  if (!state || !received || !constantEqual(state, received))
    return redirect("state");
  if (query.has("error")) return redirect("cancelled");
  const code = query.get("code");
  if (!code || !configured()) return redirect("configuration");
  let stage: "token" | "profile" | "database" = "token";
  try {
    const response = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID!,
        client_secret: process.env.DISCORD_CLIENT_SECRET!,
        grant_type: "authorization_code",
        code,
        redirect_uri: appOrigin() + "/api/auth/discord/callback",
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return redirect("discord");
    const token = z
      .object({ access_token: z.string() })
      .parse(await response.json());
    stage = "profile";
    const profileResponse = await fetch("https://discord.com/api/users/@me", {
      headers: { Authorization: "Bearer " + token.access_token },
      signal: AbortSignal.timeout(10000),
    });
    if (!profileResponse.ok) return redirect("discord");
    const profile = z
      .object({
        id: z.string().regex(/^\d+$/),
        username: z.string(),
        global_name: z.string().nullable().optional(),
        avatar: z.string().nullable(),
      })
      .parse(await profileResponse.json());
    stage = "database";
    const adminIds = (process.env.ADMIN_DISCORD_IDS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const name = profile.global_name || profile.username;
    const now = new Date();
    const rawSession = newToken();
    // Sérialisation évite les doubles comptes et promotions concurrentes à la première connexion.
    let done = false;
    for (let attempt = 0; attempt < 3 && !done; attempt++) {
      try {
        await db.$transaction(
          async (tx) => {
            let user = await tx.user.upsert({
              where: { discordId: profile.id },
              create: { discordId: profile.id, name, avatar: profile.avatar },
              update: { name, avatar: profile.avatar, lastLoginAt: now },
            });
            if (adminIds.includes(profile.id) && user.status === "PENDING") {
              const member = await tx.member.upsert({
                where: { discordId: profile.id },
                create: {
                  name,
                  discordId: profile.id,
                  role: "ADMIN",
                  active: true,
                },
                update: { role: "ADMIN", active: true },
              });
              user = await tx.user.update({
                where: { id: user.id },
                data: {
                  status: "APPROVED",
                  memberId: member.id,
                  approvedAt: now,
                  approvedBy: "Configuration initiale",
                },
              });
            }
            await tx.session.deleteMany({
              where: { userId: user.id, expiresAt: { lt: now } },
            });
            await tx.session.create({
              data: {
                userId: user.id,
                tokenHash: hashToken(rawSession),
                expiresAt: new Date(now.getTime() + 7 * 86400000),
              },
            });
            await tx.loginEvent.create({
              data: {
                userId: user.id,
                action:
                  user.status === "APPROVED"
                    ? "LOGIN"
                    : user.status === "REJECTED"
                      ? "REJECTED_LOGIN"
                      : "PENDING_LOGIN",
                userAgent: req.headers.get("user-agent")?.slice(0, 250),
              },
            });
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
        done = true;
      } catch (e) {
        if (
          e instanceof Prisma.PrismaClientKnownRequestError &&
          ["P2034", "P2002"].includes(e.code) &&
          attempt < 2
        )
          continue;
        throw e;
      }
    }
    const res = redirect();
    res.cookies.set(SESSION_COOKIE, rawSession, {
      ...cookieOptions(),
      maxAge: 7 * 86400,
    });
    return res;
  } catch (error) {
    // Ne jamais journaliser le code OAuth, les tokens ou le message Prisma (URL/paramètres).
    const diagnostic = {
      stage,
      kind: error instanceof Error ? error.name : "UnknownError",
      code:
        error instanceof Prisma.PrismaClientKnownRequestError
          ? error.code
          : undefined,
      networkCode:
        error instanceof Error &&
        error.cause &&
        typeof error.cause === "object" &&
        "code" in error.cause
          ? String(error.cause.code)
          : undefined,
    };
    console.error(
      "[Discord OAuth] Échec de connexion " + JSON.stringify(diagnostic),
    );
    return redirect(stage === "database" ? "database" : "discord_unavailable");
  }
}
