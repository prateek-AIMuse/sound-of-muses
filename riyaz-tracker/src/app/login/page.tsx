import { redirect } from "next/navigation";

/* Older links to /login go to the landing page, which has both sign-in forms */
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  redirect(next ? `/?next=${encodeURIComponent(next)}` : "/");
}
