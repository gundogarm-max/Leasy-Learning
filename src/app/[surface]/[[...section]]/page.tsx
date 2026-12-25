import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Brand, Notice, Panel, Records, Shell } from "@/components/shell";
import { PasswordForm } from "@/components/password-form";
import { passwordLogin, registerAccount, requestReset, resetPassword } from "@/app/password-actions";
import { updateProfile } from "@/app/onboarding-actions";
import { Onboarding } from "@/components/onboarding";
import { canRecoverPassword } from "@/lib/auth-flow";
import { authenticated, authConfig } from "@/lib/supabase";
import { sameSitePath } from "@/lib/paths";
import { dashboardRoutes, type Surface } from "@/lib/route-catalog";
import { staffContext, tenantContext } from "@/lib/context";
import { requireCompany } from "@/lib/workspaces";

type Filters = { company?: string; next?: string; error?: string; sent?: string; reset?: string; result?: string; property?: string };

const publicPages = {
  about: ["About Leasy Learning", "Employee onboarding and training for multifamily residential property management companies."],
  courses: ["Training library", "The planned library covers multifamily operations, leasing, maintenance and regulatory topics. Courses are being prepared for future release."],
  pricing: ["Plans and pricing", "New companies receive a 14-day trial. Monthly plans will be based on active billable employees. Pricing will be published when subscriptions are available."],
  contact: ["Contact", "For access or an invitation, contact the administrator at your property management company."],
} as const;

const passwordRoutes = {
  login: { title:"Sign in", action:passwordLogin }, register: { title:"Create your account", action:registerAccount },
  "forgot-password": {title:"Reset your password",action:requestReset}, "reset-password": {title:"Choose a new password",action:resetPassword},
} as const;
const content = {
  content: "Course administration opens in Phase 2.",
  regions: "Region management opens in Phase 3.",
  properties: "Property management opens in Phase 3. Create your first property during onboarding.",
  employees: "Employee management opens in Phase 3.",
  library: "The training library opens in Phase 4.",
  progress: "Learning progress opens in Phase 4.",
  assigned: "Training assignments open in Phase 5.",
  certificates: "Certificates open in Phase 5.",
  training: "Training assignment opens in Phase 5.",
  reports: "Reporting opens in Phase 6.",
  billing: "Subscription management opens in Phase 7.",
  clients: "The full sales account workspace opens in Phase 7.",
  proposals: "Proposals open in Phase 7.",
  commissions: "Commissions open in Phase 7.",
} as Record<string,string>;

