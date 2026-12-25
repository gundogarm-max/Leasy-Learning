"use server";
import { z } from "zod";
import { tenantContext } from "@/lib/context";
import { dispatchInvitations } from "@/lib/invitations";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database-types";

const fields = z.object({ email:z.email().max(254), property:z.uuid(), role:z.enum(["employee","property_manager","regional_manager"]) });
type Result = { saved: boolean; sent: boolean; message: string };

async function deliver(id: string, recipient:string): Promise<Result> {
  try {
    const delivery = await dispatchInvitations(id);
    if (delivery.sent === 1) return {saved:true,sent:true,message:"Invitation sent to "+recipient+". Check invitation history for its status."};
  } catch {
    console.error("Invitation dispatch unavailable");
  }
  return {saved:true,sent:false,message:"Invitation saved, but sending could not be confirmed. Check its status and resend if needed."};
}
export async function sendTeamInvitation(slug: string, form: FormData): Promise<Result> {
  const f = fields.safeParse(Object.fromEntries(form));
  if (!f.success) return {saved:false,sent:false,message:"Enter a valid email, role and property."};
  const {db,company} = await tenantContext(slug);
  const {email,property,role} = f.data;
  const existing = await db.from("invitations").select("id").eq("company_id",company.id)
    .eq("email",email.trim().toLowerCase()).eq("property_id",property).eq("role",role).eq("status","pending")
    .gt("expires_at",new Date().toISOString()).limit(1);
  if (existing.error) return {saved:false,sent:false,message:"Could not verify existing invitations. Try again later."};
  if (existing.data.length) return {saved:false,sent:false,message:"An invitation already exists. Use Resend in the invitation history."};
  const result = role === "employee"
    ? await db.rpc("issue_invite",{cid:company.id,pid:property,recipient:email})
    : await db.rpc("invite_onboarding_manager",{cid:company.id,pid:property,recipient:email,wanted:role});
  if (result.error || !result.data) return {saved:false,sent:false,message:"Invitation could not be saved. Check your access and property."};
  return deliver(result.data,email);
}
export async function resendTeamInvitation(slug: string, id: string): Promise<Result> {
  const fail = (message:string): Result => ({saved:false,sent:false,message});
  if (!z.uuid().safeParse(id).success) return fail("Invalid invitation.");
  const {db,company} = await tenantContext(slug);
  const match = await db.from("invitations").select("id,email,role,property_id,status").eq("company_id",company.id).eq("id",id).maybeSingle();
  const invite = match.data;
  if (match.error || !invite || invite.status !== "pending" || !invite.property_id || invite.role === "corporate_admin")
    return fail("This invitation cannot be resent.");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return fail("Delivery is unavailable. Try again later.");
  const jobs = await createClient<Database>(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
    .from("invitation_outbox").select("created_at,lease_until").eq("invitation_id",invite.id).order("created_at",{ascending:false}).limit(1);
  if (jobs.error) return fail("Delivery status could not be verified.");
  const last = jobs.data[0];
  if (last && (Date.now()-Date.parse(last.created_at)<60_000 || (last.lease_until && Date.parse(last.lease_until)>Date.now())))
    return fail("Please wait before resending while the previous attempt is processed.");
  const result = invite.role === "employee"
    ? await db.rpc("issue_invite",{cid:company.id,pid:invite.property_id,recipient:invite.email})
    : await db.rpc("invite_onboarding_manager",{cid:company.id,pid:invite.property_id,recipient:invite.email,wanted:invite.role});
  if (result.error || !result.data) return fail("Invitation could not be renewed. Check your access.");
  return deliver(result.data,invite.email);
}
export async function revokeTeamInvitation(slug:string,id:string): Promise<Result> {
  const {db,company} = await tenantContext(slug);
  const result = await db.rpc("revoke_invite",{cid:company.id,iid:id});
  return {saved:!result.error,sent:false,message:result.error?"Could not revoke invitation.":"Invitation revoked."};
}
