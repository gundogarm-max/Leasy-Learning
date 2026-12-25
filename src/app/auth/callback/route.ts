import { NextResponse } from "next/server";
import { authConfig, database } from "@/lib/supabase";
import { consumeAuthDestination, startPasswordRecovery } from "@/lib/auth-flow";
import { sameSitePath } from "@/lib/paths";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const base = process.env.APP_URL ?? origin;
  if (code && authConfig()) {
    const db = await database();
    const { data, error } = await db.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const destination = sameSitePath(await consumeAuthDestination());
      if (destination === "/reset-password") {
        if (!("redirectType" in data) || data.redirectType !== "recovery") return NextResponse.redirect(new URL("/forgot-password",base));
        await startPasswordRecovery(data.user.id);
      }
      const target = new URL(destination,base);
      if (destination === "/onboarding" && data.user.email_confirmed_at) target.searchParams.set("result","email-verified");
      return NextResponse.redirect(target);
    }
  }
  return NextResponse.redirect(new URL("/login?error=link",base));
}
