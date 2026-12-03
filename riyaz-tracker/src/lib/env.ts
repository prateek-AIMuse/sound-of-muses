/* Server-side configuration. Pages check these so the site still builds before the keys are set. */
export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
};
export const supabaseConfigured = () => Boolean(env.supabaseUrl && env.supabaseAnonKey);
