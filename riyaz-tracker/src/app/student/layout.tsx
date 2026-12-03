import { Topbar } from "@/components/topbar";
import { TanpuraProvider } from "@/components/tanpura";
import { getViewer } from "@/lib/auth";

/* The tanpura player sits here so it keeps playing across every student page */
export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const v = await getViewer();
  const links = [
    { href: "/student", label: "My riyaz" },
    { href: "/student/practice", label: "Practise" },
    { href: "/student/history", label: "My log" },
    { href: "/student/leaderboard", label: "Leaderboard" },
    ...(v?.isAdmin ? [{ href: "/admin", label: "Admin" }] : []),
  ];
  return (
    <div className="has-dock">
      <Topbar links={links} home="/student" />
      <TanpuraProvider>{children}</TanpuraProvider>
    </div>
  );
}
