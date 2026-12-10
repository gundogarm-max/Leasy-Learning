import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Shell, Panel, Records, Notice } from "@/components/shell";
import { tenantContext } from "@/lib/context";
import { tenantOperation } from "@/app/operations";

const label = (value: string) => value.replaceAll("_", " ");

export default async function Management({ params, searchParams }: {
  params: Promise<{ companySlug: string; section?: string[] }>;
  searchParams: Promise<{ result?: string; member?: string }>;
}) {
  const { companySlug, section = [] } = await params;
  const filters = await searchParams;
  const { db, company, grants } = await tenantContext(companySlug);
  const corporate = grants.some((grant) => grant.role === "corporate_admin");
  const manager = grants.some((grant) => grant.role === "property_manager");
  if (!corporate && !manager && !grants.some((grant) => grant.role === "regional_manager")) redirect("/access-denied");
  const base = "/app/" + companySlug + "/manage";
  const page = section[0] ?? "";
  const detail = section[1];
  const path = [base, ...section].join("/");
  const action = tenantOperation.bind(null, companySlug, path);
  const sections = [
    { path: "", label: "Overview" }, { path: "properties", label: "Properties" }, { path: "people", label: "People" },
    ...((corporate || manager) ? [{ path: "invitations", label: "Invitations" }] : []),
    ...((corporate || manager) ? [{ path: "roles", label: "Roles" }] : []),
    ...(corporate ? [{ path: "settings", label: "Settings" }, { path: "audit", label: "Audit log" }] : []),
  ];
  const active = sections.find((item) => item.path === page);
  if (!active || section.length > 3) notFound();
  const [{ data: propertyData }, { data: memberData }] = await Promise.all([
    db.from("properties").select("id,name,code,active").eq("company_id", company.id).order("name"),
    db.rpc("list_roster", { cid: company.id }),
  ]);
  const properties = propertyData ?? [];
  const members = memberData ?? [];
  const property = properties.find((item) => item.id === detail);
  const member = members.find((item) => item.id === detail);
  if (detail && ((page === "properties" && !property && !(detail === "new" && corporate)) ||
    (page === "people" && !member) || (page === "invitations" && detail !== "new") ||
    !["properties", "people", "invitations"].includes(page))) notFound();
  if (section.length === 3 && !(page === "properties" && property && section[2] === "edit" && corporate)) notFound();
  const invitationProperties = properties.filter((entry) => entry.active && (corporate ||
    grants.some((grant) => grant.role === "property_manager" && grant.property_id === entry.id)));
  const invitations = page === "invitations" ? (await db.from("invitations")
    .select("id,email,status,expires_at,property_id").eq("company_id", company.id).order("expires_at", { ascending: false })).data ?? [] : [];
  const audit = page === "audit" ? (await db.from("audit_events").select("id,action,created_at")
    .eq("company_id", company.id).order("created_at", { ascending: false }).limit(100)).data ?? [] : [];
  const memberGrants = member ? (await db.from("tenant_grants").select("id,role,property_id").eq("membership_id", member.id)).data ?? [] : [];
  return <Shell scope={company.name} title={property?.name ?? (member ? "Member details" : active.label)}
    description={page === "" ? "Manage properties, people and access for your company." : undefined}
    links={[...sections.map((item) => ({ href: item.path ? base + "/" + item.path : base, label: item.label })), { href: "/app/" + companySlug + "/learn", label: "My learning" }]}>
    <Notice result={filters.result} />
    {page === "" && <div className="cards">
      <Panel title="Properties"><p className="stat">{properties.filter((entry) => entry.active).length}</p><Link href={base + "/properties"}>View properties</Link></Panel>
      <Panel title="Active members"><p className="stat">{members.filter((entry) => entry.active).length}</p><Link href={base + "/people"}>View people</Link></Panel>
    </div>}
    {page === "properties" && <>
      {!detail && <Panel title="Property directory">
        <Records rows={properties.map((entry) => ({ id: entry.id, primary: entry.name, secondary: entry.active ? entry.code : "Archived", href: base + "/properties/" + entry.id }))} empty="No properties are in your scope." />
        {corporate && <Link className="button" href={base + "/properties/new"}>Add property</Link>}
      </Panel>}
      {detail === "new" && <Panel title="Add property"><form action={action}>
        <input type="hidden" name="operation" value="create_property" />
        <label>Property name<input name="name" required maxLength={150} /></label>
        <label>Property code<input name="code" required placeholder="maple-court" maxLength={64} /></label><button>Add property</button>
      </form></Panel>}
      {property && <Panel title="Property information">
        <p>{property.code} · {property.active ? "Active" : "Archived"}</p>
        {corporate && <form action={action}><input type="hidden" name="operation" value="edit_property" /><input type="hidden" name="property" value={property.id} />
          <label>Property name<input name="name" defaultValue={property.name} required maxLength={150} /></label>
          <label>Status<select name="enabled" defaultValue={String(property.active)}><option value="true">Active</option><option value="false">Archived</option></select></label><button>Save property</button></form>}
      </Panel>}
    </>}
    {page === "people" && <Panel title={member ? "Role and property access" : "Company roster"}>
      {member ? <><p>{member.email} · {member.active ? "Active" : "Deactivated"}</p>
        <Records rows={memberGrants.map((grant) => ({ id: grant.id, primary: label(grant.role), secondary: properties.find((item) => item.id === grant.property_id)?.name ?? "Company" }))} empty="No role grants are visible." />
        {(corporate || manager) && <Link href={base + "/roles?member=" + member.id}>Manage role access</Link>}
      </> : <Records rows={members.map((entry) => ({ id: entry.id, primary: entry.email, secondary: entry.active ? "Active" : "Deactivated", href: base + "/people/" + entry.id }))} empty="No members are in your scope." />}
    </Panel>}
    {page === "invitations" && <>
      <Panel title="Invite an employee"><form action={action}><input type="hidden" name="operation" value="issue_invite" />
        <label>Work email<input type="email" name="email" required /></label>
        <label>Property<select name="property" required>{invitationProperties.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
        <button disabled={!invitationProperties.length}>Queue invitation</button>
      </form></Panel>
      <Panel title="Invitation history">{invitations.length ? <ul className="records">{invitations.map((invite) => <li key={invite.id}>
        <div><strong>{invite.email}</strong><p>{invite.status} · {new Date(invite.expires_at).toLocaleDateString("en-US", { timeZone: company.timezone })}</p></div>
        {invite.status === "pending" && <form action={action}><input type="hidden" name="operation" value="revoke_invite" /><input type="hidden" name="invitation" value={invite.id} /><button className="soft">Revoke</button></form>}
      </li>)}</ul> : <p className="muted">No invitations yet.</p>}</Panel>
    </>}
    {page === "roles" && <Panel title="Change a member’s access"><form action={action}><input type="hidden" name="operation" value="change_member" />
      <label>Member<select name="member" defaultValue={filters.member} required>{members.map((entry) => <option key={entry.id} value={entry.id}>{entry.email}</option>)}</select></label>
      <label>Role<select name="role"><option value="employee">Employee</option>{corporate && <><option value="property_manager">Property manager</option><option value="regional_manager">Regional manager</option><option value="corporate_admin">Corporate administrator</option></>}</select></label>
      <label>Scope<select name="property">{corporate && <option value="">Company</option>}{(corporate ? properties : invitationProperties).map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
      <label>Action<select name="change">{corporate && <option value="grant">Grant role</option>}<option value="revoke">Revoke role</option>{corporate && <option value="deactivate">Deactivate member</option>}</select></label>
      <button disabled={!members.length}>Save access</button>
    </form></Panel>}
    {page === "settings" && <Panel title="Company settings"><form action={action}><input type="hidden" name="operation" value="manage_company" />
      <label>Company name<input name="name" defaultValue={company.name} required /></label><label>Timezone<input name="timezone" defaultValue={company.timezone} required /></label><button>Save settings</button>
    </form></Panel>}
    {page === "audit" && <Panel title="Recent activity"><Records rows={audit.map((event) => ({ id: event.id, primary: event.action, secondary: new Date(event.created_at).toISOString() }))} empty="No events yet." /></Panel>}
  </Shell>;
}
