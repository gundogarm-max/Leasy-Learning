"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { staffContext, tenantContext } from "@/lib/context";
import { sameSitePath } from "@/lib/paths";

const id = z.uuid();
const title = z.string().trim().min(1).max(150);
const slug = z.string().min(1).max(64).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const email = z.email().max(254);
const tenantRole = z.enum(["corporate_admin", "regional_manager", "property_manager", "employee"]);
const optionalId = z.union([id, z.literal("")]).transform((value) => value || null);
const tenantOperations = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("create_property"), code: slug, name: title }),
  z.object({ operation: z.literal("edit_property"), property: id, name: title, enabled: z.enum(["true", "false"]) }),
  z.object({ operation: z.literal("issue_invite"), property: id, email }),
  z.object({ operation: z.literal("revoke_invite"), invitation: id }),
  z.object({ operation: z.literal("change_member"), member: id, property: optionalId, role: tenantRole, change: z.enum(["grant", "revoke", "deactivate"]) }),
  z.object({ operation: z.literal("manage_company"), name: title, timezone: title }),
]);
const platformOperations = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("create_opportunity"), account: title, name: title, email }),
  z.object({ operation: z.literal("update_opportunity"), opportunity: id, stage: z.enum(["lead", "qualified", "won", "lost"]), activity: z.string().trim().max(2000) }),
  z.object({ operation: z.literal("convert_opportunity"), opportunity: id, slug }),
  z.object({ operation: z.literal("resend_initial_invite"), opportunity: id }),
  z.object({ operation: z.literal("manage_company"), company: id, status: z.enum(["prospect", "pending_activation", "active", "trial_expired", "past_due", "suspended", "cancelled", "archived"]) }),
  z.object({ operation: z.literal("staff_change"), user: id, role: z.enum(["super_admin", "content_admin", "sales_rep"]), enabled: z.enum(["true", "false"]) }),
  z.object({ operation: z.literal("approve_support"), user: id, company: id, ticket: title }),
  z.object({ operation: z.literal("revoke_support"), grant: id }),
]);

function finish(path: string, error: boolean): never {
  if (!error) revalidatePath(path);
  redirect(path + (error ? "?result=error" : "?result=saved"));
}

export async function tenantOperation(companySlug: string, path: string, form: FormData) {
  const { db, company } = await tenantContext(companySlug);
  const destination = sameSitePath(path, "/app/" + companySlug + "/manage");
  const fields = tenantOperations.safeParse(Object.fromEntries(form));
  if (!fields.success) finish(destination, true);
  const f = fields.data;
  const cid = company.id;
  let result;
  switch (f.operation) {
    case "create_property":
      result = await db.rpc(f.operation, { cid, property_code: f.code, property_name: f.name });
      break;
    case "edit_property":
      result = await db.rpc(f.operation, { cid, pid: f.property, property_name: f.name, enabled: f.enabled === "true" });
      break;
    case "issue_invite":
      result = await db.rpc(f.operation, { cid, pid: f.property, recipient: f.email });
      break;
    case "revoke_invite":
      result = await db.rpc(f.operation, { cid, iid: f.invitation });
      break;
    case "change_member":
      result = await db.rpc(f.operation, { cid, mid: f.member, pid: f.property, wanted: f.role, operation: f.change });
      break;
    case "manage_company":
      result = await db.rpc(f.operation, { cid, new_status: null, new_name: f.name, new_timezone: f.timezone });
  }
  finish(destination, Boolean(result.error));
}

export async function platformOperation(path: string, form: FormData) {
  const { db } = await staffContext();
  const destination = sameSitePath(path, "/platform");
  const fields = platformOperations.safeParse(Object.fromEntries(form));
  if (!fields.success) finish(destination, true);
  const f = fields.data;
  let result;
  switch (f.operation) {
    case "create_opportunity":
      result = await db.rpc(f.operation, { account_name: f.account, opportunity_name: f.name, recipient: f.email });
      break;
    case "update_opportunity":
      result = await db.rpc(f.operation, { oid: f.opportunity, new_stage: f.stage, activity: f.activity });
      break;
    case "convert_opportunity":
      result = await db.rpc(f.operation, { oid: f.opportunity, company_slug: f.slug });
      break;
    case "resend_initial_invite":
      result = await db.rpc(f.operation, { oid: f.opportunity });
      break;
    case "manage_company":
      result = await db.rpc(f.operation, { cid: f.company, new_status: f.status, new_name: null, new_timezone: null });
      break;
    case "staff_change":
      result = await db.rpc(f.operation, { target: f.user, wanted: f.role, enabled: f.enabled === "true" });
      break;
    case "approve_support":
      result = await db.rpc(f.operation, { cid: f.company, target: f.user, ticket: f.ticket });
      break;
    case "revoke_support":
      result = await db.rpc(f.operation, { gid: f.grant });
  }
  finish(destination, Boolean(result.error));
}
