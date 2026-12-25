import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { staffContext } from "@/lib/context";
import { Shell, Panel, Records, Notice } from "@/components/shell";
import { platformOperation } from "@/app/operations";

export default async function Platform({ params, searchParams }: {
  params: Promise<{ section?: string[] }>;
  searchParams: Promise<{ result?: string }>;
}) {
  const { section = [] } = await params;
  const filters = await searchParams;
  const { db, roles } = await staffContext();
  const admin = roles.has("super_admin");
  const sales = admin || roles.has("sales_rep");
  const links = [{ href: "/platform", label: "Overview" },
    ...(sales ? [{ href: "/platform/crm", label: "Sales CRM" }] : []),
    ...(admin ? [{ href: "/platform/companies", label: "Companies" }, { href: "/platform/staff", label: "Staff access" }, { href: "/platform/support", label: "Support access" }, { href: "/platform/audit", label: "Audit log" }, { href: "/platform/jobs", label: "Jobs" }] : []),
    ...(roles.has("content_admin") || admin ? [{ href: "/platform/content", label: "Content workspace" }] : []),
  ];
  const page = section[0] ?? "";
  const active = links.find((link) => link.href === (page ? "/platform/" + page : "/platform"));
  if (!active) notFound();
  if (page === "content" && section.length === 1) redirect("/admin/content");
  const path = ["/platform", ...section].join("/");
  const action = platformOperation.bind(null, path);
  const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  const accountId = page === "crm" && section[1] === "accounts" && uuid.test(section[2] ?? "") ? section[2] : undefined;
  const dealId = page === "crm" && section[1] === "opportunities" && uuid.test(section[2] ?? "") ? section[2] : undefined;
  const companyId = page === "companies" && uuid.test(section[1] ?? "") ? section[1] : undefined;
  const supportId = page === "support" && uuid.test(section[1] ?? "") ? section[1] : undefined;
  const createDeal = page === "crm" && ["accounts", "opportunities"].includes(section[1]) && section[2] === "new";
  if (section.length > 1 && !(dealId && (section.length === 3 || section.length === 4 && section[3] === "onboard")) &&
    !((companyId || supportId) && section.length === 2) && !((createDeal || accountId) && section.length === 3)) notFound();

  const companies = page === "companies" ? (await db.from("companies").select("id,name,slug,status").order("name")).data ?? [] : [];
  const company = companies.find((row) => row.id === companyId);
  if (companyId && !company) notFound();
  const scopedSupport = company ? (await db.rpc("open_support", { cid: company.id })).data === true : false;
  const supportProperties = company && scopedSupport ? (await db.from("properties").select("id,name,code").eq("company_id", company.id)).data ?? [] : [];
  const accounts = page === "crm" ? (await db.from("crm_accounts").select("id,name,contact_email").order("name")).data ?? [] : [];
  const account = accounts.find((row) => row.id === accountId);
  if (accountId && !account) notFound();
  const opportunities = page === "crm" ? (await db.from("crm_opportunities").select("id,name,stage,company_id,account_id").order("name")).data ?? [] : [];
  const visibleOpportunities = account ? opportunities.filter((row) => row.account_id === account.id) : opportunities;
  const deal = opportunities.find((row) => row.id === dealId);
  if (dealId && !deal) notFound();
  const activities = deal ? (await db.from("crm_activities").select("id,note,created_at").eq("opportunity_id", deal.id).order("created_at", { ascending: false })).data ?? [] : [];
  const staff = page === "staff" ? (await db.from("staff_grants").select("user_id,role,active")).data ?? [] : [];
  const support = page === "support" ? (await db.from("support_grants").select("id,company_id,staff_id,case_reference,expires_at,revoked_at")).data ?? [] : [];
  if (supportId && !support.some((row) => row.id === supportId)) notFound();
  const audit = page === "audit" ? (await db.from("audit_events").select("id,action,created_at").order("created_at", { ascending: false }).limit(100)).data ?? [] : [];
  const jobs = page === "jobs" ? (await db.rpc("invitation_job_counts")).data : null;
  return <Shell scope="Platform" links={links} title={deal?.name ?? account?.name ?? company?.name ?? active.label} description={!page ? "Manage the Leasy Learning platform and client onboarding." : undefined}>
    <Notice result={filters.result} />
    {!page && <div className="cards">{links.slice(1).map((link) => <Panel key={link.href} title={link.label}><Link href={link.href}>Open {link.label.toLowerCase()}</Link></Panel>)}</div>}
    {page === "content" && <Panel title="Catalog administration"><p className="muted">Course editing and publishing start in Phase 2.</p></Panel>}
    {page === "crm" && <>
      {!deal && !createDeal && <Panel title="Sales pipeline"><Records rows={visibleOpportunities.map((row) => ({ id: row.id, primary: row.name, secondary: row.company_id ? "Onboarded" : row.stage, href: "/platform/crm/opportunities/" + row.id }))} empty="No sales opportunities yet." /><Link className="button" href="/platform/crm/opportunities/new">New opportunity</Link></Panel>}
      {!deal && !createDeal && <Panel title={account ? "Primary contact" : "Sales accounts"}>
        {account ? <p>{account.contact_email}</p> : <Records rows={accounts.map((row) => ({ id: row.id, primary: row.name, href: "/platform/crm/accounts/" + row.id }))} empty="No sales accounts yet." />}
      </Panel>}
      {createDeal && <Panel title="New opportunity"><form action={action}><input type="hidden" name="operation" value="create_opportunity" />
        <label>Account name<input name="account" required /></label><label>Opportunity name<input name="name" required /></label><label>Initial administrator email<input name="email" type="email" required /></label><button>Create opportunity</button>
      </form></Panel>}
      {deal && <>
        <Panel title="Opportunity details"><form action={action}><input type="hidden" name="operation" value="update_opportunity" /><input type="hidden" name="opportunity" value={deal.id} />
          <label>Stage<select name="stage" defaultValue={deal.stage}>{["lead", "qualified", "won", "lost"].map((stage) => <option key={stage}>{stage}</option>)}</select></label><label>Activity note<textarea name="activity" maxLength={2000} /></label><button>Save opportunity</button>
        </form><Records rows={activities.map((row) => ({ id: row.id, primary: row.note, secondary: row.created_at }))} empty="No activity recorded." /></Panel>
        {deal.stage === "won" && !deal.company_id && <Panel title="Onboard client"><form action={action}><input type="hidden" name="operation" value="convert_opportunity" /><input type="hidden" name="opportunity" value={deal.id} />
          <label>Company slug<input name="slug" placeholder="oak-residential" required /></label><button>Create company and queue invitation</button>
        </form></Panel>}
        {deal.company_id && <Panel title="Client onboarding"><p>Company created and initial administrator invitation queued.</p>
          <form action={action}><input type="hidden" name="operation" value="resend_initial_invite" /><input type="hidden" name="opportunity" value={deal.id} /><button className="soft">Resend pending invitation</button></form></Panel>}
      </>}
    </>}
    {page === "companies" && <Panel title="Client companies">
      {company ? <><p>{company.slug} · {company.status}</p><form action={action}><input type="hidden" name="operation" value="manage_company" /><input type="hidden" name="company" value={company.id} />
        <label>Lifecycle status<select name="status" defaultValue={company.status}>{["pending_activation", "trial", "active", "trial_expired", "past_due", "suspended", "cancelled", "archived"].map((status) => <option key={status} disabled={status === "trial" || company.status === "pending_activation" && status === "active"}>{status}</option>)}</select></label><button>Save status</button>
      </form></> : <Records rows={companies.map((row) => ({ id: row.id, primary: row.name, secondary: row.status, href: "/platform/companies/" + row.id }))} empty="No companies onboarded yet." />}
    </Panel>}
    {company && scopedSupport && <Panel title="Support view · properties"><Records rows={supportProperties.map((row) => ({ id: row.id, primary: row.name, secondary: row.code }))} empty="No properties recorded." /></Panel>}
    {page === "staff" && <Panel title="Platform roles"><form action={action}><input type="hidden" name="operation" value="staff_change" />
      <label>User ID<input name="user" required /></label><label>Role<select name="role"><option value="sales_rep">Sales representative</option><option value="content_admin">Content administrator</option><option value="super_admin">Super administrator</option></select></label>
      <label>Status<select name="enabled"><option value="true">Active</option><option value="false">Disabled</option></select></label><button>Save role</button></form>
      <Records rows={staff.map((row) => ({ id: row.user_id + row.role, primary: row.user_id, secondary: row.role + (row.active ? " · Active" : " · Disabled") }))} empty="No staff grants." />
    </Panel>}
    {page === "support" && <>
      <Panel title="Approve read-only access"><form action={action}><input type="hidden" name="operation" value="approve_support" />
        <label>Company ID<input name="company" required /></label><label>Staff user ID<input name="user" required /></label><label>Case reference<input name="ticket" required /></label><button>Approve for one hour</button></form></Panel>
      <Panel title="Support grants">{support.length ? <ul className="records">{support.filter((row) => !supportId || row.id === supportId).map((row) => <li key={row.id}><div><Link href={"/platform/support/" + row.id}>{row.case_reference}</Link><p>{row.revoked_at ? "Revoked" : "Expires " + row.expires_at}</p></div>
        {!row.revoked_at && <form action={action}><input type="hidden" name="operation" value="revoke_support" /><input type="hidden" name="grant" value={row.id} /><button className="soft">Revoke</button></form>}
      </li>)}</ul> : <p className="muted">No support grants.</p>}</Panel>
    </>}
    {page === "jobs" && <Panel title="Invitation delivery queue">
      <Records rows={(jobs ?? []).map((row) => ({ id: row.status, primary: row.status, secondary: row.total.toLocaleString() }))} empty="No invitation jobs recorded." />
    </Panel>}
    {page === "audit" && <Panel title="Recent activity"><Records rows={audit.map((row) => ({ id: row.id, primary: row.action, secondary: row.created_at }))} empty="No events yet." /></Panel>}
  </Shell>;
}
