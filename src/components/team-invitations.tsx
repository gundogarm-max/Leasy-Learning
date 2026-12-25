"use client";
import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { sendTeamInvitation, resendTeamInvitation, revokeTeamInvitation } from "@/app/invitation-actions";

type Row = { id:string; email:string; role:string; property_id:string|null; status:string; delivery:string };
type Result = { saved:boolean; sent:boolean; message:string };
export function TeamInvitations({slug,properties,rows,error,corporate}:{
  slug:string;properties:{id:string;name:string}[];rows:Row[];error:boolean;corporate:boolean;
}) {
  const router = useRouter();
  const [email,setEmail] = useState("");
  const [property,setProperty] = useState(properties[0]?.id ?? "");
  const [role,setRole] = useState(corporate?"property_manager":"employee");
  const [notice,setNotice] = useState<Result>();
  const [pending,startTransition] = useTransition();
  function run(action:()=>Promise<Result>, clear=false) {
    startTransition(async()=>{
      try {
        const result = await action();
        setNotice(result);
        if (clear && result.sent) setEmail("");
        router.refresh();
      } catch {
        setNotice({saved:false,sent:false,message:"Could not confirm the operation. Refresh the invitation history before retrying."});
        router.refresh();
      }
    });
  }
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    run(()=>sendTeamInvitation(slug,form),true);
  }
  return <div className="team-invitations">
    <form method="post" onSubmit={submit}>
      <label>Work email<input type="email" name="email" value={email} onChange={e=>setEmail(e.target.value)} required maxLength={254} /></label>
      <label>Role<select name="role" value={role} onChange={e=>setRole(e.target.value)}>
        <option value="employee">Employee</option>
        {corporate && <><option value="property_manager">Property manager</option><option value="regional_manager">Regional manager</option></>}
      </select></label>
      <label>Property<select name="property" value={property} onChange={e=>setProperty(e.target.value)} required>
        {properties.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
      </select></label>
      <button disabled={pending||!properties.length}>{pending?"Working…":"Send invitation"}</button>
    </form>
    {notice && <p className={notice.sent||notice.message==="Invitation revoked."?"notice":"notice error"} role={notice.sent||notice.message==="Invitation revoked."?"status":"alert"}>{notice.message}</p>}
    <h2>Invitation history</h2>
    <p className="muted">Sent means accepted by the email provider, not confirmed inbox delivery.</p>
    {error && <p role="alert">Some invitation status information is unavailable. Refresh to retry.</p>}
    {!rows.length && <p className="muted">No invitations yet.</p>}
    <ul className="records invitation-records">{rows.map(invite=><li key={invite.id}>
      <div><strong>{invite.email}</strong><p>{invite.role.replaceAll("_"," ")} · {properties.find(p=>p.id===invite.property_id)?.name??"Property not available"}</p>
        <p><strong>{invite.delivery}</strong></p></div>
      {invite.status==="pending" && invite.property_id && invite.role!=="corporate_admin" && <div className="invitation-actions">
        <button className="soft" type="button" disabled={pending||invite.delivery==="Sending"} onClick={()=>run(()=>resendTeamInvitation(slug,invite.id))}>Resend</button>
        <button className="soft" type="button" disabled={pending} onClick={()=>run(()=>revokeTeamInvitation(slug,invite.id))}>Revoke</button>
      </div>}
    </li>)}</ul>
  </div>;
}
