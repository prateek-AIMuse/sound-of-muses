import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/* Keeps the Supabase session fresh and sends signed-out visitors to the landing page to sign in.
   Who may see what is decided on each page and, underneath, by row-level security. */
export async function middleware(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  // Checks the token locally (and refreshes it when it has expired), with no call to the sign-in server
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) {
    const login = request.nextUrl.clone();
    login.pathname = "/";
    login.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
    return NextResponse.redirect(login);
  }
  return response;
}

export const config = { matcher: ["/student/:path*", "/admin/:path*", "/account"] };
