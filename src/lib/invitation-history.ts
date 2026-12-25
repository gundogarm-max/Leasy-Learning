import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database-types";
import { invitationStatus } from "./invitation-status";
import { tenantContext } from "./context";

export async function invitationHistory(slug: string) {
  const { db, company } = await tenantContext(slug);
  // User-scoped RLS determines which invitation IDs may be looked up.
  const invites = await db.from("invitations").select("id,email,role,property_id,status,expires_at")
    .eq("company_id", company.id).order("expires_at", { ascending: false }).limit(100);
  if (invites.error) return { rows: [], error: true };
  const rows = invites.data;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!rows.length) return { rows: [], error: false };
  const jobs = url && key ? await createClient<Database>(url, key, {auth:{persistSession:false,autoRefreshToken:false}})
    .from("invitation_outbox").select("invitation_id,status,attempts,lease_until,created_at")
    .in("invitation_id", rows.map(row => row.id)).order("created_at",{ascending:false}) : null;
  return {rows: rows.map(row => ({
    ...row, delivery: invitationStatus(row, jobs?.data?.find(job=>job.invitation_id===row.id)),
  })), error: !jobs || !!jobs.error};
}
