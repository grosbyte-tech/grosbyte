import { LoginForm } from "@/components/admin/login";
import { clientEnv } from "@/lib/env";
export const metadata = {
  title: "Sign in",
  alternates: { canonical: `${clientEnv.NEXT_PUBLIC_SITE_URL}/admin/login` },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  return <LoginForm expired={(await searchParams).expired === "1"} />;
}
