import Announcements from '@/components/announcements';
import { AuthGuard } from "@/components/auth-guard";
import { AppShell } from "@/components/app-shell";

export default function AppGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard>
      <AppShell><Announcements/>{children}</AppShell>
    </AuthGuard>
  );
}
