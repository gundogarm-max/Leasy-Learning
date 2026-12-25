import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { Bell, ChevronDown } from "lucide-react";
import { signOut } from "@/app/auth-actions";

export function Brand() {
  return <Link className="brand" href="/" aria-label="Leasy Learning home"><Image className="brand-logo brand-logo-light" src="/brand/leasy-navy.svg" alt="" width={144} height={46} unoptimized /><Image className="brand-logo brand-logo-dark" src="/brand/leasy-white.svg" alt="" width={144} height={46} unoptimized /></Link>;
}

export function Shell({ scope, links, title, description, current, variant, propertyContext, children }: {
  scope: string;
  links: { label: string; href: string }[];
  title: string;
  description?: string;
  current?: string;
  variant?: "admin" | "sales" | "manage" | "learn";
  propertyContext?: ReactNode;
  children: ReactNode;
}) {
  return <>
    <a className="skip" href="#main">Skip to content</a>
    <header className="workspace-header"><Brand /><div className="workspace-actions"><Link href="/app">{scope} <ChevronDown size={14} aria-hidden /></Link><span className="notification-indicator" title="Notifications are planned"><Bell size={18} aria-hidden /><span className="sr-only">Notifications planned</span></span><Link href="/account">Account</Link><form action={signOut}><button className="soft">Sign out</button></form></div></header>
    <div className={`workspace-grid ${variant ? "workspace-"+variant : ""}`}>
      <aside><nav aria-label="Workspace">{links.map((link) => <Link key={link.href} href={link.href} aria-current={current===link.href ? "page" : undefined}>{link.label}</Link>)}</nav></aside>
      <main id="main" className="workspace-main">{current && <nav className="crumbs" aria-label="Breadcrumb"><Link href={links[0]?.href ?? "/app"}>{scope}</Link><span aria-hidden> / </span><span>{title}</span></nav>}{propertyContext}<h1>{title}</h1>{description && <p className="muted">{description}</p>}{children}</main>
    </div>
  </>;
}

export function Notice({ result }: { result?: string }) {
  if (!result) return null;
  const messages: Record<string,string> = {saved:"Changes saved.", "company-saved":"Company details saved. Set up your first property.", "property-saved":"Property created. Invite your team or finish onboarding.", "onboarding-complete":"Setup complete! Your company workspace is ready.", "email-verified":"Email verified. Activate your company to continue.", "invitation-accepted":"Invitation accepted. Welcome to your company!"};
  return messages[result] ? <p className="notice" role="status">{messages[result]}</p> :
    <p className="notice error" role="alert">Could not apply the change. Check the fields and your access, then try again.</p>;
}

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <section className="panel"><h2>{title}</h2>{children}</section>;
}

export function Records({ rows, empty }: { rows: { id: string | number; primary: string; secondary?: string; href?: string }[]; empty: string }) {
  if (!rows.length) return <p className="muted">{empty}</p>;
  return <ul className="records">{rows.map((row) => <li key={row.id}>
    {row.href ? <Link href={row.href}>{row.primary}</Link> : <strong>{row.primary}</strong>}
    {row.secondary && <span>{row.secondary}</span>}
  </li>)}</ul>;
}
