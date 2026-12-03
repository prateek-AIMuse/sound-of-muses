import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";

/* Sends everyone to the right place: admins to the dashboard, students to their practice */
export default async function Home() {
  const v = await getViewer();
  if (!v) redirect("/login");
  redirect(v.isAdmin ? "/admin" : "/student");
}
