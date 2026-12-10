"use client";

import { useState, useTransition } from "react";
import { enrollMfa, verifyMfa } from "@/app/auth-actions";

export function MfaForm({ factors, next }: { next: string; factors: { id: string; friendly_name?: string }[] }) {
  const [enrollment, setEnrollment] = useState<Awaited<ReturnType<typeof enrollMfa>>>(null);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <>
      {!factors.length && !enrollment && <button disabled={pending} onClick={() => startTransition(async () => {
        const result = await enrollMfa();
        setEnrollment(result);
        setFailed(!result);
      })}>{pending ? "Setting up…" : "Set up authenticator"}</button>}
      {failed && <p role="alert">Authenticator setup could not start.</p>}
      {enrollment && <p>Enter this key in your authenticator app <code>{enrollment.secret}</code>.</p>}
      {(factors.length > 0 || enrollment) && <form action={verifyMfa}><input type="hidden" name="next" value={next} />
        {enrollment ? <input type="hidden" name="factor" value={enrollment.id} /> :
          <label>Authenticator<select name="factor">{factors.map((factor) => <option key={factor.id} value={factor.id}>{factor.friendly_name || "Authenticator"}</option>)}</select></label>}
        <label>Six-digit code<input name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" required /></label>
        <button>Verify and continue</button>
      </form>}
    </>
  );
}
