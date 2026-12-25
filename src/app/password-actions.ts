"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { canRecoverPassword, clearPasswordRecovery, prepareAuthCallback } from "@/lib/auth-flow";
import { allowAuth } from "@/lib/auth-rate";
import { authenticated, authConfig, database } from "@/lib/supabase";
import { sameSitePath } from "@/lib/paths";
import { companyName, companySlug, email, password } from "@/lib/phase-one-validation";

const loginSchema = z.object({ email, password: z.string().min(1).max(72), next: z.string().optional() });

export async function passwordLogin(form: FormData) {
  const result = loginSchema.safeParse(Object.fromEntries(form));
  const next = sameSitePath(String(form.get("next") ?? ""));
  const fail = "/login?error=1&next=" + encodeURIComponent(next);
  if (!result.success || !await allowAuth("login", result.data.email)) redirect(fail);
  const db = await database();
  const { error } = await db.auth.signInWithPassword({ email: result.data.email, password: result.data.password });
  if (error) redirect(fail);
  const { data: { user } } = await db.auth.getUser();
  if (!user?.email_confirmed_at) { await db.auth.signOut(); redirect(fail); }
  if (next !== "/app") redirect(next);
  const {data: own} = await db.from("staff_grants").select("role").eq("user_id",user.id).eq("active",true);
  if (own?.some(({role}) => role === "super_admin" || role === "content_admin")) redirect("/admin");
  if (own?.some(({role}) => role === "sales_rep")) redirect("/sales");
  redirect("/app");
}

export async function registerAccount(form: FormData) {
  const recipient = email.safeParse(form.get("email"));
  const pass = password.safeParse(form.get("password"));
  const name = companyName.safeParse(form.get("company"));
  const slug = companySlug.safeParse(form.get("slug"));
  const destination = sameSitePath(String(form.get("next") ?? ""), "/onboarding");
  const invited = destination.startsWith("/accept-invitation?") || destination.startsWith("/invite/accept?");
  const errorPath = "/register?error=1&next=" + encodeURIComponent(destination);
  if (!recipient.success || !pass.success || !process.env.APP_URL ||
    (!invited && (!name.success || !slug.success)) || !await allowAuth("register",recipient.data)) redirect(errorPath);
  const callback = new URL("/auth/callback",process.env.APP_URL);
  const db = await database();
  const displayName = companyName.safeParse(form.get("name"));
  const { error } = await db.auth.signUp({
    email: recipient.data,password: pass.data,
    options: {emailRedirectTo: callback.toString(),data: {
      ...(displayName.success ? {display_name: displayName.data} : {}),
      ...(!invited && name.success && slug.success ? {registration_company: name.data, registration_slug: slug.data} : {}),
    }},
  });
  if (error) redirect(errorPath);
  await prepareAuthCallback(destination);
  redirect("/register?sent=1&next=" + encodeURIComponent(destination));
}

export async function requestReset(form: FormData) {
  const recipient = email.safeParse(form.get("email"));
  if (!recipient.success || !process.env.APP_URL) redirect("/forgot-password?error=email");
  if (await allowAuth("recovery",recipient.data)) {
    const callback = new URL("/auth/callback",process.env.APP_URL);
    const {error} = await (await database()).auth.resetPasswordForEmail(recipient.data,{redirectTo: callback.toString()});
    if (!error) await prepareAuthCallback("/reset-password");
  }
  redirect("/forgot-password?sent=1");
}

export async function resetPassword(form: FormData) {
  if (!authConfig()) redirect("/forgot-password");
  const { db, user } = await authenticated("/reset-password");
  if (!await canRecoverPassword(user.id)) redirect("/forgot-password");
  const pass = password.safeParse(form.get("password"));
  if (!pass.success) redirect("/reset-password?error=1");
  const { error } = await db.auth.updateUser({password:pass.data});
  if (error) redirect("/reset-password?error=1");
  await clearPasswordRecovery();
  await db.auth.signOut();
  redirect("/login?reset=1");
}
