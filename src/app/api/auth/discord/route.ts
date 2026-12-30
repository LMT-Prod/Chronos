import { NextResponse } from "next/server";
import {
  appOrigin,
  configured,
  cookieOptions,
  newToken,
  STATE_COOKIE,
} from "@/lib/auth-security";
export async function GET() {
  if (!configured())
    return NextResponse.redirect(
      new URL("/?authError=configuration", appOrigin()),
    );
  const state = newToken();
  const url = new URL("https://discord.com/oauth2/authorize");
  url.search = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID!,
    redirect_uri: appOrigin() + "/api/auth/discord/callback",
    response_type: "code",
    scope: "identify",
    state,
    prompt: "consent",
  }).toString();
  const res = NextResponse.redirect(url);
  res.cookies.set(STATE_COOKIE, state, { ...cookieOptions(), maxAge: 600 });
  return res;
}
