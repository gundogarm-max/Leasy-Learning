import Link from "next/link";
import { Shell, Records } from "@/components/shell";
import { authenticated } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function Companies() {
  const { db, user } = await authenticated();
  const [{ data: memberships }, { data: staff }] = await Promise.all([
    db.from("memberships").select("id, companies(id,slug,name)").eq("user_id", user.id).eq("active", true),
    db.from("staff_grants").select("role").eq("user_id", user.id).eq("active", true),
  ]);
  const companies = (memberships ?? []).flatMap(({ companies }) => companies ? [companies] : []);
  return <Shell scope="Workspaces" links={[{ href: "/app", label: "Companies" }]} title="Choose a workspace">
    <div className="panel"><Records rows={companies.map((company) => ({
      id: company.id, primary: company.name, href: "/app/" + company.slug,
    }))} empty="There are no active companies for this account. Use your invitation link to join a company." />
    {Boolean(staff?.length) && <Link className="button" href={staff?.some(({role})=>role !== "sales_rep") ? "/admin" : "/sales"}>Open staff workspace</Link>}
    {!companies.length && !staff?.length && <Link href="/onboarding">Resume company registration</Link>}</div>
  </Shell>;
}
