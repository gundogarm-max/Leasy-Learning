"use client";

import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";

type Fields = { email: string; password: string; company: string; slug: string; name: string };

export function PasswordForm({ action, mode, next, invited, configured }: {
  action: (data: FormData) => Promise<void>;
  mode: "login" | "register" | "forgot-password" | "reset-password";
  next: string;
  invited: boolean;
  configured: boolean;
}) {
  const { register, formState } = useForm<Fields>({ mode: "onBlur" });
  const registering = mode === "register";
  const recovery = mode === "forgot-password";
  const reset = mode === "reset-password";
  return <form action={action}>
    <input name="next" value={next} type="hidden" />
    {registering && <label>Your name<input autoComplete="name" maxLength={150} {...register("name")} required /></label>}
    {registering && !invited && <>
      <label>Company name<input maxLength={150} {...register("company")} required /></label>
      <label>Company workspace URL name<input maxLength={64} placeholder="example-residential" pattern="[a-z0-9]+(-[a-z0-9]+)*" {...register("slug")} required /></label>
    </>}
    {!reset && <label>Work email<input autoComplete="email" type="email" aria-invalid={Boolean(formState.errors.email)} {...register("email", { required: true })} required /></label>}
    {!recovery && <label>{reset ? "New password" : "Password"}
      <input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"}
        minLength={mode === "login" ? undefined : 12} maxLength={72} {...register("password", {required:true})} required />
    </label>}
    <Button disabled={!configured}>{mode === "login" ? "Sign in" : registering ? "Create account" : recovery ? "Send reset link" : "Update password"}</Button>
  </form>;
}
