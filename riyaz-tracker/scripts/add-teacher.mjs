/* Creates a teacher login. Needed once for the first teacher; after that, teachers add each other from
   the Teachers page.
     NEXT_PUBLIC_SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/add-teacher.mjs <username> "<Full name>" [email] [password]
   Without a password, a random temporary one is made and printed. The teacher chooses their own at first
   sign-in. An existing login with that username is made a teacher instead. */
import { randomInt } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const [username, fullName, email = null, given] = process.argv.slice(2);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!username || !fullName || !url || !key) {
  console.error('Usage: NEXT_PUBLIC_SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/add-teacher.mjs <username> "<Full name>" [email] [password]');
  process.exit(1);
}
if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username)) { console.error("Usernames are 3–30 lowercase letters, numbers, dots, dashes or underscores."); process.exit(1); }

const words = "raga tala sur swara laya alap taan meend gamak sargam bhairav yaman kafi khamaj bihag desh".split(" ");
const password = given ?? `${words[randomInt(words.length)]}-${words[randomInt(words.length)]}-${randomInt(1000, 9999)}`;
const svc = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const loginEmail = `${username}@users.riyaztracker.com`;

let userId;
const created = await svc.auth.admin.createUser({ email: loginEmail, password, email_confirm: true, user_metadata: { username, must_change_password: true } });
if (created.error) {
  if (!/already/i.test(created.error.message)) { console.error(created.error.message); process.exit(1); }
  for (let page = 1; !userId; page++) {
    const { data } = await svc.auth.admin.listUsers({ page, perPage: 1000 });
    if (!data.users.length) break;
    userId = data.users.find((u) => u.email === loginEmail)?.id;
  }
  if (!userId) { console.error("That username exists but couldn't be found."); process.exit(1); }
  console.log(`${username} already has a login; making it a teacher and keeping its password.`);
} else userId = created.data.user.id;

const { error } = await svc.from("admins").upsert({ user_id: userId, username, full_name: fullName, email });
if (error) { console.error(error.message); process.exit(1); }
console.log(`Teacher ready: ${fullName}, username ${username}${created.error ? "" : `, temporary password ${password}`}`);
