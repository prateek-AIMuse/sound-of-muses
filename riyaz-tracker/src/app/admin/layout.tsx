import { Topbar } from "@/components/topbar";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const v = await requireAdmin();
  const links = [
    { href: "/admin", label: "Overview" },
    { href: "/admin/students", label: "Students" },
    { href: "/admin/plans", label: "Plans" },
    { href: "/admin/goals", label: "Goals" },
    { href: "/admin/leaderboards", label: "Leaderboards" },
    { href: "/admin/messages", label: "Messages" },
    { href: "/admin/settings", label: "Star targets" },
    { href: "/admin/teachers", label: "Teachers" },
    ...(v.students.some((s) => !s.archived_at) ? [{ href: "/student", label: "My riyaz" }] : []),
  ];
  return (<><Topbar links={links} home="/admin" />{children}</>);
}
