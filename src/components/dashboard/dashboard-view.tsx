"use client";

import Link from "next/link";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  PiggyBank,
  ArrowDownToLine,
  CalendarClock,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/money";
import { CURRENCIES } from "@/lib/constants";
import { cn, formatDate } from "@/lib/utils";
import { useUIStore } from "@/store/ui";

interface AccountBalance {
  id: string;
  name: string;
  type: string;
  currency: string;
  isArchived: boolean;
  balance: number;
  inBase: number;
}

interface Props {
  user: { name: string | null; currency: string };
  accounts: { rows: AccountBalance[]; totalBase: number };
  summary: { income: number; expense: number; net: number };
  breakdown: { name: string; colorHex: string | null; amount: number }[];
  trend: { label: string; income: number; expense: number }[];
  budgets: {
    id: string;
    categoryName: string;
    colorHex: string | null;
    amount: number;
    spent: number;
    percentage: number;
    period: string;
    status: string;
  }[];
  upcoming: {
    id: string;
    name: string;
    amount: number;
    currency: string;
    nextRunDate: Date;
    type: string;
  }[];
  recent: {
    id: string;
    type: string;
    amount: number;
    currency: string;
    date: string;
    note: string | null;
    accountName: string;
    categoryName: string | null;
    categoryColor: string | null;
  }[];
}

function compactMoney(cents: number, currency: string) {
  const symbol = CURRENCIES[currency]?.symbol ?? "$";
  const dollars = cents / 100;
  if (Math.abs(dollars) >= 1000) return `${symbol}${(dollars / 1000).toFixed(1)}k`;
  return formatMoney(Math.round(cents), currency);
}

const fallbackColors = ["#28c290", "#22c55e", "#8b5cf6", "#f97316", "#eab308", "#3b82f6", "#ec4899", "#a855f7", "#06b6d4", "#64748b"];

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  accent,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
  accent?: "green" | "red";
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{label}</p>
            <p
              className={cn(
                "truncate text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50",
                accent === "green" && "text-emerald-600 dark:text-emerald-400",
                accent === "red" && "text-red-600 dark:text-red-400"
              )}
            >
              {value}
            </p>
          </div>
        </div>
        {hint && <p className="mt-2 text-xs text-zinc-400">{hint}</p>}
      </CardContent>
    </Card>
  );
}

