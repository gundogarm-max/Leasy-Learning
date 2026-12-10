import type { Database } from "@/lib/database-types";
import "server-only";
import { createHash, createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export async function dispatchInvitations() {
  const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: serviceKey, APP_URL: appUrl,
    INVITATION_SIGNING_KEY: signingKey, RESEND_API_KEY: resendKey, INVITATION_FROM: from } = process.env;
  if (!url || !serviceKey || !appUrl || !signingKey || signingKey.length < 32 || !resendKey || !from) {
    throw new Error("Invitation worker configuration is incomplete");
  }
  const db = createClient<Database>(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const expiry = await db.rpc("expire_trials");
  if (expiry.error) throw new Error("Account lifecycle update failed");
  const jobs = await db.rpc("claim_invitation_jobs", { batch_size: 10 });
  if (jobs.error) throw new Error("Invitation jobs could not be loaded");
  let sent = 0;
  let failed = 0;
  for (const job of jobs.data) {
    const updateJob = (status: "pending" | "sent" | "cancelled" | "failed") =>
      db.from("invitation_outbox").update({
        status, lease_until: null,
        available_at: new Date(Date.now() + Math.min(2 ** job.attempts, 60) * 60_000).toISOString(),
      }).eq("id", job.id).eq("status", "pending").eq("attempts", job.attempts);
    const retry = async () => {
      failed++;
      await updateJob(job.attempts >= 8 ? "failed" : "pending");
    };
    const invite = await db.from("invitations").select("id,email,expires_at,status").eq("id", job.invitation_id).single();
    if (invite.error) { await retry(); continue; }
    if (invite.data.status !== "pending" || Date.parse(invite.data.expires_at) <= Date.now()) {
      const result = await updateJob("cancelled");
      if (result.error) failed++;
      continue;
    }
    const signature = createHmac("sha256", signingKey).update(invite.data.id).digest("hex");
    const digest = "\\x" + createHash("sha256").update(signature).digest("hex");
    const prepared = await db.from("invitations").update({ token_digest: digest })
      .eq("id", invite.data.id).eq("status", "pending").select("id");
    if (prepared.error) { await retry(); continue; }
    if (!prepared.data.length) { await updateJob("cancelled"); continue; }
    const link = new URL("/accept-invitation", appUrl);
    link.searchParams.set("id", invite.data.id);
    link.searchParams.set("token", signature);
    try {
      const result = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: "Bearer " + resendKey, "Content-Type": "application/json", "Idempotency-Key": job.id },
        body: JSON.stringify({
          from, to: [invite.data.email], subject: "You’re invited to Leasy Learning",
          text: "You’ve been invited to join your company on Leasy Learning. Sign in using this email address, then accept your invitation.\n\n" + link,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (!result.ok) { await retry(); continue; }
      const saved = await updateJob("sent");
      if (saved.error) failed++;
      else sent++;
    } catch {
      await retry();
    }
  }
  return { sent, failed };
}
