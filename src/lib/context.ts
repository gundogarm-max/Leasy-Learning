import "server-only";
import { notFound, redirect } from "next/navigation";
import { authenticated } from "./supabase";

export async function tenantContext(slug: string) {
  const identity = await authenticated("/app/" + slug);
  const { data: company } = await identity.db.from("companies")
    .select("id,slug,name,status,timezone,trial_ends_at").eq("slug", slug).maybeSingle();
  if (!company) notFound();
  const { data: membership } = await identity.db.from("memberships").select("id").eq("company_id", company.id)
    .eq("user_id", identity.user.id).eq("active", true).maybeSingle();
  if (!membership || !["active", "trial", "trial_expired", "past_due", "cancelled"].includes(company.status)) notFound();
  const { data: grants } = await identity.db.from("tenant_grants").select("role,property_id").eq("membership_id", membership.id);
  const [{data: accountState},{data: regionScope}] = await Promise.all([
    identity.db.rpc("current_account_state",{cid:company.id}),identity.db.rpc("has_region_scope",{cid:company.id}),
  ]);
  return { ...identity, company, membership, grants: grants ?? [], accountState, regionScope: regionScope === true };
}

export async function staffContext(next = "/platform") {
  const identity = await authenticated(next);
  const { data } = await identity.db.from("staff_grants").select("role").eq("user_id", identity.user.id).eq("active", true);
  const roles = new Set((data ?? []).map((grant) => grant.role));
  if (!roles.size) redirect("/access-denied");
  const { data: assurance } = await identity.db.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assurance?.currentLevel !== "aal2") redirect("/account/security?next=" + encodeURIComponent(next));
  return { ...identity, roles };
}
