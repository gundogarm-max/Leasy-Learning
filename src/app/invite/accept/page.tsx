import Link from "next/link";
import { acceptInvitation } from "@/app/auth-actions";
import { authConfig, database } from "@/lib/supabase";

export const metadata = { referrer: "no-referrer" };

export default async function Accept({ searchParams }: { searchParams: Promise<{ id?: string; token?: string; error?: string }> }) {
  const { id, token, error } = await searchParams;
  if (error || !id || !token) return <main className="auth-card"><h1>Invitation unavailable</h1><p>Ask your company administrator for a new invitation.</p><Link href="/app">Go to workspace</Link></main>;
  const next = "/accept-invitation?" + new URLSearchParams({ id, token });
  const user = authConfig() ? (await (await database()).auth.getUser()).data.user : null;
  if (!user) return <main className="auth-card"><h1>Join your company</h1><p>Use the work email that received this invitation.</p>
    <Link className="button" href={"/register?next=" + encodeURIComponent(next)}>Create an account</Link>
    <Link href={"/login?next=" + encodeURIComponent(next)}>Sign in to accept</Link></main>;
  return <main className="auth-card"><h1>Accept your invitation</h1><p>You’re signed in as {user.email}.</p>
    <form action={acceptInvitation}><input type="hidden" name="id" value={id} /><input type="hidden" name="token" value={token} /><button>Join company</button></form>
  </main>;
}
