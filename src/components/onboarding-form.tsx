"use client";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";

export function OnboardingForm({action,children,label}:{
  action:(data:FormData)=>Promise<{message:string} | void>;
  children:ReactNode;
  label:string;
}) {
  const [message,setMessage] = useState("");
  const [pending,startTransition] = useTransition();
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    setMessage("");
    startTransition(async()=>{
      try {
        const result = await action(form);
        if (result?.message) setMessage(result.message);
      } catch {
        setMessage("Could not confirm your changes. Check your connection and try again.");
      }
    });
  }
  return <form method="post" onSubmit={submit} aria-busy={pending}>
    {children}
    {message && <p className="notice error" role="alert">{message}</p>}
    <button disabled={pending}>{pending?"Saving…":label}</button>
  </form>;
}
