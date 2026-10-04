"use client";

import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/app/auth/actions";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="btn btn-block" type="submit" disabled={pending}>
      {pending ? "Please wait…" : label}
    </button>
  );
}

/* Wraps an auth server action: shows its error or confirmation, and sends the browser's time zone
   so the server can fall back on it when it works out the pricing region. */
export function AuthForm({ action, submitLabel, children, footer }: { action: Action; submitLabel: string; children: ReactNode; footer?: ReactNode }) {
  const [state, formAction] = useActionState<FormState, FormData>(async (prev, form) => {
    try { form.set("tz", Intl.DateTimeFormat().resolvedOptions().timeZone); } catch { /* older browsers */ }
    return action(prev, form);
  }, null);

  if (state?.message) {
    return (
      <div className="notice notice-ok" role="status">
        <p>{state.message}</p>
      </div>
    );
  }
  return (
    <form action={formAction} className="stack" noValidate>
      {children}
      {state?.error && <p className="notice notice-error" role="alert">{state.error}</p>}
      <Submit label={submitLabel} />
      {footer}
    </form>
  );
}
