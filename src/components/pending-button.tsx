"use client";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import type { ComponentProps } from "react";

export function PendingButton({children,pendingLabel,disabled,...props}:ComponentProps<typeof Button>&{pendingLabel:string}) {
  const {pending} = useFormStatus();
  return <Button {...props} disabled={disabled||pending} aria-busy={pending}>{pending?pendingLabel:children}</Button>;
}
