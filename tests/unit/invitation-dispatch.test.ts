import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const { client, calls } = vi.hoisted(()=>({client: {from:vi.fn(),rpc:vi.fn()}, calls: [] as Array<{table:string;op:string;args:unknown[]}>}));
vi.mock("server-only",()=>({}));
vi.mock("@supabase/supabase-js",()=>({createClient:()=>client}));
import { dispatchInvitations } from "../../src/lib/invitations";

const id="7bf29f76-e432-42ba-b0e2-43ae05f53d9b";
const job={id:"b1fdc473-92ad-426b-af99-3994db60d284",invitation_id:id,attempts:1};
const invite={id,company_id:"company-test",property_id:"property-test",role:"employee",email:"employee@example.invalid",status:"pending",expires_at:"2099-01-01T00:00:00Z"};
function mockDb() {
  client.from.mockImplementation((table:string)=>{
    let update:Record<string,unknown>|undefined;
    const chain:Record<string,unknown>={};
    for(const op of ["update","eq","select","is","lte"]) chain[op]=(...args:unknown[])=>{
      calls.push({table,op,args});
      if(op==="update") update=args[0] as Record<string,unknown>;
      return chain;
    };
    chain.single=()=>Promise.resolve({data:invite,error:null});
    chain.maybeSingle=()=>Promise.resolve({data:{name:table==="companies"?"Fictional Company":"Fictional Property"},error:null});
    chain.then=(resolve:(value:unknown)=>unknown)=>Promise.resolve({
      data:table==="invitation_outbox"&&update?.attempts===1?[job]:[{id:job.id}],error:null
    }).then(resolve);
    return chain;
  });
}
beforeEach(()=>{
  calls.length=0;
  client.rpc.mockClear();
  mockDb();
  for(const [name,value] of Object.entries({NEXT_PUBLIC_SUPABASE_URL:"https://example.invalid",SUPABASE_SERVICE_ROLE_KEY:"test",APP_URL:"https://app.example.invalid",INVITATION_SIGNING_KEY:"a".repeat(32),RESEND_API_KEY:"fake",INVITATION_FROM:"test@example.invalid"})) vi.stubEnv(name,value);
});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
describe("isolated invitation dispatch",()=>{
  it("claims only the submitted invitation and records provider acceptance",async()=>{
    const fetcher=vi.fn().mockResolvedValue(new Response(JSON.stringify({id:"fake-message"}),{status:200}));
    vi.stubGlobal("fetch",fetcher);
    expect(await dispatchInvitations(id)).toEqual({sent:1,failed:0});
    expect(client.rpc).not.toHaveBeenCalled();
    expect(calls).toContainEqual({table:"invitation_outbox",op:"eq",args:["invitation_id",id]});
    expect(calls.some(c=>c.op==="update"&&(c.args[0] as {status?:string}).status==="sent")).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const payload = JSON.parse(fetcher.mock.calls[0][1].body);
    expect(payload.html).toContain("Accept invitation");
    expect(payload.html).toContain("Fictional Company");
    expect(payload.text).toContain("Employee · Fictional Property");
  });
  it("records a permanent provider rejection as failed",async()=>{
    vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response("rejected",{status:403})));
    expect(await dispatchInvitations(id)).toEqual({sent:0,failed:1});
    expect(calls.some(c=>c.op==="update"&&(c.args[0] as {status?:string}).status==="failed")).toBe(true);
  });
  it("leaves retryable rejections pending",async()=>{
    vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response("rate limited",{status:429})));
    expect(await dispatchInvitations(id)).toEqual({sent:0,failed:1});
    expect(calls.some(c=>c.op==="update"&&(c.args[0] as {status?:string}).status==="pending")).toBe(true);
  });
});
