"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

/* Finishes a sign-in whose tokens arrive in the URL fragment (never sent to the server) */
export default function Finish() {
  const [msg, setMsg] = useState("Signing you in…");
  useEffect(() => {
    const p = new URLSearchParams(window.location.hash.slice(1));
    const access_token = p.get("access_token"), refresh_token = p.get("refresh_token");
    if (!access_token || !refresh_token) { queueMicrotask(() => setMsg("That sign-in link didn't work. Go back and send yourself a new code.")); return; }
    const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    supabase.auth.setSession({ access_token, refresh_token }).then(({ error }) => {
      if (error) setMsg("That sign-in link has expired. Go back and send yourself a new code.");
      else window.location.replace("/");
    });
  }, []);
  return <main className="auth"><div className="auth-card card"><p>{msg}</p><a href="/login">Back to sign in</a></div></main>;
}
