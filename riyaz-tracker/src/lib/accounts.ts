/* Username and password sign-in. Supabase needs an email-shaped address for every login, so each username
   maps to a placeholder address on a domain the academy owns. Nothing is ever sent to it. */
export const LOGIN_DOMAIN = "users.riyaztracker.com";
export const loginEmail = (username: string) => `${username}@${LOGIN_DOMAIN}`;

export const USERNAME_HINT = "3–30 characters: lowercase letters, numbers, dots, dashes or underscores.";
export const PASSWORD_HINT = "At least 8 characters.";

const USERNAME = /^[a-z0-9][a-z0-9._-]{2,29}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE = /^\+?[0-9 ()-]+$/;

export const normUsername = (raw: unknown) => String(raw ?? "").trim().toLowerCase();
export const normName = (raw: unknown) => String(raw ?? "").trim().replace(/\s+/g, " ");

export function usernameProblem(u: string): string | null {
  if (!u) return "Choose a username.";
  if (!USERNAME.test(u)) return `That username won't work. ${USERNAME_HINT}`;
  return null;
}

export function passwordProblem(p: string, confirm?: string): string | null {
  if (p.length < 8) return "The password needs at least 8 characters.";
  if (p.length > 72) return "The password can be at most 72 characters.";
  if (confirm !== undefined && p !== confirm) return "The two passwords don't match.";
  return null;
}

export const emailOk = (e: string) => EMAIL.test(e) && e.length <= 254;

/* Optional; spaces, dashes, brackets and a leading + are fine */
export function phoneProblem(p: string): string | null {
  if (!p) return null;
  const digits = p.replace(/\D/g, "").length;
  return PHONE.test(p) && digits >= 7 && digits <= 15 && p.length <= 30 ? null : "Enter the phone number with digits only (a leading + and spaces are fine), or leave it blank.";
}

export type SignupInput = { firstName: string; lastName: string; email: string; phone: string; username: string; password: string; confirm: string };

/* Everything a new student types on the sign-up form, checked in one place */
export function signupProblem(f: SignupInput): string | null {
  if (!f.firstName || !f.lastName) return "Enter your first and last name.";
  if (f.firstName.length + f.lastName.length > 118) return "That name is too long.";
  if (!emailOk(f.email)) return "Enter a valid email address.";
  return phoneProblem(f.phone) ?? usernameProblem(f.username) ?? passwordProblem(f.password, f.confirm);
}

/* Supabase's wording, in the tracker's */
export function authErrorMessage(message: string): string {
  if (/already (been )?registered|already exists|duplicate/i.test(message)) return "That username is taken. Choose another.";
  if (/invalid login credentials/i.test(message)) return "That username and password don't match.";
  if (/rate|too many/i.test(message)) return "Too many attempts. Wait a few minutes, then try again.";
  if (/password/i.test(message)) return `That password won't work: ${message}`;
  return message;
}
