import { authErrorMessage, loginEmail } from "@/lib/accounts";
import { createAdminClient } from "@/lib/supabase/server";

/* Creating and changing logins needs the service key, so these run on the server only, after the caller
   has been checked. `mustChange` makes the person choose their own password at their next sign-in. */

type Result = { userId: string; error?: undefined } | { userId?: undefined; error: string };

export async function createLogin(username: string, password: string, mustChange: boolean): Promise<Result> {
  const { data, error } = await createAdminClient().auth.admin.createUser({
    email: loginEmail(username), password, email_confirm: true,
    user_metadata: { username, must_change_password: mustChange },
  });
  if (error || !data.user) return { error: authErrorMessage(error?.message ?? "Couldn't create the login.") };
  return { userId: data.user.id };
}

export async function updateLogin(userId: string, change: { username: string; password?: string; mustChange?: boolean }): Promise<string | null> {
  const svc = createAdminClient();
  const { data: current } = await svc.auth.admin.getUserById(userId);
  const meta = { ...(current.user?.user_metadata ?? {}), username: change.username, ...(change.mustChange !== undefined ? { must_change_password: change.mustChange } : {}) };
  const { error } = await svc.auth.admin.updateUserById(userId, {
    email: loginEmail(change.username), email_confirm: true, user_metadata: meta,
    ...(change.password ? { password: change.password } : {}),
  });
  return error ? authErrorMessage(error.message) : null;
}

export async function deleteLogin(userId: string) {
  await createAdminClient().auth.admin.deleteUser(userId);
}
