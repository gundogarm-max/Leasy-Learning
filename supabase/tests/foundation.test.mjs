import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const migrations = await Promise.all(["202612080001_foundation.sql","202612080002_phase_one.sql"].map(
  (file) => readFile(new URL("../migrations/"+file, import.meta.url), "utf8")));
const ids = Object.fromEntries([
  "admin", "regional", "manager", "employee", "sales", "otherSales", "super", "approver", "content",
  "company", "external", "property", "remoteProperty", "externalProperty",
  "adminMember", "regionalMember", "managerMember", "employeeMember", "externalMember",
].map((name, index) => [name, "a0000000-0000-4000-8000-" + (index + 1).toString(16).padStart(12, "0")]));

const sql = String.raw;

async function setup(t) {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(sql`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key, email text not null, email_confirmed_at timestamptz);
    create function auth.jwt() returns jsonb language sql stable as $$
      select nullif(current_setting('request.jwt.claims',true),'')::jsonb
    $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
    grant usage on schema auth to authenticated, anon;
  `);
  for (const migration of migrations) await db.exec(migration);
  const users = ["admin", "regional", "manager", "employee", "sales", "otherSales", "super", "approver", "content"];
  for (const user of users) {
    await db.query("insert into auth.users values($1,$2,now())", [ids[user], user + "@example.test"]);
  }
  await db.exec(sql`
    insert into companies(id,slug,name,status) values
      ('${ids.company}','northside','Northside','active'), ('${ids.external}','outside','Outside','active');
    insert into properties(id,company_id,code,name) values
      ('${ids.property}','${ids.company}','oak','Oak'),
      ('${ids.remoteProperty}','${ids.company}','elm','Elm'),
      ('${ids.externalProperty}','${ids.external}','oak','Oak');
    insert into memberships(id,company_id,user_id) values
      ('${ids.adminMember}','${ids.company}','${ids.admin}'),
      ('${ids.regionalMember}','${ids.company}','${ids.regional}'),
      ('${ids.managerMember}','${ids.company}','${ids.manager}'),
      ('${ids.employeeMember}','${ids.company}','${ids.employee}'),
      ('${ids.externalMember}','${ids.external}','${ids.otherSales}');
    insert into tenant_grants(company_id,membership_id,property_id,role) values
      ('${ids.company}','${ids.adminMember}',null,'corporate_admin'),
      ('${ids.company}','${ids.regionalMember}','${ids.property}','regional_manager'),
      ('${ids.company}','${ids.regionalMember}','${ids.remoteProperty}','regional_manager'),
      ('${ids.company}','${ids.managerMember}','${ids.property}','property_manager'),
      ('${ids.company}','${ids.employeeMember}','${ids.property}','employee'),
      ('${ids.external}','${ids.externalMember}','${ids.externalProperty}','employee');
    insert into staff_grants(user_id,role) values
      ('${ids.sales}','sales_rep'), ('${ids.otherSales}','sales_rep'),
      ('${ids.super}','super_admin'), ('${ids.approver}','super_admin'), ('${ids.content}','content_admin');
  `);
  const as = async (user, aal = "aal2") => {
    await db.exec("reset role");
    if (user) await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ sub: ids[user], aal })]);
  };
  return { db, as };
}

test("all roles see only their authorized company and property records", async (t) => {
  const { db, as } = await setup(t);
  for (const [user, expected] of Object.entries({
    admin: ["Elm", "Oak"], regional: ["Elm", "Oak"], manager: ["Oak"], employee: ["Oak"],
    super: [], content: [], sales: [], otherSales: ["Oak"],
  })) {
    await as(user);
    const { rows } = await db.query("select name,company_id from properties order by name");
    assert.deepEqual(rows.map((row) => row.name), expected, user);
    assert(rows.every((row) => row.company_id === (user === "otherSales" ? ids.external : ids.company)));
  }
  await as("manager");
  assert.equal((await db.query("select id from memberships where id=$1", [ids.externalMember])).rows.length, 0);
  await assert.rejects(db.query("update properties set active=false"), /permission denied/);
  await assert.rejects(db.query("select issue_invite($1,$2,$3)", [ids.company, ids.remoteProperty, "new@example.test"]), /insufficient_privilege/);
  await as("admin");
  await assert.rejects(db.query("select create_property($1,'x','X')", [ids.external]), /insufficient_privilege/);
  await as(null);
  await assert.rejects(db.query("insert into tenant_grants(company_id,membership_id,property_id,role) values($1,$2,$3,'employee')",
    [ids.company, ids.employeeMember, ids.externalProperty]), /foreign key/);
  await db.exec("set role anon");
  await assert.rejects(db.query("select id from properties"), /permission denied/);
  await assert.rejects(db.query("select create_property($1,'x','X')", [ids.company]), /permission denied/);
});

