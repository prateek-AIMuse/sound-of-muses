import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/* Where sign-in emails land. Handles a token hash (the tracker's email templates), a PKCE code, or
   otherwise hands over to /auth/finish, which reads tokens from the URL fragment (Supabase's default emails). */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const type = (url.searchParams.get("type") ?? "email") as EmailOtpType;
  const code = url.searchParams.get("code");
  const to = (path: string) => NextResponse.redirect(new URL(path, url.origin));

  if (tokenHash || code) {
    const supabase = await createClient();
    const { error } = tokenHash ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type }) : await supabase.auth.exchangeCodeForSession(code!);
    return to(error ? "/login?error=" + encodeURIComponent("That sign-in link has expired or was already used. Send yourself a new code.") : "/");
  }
  if (url.searchParams.get("error_description")) return to("/login?error=" + encodeURIComponent("That sign-in link has expired. Send yourself a new code."));
  return to("/auth/finish");
}
