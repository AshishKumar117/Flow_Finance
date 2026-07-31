import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  FileText,
  Landmark,
  LayoutDashboard,
  PiggyBank,
  Repeat,
  ShieldCheck,
  Target,
  Wallet,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";

const FEATURES = [
  {
    icon: LayoutDashboard,
    title: "One dashboard, full picture",
    body: "Net worth, cash flow and spending at a glance. Charts update as you log transactions.",
  },
  {
    icon: Landmark,
    title: "Multi-currency accounts",
    body: "Track bank, card, cash, wallet and investment accounts across currencies with live-style exchange rates.",
  },
  {
    icon: Target,
    title: "Budgets that warn you",
    body: "Per-category limits with on-track, near-limit and over-budget states — consolidated in your base currency.",
  },
  {
    icon: PiggyBank,
    title: "Savings goals",
    body: "Log contributions, watch progress bars fill, and get a projection of when you'll reach your target.",
  },
  {
    icon: Repeat,
    title: "Recurring transactions",
    body: "Salary, rent and subscriptions post automatically on schedule — optionally held for review first.",
  },
  {
    icon: FileText,
    title: "PDF & CSV reports",
    body: "Generate beautiful PDF summaries or raw CSV exports for any date range, account or category.",
  },
];

const STATS = [
  { icon: Wallet, value: "148+", label: "seed transactions" },
  { icon: Landmark, value: "4", label: "account types" },
  { icon: ShieldCheck, value: "1", label: "privacy-first tenant per user" },
  { icon: CalendarClock, value: "24/7", label: "cron automation" },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 dark:bg-zinc-950">
      <header className="sticky top-0 z-10 border-b border-zinc-200/70 bg-white/80 backdrop-blur dark:border-zinc-800/70 dark:bg-zinc-950/80">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-4">
          <Link href="/" className="flex items-center gap-2">
            <Logo />
            <span className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              FlowFinance
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button asChild variant="ghost" size="sm">
              <Link href="/login">Log in</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/signup">Get started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto w-full max-w-6xl px-5 pb-16 pt-20 text-center">
          <p className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            Multi-user · multi-currency · privacy-first
          </p>
          <h1 className="mx-auto max-w-3xl text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-5xl">
            Take control of your money, one transaction at a time.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-zinc-600 dark:text-zinc-300">
            FlowFinance brings income tracking, budgets, savings goals, recurring automation and rich
            reports into a single clean dashboard.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg">
              <Link href="/signup">
                Start free <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/login">Try the demo account</Link>
            </Button>
          </div>
          <p className="mt-4 text-xs text-zinc-400">
            Demo credentials: demo@flowfinance.app / demo1234
          </p>
        </section>

        <section className="mx-auto w-full max-w-6xl px-5 pb-20">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STATS.map((s) => (
              <div
                key={s.label}
                className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <s.icon className="h-5 w-5 text-brand-600 dark:text-brand-400" />
                <p className="mt-3 text-2xl font-bold text-zinc-900 dark:text-zinc-50">{s.value}</p>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">{s.label}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-5 pb-20">
          <h2 className="text-center text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-3xl">
            Everything you need to manage money
          </h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="rounded-2xl border border-zinc-200 bg-white p-6 transition-shadow hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
              >
                <f.icon className="h-6 w-6 text-brand-600 dark:text-brand-400" />
                <h3 className="mt-4 font-semibold text-zinc-900 dark:text-zinc-50">{f.title}</h3>
                <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">{f.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-5 pb-20">
          <div className="rounded-3xl bg-gradient-to-br from-brand-600 to-brand-800 px-6 py-14 text-center text-white">
            <BarChart3 className="mx-auto h-8 w-8" />
            <h2 className="mx-auto mt-4 max-w-xl text-3xl font-bold tracking-tight">
              Your finances, finally in one place
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-brand-100">
              Sign up in under a minute. Import your history, set budgets, and let recurring rules do
              the busywork.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg" className="bg-white text-brand-700 hover:bg-brand-50">
                <Link href="/signup">Get started — it&apos;s free</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200 py-8 dark:border-zinc-800">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-5 text-sm text-zinc-500 dark:text-zinc-400 sm:flex-row">
          <div className="flex items-center gap-2">
            <Logo className="h-5 w-5" />
            <span>FlowFinance — personal finance, done right.</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/login" className="hover:text-zinc-900 dark:hover:text-zinc-50">
              Log in
            </Link>
            <Link href="/signup" className="hover:text-zinc-900 dark:hover:text-zinc-50">
              Sign up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
