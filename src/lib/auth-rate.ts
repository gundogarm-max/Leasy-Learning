import "server-only";
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { authConfig } from "./supabase";
import type { Database } from "./database-types";

export async function allowAuth(operation: string, email: string) {
  const config = authConfig();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!config || !key) return false;
  const db = createClient<Database>(config.url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const bucket_key = createHash("sha256").update(operation + ":" + email.trim().toLowerCase()).digest("hex");
  const { data } = await db.rpc("consume_auth_rate", { bucket_key });
  return data === true;
}
