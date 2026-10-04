import { redirect } from "next/navigation";
import { dashboardFor, getCurrentProfile } from "@/lib/auth";

export default async function Dashboard() {
  const profile = await getCurrentProfile();
  redirect(profile ? dashboardFor(profile.role) : "/login");
}
