import type { Database } from "@/lib/database-types";
import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export function authConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? { url, key } : null;
}

export async function database() {
  const configuration = authConfig();
  if (!configuration) throw new Error("Supabase Auth is not configured");
  const store = await cookies();
  return createServerClient<Database>(configuration.url, configuration.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(values) {
        try {
          values.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Server components are read-only. The proxy persists refreshed sessions.
        }
      },
    },
  });
}

export async function authenticated(next = "/app") {
  if (!authConfig()) redirect("/login");
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login?next=" + encodeURIComponent(next));
  return { db, user };
}
