"use client";

import { useEffect, useState } from "react";
import { formatMoney } from "@/lib/money";
import { cn, formatDate } from "@/lib/utils";

interface MiniTx {
  id: string;
  type: string;
  amount: number;
  currency: string;
  date: string | Date;
  note: string | null;
  category: { name: string; colorHex: string | null } | null;
}

export function TransactionsViewMini({ accountId, limit = 5 }: { accountId: string; limit?: number }) {
  const [data, setData] = useState<MiniTx[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/transactions?accountId=${accountId}&pageSize=${limit}`)
      .then((r) => r.json())
      .then((d) => setData(d.data ?? []))
      .finally(() => setLoading(false));
  }, [accountId, limit]);

  if (loading) return <p className="py-3 text-center text-xs text-zinc-400">Loading…</p>;
  if (data.length === 0) return <p className="py-3 text-center text-xs text-zinc-400">No transactions.</p>;

  return (
    <ul className="space-y-2">
      {data.map((t) => (
        <li key={t.id} className="flex items-center justify-between gap-2 text-sm">
          <span className="min-w-0 flex-1 truncate">
            <span className="text-zinc-700 dark:text-zinc-200">{t.category?.name ?? "Uncategorized"}</span>
            {t.note && <span className="text-zinc-400"> · {t.note}</span>}
            <span className="block text-[11px] text-zinc-400">{formatDate(t.date, { year: undefined })}</span>
          </span>
          <span
            className={cn(
              "shrink-0 font-medium",
              t.type === "INCOME" ? "text-emerald-600 dark:text-emerald-400" : "text-zinc-800 dark:text-zinc-100"
            )}
          >
            {t.type === "INCOME" ? "+" : t.type === "EXPENSE" ? "−" : ""}
            {formatMoney(t.amount, t.currency)}
          </span>
        </li>
      ))}
    </ul>
  );
}
