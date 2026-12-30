import { Prisma } from "@prisma/client";
import { z } from "zod";
import { sessionUser } from "@/lib/auth";
import { trustedMutation, constantEqual } from "@/lib/auth-security";
import { db } from "@/lib/db";
export async function POST(req: Request) {
  if (!trustedMutation(req))
    return Response.json({ error: "Origine refusée." }, { status: 403 });
  const user = await sessionUser();
  if (!user || user.status !== "PENDING")
    return Response.json(
      { error: "Connectez-vous avec Discord pour initialiser Chronos." },
      { status: 403 },
    );
  const input = z
    .object({ token: z.string().min(32).max(300) })
    .safeParse(await req.json().catch(() => null));
  const expected = process.env.ADMIN_SETUP_TOKEN;
  if (!input.success || !expected || !constantEqual(input.data.token, expected))
    return Response.json(
      { error: "Code de configuration invalide." },
      { status: 403 },
    );
  try {
    return await db.$transaction(
      async (tx) => {
        if (
          await tx.user.count({
            where: {
              status: "APPROVED",
              member: { role: "ADMIN", active: true },
            },
          })
        )
          return Response.json(
            { error: "Le premier admin est déjà configuré." },
            { status: 409 },
          );
        const member = await tx.member.upsert({
          where: { discordId: user.discordId },
          create: { name: user.name, discordId: user.discordId, role: "ADMIN" },
          update: { role: "ADMIN", active: true },
        });
        await tx.user.update({
          where: { id: user.id },
          data: {
            memberId: member.id,
            status: "APPROVED",
            approvedAt: new Date(),
            approvedBy: "Code initial",
          },
        });
        await tx.loginEvent.create({
          data: { userId: user.id, action: "INITIAL_ADMIN" },
        });
        return Response.json({ success: true });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch {
    return Response.json(
      { error: "Initialisation concurrente. Rechargez la page." },
      { status: 409 },
    );
  }
}
