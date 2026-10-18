import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/* Email confirmation, password-reset links and Google / Microsoft sign-in land here with a one-time code */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  /* The provider sends ?error=… when the person cancels or the provider refuses */
  if (searchParams.get("error")) return NextResponse.redirect(`${origin}/login?error=denied`);
  const next = searchParams.get("next") ?? "/dashboard";
  const dest = next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${dest}`);
  }
  return NextResponse.redirect(`${origin}/login?error=link`);
}
