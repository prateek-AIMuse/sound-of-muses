"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

/* Invitation emails from Supabase put the new session in the link's #fragment, which never reaches
   the server. This picks it up in the browser and stores it as the normal session cookie, so the
   password form on the same page can save the teacher's first password. */
export function SessionFromLink() {
  const [note, setNote] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const access_token = hash.get("access_token"), refresh_token = hash.get("refresh_token");
    const failed = hash.get("error_description");
    if (!access_token && !failed) return;
    history.replaceState(null, "", window.location.pathname + window.location.search);
    const show = (n: { kind: "ok" | "error"; text: string }) => queueMicrotask(() => setNote(n));
    if (failed) { show({ kind: "error", text: `${failed}. Ask the academy to send a new invitation.` }); return; }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key || !refresh_token) return;
    createBrowserClient(url, key).auth.setSession({ access_token: access_token!, refresh_token })
      .then(({ error }) => show(error
        ? { kind: "error", text: "This invitation link has expired. Ask the academy to send a new one." }
        : { kind: "ok", text: "Welcome to Sound of Muses. Choose a password to finish setting up your account." }));
  }, []);

  if (!note) return null;
  return <p className={`notice ${note.kind === "ok" ? "notice-ok" : "notice-error"}`} role="status">{note.text}</p>;
}
