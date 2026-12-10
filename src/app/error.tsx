"use client";

export default function ErrorState({ reset }: {reset:()=>void}) {
  return <main className="auth-card"><h1>Couldn’t load this page</h1><p>Try again to reload your workspace.</p><button onClick={reset}>Try again</button></main>;
}
