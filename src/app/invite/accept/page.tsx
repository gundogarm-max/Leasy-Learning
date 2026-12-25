import Link from "next/link";
import { PendingButton } from "@/components/pending-button";
import { Brand } from "@/components/shell";
import { acceptInvitation } from "@/app/auth-actions";
import { authConfig, database } from "@/lib/supabase";

export const metadata = { referrer: "no-referrer" };

export default async function Accept({ searchParams }: { searchParams: Promise<{ id?: string; token?: string; error?: string }> }) {
  const { id, token, error } = await searchParams;
  if (error || !id || !token) return <main className="auth-card"><Brand /><h1>Invitation unavailable</h1><p>This invitation may be expired, already used, or intended for a different email address. Contact your company administrator for a new link.</p><Link href="/app">Go to workspace</Link></main>;
  const next = "/accept-invitation?" + new URLSearchParams({ id, token });
  const user = authConfig() ? (await (await database()).auth.getUser()).data.user : null;
  if (!user) return <main className="auth-card"><h1>Join your company</h1><p>Use the work email that received this invitation.</p>
    <Link className="button" href={"/register?next=" + encodeURIComponent(next)}>Create an account</Link>
    <Link href={"/login?next=" + encodeURIComponent(next)}>Sign in to accept</Link></main>;
  return <main className="auth-card"><h1>Accept your invitation</h1><p>You’re signed in as {user.email}.</p>
    <form action={acceptInvitation}><input type="hidden" name="id" value={id} /><input type="hidden" name="token" value={token} /><PendingButton pendingLabel="Joining company…">Join company</PendingButton></form>
  </main>;
}
