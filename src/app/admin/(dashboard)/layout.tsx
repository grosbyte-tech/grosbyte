export const dynamic = "force-dynamic";
import { requireAdmin } from "@/lib/api/server-auth";
import { AdminShell } from "@/components/admin/shell";
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireAdmin();
  return <AdminShell email={admin.email}>{children}</AdminShell>;
}
