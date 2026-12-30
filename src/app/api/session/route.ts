import { sessionUser } from "@/lib/auth";
import { configured } from "@/lib/auth-security";
import { db } from "@/lib/db";
import { publicErrorResponse } from "@/lib/http-error";
import { bootstrap } from "@/lib/server";

export const dynamic = "force-dynamic";

/**
 * Démarrage en un aller-retour : identité (comme auth/me) et, si l’accès est
 * ouvert, le même tableau que bootstrap. Un visiteur ou un compte en attente
 * reçoit `state: null`, jamais les données.
 */
export async function GET(req: Request) {
  try {
    const [user, adminCount] = await Promise.all([
      sessionUser(),
      db.user.count({
        where: {
          status: "APPROVED",
          member: { role: "ADMIN", active: true },
        },
      }),
    ]);
    const approved = user?.status === "APPROVED" && user.member?.active === true;
    const state = approved ? await bootstrap(req) : null;
    return Response.json(
      {
        configured: configured(),
        needsAdminSetup: adminCount === 0,
        user: user
          ? {
              id: user.id,
              name: user.name,
              avatar: user.avatar,
              status: user.status,
              discordId: user.discordId,
              memberId: user.memberId,
              role: user.member?.role,
              active: user.member?.active,
            }
          : null,
        state,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return publicErrorResponse(error);
  }
}
