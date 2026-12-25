import type { Database } from "@/lib/database-types";
import "server-only";
import { createHash, createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { invitationEmail } from "./invitation-email";

export async function dispatchInvitations(invitationId?: string) {
  const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: serviceKey, APP_URL: appUrl,
    INVITATION_SIGNING_KEY: signingKey, RESEND_API_KEY: resendKey, INVITATION_FROM: from } = process.env;
  if (!url || !serviceKey || !appUrl || !signingKey || signingKey.length < 32 || !resendKey || !from) {
    throw new Error("Invitation worker configuration is incomplete");
  }
  const db = createClient<Database>(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  // A user-initiated send claims only its newly created invitation, never the backlog.
  let jobs;
  if (invitationId) {
    const now = new Date().toISOString();
    jobs = await db.from("invitation_outbox").update({
      attempts: 1, lease_until: new Date(Date.now() + 120_000).toISOString(),
    }).eq("invitation_id", invitationId).eq("status", "pending").eq("attempts", 0)
      .is("lease_until", null).lte("available_at", now).select("id,invitation_id,attempts");
  } else {
    const expiry = await db.rpc("expire_trials");
    if (expiry.error) throw new Error("Account lifecycle update failed");
    jobs = await db.rpc("claim_invitation_jobs", { batch_size: 10 });
  }
  if (jobs.error) throw new Error("Invitation jobs could not be loaded");
  let sent = 0;
  let failed = 0;
  for (const job of jobs.data) {
    const updateJob = (status: "pending" | "sent" | "cancelled" | "failed") =>
      db.from("invitation_outbox").update({
        status, lease_until: null,
        available_at: new Date(Date.now() + Math.min(2 ** job.attempts, 60) * 60_000).toISOString(),
      }).eq("id", job.id).eq("status", "pending").eq("attempts", job.attempts).select("id");
    const retry = async (permanent = false) => {
      failed++;
      const saved = await updateJob(permanent || job.attempts >= 8 ? "failed" : "pending");
      if (saved.error || !saved.data?.length) console.error("Invitation retry state could not be saved");
    };
    const invite = await db.from("invitations").select("id,email,expires_at,status,company_id,property_id,role").eq("id", job.invitation_id).single();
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
      const company = await db.from("companies").select("name").eq("id",invite.data.company_id).maybeSingle();
      const property = invite.data.property_id ? await db.from("properties").select("name").eq("company_id",invite.data.company_id).eq("id",invite.data.property_id).maybeSingle() : null;
      const content = invitationEmail({link:link.toString(),company:company.data?.name,property:property?.data?.name,role:invite.data.role});
      const result = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: "Bearer " + resendKey, "Content-Type": "application/json", "Idempotency-Key": job.id },
        body: JSON.stringify({
          from, to: [invite.data.email], ...content,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (!result.ok) {
        console.error("Invitation provider rejected request", { status: result.status });
        await retry(result.status >= 400 && result.status < 500 && ![408, 409, 429].includes(result.status));
        continue;
      }
      const saved = await updateJob("sent");
      if (saved.error || !saved.data?.length) failed++;
      else sent++;
    } catch {
      await retry();
    }
  }
  return { sent, failed };
}
