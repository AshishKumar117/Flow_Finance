"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { transactionSchema, type TransactionInput } from "@/lib/validation";
import { useUIStore } from "@/store/ui";
import { useToast } from "@/components/toast";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { CURRENCIES } from "@/lib/constants";

interface Account {
  id: string;
  name: string;
  currency: string;
}
interface Category {
  id: string;
  name: string;
  type: string;
}

const TYPE_OPTIONS = [
  { value: "EXPENSE", label: "Expense" },
  { value: "INCOME", label: "Income" },
  { value: "TRANSFER", label: "Transfer" },
];

export function QuickAddModal() {
  const { quickAddOpen, setQuickAddOpen, bumpRefresh } = useUIStore();
  const toast = useToast();
  const router = useRouter();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TransactionInput>({
    resolver: zodResolver(transactionSchema),
    defaultValues: { type: "EXPENSE", currency: "USD", date: new Date().toISOString().slice(0, 10) },
  });

  const type = watch("type");
  const accountId = watch("accountId");

  useEffect(() => {
    if (!quickAddOpen) return;
    setError(null);
    fetch("/api/accounts")
      .then((r) => r.json())
      .then((d) => {
        setAccounts(d.data ?? []);
        if (d.data?.length && !accountId) {
          const first = d.data[0];
          setValue("accountId", first.id);
          setValue("currency", first.currency);
        }
      });
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => setCategories(d.data ?? []));
  }, [quickAddOpen, accountId, setValue]);

  function onClose() {
    setQuickAddOpen(false);
    reset();
  }

  async function onSubmit(data: TransactionInput) {
    setError(null);
    const res = await fetch("/api/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      setError(body?.error ?? "Failed to add transaction");
      return;
    }
    toast("Transaction added");
    onClose();
    bumpRefresh();
    router.refresh();
  }

  const filteredCategories = categories.filter((c) => c.type === type);

  return (
    <Modal
      open={quickAddOpen}
      onClose={onClose}
      title="Add transaction"
      description="Record an income, expense or transfer."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid grid-cols-3 gap-2">
          {TYPE_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => setValue("type", o.value as TransactionInput["type"])}
              className={cn(
                "rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                type === o.value
                  ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400"
                  : "border-zinc-300 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              )}
            >
              {o.label}
            </button>
          ))}
        </div>

        <div>
          <Label htmlFor="qa-amount">Amount</Label>
          <Input id="qa-amount" inputMode="decimal" placeholder="0.00" {...register("amount")} />
          {errors.amount && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.amount.message}</p>}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Account</Label>
            <Select {...register("accountId")}>
              <option value="">Select account</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
            {errors.accountId && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.accountId.message}</p>}
          </div>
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
        </div>

        <div>
          <Label>Category</Label>
          <Select {...register("categoryId")} disabled={type === "TRANSFER"}>
            <option value="">
              {type === "TRANSFER" ? "Transfers have no category" : "Uncategorized"}
            </option>
            {filteredCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Date</Label>
            <Input type="date" {...register("date")} />
            {errors.date && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.date.message}</p>}
          </div>
          <div>
            <Label>Note</Label>
            <Input placeholder="Optional note" {...register("note")} />
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            Save transaction
          </Button>
        </div>
      </form>
    </Modal>
  );
}
