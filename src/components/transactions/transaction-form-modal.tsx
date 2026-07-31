"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { transactionSchema, type TransactionInput } from "@/lib/validation";
import { useToast } from "@/components/toast";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { CURRENCIES } from "@/lib/constants";

export interface TxRow {
  id: string;
  type: string;
  amount: number;
  currency: string;
  date: string | Date;
  note: string | null;
  account: { id: string; name: string; type: string; currency: string };
  category: { id: string; name: string; type: string; colorHex: string | null } | null;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  transaction?: TxRow | null;
  accounts: { id: string; name: string; currency: string }[];
  categories: { id: string; name: string; type: string }[];
}

const TYPE_OPTIONS = [
  { value: "EXPENSE", label: "Expense" },
  { value: "INCOME", label: "Income" },
  { value: "TRANSFER", label: "Transfer" },
];

function toInput(tx: TxRow): TransactionInput {
  return {
    type: tx.type as TransactionInput["type"],
    accountId: tx.account.id,
    categoryId: tx.category?.id ?? null,
    amount: (tx.amount / 100).toFixed(2),
    currency: tx.currency,
    date: new Date(tx.date).toISOString().slice(0, 10),
    note: tx.note ?? "",
  };
}

export function TransactionFormModal({ open, onClose, onSaved, transaction, accounts, categories }: Props) {
  const toast = useToast();
  const isEdit = !!transaction;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TransactionInput>({
    resolver: zodResolver(transactionSchema),
    defaultValues: transaction ? toInput(transaction) : { type: "EXPENSE", currency: "USD", date: new Date().toISOString().slice(0, 10) },
  });

  useEffect(() => {
    if (open && transaction) reset(toInput(transaction));
    if (open && !transaction)
      reset({ type: "EXPENSE", currency: "USD", date: new Date().toISOString().slice(0, 10) });
  }, [open, transaction, reset]);

  const type = watch("type");
  const accountId = watch("accountId");

  async function onSubmit(data: TransactionInput) {
    const res = await fetch(isEdit ? `/api/transactions/${transaction!.id}` : "/api/transactions", {
      method: isEdit ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      toast(body?.error ?? "Failed to save transaction", "error");
      return;
    }
    toast(isEdit ? "Transaction updated" : "Transaction added");
    onSaved();
  }

  const filteredCategories = categories.filter((c) => c.type === type);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit transaction" : "Add transaction"}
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
          <Label htmlFor="tx-amount">Amount</Label>
          <Input id="tx-amount" inputMode="decimal" placeholder="0.00" {...register("amount")} />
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
            <option value="">{type === "TRANSFER" ? "Transfers have no category" : "Uncategorized"}</option>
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

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {isEdit ? "Save changes" : "Add transaction"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
