import Link from "next/link";

export default function AccessDenied() {
  return <main className="auth-card"><h1>Access unavailable</h1><p>Your account does not have access to this workspace.</p><Link href="/app">Choose a workspace</Link></main>;
}