export function DashboardView(props: Props) {
  const { user, accounts, summary, breakdown, trend, budgets, upcoming, recent } = props;
  const refreshKey = useUIStore((s) => s.refreshKey);
  const base = user.currency;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = (user.name ?? "").split(" ")[0] || "there";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            {greeting}, {firstName}
          </h1>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
            Here&apos;s what&apos;s happening with your money.
          </p>
        </div>
        <Badge variant="outline" className="px-2.5 py-1 text-xs">
          All totals consolidated in {base} · indicative rates
        </Badge>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          icon={Wallet}
          label="Total balance"
          value={formatMoney(Math.round(accounts.totalBase), base)}
          hint={`${accounts.rows.length} active ${accounts.rows.length === 1 ? "account" : "accounts"}`}
        />
        <StatCard
          icon={ArrowDownToLine}
          label="Income this month"
          value={formatMoney(Math.round(summary.income), base)}
          accent="green"
        />
        <StatCard
          icon={TrendingUp}
          label="Spent this month"
          value={formatMoney(Math.round(summary.expense), base)}
          accent="red"
        />
        <StatCard
          icon={TrendingDown}
          label="Net this month"
          value={formatMoney(Math.round(summary.net), base)}
          accent={summary.net >= 0 ? "green" : "red"}
          hint={summary.net >= 0 ? "You're saving" : "Spending exceeds income"}
        />
      </div>

      {/* Trend chart */}
      <Card>
        <CardHeader>
          <CardTitle>Income vs expenses</CardTitle>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Last 6 months · {base}</p>
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
                <defs>
                  <linearGradient id="inc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22c55e" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="exp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ef4444" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#ef4444" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-zinc-200 dark:text-zinc-800" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => compactMoney(v, base)}
                  width={70}
                />
                <Tooltip
                  formatter={(value: number, name: string) => [
                    formatMoney(Math.round(value), base),
                    name === "income" ? "Income" : "Expenses",
                  ]}
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid rgb(228 228 231)",
                    fontSize: 12,
                    background: "var(--color-bg)",
                  }}
                />
                <Area type="monotone" dataKey="income" name="income" stroke="#22c55e" strokeWidth={2} fill="url(#inc)" />
                <Area type="monotone" dataKey="expense" name="expense" stroke="#ef4444" strokeWidth={2} fill="url(#exp)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Category breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>Spending by category</CardTitle>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">This month · {base}</p>
          </CardHeader>
          <CardContent>
            {breakdown.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-400">No expenses yet this month.</p>
            ) : (
              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <div className="relative h-44 w-44 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={breakdown}
                        dataKey="amount"
                        nameKey="name"
                        innerRadius={56}
                        outerRadius={80}
                        paddingAngle={2}
                        strokeWidth={0}
                      >
                        {breakdown.map((c, i) => (
                          <Cell key={c.name} fill={c.colorHex ?? fallbackColors[i % fallbackColors.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: number, name: string) => [formatMoney(Math.round(value), base), name]}
                        contentStyle={{ borderRadius: 12, border: "1px solid rgb(228 228 231)", fontSize: 12 }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-[10px] uppercase tracking-wide text-zinc-400">Total</span>
                    <span className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                      {formatMoney(Math.round(breakdown.reduce((a, b) => a + b.amount, 0)), base)}
                    </span>
                  </div>
                </div>
                <ul className="w-full min-w-0 flex-1 space-y-1.5">
                  {breakdown.slice(0, 6).map((c, i) => (
                    <li key={c.name} className="flex items-center gap-2 text-sm">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: c.colorHex ?? fallbackColors[i % fallbackColors.length] }}
                      />
                      <span className="min-w-0 flex-1 truncate text-zinc-600 dark:text-zinc-300">{c.name}</span>
                      <span className="font-medium text-zinc-900 dark:text-zinc-50">
                        {formatMoney(Math.round(c.amount), base)}
                      </span>
                    </li>
                  ))}
                  {breakdown.length > 6 && (
                    <li className="pt-1 text-xs text-zinc-400">+{breakdown.length - 6} more categories</li>
                  )}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Budgets */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Budget health</CardTitle>
            <Link href="/app/budgets" className="flex items-center text-xs font-medium text-brand-600 hover:underline dark:text-brand-400">
              Manage <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {budgets.length === 0 ? (
              <Link href="/app/budgets" className="block rounded-lg border border-dashed border-zinc-300 py-8 text-center text-sm text-zinc-400 hover:border-brand-500 dark:border-zinc-700">
                Create your first budget →
              </Link>
            ) : (
              <ul className="space-y-4">
                {budgets.slice(0, 4).map((b) => (
                  <li key={b.id}>
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <span className="font-medium text-zinc-700 dark:text-zinc-200">{b.categoryName}</span>
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">
                        {formatMoney(Math.round(b.spent), base)} / {formatMoney(b.amount, base)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          b.status === "over"
                            ? "bg-red-500"
                            : b.status === "warning"
                              ? "bg-amber-500"
                              : "bg-emerald-500"
                        )}
                        style={{ width: `${Math.min(100, b.percentage)}%` }}
                      />
                    </div>
                    <div className="mt-1 text-right text-[11px] text-zinc-400">{b.percentage}%</div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Upcoming recurring */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Upcoming recurring</CardTitle>
            <Link href="/app/recurring" className="flex items-center text-xs font-medium text-brand-600 hover:underline dark:text-brand-400">
              All <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {upcoming.length === 0 ? (
              <p className="py-8 text-center text-sm text-zinc-400">No recurring items in the next 14 days.</p>
            ) : (
              <ul className="space-y-3">
                {upcoming.map((r) => (
                  <li key={r.id} className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
                      <CalendarClock className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-zinc-800 dark:text-zinc-100">{r.name}</p>
                      <p className="text-xs text-zinc-400">
                        {formatDate(r.nextRunDate, { year: undefined })}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "text-sm font-semibold",
                        r.type === "INCOME" ? "text-emerald-600 dark:text-emerald-400" : "text-zinc-800 dark:text-zinc-100"
                      )}
                    >
                      {r.type === "INCOME" ? "+" : "−"}
                      {formatMoney(r.amount, r.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Recent transactions */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Recent activity</CardTitle>
            <Link href="/app/transactions" className="flex items-center text-xs font-medium text-brand-600 hover:underline dark:text-brand-400">
              View all <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {recent.length === 0 ? (
              <p className="py-8 text-center text-sm text-zinc-400">No transactions yet.</p>
            ) : (
              <ul className="space-y-3">
                {recent.map((t) => (
                  <li key={t.id} className="flex items-center gap-3">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: t.categoryColor ?? "#a1a1aa" }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-zinc-800 dark:text-zinc-100">
                        {t.categoryName ?? (t.type === "TRANSFER" ? "Transfer" : "Uncategorized")}
                        {t.note ? <span className="font-normal text-zinc-400"> · {t.note}</span> : null}
                      </p>
                      <p className="text-xs text-zinc-400">
                        {t.accountName} · {formatDate(t.date, { year: undefined })}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "text-sm font-semibold",
                        t.type === "INCOME" ? "text-emerald-600 dark:text-emerald-400" : "text-zinc-800 dark:text-zinc-100"
                      )}
                    >
                      {t.type === "INCOME" ? "+" : t.type === "EXPENSE" ? "−" : ""}
                      {formatMoney(t.amount, t.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <span className="hidden">{refreshKey}</span>
    </div>
  );
}
