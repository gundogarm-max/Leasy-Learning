import Link from "next/link";
import { Shell, Panel } from "@/components/shell";
import { authenticated } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function Account() {
  const { user } = await authenticated("/account");
  return <Shell scope="Workspaces" links={[{ href: "/account", label: "Account" }, { href: "/account/security", label: "Security" }]} title="Your account">
    <Panel title="Profile"><p>{user.email}</p><Link href="/account/security">Account security</Link></Panel>
  </Shell>;
}