export default async function SurfacePage({ params, searchParams }: {
  params: Promise<{surface:string;section?:string[]}>;
  searchParams: Promise<Filters>;
}) {
  const {surface, section=[]} = await params;
  const query = await searchParams;
  if (section.length>1) notFound();
  const page = section[0] ?? "";
  if (surface === "onboarding") return <Onboarding step={page} slug={query.company} result={query.result} />;
  if (!page && Object.hasOwn(publicPages,surface)) {
    const [title,description] = publicPages[surface as keyof typeof publicPages];
    return <><header className="workspace-header"><Brand /><Link href="/login">Sign in</Link></header>
      <main className="landing-width public-page"><h1>{title}</h1><p>{description}</p><Link className="button" href="/register">Start your trial</Link></main></>;
  }
  if (!page && Object.hasOwn(passwordRoutes,surface)) {
    const mode = surface as keyof typeof passwordRoutes;
    const entry = passwordRoutes[mode];
    const next = sameSitePath(query.next,mode === "register" ? "/onboarding" : "/app");
    const invited = /^\/(accept-invitation|invite\/accept)\?/.test(next);
    const configured = Boolean(authConfig() && process.env.APP_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
    if (mode === "reset-password" && configured) {
      const { user } = await authenticated("/reset-password");
      if (!await canRecoverPassword(user.id)) redirect("/forgot-password");
    }
    if (query.sent === "1" && (mode === "register" || mode === "forgot-password")) {
      const signup = mode === "register";
      return <main className="auth-card auth-confirmation"><Brand />
        <div role="status" className="confirmation-message">
          <div className="confirmation-symbol" aria-hidden="true">✓</div>
          <h1>Check your email</h1>
          <p>{signup ? "Registration request received. Check your inbox for a verification link to finish creating your account." : "Password reset requested. If an account exists with that email, we’ll send a link to reset your password."}</p>
          <p className="muted">Check your spam or junk folder if you do not see the message. Open the link in this same browser.</p>
        </div>
        <Link className="button" href={"/login?next="+encodeURIComponent(next)}>Back to sign in</Link>
        <Link href={"/"+mode+(signup?"?next="+encodeURIComponent(next):"")}>Use a different email or try again</Link>
      </main>;
    }
    return <main className="auth-card"><Brand /><h1>{invited && mode === "register" ? "Join your company" : entry.title}</h1>
      {!configured && <p role="status">Authentication is unavailable until the development service is configured.</p>}
      {query.reset === "1" && mode==="login" && <p className="notice" role="status">Password updated. Sign in with your new password.</p>}
      {query.error && <p className="notice error" role="alert">{query.error==="link" ? "This verification or recovery link is no longer valid. Request a new link and open it in the same browser." : mode === "login" ? "Sign-in failed. Check your email and password, and confirm that your email is verified." : mode==="forgot-password" ? "Enter a valid email address and try again." : mode==="reset-password" ? "Use a password of at least 12 characters and try again." : "Could not complete registration. Check your email, workspace name and password, then try again."}</p>}
      <PasswordForm mode={mode} action={entry.action} next={next} invited={invited} configured={configured} />
      {mode === "login" && <><Link href="/forgot-password">Forgot password?</Link>
        <Link href={"/register" + (invited ? "?next="+encodeURIComponent(next) : "")}>Create an account</Link></>}
      {mode !== "login" && <Link href={"/login?next="+encodeURIComponent(next)}>Back to sign in</Link>}
    </main>;
  }
  if (!Object.hasOwn(dashboardRoutes,surface)) notFound();
  const type = surface as Surface;
  const dashboard = dashboardRoutes[type];
  const pages = dashboard.pages as Record<string,string>;
  if (page && !Object.hasOwn(pages,page)) notFound();
  const root = "/" + type;
  if (type === "admin" || type === "sales") {
    const { db, roles } = await staffContext(root + (page ? "/" + page : ""));
    const admin = roles.has("super_admin");
    const allowed = type === "sales" ? admin || roles.has("sales_rep") : admin || roles.has("content_admin");
    if (!allowed || type === "admin" && !admin && page && page !== "content") redirect("/access-denied");
    const links = [{label:"Overview",href:root}, ...Object.entries(pages)
      .filter(([key])=>type !== "admin" || admin || key==="content")
      .map(([key,label])=>({label,href:root+"/"+key}))];
    const details = page === "companies" ? (await db.from("companies").select("id,name,status").order("name").limit(50)).data : null;
    return <Shell variant={type} scope="Leasy Learning" title={pages[page] ?? dashboard.title} links={links} current={root+(page?"/"+page:"")}>
      {!page && <Panel title={dashboard.title}><p>{type === "sales" ? "Create and activate a client account through sales-assisted onboarding." : "Review company access and operational activity."}</p></Panel>}
      {page === "leads" && <Panel title="Sales-assisted registration"><p>Create a prospect and queue the initial corporate administrator invitation.</p>
        <Link className="button" href="/platform/crm/opportunities/new">Start client onboarding</Link>
        <Link href="/platform/crm">View onboarding activity</Link></Panel>}
      {details && <Panel title="Client companies"><Records rows={details.map((item)=>({id:item.id,primary:item.name,secondary:item.status}))} empty="No companies registered yet." /></Panel>}
      {type === "admin" && ["users","audit-logs","sales"].includes(page) && <Panel title={pages[page]}><Link href={page==="users"?"/platform/staff":page==="audit-logs"?"/platform/audit":"/sales"}>Open {pages[page].toLowerCase()}</Link></Panel>}
      {page && content[page] && <Panel title="Planned module"><p>{content[page]}</p></Panel>}
      {page === "settings" && <Panel title="Platform settings"><p>Platform configuration is managed through protected deployment settings in Phase 1.</p></Panel>}
    </Shell>;
  }
  const slug = await requireCompany(query.company,root+(page?"/"+page:""));
  const { db, company, grants, user, accountState, regionScope } = await tenantContext(slug);
  const corporate = grants.some(({role})=>role==="corporate_admin");
  const manager = regionScope || grants.some(({role})=>role==="property_manager" || role==="regional_manager");
  if (type === "manage" && (!corporate && !manager || !corporate && ["company","regions","billing","settings"].includes(page))) redirect("/access-denied");
  const companyQuery = "company=" + encodeURIComponent(slug);
  const context = "?" + companyQuery;
  const {data:properties} = await db.from("properties").select("id,name").eq("company_id",company.id).eq("active",true).order("name");
  const selectedProperty = properties?.find(({id})=>id===query.property);
  if (query.property && !selectedProperty) redirect("/access-denied");
  const scopedQuery = context + (selectedProperty ? "&property=" + selectedProperty.id : "");
  const profile = page === "profile" ? (await db.from("profiles").select("display_name").eq("id",user.id).maybeSingle()).data : null;
  const links = [{label:"Overview",href:root+scopedQuery},...Object.entries(pages)
    .filter(([key])=>type==="learn" || corporate || !["company","regions","billing","settings"].includes(key))
    .map(([key,label])=>({label,href:root+"/"+key+scopedQuery})),
    ...(type==="manage" ? [{label:"My learning",href:"/learn"+scopedQuery}] : corporate || manager ? [{label:"Company management",href:"/manage"+scopedQuery}] : [])];
  const expired = accountState === "trial_expired";
  return <Shell variant={type} scope={company.name} title={pages[page] ?? dashboard.title} links={links} current={root+(page?"/"+page:"")+scopedQuery}
    propertyContext={type==="manage"&&properties?.length ? <form method="get" className="property-picker">
      <input type="hidden" name="company" value={slug}/><label>Property<select name="property" defaultValue={selectedProperty?.id ?? ""}><option value="">All permitted properties</option>
      {properties.map(({id,name})=><option value={id} key={id}>{name}</option>)}</select></label><button className="soft">Apply</button></form> : undefined}>
    <Notice result={query.result} />
    {(expired || ["past_due","cancelled"].includes(company.status)) && <p role="status" className="notice">Training access is unavailable for this account. Authorized records and account settings are available.</p>}
    {!page && <Panel title={type==="manage"?"Workspace overview":"Your training"}><p>{type==="manage" ? "Review your company setup and authorized property scope." : "Your subscribed learning and assigned training will appear here when the training library opens."}</p>
      {type==="manage" && corporate && <Link className="button" href={"/onboarding"+context}>Open company onboarding</Link>}
      {type==="manage" && (corporate || grants.some(g=>g.role==="property_manager")) && <Link href={"/app/"+slug+"/manage/invitations"}>Manage team invitations</Link>}</Panel>}
    {type==="manage"&&["company","settings"].includes(page) && <Panel title="Company settings"><p>Account status · {expired ? "trial expired" : company.status.replaceAll("_"," ")}</p>
      {company.trial_ends_at && <p>Trial ends {new Date(company.trial_ends_at).toLocaleString("en-US",{timeZone:company.timezone})} ({company.timezone})</p>}
      <Link href={"/onboarding/company"+context}>Edit onboarding details</Link></Panel>}
    {page === "profile" && <Panel title="Personal profile"><p>{user.email}</p><form action={updateProfile.bind(null,slug)}>
      <label>Display name<input required name="name" defaultValue={profile?.display_name ?? String(user.user_metadata.display_name ?? "")} maxLength={150} /></label>
      <button>Save profile</button></form></Panel>}
    {type==="manage" && page==="employees" && (corporate || grants.some(g=>g.role==="property_manager")) && <Panel title="Team invitations"><Link href={"/app/"+slug+"/manage/invitations"}>Invite and manage team members</Link></Panel>}
    {page && content[page] && <Panel title="Planned module"><p>{content[page]}</p></Panel>}
  </Shell>;
}
