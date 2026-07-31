"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { budgetSchema, type BudgetInput } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { BUDGET_PERIODS } from "@/lib/constants";

interface BudgetRow {
  id: string;
  categoryId: string;
  category: { name: string; colorHex: string | null };
  amount: number;
  spent: number;
  percentage: number;
  period: string;
  status: string;
}

export function BudgetsView() {
  const router = useRouter();
  const toast = useToast();
  const bumpRefresh = useUIStore((s) => s.bumpRefresh);

  const [data, setData] = useState<BudgetRow[]>([]);
  const [baseCurrency, setBaseCurrency] = useState("USD");
  const [categories, setCategories] = useState<{ id: string; name: string; type: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<BudgetRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BudgetRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/budgets");
    const body = await res.json().catch(() => null);
    if (body) {
      setData(body.data ?? []);
      setBaseCurrency(body.baseCurrency ?? "USD");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => setCategories((d.data ?? []).filter((c: { type: string }) => c.type === "EXPENSE")));
  }, [load]);

  async function confirmDelete() {
    if (!deleteTarget) return;
    const res = await fetch(`/api/budgets/${deleteTarget.id}`, { method: "DELETE" });
    if (!res.ok) {
      toast("Failed to delete budget", "error");
      return;
    }
    toast("Budget deleted");
    setDeleteTarget(null);
    load();
    bumpRefresh();
    router.refresh();
  }

  const periodLabel = (p: string) => (p === "MONTHLY" ? "month" : p === "WEEKLY" ? "week" : "year");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Budgets</h1>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
            Set limits per category and track how you&apos;re doing. Consolidated in {baseCurrency}.
          </p>
        </div>
        <Button onClick={() => { setEditing(null); setShowForm(true); }}>
          <Plus className="h-4 w-4" /> Add budget
        </Button>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-zinc-400">Loading…</div>
      ) : data.length === 0 ? (
        <EmptyState
          title="No budgets yet"
          description="Create a budget for a category to start tracking your limits."
          action={
            <Button onClick={() => { setEditing(null); setShowForm(true); }}>
              <Plus className="h-4 w-4" /> Create budget
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map((b) => {
            const status = b.status;
            return (
              <Card key={b.id}>
                <CardHeader className="flex-row items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: b.category.colorHex ?? "#a1a1aa" }} />
                    <CardTitle>{b.category.name}</CardTitle>
                  </div>
                  <Badge
                    variant={status === "over" ? "danger" : status === "warning" ? "warning" : "success"}
                  >
                    {status === "over" ? "Over budget" : status === "warning" ? "Near limit" : "On track"}
                  </Badge>
                </CardHeader>
                <CardContent>
                  <div className="mb-2 flex items-baseline justify-between">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                      {formatMoney(Math.round(b.spent), baseCurrency)}
                      <span className="text-xs font-normal text-zinc-400"> of {formatMoney(b.amount, baseCurrency)}</span>
                    </p>
                    <span className="text-xs text-zinc-400">
                      {b.percentage}% of this {periodLabel(b.period)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        status === "over" ? "bg-red-500" : status === "warning" ? "bg-amber-500" : "bg-emerald-500"
                      )}
                      style={{ width: `${Math.min(100, b.percentage)}%` }}
                    />
                  </div>
                  <div className="mt-3 flex justify-end gap-1 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                    <button
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                      onClick={() => { setEditing(b); setShowForm(true); }}
                      aria-label="Edit budget"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                      onClick={() => setDeleteTarget(b)}
                      aria-label="Delete budget"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <BudgetFormModal
        open={showForm}
        onClose={() => setShowForm(false)}
        onSaved={() => {
          setShowForm(false);
          load();
          bumpRefresh();
          router.refresh();
        }}
        budget={editing}
        categories={categories}
      />

      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete budget"
        description="This removes the budget rule. Transactions are not affected."
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={confirmDelete}>
            Delete
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function BudgetFormModal({
  open,
  onClose,
  onSaved,
  budget,
  categories,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  budget: BudgetRow | null;
  categories: { id: string; name: string; type: string }[];
}) {
  const toast = useToast();
  const isEdit = !!budget;
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<BudgetInput>({
    resolver: zodResolver(budgetSchema),
    defaultValues: budget
      ? { categoryId: budget.categoryId, amount: (budget.amount / 100).toFixed(2), period: budget.period as BudgetInput["period"] }
      : { categoryId: "", amount: "", period: "MONTHLY" },
  });

  useEffect(() => {
    if (open) {
      reset(
        budget
          ? { categoryId: budget.categoryId, amount: (budget.amount / 100).toFixed(2), period: budget.period as BudgetInput["period"] }
          : { categoryId: "", amount: "", period: "MONTHLY" }
      );
    }
  }, [open, budget, reset]);

  async function onSubmit(data: BudgetInput) {
    const res = await fetch(isEdit ? `/api/budgets/${budget!.id}` : "/api/budgets", {
      method: isEdit ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      toast(body?.error ?? "Failed to save budget", "error");
      return;
    }
    toast(isEdit ? "Budget updated" : "Budget created");
    onSaved();
  }

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? "Edit budget" : "Add budget"}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <Label>Category</Label>
          <Select {...register("categoryId")}>
            <option value="">Select an expense category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          {errors.categoryId && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.categoryId.message}</p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Limit amount</Label>
            <Input inputMode="decimal" placeholder="0.00" {...register("amount")} />
            {errors.amount && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.amount.message}</p>}
          </div>
          <div>
            <Label>Period</Label>
            <Select {...register("period")}>
              {BUDGET_PERIODS.map((p) => (
                <option key={p} value={p}>
                  {p[0] + p.slice(1).toLowerCase()}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {isEdit ? "Save changes" : "Create budget"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
