import { MfaForm } from "@/components/mfa";
import { authenticated } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function Security({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const query = await searchParams;
  const { db } = await authenticated("/account/security");
  const { data } = await db.auth.mfa.listFactors();
  return <main className="auth-card"><h1>Account security</h1><p>Use an authenticator to access the platform workspace.</p>
    {query.error && <p role="alert">The verification code could not be confirmed.</p>}
    <MfaForm next={query.next ?? "/app"} factors={data?.totp ?? []} />
  </main>;
}
