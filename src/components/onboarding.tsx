import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { activateRegistration, saveOnboarding } from "@/app/onboarding-actions";
import { tenantContext } from "@/lib/context";
import { workspaces } from "@/lib/workspaces";
import { OnboardingForm } from "./onboarding-form";
import { PendingButton } from "./pending-button";
import { TeamInvitations } from "./team-invitations";
import { invitationHistory } from "@/lib/invitation-history";
import { Shell, Panel, Notice } from "./shell";

export async function Onboarding({ step, slug, result }: {step:string;slug?:string;result?:string}) {
  if (!["","company","properties","team"].includes(step)) notFound();
  const { companies, user, db } = await workspaces("/onboarding");
  if (!slug && companies.length === 1) redirect("/onboarding?company=" + companies[0].slug);
  if (!slug && companies.length > 1) return <main className="auth-card"><h1>Resume onboarding</h1>{companies.map((company) =>
    <Link key={company.id} href={"/onboarding?company=" + company.slug}>{company.name}</Link>)}</main>;
  if (!slug) return <main className="auth-card">
    <h1>Activate your company</h1><p>Activation starts your 14-day free trial.</p><Notice result={result} />
    <form action={activateRegistration}>
      <label>Company name<input name="company" defaultValue={String(user.user_metadata.registration_company ?? "")} required maxLength={150} /></label>
      <label>Workspace URL name <span className="field-help">Choose a short name with letters, numbers and hyphens, e.g. example-residential (not a full website URL).</span><input name="slug" defaultValue={String(user.user_metadata.registration_slug ?? "")} required maxLength={64} pattern="[a-z0-9]+(-[a-z0-9]+)*" /></label>
      <PendingButton pendingLabel="Activating…">Activate company</PendingButton>
    </form>
  </main>;
  const {company, grants} = await tenantContext(slug);
  if (!grants.some(({role}) => role === "corporate_admin")) redirect("/app/" + slug);
  const {data:settings} = await db.from("company_settings").select("*").eq("company_id",company.id).maybeSingle();
  const context = "?company=" + encodeURIComponent(slug);
  if (!step) redirect("/onboarding/" + (settings?.onboarding_step === 3 ? "team" : settings?.onboarding_step === 2 ? "team" : settings?.onboarding_step === 1 ? "properties" : "company") + context + (["email-verified","invitation-accepted"].includes(result??"") ? "&result="+encodeURIComponent(result??"") : ""));
  if (step === "properties" && !settings?.onboarding_step || step === "team" && (settings?.onboarding_step ?? 0)<2) redirect("/onboarding" + context);
  const pages = [{label:"Company details",href:"/onboarding/company"+context},
    ...(settings?.onboarding_step ? [{label:"First property",href:"/onboarding/properties"+context}] : []),
    ...((settings?.onboarding_step ?? 0)>=2 ? [{label:"Team",href:"/onboarding/team"+context}] : [])];
  const action = saveOnboarding.bind(null,slug);
  const properties = step === "team" ? (await db.from("properties").select("id,name").eq("company_id",company.id).eq("active",true)).data ?? [] : [];
  const history = step === "team" ? await invitationHistory(slug) : {rows:[],error:false};
  return <Shell scope={company.name} title="Company onboarding" links={pages}>
    <Notice result={result} />
    {step === "company" && <Panel title="Company details"><OnboardingForm action={action} label="Save and continue">
      <input type="hidden" name="step" value="company" />
      <label>Company name<input name="name" defaultValue={company.name} required maxLength={150} /></label>
      <label>Company website (optional)<input name="website" type="text" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} maxLength={250} placeholder="example.com" defaultValue={settings?.website ?? ""} /><span className="field-help">Enter your domain with or without www or https://.</span></label>
      <label>Business address<input name="address" defaultValue={settings?.business_address ?? ""} required /></label>
      <label>Primary contact<input name="contact" defaultValue={settings?.primary_contact ?? (user.email ?? "")} required /></label>
      <label>Number of properties<input name="properties" type="number" min="0" defaultValue={settings?.property_count ?? 1} required /></label>
      <label>Approximate employee count<input name="employees" type="number" min="0" defaultValue={settings?.employee_estimate ?? 0} required /></label>
      <label>Primary operating states<input name="areas" defaultValue={settings?.operating_areas ?? ""} placeholder="California, Nevada" required /></label>
      <label>Time zone<input name="timezone" defaultValue={company.timezone} required /></label>
    </OnboardingForm></Panel>}
    {step === "properties" && <Panel title="Set up your first property"><OnboardingForm action={action} label="Save and continue">
      <input type="hidden" name="step" value="properties" />
      <label>Property name<input name="name" required /></label><label>Property code<input name="code" pattern="[a-z0-9]+(-[a-z0-9]+)*" required /></label>
      <label>Property address<input name="address" required /></label>
    </OnboardingForm></Panel>}
    {step === "team" && <Panel title="Finish setup"><p>Send team invitations now or return to the workspace to add people later.</p>
      <TeamInvitations slug={slug} properties={properties} rows={history.rows} error={history.error} corporate />
      <OnboardingForm action={action} label="Finish onboarding"><input type="hidden" name="step" value="team" /></OnboardingForm>
    </Panel>}
  </Shell>;
}
