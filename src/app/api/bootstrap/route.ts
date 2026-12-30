import { endpoint, bootstrap } from "@/lib/server";
export const dynamic = "force-dynamic";
export const GET = endpoint(async (req) => bootstrap(req));
