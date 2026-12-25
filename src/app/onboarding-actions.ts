"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { tenantContext } from "@/lib/context";
import { authenticated } from "@/lib/supabase";
import { companyName, companySlug, companyWebsite } from "@/lib/phase-one-validation";

export async function activateRegistration(form: FormData) {
  const { db } = await authenticated("/onboarding");
  const fields = z.object({ company: companyName, slug: companySlug }).safeParse(Object.fromEntries(form));
  if (!fields.success) redirect("/onboarding?result=error");
  const { data, error } = await db.rpc("register_company", { company_name: fields.data.company, company_slug: fields.data.slug });
  if (error || !data) redirect("/onboarding?result=error");
  redirect("/onboarding/company?company=" + encodeURIComponent(data));
}

const count = z.coerce.number().int().min(0);
const fieldsSchema = z.discriminatedUnion("step", [
  z.object({step:z.literal("company"),name:companyName,website:companyWebsite,
    address:z.string().trim().min(1).max(500),contact:z.string().trim().min(1).max(200),properties:count.max(100000),
    employees:count.max(1000000),areas:z.string().trim().min(1).max(250),timezone:z.string().trim().min(1).max(100)}),
  z.object({step:z.literal("properties"),code:companySlug,name:companyName,address:z.string().trim().min(1).max(500)}),
  z.object({step:z.literal("team")}),
]);

export async function saveOnboarding(slug: string, form: FormData) {
  const { db, company } = await tenantContext(slug);
  const fields = fieldsSchema.safeParse(Object.fromEntries(form));
  const context = "?company=" + encodeURIComponent(slug);
  if (!fields.success) {
    const issue = fields.error.issues[0];
    const names: Record<string,string> = {name:"Company or property name",website:"Company website",address:"Address",contact:"Primary contact",properties:"Number of properties",employees:"Employee count",areas:"Operating states",timezone:"Time zone",code:"Property code"};
    const field = String(issue?.path[0] ?? "");
    return {message:field==="website" ? "Enter a valid website, such as example.com, or leave it blank." : "Check "+(names[field] ?? "the required fields")+" and try again."};
  }
  const f = fields.data;
  const cid = company.id;
  const result = f.step === "company" ? await db.rpc("save_onboarding", {
    cid,legal_name:f.name,web:f.website,address:f.address,contact:f.contact,property_total:f.properties,employee_total:f.employees,areas:f.areas,tz:f.timezone,
  }) : f.step === "properties" ? await db.rpc("onboarding_property", {
    cid,code:f.code,property_name:f.name,property_address:f.address,
  }) : await db.rpc("complete_onboarding",{cid});
  if (result.error) return {message:"Could not save this step. Your information has been kept; check the details and try again."};
  redirect((f.step === "company" ? "/onboarding/properties" : f.step === "properties" ? "/onboarding/team" : "/manage") + context + "&result=" + (f.step === "company" ? "company-saved" : f.step === "properties" ? "property-saved" : "onboarding-complete"));
}

export async function updateProfile(slug: string, form: FormData) {
  const { db } = await tenantContext(slug);
  const name = companyName.safeParse(form.get("name"));
  const result = name.success && !(await db.rpc("save_profile",{profile_name:name.data})).error;
  redirect("/learn/profile?company=" + encodeURIComponent(slug) + (result ? "&result=saved" : "&result=error"));
}

export async function inviteManager(slug:string,form:FormData) {
  const {db,company} = await tenantContext(slug);
  const f = z.object({property:z.uuid(),email:z.email().max(254),role:z.enum(["regional_manager","property_manager"])}).safeParse(Object.fromEntries(form));
  const success = f.success && !(await db.rpc("invite_onboarding_manager",{cid:company.id,pid:f.data.property,recipient:f.data.email,wanted:f.data.role})).error;
  redirect("/onboarding/team?company="+encodeURIComponent(slug)+(success?"&result=saved":"&result=error"));
}
