import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { activateRegistration, saveOnboarding, inviteManager } from "@/app/onboarding-actions";
import { tenantContext } from "@/lib/context";
import { workspaces } from "@/lib/workspaces";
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
      <label>Workspace URL name<input name="slug" defaultValue={String(user.user_metadata.registration_slug ?? "")} required maxLength={64} pattern="[a-z0-9]+(-[a-z0-9]+)*" /></label>
      <button>Activate company</button>
    </form>
  </main>;
  const {company, grants} = await tenantContext(slug);
  if (!grants.some(({role}) => role === "corporate_admin")) redirect("/app/" + slug);
  const {data:settings} = await db.from("company_settings").select("*").eq("company_id",company.id).maybeSingle();
  const context = "?company=" + encodeURIComponent(slug);
  if (!step) redirect("/onboarding/" + (settings?.onboarding_step === 3 ? "team" : settings?.onboarding_step === 2 ? "team" : settings?.onboarding_step === 1 ? "properties" : "company") + context);
  if (step === "properties" && !settings?.onboarding_step || step === "team" && (settings?.onboarding_step ?? 0)<2) redirect("/onboarding" + context);
  const pages = [{label:"Company details",href:"/onboarding/company"+context},
    ...(settings?.onboarding_step ? [{label:"First property",href:"/onboarding/properties"+context}] : []),
    ...((settings?.onboarding_step ?? 0)>=2 ? [{label:"Team",href:"/onboarding/team"+context}] : [])];
  const action = saveOnboarding.bind(null,slug);
  const properties = step === "team" ? (await db.from("properties").select("id,name").eq("company_id",company.id).eq("active",true)).data ?? [] : [];
  return <Shell scope={company.name} title="Company onboarding" links={pages}>
    <Notice result={result} />
    {step === "company" && <Panel title="Company details"><form action={action}>
      <input type="hidden" name="step" value="company" />
      <label>Company name<input name="name" defaultValue={company.name} required maxLength={150} /></label>
      <label>Company website<input name="website" type="url" defaultValue={settings?.website ?? ""} /></label>
      <label>Business address<input name="address" defaultValue={settings?.business_address ?? ""} required /></label>
      <label>Primary contact<input name="contact" defaultValue={settings?.primary_contact ?? (user.email ?? "")} required /></label>
      <label>Number of properties<input name="properties" type="number" min="0" defaultValue={settings?.property_count ?? 1} required /></label>
      <label>Approximate employee count<input name="employees" type="number" min="0" defaultValue={settings?.employee_estimate ?? 0} required /></label>
      <label>Primary operating states<input name="areas" defaultValue={settings?.operating_areas ?? ""} placeholder="California, Nevada" required /></label>
      <label>Time zone<input name="timezone" defaultValue={company.timezone} required /></label><button>Save and continue</button>
    </form></Panel>}
    {step === "properties" && <Panel title="Set up your first property"><form action={action}>
      <input type="hidden" name="step" value="properties" />
      <label>Property name<input name="name" required /></label><label>Property code<input name="code" pattern="[a-z0-9]+(-[a-z0-9]+)*" required /></label>
      <label>Property address<input name="address" required /></label><button>Save and continue</button>
    </form></Panel>}
    {step === "team" && <Panel title="Finish setup"><p>Send team invitations now or return to the workspace to add people later.</p>
      <Link href={"/app/"+slug+"/manage/invitations"}>Invite employees</Link>
      {properties.length>0 && <form action={inviteManager.bind(null,slug)}>
        <label>Manager email<input name="email" type="email" required /></label>
        <label>Manager role<select name="role"><option value="property_manager">Property manager</option><option value="regional_manager">Regional manager</option></select></label>
        <label>Property<select name="property">{properties.map(({id,name})=><option value={id} key={id}>{name}</option>)}</select></label>
        <button className="soft">Queue manager invitation</button>
      </form>}
      <form action={action}><input type="hidden" name="step" value="team" /><button>Finish onboarding</button></form>
    </Panel>}
  </Shell>;
}