test("owned conversion is idempotent, and invitation acceptance is email-verified and single-use", async (t) => {
  const { db, as } = await setup(t);
  await as("sales", "aal1");
  await assert.rejects(db.query("select create_opportunity('C','D','content@example.test')"), /insufficient_privilege/);
  await as("sales");
  const deal = (await db.query("select create_opportunity('C','D','content@example.test') as id")).rows[0].id;
  await db.query("select update_opportunity($1,'won','Ready for onboarding')", [deal]);
  const company = (await db.query("select convert_opportunity($1,'company-c') as id", [deal])).rows[0].id;
  assert.equal((await db.query("select convert_opportunity($1,'different-c') as id", [deal])).rows[0].id, company);
  await as("otherSales");
  assert.equal((await db.query("select id from crm_opportunities where id=$1", [deal])).rows.length, 0);
  await assert.rejects(db.query("select convert_opportunity($1,'company-c')", [deal]), /insufficient_privilege/);
  await as(null);
  const { rows } = await db.query("select id from invitations where company_id=$1", [company]);
  assert.equal(rows.length, 1);
  const invite = rows[0].id;
  const signature = "example-signature";
  const digest = createHash("sha256").update(signature).digest("hex");
  await db.query("update invitations set token_digest=decode($1,'hex') where id=$2", [digest, invite]);
  await as("employee");
  assert.equal((await db.query("select accept_invite($1,$2) as slug", [invite, signature])).rows[0].slug, null);
  await as("content");
  assert.equal((await db.query("select accept_invite($1,null) as slug", [invite])).rows[0].slug, null);
  assert.equal((await db.query("select accept_invite($1,'invalid') as slug", [invite])).rows[0].slug, null);
  assert.equal((await db.query("select accept_invite($1,$2) as slug", [invite, signature])).rows[0].slug, "company-c");
  assert.equal((await db.query("select accept_invite($1,$2) as slug", [invite, signature])).rows[0].slug, null);
  assert.equal((await db.query("select status from companies where id=$1", [company])).rows[0].status, "trial");
});

test("revoked or expired invitations are rejected and replacements leave one pending record", async (t) => {
  const { db, as } = await setup(t);
  await as("manager");
  const issue = async () => (await db.query("select issue_invite($1,$2,'content@example.test') as id", [ids.company, ids.property])).rows[0].id;
  const first = await issue();
  const second = await issue();
  assert.notEqual(first, second);
  const { rows } = await db.query("select id,status from invitations");
  assert.equal(rows.find((row) => row.id === first).status, "revoked");
  assert.equal(rows.filter((row) => row.status === "pending").length, 1);
  await assert.rejects(db.query("select token_digest from invitations"), /permission denied/);
  await as(null);
  const digest = createHash("sha256").update("signature").digest("hex");
  await db.query("update invitations set token_digest=decode($1,'hex') where id=$2", [digest, first]);
  await db.query("update invitations set token_digest=decode($1,'hex'), expires_at=now()-interval '1 minute' where id=$2",
    [createHash("sha256").update("expired").digest("hex"), second]);
  await as("content");
  for (const [id, signature] of [[first, "signature"], [second, "expired"]]) {
    assert.equal((await db.query("select accept_invite($1,$2) as slug", [id, signature])).rows[0].slug, null);
  }
});

test("privilege changes preserve administrators and support requires MFA and independent approval", async (t) => {
  const { db, as } = await setup(t);
  await as("admin");
  await assert.rejects(db.query("select change_member($1,$2,null,'corporate_admin','deactivate')", [ids.company, ids.adminMember]), /active corporate/);
  await db.query("select change_member($1,$2,null,'employee','deactivate')", [ids.company, ids.employeeMember]);
  await as("employee");
  assert.equal((await db.query("select id from properties")).rows.length, 0);
  await as("super");
  await assert.rejects(db.query("select approve_support($1,$2,'case')", [ids.company, ids.super]), /insufficient_privilege/);
  assert.equal((await db.query("select open_support($1) as ok", [ids.company])).rows[0].ok, false);
  await as("approver");
  const grant = (await db.query("select approve_support($1,$2,'case') as id", [ids.company, ids.super])).rows[0].id;
  await as("super", "aal1");
  assert.equal((await db.query("select id from properties")).rows.length, 0);
  await as("super");
  assert.equal((await db.query("select id from properties")).rows.length, 2);
  await as(null);
  await db.query("update support_grants set expires_at=now()-interval '1 minute' where id=$1", [grant]);
  await as("super");
  assert.equal((await db.query("select id from properties")).rows.length, 0);
  await db.query("select staff_change($1,'super_admin',false)", [ids.approver]);
  await assert.rejects(db.query("select staff_change($1,'super_admin',false)", [ids.super]), /active super/);
});

