"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Pencil, Archive, ArchiveRestore, Trash2, ChevronDown } from "lucide-react";
import { accountSchema, type AccountInput } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty";
import { useToast } from "@/components/toast";
import { useUIStore } from "@/store/ui";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { CatIcon } from "@/components/icon";
import { ACCOUNT_TYPES, ACCOUNT_TYPE_META, CURRENCIES } from "@/lib/constants";
import { TransactionsViewMini } from "@/components/transactions/mini-view";

interface AccountRow {
  id: string;
  name: string;
  type: string;
  currency: string;
  openingBalance: number;
  isArchived: boolean;
  balance: number;
  _count: { transactions: number };
}

export function AccountsView() {
  const router = useRouter();
  const toast = useToast();
  const bumpRefresh = useUIStore((s) => s.bumpRefresh);

  const [data, setData] = useState<AccountRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<AccountRow | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AccountRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/accounts?includeArchived=true");
    const body = await res.json().catch(() => null);
    if (body) setData(body.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleArchive(a: AccountRow) {
    const res = await fetch(`/api/accounts/${a.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isArchived: !a.isArchived }),
    });
    if (!res.ok) {
      toast("Failed to update account", "error");
      return;
    }
    toast(a.isArchived ? "Account restored" : "Account archived");
    load();
    bumpRefresh();
    router.refresh();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const res = await fetch(`/api/accounts/${deleteTarget.id}`, { method: "DELETE" });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      toast(body?.error ?? "Failed to delete account", "error");
      return;
    }
    toast("Account deleted");
    setDeleteTarget(null);
    load();
    bumpRefresh();
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Accounts</h1>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
            Manage your accounts, wallets and cards. Balances update from your transactions.
          </p>
        </div>
        <Button onClick={() => { setEditing(null); setShowForm(true); }}>
          <Plus className="h-4 w-4" /> Add account
        </Button>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-zinc-400">Loading…</div>
      ) : data.length === 0 ? (
        <EmptyState title="No accounts yet" description="Create your first account to start tracking money." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((a) => (
            <Card key={a.id} className={cn(a.isArchived && "opacity-60")}>
              <div className="p-5">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
                      <CatIcon name={ACCOUNT_TYPE_META[a.type as keyof typeof ACCOUNT_TYPE_META]?.icon} className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">{a.name}</p>
                      <p className="text-xs text-zinc-400">
                        {ACCOUNT_TYPE_META[a.type as keyof typeof ACCOUNT_TYPE_META]?.label} · {a.currency}
                      </p>
                    </div>
                  </div>
                  <Badge variant={a.isArchived ? "default" : "success"}>{a.isArchived ? "Archived" : "Active"}</Badge>
                </div>
                <p className="mt-4 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                  {formatMoney(a.balance, a.currency)}
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">{a._count.transactions} transactions</p>

                <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3 dark:border-zinc-800">
                  <button
                    className="flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100"
                    onClick={() => setExpanded(expanded === a.id ? null : a.id)}
                  >
                    {expanded === a.id ? "Hide" : "View"} history
                    <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", expanded === a.id && "rotate-180")} />
                  </button>
                  <div className="flex gap-1">
                    <button
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                      onClick={() => { setEditing(a); setShowForm(true); }}
                      aria-label="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                      onClick={() => toggleArchive(a)}
                      aria-label={a.isArchived ? "Restore" : "Archive"}
                    >
                      {a.isArchived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                    </button>
                    <button
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                      onClick={() => setDeleteTarget(a)}
                      aria-label="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {expanded === a.id && (
                  <div className="mt-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                    <TransactionsViewMini accountId={a.id} />
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <AccountFormModal
        open={showForm}
        onClose={() => setShowForm(false)}
        onSaved={() => {
          setShowForm(false);
          load();
          bumpRefresh();
          router.refresh();
        }}
        account={editing}
      />

      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete account"
        description="This account can only be deleted if it has no transactions. Otherwise archive it to keep your history."
      >
        {deleteTarget && (
          <div className="rounded-lg bg-zinc-50 px-4 py-3 text-sm dark:bg-zinc-800/60">
            <p className="font-medium text-zinc-800 dark:text-zinc-100">{deleteTarget.name}</p>
            <p className="text-xs text-zinc-500">{deleteTarget._count.transactions} transactions</p>
          </div>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={confirmDelete}>
            Delete account
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function AccountFormModal({
  open,
  onClose,
  onSaved,
  account,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  account: AccountRow | null;
}) {
  const toast = useToast();
  const isEdit = !!account;
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AccountInput>({
    resolver: zodResolver(accountSchema),
    defaultValues: account
      ? { name: account.name, type: account.type as AccountInput["type"], currency: account.currency, openingBalance: (account.openingBalance / 100).toFixed(2) }
      : { name: "", type: "BANK", currency: "USD", openingBalance: "0" },
  });

  useEffect(() => {
    if (open) {
      reset(
        account
          ? { name: account.name, type: account.type as AccountInput["type"], currency: account.currency, openingBalance: (account.openingBalance / 100).toFixed(2) }
          : { name: "", type: "BANK", currency: "USD", openingBalance: "0" }
      );
    }
  }, [open, account, reset]);

  async function onSubmit(data: AccountInput) {
    const res = await fetch(isEdit ? `/api/accounts/${account!.id}` : "/api/accounts", {
      method: isEdit ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      toast(body?.error ?? "Failed to save account", "error");
      return;
    }
    toast(isEdit ? "Account updated" : "Account created");
    onSaved();
  }

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? "Edit account" : "Add account"}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <Label>Account name</Label>
          <Input placeholder="e.g. Main Checking" {...register("name")} />
          {errors.name && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.name.message}</p>}
        </div>
        <div>
          <Label>Type</Label>
          <Select {...register("type")}>
            {ACCOUNT_TYPES.map((t) => (
              <option key={t} value={t}>
                {ACCOUNT_TYPE_META[t].label}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Currency</Label>
            <Select {...register("currency")}>
              {Object.entries(CURRENCIES).map(([code, meta]) => (
                <option key={code} value={code}>
                  {code} — {meta.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Opening balance</Label>
            <Input inputMode="decimal" placeholder="0.00" {...register("openingBalance")} />
            {errors.openingBalance && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.openingBalance.message}</p>
            )}
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {isEdit ? "Save changes" : "Create account"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
