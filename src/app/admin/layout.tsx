import type { Metadata } from "next";
import "@/components/admin/admin.css";
export const metadata: Metadata = {
  title: { default: "Grosbyte Admin", template: "%s | Grosbyte Admin" },
  robots: { index: false, follow: false },
};
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
