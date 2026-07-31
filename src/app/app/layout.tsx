import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { AppShell } from "@/components/layout/app-shell";
import { ErrorBoundary } from "@/components/error-boundary";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, email: true, image: true, onboarded: true },
  });
  if (!user) redirect("/login");

  if (!user.onboarded) redirect("/onboarding");

  return (
    <ErrorBoundary>
      <AppShell user={user}>{children}</AppShell>
    </ErrorBoundary>
  );
}
