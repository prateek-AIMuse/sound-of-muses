import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { env } from "@/lib/env";

/* Acts as the signed-in person, so row-level security decides what they can read and change */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          /* Server Components can't set cookies; the middleware refreshes the session instead */
        }
      },
    },
  });
}

/* Bypasses row-level security. Server only, and only after checking who is asking. */
export function createAdminClient() {
  if (!env.supabaseServiceKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return createSupabaseClient(env.supabaseUrl, env.supabaseServiceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

/* Sends sign-in emails without storing anything in this browser's cookies, so an admin sending an
   invitation doesn't affect their own session. Links in the email work on any device. */
export function createMailerClient() {
  return createSupabaseClient(env.supabaseUrl, env.supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false, flowType: "implicit" } });
}
