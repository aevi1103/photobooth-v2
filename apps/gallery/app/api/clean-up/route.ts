import { isSame } from "@/features/gallery/lib/secrets";
import { cleanUp } from "@/features/gallery/services/clean-up";

/** Vercel calls this every day, see vercel.json. That also keeps the free Supabase project from pausing. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !isSame(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    return new Response(null, { status: 401 });
  }
  return Response.json({ deleted: await cleanUp() });
}
