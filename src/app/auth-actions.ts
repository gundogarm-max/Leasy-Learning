"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { authenticated, authConfig, database } from "@/lib/supabase";
import { tenantContext } from "@/lib/context";
import { sameSitePath } from "@/lib/paths";

export async function signOut() {
  if (authConfig()) await (await database()).auth.signOut();
  redirect("/");
}

export async function acceptInvitation(form: FormData) {
  const invite = z.uuid().safeParse(form.get("id"));
  const signature = z.string().regex(/^[0-9a-f]{64}$/).safeParse(form.get("token"));
  if (!invite.success || !signature.success) redirect("/access-denied");
  const next = "/accept-invitation?id=" + invite.data + "&token=" + signature.data;
  const { db } = await authenticated(next);
  const { data, error } = await db.rpc("accept_invite", { iid: invite.data, signature: signature.data });
  if (error || typeof data !== "string") redirect("/accept-invitation?error=invalid");
  const { grants, regionScope } = await tenantContext(data);
  const destination = grants.some(g=>g.role==="corporate_admin") ? "/onboarding" : regionScope || grants.some(g=>g.role!=="employee") ? "/manage" : "/learn";
  redirect(destination + "?company=" + encodeURIComponent(data) + "&result=invitation-accepted");
}

export async function enrollMfa() {
  const { db } = await authenticated("/account/security");
  const { data, error } = await db.auth.mfa.enroll({ factorType: "totp" });
  if (error || !data) return null;
  return { id: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

export async function verifyMfa(form: FormData) {
  const { db } = await authenticated("/account/security");
  const factorId = z.uuid().safeParse(form.get("factor"));
  const code = z.string().regex(/^\d{6}$/).safeParse(form.get("code"));
  if (!factorId.success || !code.success) redirect("/account/security?error=code&next=" + encodeURIComponent(sameSitePath(String(form.get("next") ?? ""))));
  const { error } = await db.auth.mfa.challengeAndVerify({ factorId: factorId.data, code: code.data });
  if (error) redirect("/account/security?error=code&next=" + encodeURIComponent(sameSitePath(String(form.get("next") ?? ""))));
  revalidatePath("/", "layout");
  redirect(sameSitePath(String(form.get("next") ?? "")));
}
