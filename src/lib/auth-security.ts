import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
export const SESSION_COOKIE = "studio-session";
export const STATE_COOKIE = "studio-oauth-state";
export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export function constantEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export function appOrigin() {
  const url = new URL(process.env.APP_URL || "http://localhost:3000");
  if (!["http:", "https:"].includes(url.protocol))
    throw new Error("APP_URL invalide.");
  if (
    process.env.NODE_ENV === "production" &&
    url.protocol !== "https:" &&
    !["localhost", "127.0.0.1"].includes(url.hostname)
  )
    throw new Error("APP_URL doit utiliser HTTPS en production.");
  return url.origin;
}
export function trustedMutation(req: Request) {
  return req.headers.get("origin") === appOrigin();
}
export function cookieOptions() {
  return {
    httpOnly: true,
    secure: appOrigin().startsWith("https:"),
    sameSite: "lax" as const,
    path: "/",
  };
}
export function configured() {
  return Boolean(
    process.env.DISCORD_CLIENT_ID &&
    process.env.DISCORD_CLIENT_SECRET &&
    /^postgres(ql)?:/.test(process.env.DATABASE_URL || ""),
  );
}
