"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FileText, FileSpreadsheet, ArrowUpRight, ArrowDownRight, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/toast";
import { convertAmount, formatMoney, type Rate } from "@/lib/money";
import { cn } from "@/lib/utils";

interface TxRow {
  id: string;
  type: string;
  amount: number;
  currency: string;
  accountId: string;
  categoryId: string | null;
}

interface AccountOption {
  id: string;
  name: string;
  currency: string;
  isArchived: boolean;
}

interface CategoryOption {
  id: string;
  name: string;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function firstOfMonthISO() {
  return new Date().toISOString().slice(0, 8) + "01";
}

async function downloadBlob(res: Response, fallbackName: string) {
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const match = disposition.match(/filename="?([^";]+)"?/);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = match?.[1] ?? fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ReportsView() {
  const toast = useToast();
  const [dateFrom, setDateFrom] = useState(firstOfMonthISO());
  const [dateTo, setDateTo] = useState(todayISO());
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [selectedAccounts, setSelectedAccounts] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [baseCurrency, setBaseCurrency] = useState("USD");
  const [rates, setRates] = useState<Rate[]>([]);
  const [preview, setPreview] = useState<{ income: number; expense: number; count: number } | null>(null);
  const [busy, setBusy] = useState<"pdf" | "csv" | null>(null);

  useEffect(() => {
    Promise.all([fetch("/api/accounts"), fetch("/api/categories"), fetch("/api/rates")])
      .then((rs) => Promise.all(rs.map((r) => r.json())))
      .then(([acc, cat, rate]) => {
        setAccounts(acc.data ?? []);
        setCategories(cat.data ?? []);
        setBaseCurrency(rate.baseCurrency ?? "USD");
        setRates(rate.data ?? []);
      })
      .catch(() => toast("Failed to load report options", "error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = (list: string[], set: (v: string[]) => void, id: string) =>
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const buildSummary = useCallback(async () => {
    setPreview(null);
    const params = new URLSearchParams({
      dateFrom,
      dateTo,
      pageSize: "100",
    });
    for (const id of selectedAccounts) params.append("accountId", id);
    if (selectedCategories.length === 1) params.append("categoryId", selectedCategories[0]);

    const res = await fetch(`/api/transactions?${params.toString()}`);
    if (!res.ok) {
      toast("Failed to load preview", "error");
      return;
    }
    const body = await res.json();
    const { data, total } = body;
    if (total > data.length) {
      toast(`Preview covers the most recent ${data.length} of ${total} transactions`, "error");
    }
    let income = 0;
    let expense = 0;
    for (const t of data as TxRow[]) {
      if (selectedAccounts.length > 1 && !selectedAccounts.includes(t.accountId)) continue;
      if (selectedCategories.length > 1 && (!t.categoryId || !selectedCategories.includes(t.categoryId))) continue;
      const v = convertAmount(t.amount, t.currency, baseCurrency, rates);
      if (t.type === "INCOME") income += v;
      else expense += v;
    }
    setPreview({ income, expense, count: data.length });
  }, [dateFrom, dateTo, selectedAccounts, selectedCategories, baseCurrency, rates, toast]);

  useEffect(() => {
    buildSummary();
  }, [buildSummary]);

  const payload = useMemo(
    () => ({ dateFrom, dateTo, accountIds: selectedAccounts, categoryIds: selectedCategories }),
    [dateFrom, dateTo, selectedAccounts, selectedCategories]
  );

  async function generate(kind: "pdf" | "csv") {
    setBusy(kind);
    try {
      const res = await fetch(`/api/reports/${kind}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        toast("Failed to generate report", "error");
        return;
      }
      await downloadBlob(res, `flowfinance-report.${kind}`);
    } finally {
      setBusy(null);
    }
  }

  const net = preview ? preview.income - preview.expense : 0;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Reports</h1>
        <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
          Generate a summary of income and expenses for any date range, in {baseCurrency}.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Report options</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>From</Label>
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </div>
            <div>
              <Label>To</Label>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            </div>
          </div>

          <div>
            <Label>Accounts</Label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {accounts.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => toggle(selectedAccounts, setSelectedAccounts, a.id)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    selectedAccounts.includes(a.id)
                      ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400"
                      : "border-zinc-200 text-zinc-500 hover:border-zinc-300 dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-zinc-600"
                  )}
                >
                  {a.name}
                  {a.isArchived ? " (archived)" : ""}
                </button>
              ))}
              {accounts.length === 0 && <span className="text-xs text-zinc-400">No accounts</span>}
            </div>
          </div>

          <div>
            <Label>Categories</Label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggle(selectedCategories, setSelectedCategories, c.id)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    selectedCategories.includes(c.id)
                      ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400"
                      : "border-zinc-200 text-zinc-500 hover:border-zinc-300 dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-zinc-600"
                  )}
                >
                  {c.name}
                </button>
              ))}
              {categories.length === 0 && <span className="text-xs text-zinc-400">No categories</span>}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <Button onClick={() => generate("pdf")} isLoading={busy === "pdf"}>
              <FileText className="h-4 w-4" /> Download PDF
            </Button>
            <Button variant="outline" onClick={() => generate("csv")} isLoading={busy === "csv"}>
              <FileSpreadsheet className="h-4 w-4" /> Download CSV
            </Button>
          </div>
        </CardContent>
      </Card>

      {preview && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Income</CardTitle>
              <ArrowUpRight className="h-4 w-4 text-emerald-500" />
            </CardHeader>
            <CardContent className="pt-0 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {formatMoney(preview.income, baseCurrency)}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Expenses</CardTitle>
              <ArrowDownRight className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent className="pt-0 text-2xl font-bold text-red-600 dark:text-red-400">
              {formatMoney(preview.expense, baseCurrency)}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Net</CardTitle>
              <Wallet className="h-4 w-4 text-brand-500" />
            </CardHeader>
            <CardContent
              className={cn(
                "pt-0 text-2xl font-bold",
                net >= 0 ? "text-zinc-900 dark:text-zinc-50" : "text-red-600 dark:text-red-400"
              )}
            >
              {formatMoney(net, baseCurrency)}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
