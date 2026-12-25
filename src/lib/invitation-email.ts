const escapeHtml = (value:string) => value.replace(/[&<>"']/g, char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'\"':"&quot;","'":"&#39;"}[char] ?? char));
const roles: Record<string,string> = {employee:"Employee",property_manager:"Property manager",regional_manager:"Regional manager",corporate_admin:"Corporate administrator"};

export function invitationEmail({link,company,property,role}:{link:string;company?:string;property?:string;role?:string}) {
  const title = company ? "You’re invited to join "+company : "You’re invited to join your company";
  const assignment = [role && roles[role],property].filter(Boolean).join(" · ");
  const subject = "You’re invited to Leasy Learning";
  const text = [title+" on Leasy Learning.",assignment,"Use the email address that received this invitation to create an account or sign in, then accept your invitation.","Accept invitation: "+link,"If you didn’t expect this message, you can ignore it."].filter(Boolean).join("\n\n");
  // Use a public PNG for mail clients without SVG support; never include invitation credentials in the image URL.
  let logoUrl: string | undefined;
  try {
    const origin = new URL(link);
    if (origin.protocol === "https:" || origin.protocol === "http:") logoUrl = new URL("/brand/leasy-email.png", origin.origin).href;
  } catch { /* Keep the text fallback if a link is not absolute. */ }
  const logo = logoUrl ? `<img src="${escapeHtml(logoUrl)}" width="150" height="48" alt="Leasy Learning" style="display:block;max-width:100%;height:auto;color:white;font-size:20px;font-weight:bold">` : "leasy";
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#F5F7FC;font-family:Arial,sans-serif;color:#172033"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border:1px solid #d8dfe8;border-radius:12px"><tr><td bgcolor="#061139" style="padding:20px 24px;color:white;background:#061139;font-size:20px;font-weight:700;border-radius:12px 12px 0 0">${logo}</td></tr><tr><td style="padding:12px 24px 28px"><h1 style="font-size:24px;line-height:1.3;margin:0 0 16px">${escapeHtml(title)}</h1>${assignment?'<p style="margin:0 0 16px;color:#7945F5;font-weight:bold">'+escapeHtml(assignment)+'</p>':""}<p style="font-size:16px;line-height:1.6">Use the email address that received this invitation to create an account or sign in, then accept your invitation.</p><p style="padding:12px 0 16px"><a href="${escapeHtml(link)}" style="display:inline-block;background:#7945F5;color:white;text-decoration:none;border-radius:8px;padding:15px 24px;font-weight:bold">Accept invitation</a></p><p style="font-size:13px;line-height:1.5;color:#64748B">If you didn’t expect this message, you can ignore it. This invitation is intended for your email address.</p></td></tr></table></td></tr></table></body></html>`;
  return {subject,text,html};
}
