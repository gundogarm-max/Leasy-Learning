import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, ArrowRight, Building2, Users, ShieldCheck } from "lucide-react";
import { Brand } from "@/components/shell";

const features = [
  { title: "One company, many properties", text: "Organize each community under one company workspace and give managers access where they work.", Icon: Building2 },
  { title: "Onboarding built for your team", text: "Invite employees to their property and give regional leaders visibility across their portfolio.", Icon: Users },
  { title: "Clear access at every level", text: "Keep company records and property rosters in scope with role-based access.", Icon: ShieldCheck },
];

export default function Home() {
  return <>
    <a className="skip" href="#main">Skip to content</a>
    <header className="landing-header"><div className="landing-width landing-nav"><Brand /><nav className="public-nav" aria-label="Public navigation"><Link href="/about">About</Link><Link href="/courses">Courses</Link><Link href="/pricing">Pricing</Link><Link href="/contact">Contact</Link></nav><Link className="button outline" href="/login">Sign in <ArrowUpRight size={16} aria-hidden /></Link></div></header>
    <main id="main" className="landing-width">
      <section className="hero">
        <div>
          <p className="eyebrow">For multifamily property teams</p>
          <h1>Better training for the teams <em>behind every community.</em></h1>
          <p>Give every property a clear way to onboard employees, manage access and prepare their team for the work ahead.</p>
          <Link href="/register" className="button">Start your 14-day trial <ArrowRight size={18} aria-hidden /></Link>
        </div>
        <div className="hero-photo"><Image src="/community.webp" alt="Landscaped entrance to a modern apartment community" fill priority sizes="(max-width: 768px) 100vw, 50vw" /></div>
      </section>
      <section aria-label="Platform capabilities" className="landing-features">
        {features.map(({ title, text, Icon }) => <article key={title}><span className="feature-icon"><Icon size={21} aria-hidden /></span><h2>{title}</h2><p>{text}</p></article>)}
      </section>
    </main>
    <footer className="landing-width footer"><Brand /><span>Training for multifamily property management</span></footer>
  </>;
}
