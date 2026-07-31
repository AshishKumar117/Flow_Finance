import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 text-center dark:bg-zinc-950">
      <Logo className="h-12 w-12" />
      <h1 className="mt-6 text-5xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50">404</h1>
      <p className="mt-3 max-w-sm text-zinc-500 dark:text-zinc-400">
        This page doesn&apos;t exist, or you don&apos;t have access to it.
      </p>
      <Button asChild className="mt-8">
        <Link href="/app/dashboard">Back to dashboard</Link>
      </Button>
    </div>
  );
}
