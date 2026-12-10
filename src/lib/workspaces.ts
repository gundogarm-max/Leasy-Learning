import "server-only";
import { redirect } from "next/navigation";
import { authenticated } from "./supabase";

export async function workspaces(next = "/app") {
  const identity = await authenticated(next);
  const {data} = await identity.db.from("memberships").select("companies(id,slug,name,status)")
    .eq("user_id",identity.user.id).eq("active",true);
  const companies = (data ?? []).flatMap((row) => row.companies ? [row.companies] : []);
  return { ...identity, companies };
}

export async function requireCompany(requested: string | undefined, destination: string) {
  const identity = await workspaces(destination);
  if (requested && !identity.companies.some(({slug}) => slug === requested)) redirect("/access-denied");
  if (requested) return requested;
  if (identity.companies.length === 1) return identity.companies[0].slug;
  redirect("/app");
}