test("only the invitation worker can claim jobs, and a lease prevents immediate duplicate claims", async (t) => {
  const { db, as } = await setup(t);
  await as("manager");
  await db.query("select issue_invite($1,$2,'content@example.test')", [ids.company, ids.property]);
  await assert.rejects(db.query("select * from claim_invitation_jobs()"), /permission denied/);
  await as(null);
  await db.exec("set role service_role");
  const { rows } = await db.query("select * from claim_invitation_jobs()");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].attempts, 1);
  assert.equal((await db.query("select * from claim_invitation_jobs()")).rows.length, 0);
});

test("verified self-registration creates exactly one tenant and a 14-day trial", async (t) => {
  const { db, as } = await setup(t);
  await as(null);
  await db.query("update auth.users set email_confirmed_at=null where id=$1",[ids.content]);
  await as("content");
  await assert.rejects(db.query("select register_company('New Company','new-company')"),/insufficient_privilege/);
  await as(null);
  await db.query("update auth.users set email_confirmed_at=now() where id=$1",[ids.content]);
  await as("content");
  const registered = (await db.query("select register_company('New Company','new-company') as slug")).rows[0].slug;
  assert.equal(registered,"new-company");
  assert.equal((await db.query("select register_company('Duplicate','duplicate') as slug")).rows[0].slug,registered);
  const company = (await db.query("select id,status,extract(epoch from trial_ends_at-trial_started_at)::int as duration from companies where slug=$1",[registered])).rows[0];
  assert.equal(company.status,"trial");
  assert.equal(company.duration,14*86400);
  await db.query("select save_onboarding($1,'New Company','','100 Fictional Avenue','Company Contact',2,8,'California','America/Los_Angeles')",[company.id]);
  await db.query("select onboarding_property($1,'initial','Initial property','100 Fictional Avenue')",[company.id]);
  await db.query("select complete_onboarding($1)",[company.id]);
  assert.equal((await db.query("select onboarding_step from company_settings where company_id=$1",[company.id])).rows[0].onboarding_step,3);
  await as(null);
  await db.query("update companies set trial_started_at=now()-interval '337 hours', trial_ends_at=now()-interval '1 hour' where id=$1",[company.id]);
  await db.exec("set role service_role");
  assert.equal((await db.query("select expire_trials() as expired")).rows[0].expired,1);
  await as("content");
  assert.equal((await db.query("select status from companies where id=$1",[company.id])).rows[0].status,"trial_expired");
  await assert.rejects(db.query("select onboarding_property($1,'next','Next','100 Fictional Avenue')",[company.id]),/insufficient_privilege/);
});

test("regional assignments, company switching, suspension and role escalation are enforced in SQL", async (t) => {
  const { db, as } = await setup(t);
  const region = (await db.query("insert into regions(company_id,name) values($1,'Northern Region') returning id",[ids.company])).rows[0].id;
  await db.query("delete from tenant_grants where membership_id=$1",[ids.regionalMember]);
  await db.query("update properties set region_id=$1 where id=$2",[region,ids.remoteProperty]);
  await db.query("insert into region_assignments(company_id,membership_id,region_id) values($1,$2,$3)",[ids.company,ids.regionalMember,region]);
  await assert.rejects(db.query("insert into region_assignments(company_id,membership_id,region_id) values($1,$2,$3)",[ids.external,ids.externalMember,region]),/foreign key/);
  const second = (await db.query("insert into memberships(company_id,user_id) values($1,$2) returning id",[ids.external,ids.manager])).rows[0].id;
  await db.query("insert into tenant_grants(company_id,membership_id,role,property_id) values($1,$2,'employee',$3)",[ids.external,second,ids.externalProperty]);
  await as("regional");
  assert.deepEqual((await db.query("select id from properties")).rows.map(x=>x.id),[ids.remoteProperty]);
  await as("manager");
  assert.equal((await db.query("select id from companies")).rows.length,2);
  await assert.rejects(db.query("select change_member($1,$2,null,'corporate_admin','grant')",[ids.company,ids.managerMember]),/insufficient_privilege/);
  await as(null);
  await db.query("update companies set status='suspended' where id=$1",[ids.company]);
  await as("manager");
  assert.deepEqual((await db.query("select id from companies")).rows.map(x=>x.id),[ids.external]);
  assert.deepEqual((await db.query("select id from properties")).rows.map(x=>x.id),[ids.externalProperty]);
});
