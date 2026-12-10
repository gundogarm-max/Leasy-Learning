import { z } from "zod";

export const email = z.email().max(254);
export const password = z.string().min(12).max(72).refine((value) => new TextEncoder().encode(value).length <= 72);
export const companyName = z.string().trim().min(1).max(150);
export const companySlug = z.string().min(1).max(64).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
