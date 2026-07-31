"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowLeftRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty";
import { useUIStore } from "@/store/ui";
import { useToast } from "@/components/toast";
import { formatMoney } from "@/lib/money";
import { cn, formatDate } from "@/lib/utils";
import { TransactionFormModal, type TxRow } from "@/components/transactions/transaction-form-modal";
import { CsvImportModal } from "@/components/transactions/csv-import-modal";

interface Filters {
  search: string;
  type: string;
  accountId: string;
  categoryId: string;
  dateFrom: string;
  dateTo: string;
}

const EMPTY_FILTERS: Filters = { search: "", type: "", accountId: "", categoryId: "", dateFrom: "", dateTo: "" };

function TxIcon({ type }: { type: string }) {
  if (type === "INCOME") return <ArrowDownToLine className="h-4 w-4 text-emerald-500" />;
  if (type === "EXPENSE") return <ArrowUpFromLine className="h-4 w-4 text-red-500" />;
  return <ArrowLeftRight className="h-4 w-4 text-blue-500" />;
}

export function TransactionsView() {
  const router = useRouter();
  const toast = useToast();
  const bumpRefresh = useUIStore((s) => s.bumpRefresh);
  const refreshKey = useUIStore((s) => s.refreshKey);

  const [data, setData] = useState<TxRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [sortBy, setSortBy] = useState("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [accounts, setAccounts] = useState<{ id: string; name: string; currency: string }[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string; type: string }[]>([]);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<TxRow | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TxRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pageSize = 25;

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      sortBy,
      sortDir,
    });
    if (filters.search) params.set("search", filters.search);
    if (filters.type) params.set("type", filters.type);
    if (filters.accountId) params.set("accountId", filters.accountId);
    if (filters.categoryId) params.set("categoryId", filters.categoryId);
    if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
    if (filters.dateTo) params.set("dateTo", filters.dateTo);
    const res = await fetch(`/api/transactions?${params.toString()}`);
    const body = await res.json().catch(() => null);
    if (body) {
      setData(body.data ?? []);
      setTotal(body.total ?? 0);
    }
    setLoading(false);
  }, [page, filters, sortBy, sortDir]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  useEffect(() => {
    fetch("/api/accounts")
      .then((r) => r.json())
      .then((d) => setAccounts(d.data ?? []));
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => setCategories(d.data ?? []));
  }, []);

  function onSearchChange(value: string) {
    setFilters((f) => ({ ...f, search: value }));
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setPage(1), 350);
  }

  function onFilterChange(key: keyof Filters, value: string) {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  }

  function toggleSort(key: string) {
    if (sortBy === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortBy(key);
      setSortDir("desc");
    }
  }

  function buildExportUrl() {
    const params = new URLSearchParams();
    if (filters.search) params.set("search", filters.search);
    if (filters.type) params.set("type", filters.type);
    if (filters.accountId) params.set("accountId", filters.accountId);
    if (filters.categoryId) params.set("categoryId", filters.categoryId);
    if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
    if (filters.dateTo) params.set("dateTo", filters.dateTo);
    return `/api/transactions/export?${params.toString()}`;
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await fetch(`/api/transactions/${deleteTarget.id}`, { method: "DELETE" });
    setDeleting(false);
    if (!res.ok) {
      toast("Failed to delete transaction", "error");
      return;
    }
    toast("Transaction deleted");
    setDeleteTarget(null);
    load();
    bumpRefresh();
    router.refresh();
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Transactions</h1>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
            {total} {total === 1 ? "transaction" : "transactions"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => (window.location.href = buildExportUrl())}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
          <Button variant="outline" onClick={() => setShowImport(true)}>
            <Upload className="h-4 w-4" /> Import CSV
          </Button>
          <Button onClick={() => { setEditing(null); setShowForm(true); }}>
            <Plus className="h-4 w-4" /> Add transaction
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-6">
        <div className="relative col-span-2 lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input
            className="pl-9"
            placeholder="Search notes…"
            defaultValue={filters.search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
        <Select value={filters.type} onChange={(e) => onFilterChange("type", e.target.value)}>
          <option value="">All types</option>
          <option value="INCOME">Income</option>
          <option value="EXPENSE">Expense</option>
          <option value="TRANSFER">Transfer</option>
        </Select>
        <Select value={filters.accountId} onChange={(e) => onFilterChange("accountId", e.target.value)}>
          <option value="">All accounts</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </Select>
        <Select value={filters.categoryId} onChange={(e) => onFilterChange("categoryId", e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <div className="col-span-2 grid grid-cols-2 gap-2 md:col-span-2 lg:col-span-1">
          <Input type="date" value={filters.dateFrom} onChange={(e) => onFilterChange("dateFrom", e.target.value)} aria-label="From date" />
          <Input type="date" value={filters.dateTo} onChange={(e) => onFilterChange("dateTo", e.target.value)} aria-label="To date" />
        </div>
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400">
            <tr>
              <th className="px-4 py-3">
                <button className="flex items-center gap-1 hover:text-zinc-800 dark:hover:text-zinc-100" onClick={() => toggleSort("date")}>
                  Date <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Account</th>
              <th className="px-4 py-3">Note</th>
              <th className="px-4 py-3 text-right">
                <button className="ml-auto flex items-center gap-1 hover:text-zinc-800 dark:hover:text-zinc-100" onClick={() => toggleSort("amount")}>
                  Amount <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {data.map((t) => (
              <tr key={t.id} className="transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                <td className="whitespace-nowrap px-4 py-3 text-zinc-600 dark:text-zinc-300">{formatDate(t.date)}</td>
                <td className="px-4 py-3">
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: t.category?.colorHex ?? "#a1a1aa" }}
                    />
                    <span className="text-zinc-800 dark:text-zinc-100">
                      {t.category?.name ?? (t.type === "TRANSFER" ? "Transfer" : "Uncategorized")}
                    </span>
                  </span>
                </td>
                <td className="px-4 py-3 text-zinc-500 dark:text-zinc-400">{t.account.name}</td>
                <td className="max-w-[220px] truncate px-4 py-3 text-zinc-500 dark:text-zinc-400">{t.note ?? "—"}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <span className="flex items-center justify-end gap-1.5 font-semibold">
                    <TxIcon type={t.type} />
                    <span className={t.type === "INCOME" ? "text-emerald-600 dark:text-emerald-400" : "text-zinc-800 dark:text-zinc-100"}>
                      {t.type === "INCOME" ? "+" : t.type === "EXPENSE" ? "−" : ""}
                      {formatMoney(t.amount, t.currency)}
                    </span>
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <div className="flex justify-end gap-1">
                    <button
                      className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                      onClick={() => { setEditing(t); setShowForm(true); }}
                      aria-label="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                      onClick={() => setDeleteTarget(t)}
                      aria-label="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && data.length === 0 && (
          <EmptyState
            title="No transactions found"
            description="Try adjusting your filters, or add your first transaction."
            className="m-4"
          />
        )}
      </div>

      {/* Mobile card list */}
      <div className="space-y-2 md:hidden">
        {loading && <div className="py-10 text-center text-sm text-zinc-400">Loading…</div>}
        {!loading &&
          data.map((t) => (
            <div key={t.id} className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                    {t.category?.name ?? (t.type === "TRANSFER" ? "Transfer" : "Uncategorized")}
                  </p>
                  <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                    {t.account.name}
                    {t.note ? ` · ${t.note}` : ""}
                  </p>
                  <p className="mt-1 text-xs text-zinc-400">{formatDate(t.date)}</p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className={cn("text-sm font-bold", t.type === "INCOME" ? "text-emerald-600 dark:text-emerald-400" : "text-zinc-900 dark:text-zinc-50")}>
                    {t.type === "INCOME" ? "+" : t.type === "EXPENSE" ? "−" : ""}
                    {formatMoney(t.amount, t.currency)}
                  </span>
                  <div className="flex gap-1">
                    <button
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                      onClick={() => { setEditing(t); setShowForm(true); }}
                      aria-label="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"
                      onClick={() => setDeleteTarget(t)}
                      aria-label="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        {!loading && data.length === 0 && (
          <EmptyState
            title="No transactions found"
            description="Try adjusting your filters, or add your first transaction."
          />
        )}
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-sm">
        <p className="text-xs text-zinc-400">
          Page {page} of {totalPages} · {total} results
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            <ChevronLeft className="h-4 w-4" /> Prev
          </Button>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            Next <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Modals */}
      <TransactionFormModal
        open={showForm}
        onClose={() => setShowForm(false)}
        onSaved={() => {
          setShowForm(false);
          load();
          bumpRefresh();
          router.refresh();
        }}
        transaction={editing}
        accounts={accounts}
        categories={categories}
      />
      <CsvImportModal
        open={showImport}
        onClose={() => setShowImport(false)}
        onImported={() => {
          load();
          bumpRefresh();
          router.refresh();
        }}
        accounts={accounts}
      />
      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete transaction"
        description="This permanently removes the transaction. This cannot be undone."
      >
        <div className="rounded-lg bg-zinc-50 px-4 py-3 text-sm dark:bg-zinc-800/60">
          {deleteTarget && (
            <p>
              {deleteTarget.category?.name ?? "Transaction"} ·{" "}
              {deleteTarget.type === "INCOME" ? "+" : "−"}
              {formatMoney(deleteTarget.amount, deleteTarget.currency)} · {formatDate(deleteTarget.date)}
            </p>
          )}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={confirmDelete} isLoading={deleting}>
            Delete
          </Button>
        </div>
      </Modal>
    </div>
  );
}
