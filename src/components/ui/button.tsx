import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

const variants = cva("button", { variants: { variant: { default: "", outline: "outline", soft: "soft" } }, defaultVariants: {variant:"default"} });

export function Button({ asChild, variant, className, ...props }: ComponentProps<"button"> & VariantProps<typeof variants> & {asChild?: boolean}) {
  const Component = asChild ? Slot : "button";
  return <Component className={variants({ variant, className })} {...props} />;
}
