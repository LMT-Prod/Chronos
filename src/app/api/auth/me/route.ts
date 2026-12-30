import { sessionUser } from "@/lib/auth";
import { configured } from "@/lib/auth-security";
import { db } from "@/lib/db";
import { publicErrorResponse } from "@/lib/http-error";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const user = await sessionUser();
    const adminCount = await db.user.count({
      where: {
        status: "APPROVED",
        member: { role: "ADMIN", active: true },
      },
    });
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
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return publicErrorResponse(error);
  }
}
