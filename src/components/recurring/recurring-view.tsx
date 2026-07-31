"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Pencil, Trash2, Play, RefreshCcw, CalendarClock } from "lucide-react";
import { recurringSchema, type RecurringInput } from "@/lib/validation";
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
import { cn, formatDate } from "@/lib/utils";
import { FREQUENCIES } from "@/lib/constants";

interface RecurringRow {
  id: string;
  name: string;
  type: string;
  amount: number;
  currency: string;
  frequency: string;
  interval: number;
  nextRunDate: Date | string;
  isActive: boolean;
  reviewBeforePosting: boolean;
  note: string | null;
  account: { id: string; name: string; currency: string };
  category: { id: string; name: string } | null;
}

export function RecurringView() {
  const router = useRouter();
  const toast = useToast();
  const bumpRefresh = useUIStore((s) => s.bumpRefresh);

  const [data, setData] = useState<RecurringRow[]>([]);
  const [accounts, setAccounts] = useState<{ id: string; name: string; currency: string }[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string; type: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [postingId, setPostingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<RecurringRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RecurringRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/recurring");
    const body = await res.json().catch(() => null);
    if (body) setData(body.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    fetch("/api/accounts")
      .then((r) => r.json())
      .then((d) => setAccounts(d.data ?? []));
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => setCategories(d.data ?? []));
  }, [load]);

  async function patch(id: string, payload: Record<string, unknown>, msg: string) {
    const res = await fetch(`/api/recurring/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      toast("Failed to update", "error");
      return;
    }
    toast(msg);
    load();
  }

  async function postNow(r: RecurringRow) {
    setPostingId(r.id);
    const res = await fetch(`/api/recurring/${r.id}`, { method: "POST" });
    setPostingId(null);
    if (!res.ok) {
      toast("Failed to post", "error");
      return;
    }
    toast(`Posted "${r.name}"`);
    load();
    bumpRefresh();
    router.refresh();
  }

  async function runNow() {
    setRunning(true);
    const res = await fetch("/api/recurring/run", { method: "POST" });
    const body = await res.json().catch(() => null);
    setRunning(false);
    if (!res.ok) {
      toast("Failed to run", "error");
      return;
    }
    if (body.generated > 0 || body.skippedForReview > 0) {
      toast(`Generated ${body.generated} transaction${body.generated === 1 ? "" : "s"}${body.skippedForReview ? `, ${body.skippedForReview} held for review` : ""}`);
    } else {
      toast("Nothing due right now");
    }
    load();
    bumpRefresh();
    router.refresh();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const res = await fetch(`/api/recurring/${deleteTarget.id}`, { method: "DELETE" });
    if (!res.ok) {
      toast("Failed to delete", "error");
      return;
    }
    toast("Recurring rule deleted");
    setDeleteTarget(null);
    load();
  }

  const freqLabel = (f: string, i: number) => (i === 1 ? f.charAt(0) + f.slice(1).toLowerCase() : `Every ${i} ${f.toLowerCase()}s`);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Recurring transactions</h1>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
            Salary, rent and subscriptions — FlowFinance generates them for you on schedule.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={runNow} isLoading={running}>
            <RefreshCcw className="h-4 w-4" /> Run due now
          </Button>
          <Button onClick={() => { setEditing(null); setShowForm(true); }}>
            <Plus className="h-4 w-4" /> New rule
          </Button>
        </div>
      </div>

      <p className="flex items-center gap-1.5 text-xs text-zinc-400">
        <CalendarClock className="h-3.5 w-3.5" /> In production this runs nightly via a Vercel Cron job hitting{" "}
        <code className="rounded bg-zinc-100 px-1 py-0.5 dark:bg-zinc-800">/api/recurring/run</code>.
      </p>

      {loading ? (
        <div className="py-10 text-center text-sm text-zinc-400">Loading…</div>
      ) : data.length === 0 ? (
        <EmptyState
          title="No recurring rules"
          description="Add your salary or a subscription to have transactions generated automatically."
          action={
            <Button onClick={() => { setEditing(null); setShowForm(true); }}>
              <Plus className="h-4 w-4" /> Add rule
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {data.map((r) => (
            <Card key={r.id} className={cn(!r.isActive && "opacity-60")}>
              <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                      r.type === "INCOME"
                        ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400"
                        : "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400"
                    )}
                  >
                    <CalendarClock className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                      {r.name}{" "}
                      <span
                        className={cn(
                          "font-semibold",
                          r.type === "INCOME" ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
                        )}
                      >
                        {r.type === "INCOME" ? "+" : "−"}
                        {formatMoney(r.amount, r.currency)}
                      </span>
                    </p>
                    <p className="truncate text-xs text-zinc-400">
                      {freqLabel(r.frequency, r.interval)} · {r.account.name}
                      {r.category ? ` · ${r.category.name}` : ""}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-400">Next: {formatDate(r.nextRunDate)}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {r.reviewBeforePosting && <Badge variant="warning">Review first</Badge>}
                  <label className="flex cursor-pointer items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                    <input
                      type="checkbox"
                      checked={r.reviewBeforePosting}
                      onChange={(e) => patch(r.id, { reviewBeforePosting: e.target.checked }, "Review setting updated")}
                      className="h-3.5 w-3.5 rounded accent-brand-600"
                    />
                    Review before posting
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                    <input
                      type="checkbox"
                      checked={r.isActive}
                      onChange={(e) => patch(r.id, { isActive: e.target.checked }, r.isActive ? "Rule paused" : "Rule resumed")}
                      className="h-3.5 w-3.5 rounded accent-brand-600"
                    />
                    Active
                  </label>
                  <Button size="sm" variant="outline" onClick={() => postNow(r)} isLoading={postingId === r.id}>
                    <Play className="h-3.5 w-3.5" /> Post now
                  </Button>
                  <button
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                    onClick={() => { setEditing(r); setShowForm(true); }}
                    aria-label="Edit"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                    onClick={() => setDeleteTarget(r)}
                    aria-label="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <RecurringFormModal
        open={showForm}
        onClose={() => setShowForm(false)}
        onSaved={() => {
          setShowForm(false);
          load();
          bumpRefresh();
          router.refresh();
        }}
        recurring={editing}
        accounts={accounts}
        categories={categories}
      />

      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete recurring rule"
        description="The rule is removed. Already-generated transactions stay."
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

function RecurringFormModal({
  open,
  onClose,
  onSaved,
  recurring,
  accounts,
  categories,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  recurring: RecurringRow | null;
  accounts: { id: string; name: string; currency: string }[];
  categories: { id: string; name: string; type: string }[];
}) {
  const toast = useToast();
  const isEdit = !!recurring;
  const { register, handleSubmit, watch, setValue, reset, formState: { errors, isSubmitting } } = useForm<RecurringInput>({
    resolver: zodResolver(recurringSchema),
    defaultValues: {
      name: "",
      type: "EXPENSE",
      accountId: "",
      categoryId: "",
      amount: "",
      frequency: "MONTHLY",
      interval: 1,
      startDate: new Date().toISOString().slice(0, 10),
      reviewBeforePosting: false,
      note: "",
    },
  });

  useEffect(() => {
    if (open) {
      reset(
        recurring
          ? {
              name: recurring.name,
              type: recurring.type as RecurringInput["type"],
              accountId: recurring.account.id,
              categoryId: recurring.category?.id ?? "",
              amount: (recurring.amount / 100).toFixed(2),
              frequency: recurring.frequency as RecurringInput["frequency"],
              interval: recurring.interval,
              startDate: new Date().toISOString().slice(0, 10),
              reviewBeforePosting: recurring.reviewBeforePosting,
              note: recurring.note ?? "",
            }
          : {
              name: "",
              type: "EXPENSE",
              accountId: "",
              categoryId: "",
              amount: "",
              frequency: "MONTHLY",
              interval: 1,
              startDate: new Date().toISOString().slice(0, 10),
              reviewBeforePosting: false,
              note: "",
            }
      );
    }
  }, [open, recurring, reset]);

  const type = watch("type");

  async function onSubmit(data: RecurringInput) {
    const res = await fetch(isEdit ? `/api/recurring/${recurring!.id}` : "/api/recurring", {
      method: isEdit ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, categoryId: data.categoryId || null }),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      toast(body?.error ?? "Failed to save rule", "error");
      return;
    }
    toast(isEdit ? "Rule updated" : "Rule created");
    onSaved();
  }

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? "Edit recurring rule" : "New recurring rule"}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <Label>Name</Label>
          <Input placeholder="e.g. Netflix" {...register("name")} />
          {errors.name && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.name.message}</p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Type</Label>
            <Select {...register("type")}>
              <option value="EXPENSE">Expense</option>
              <option value="INCOME">Income</option>
            </Select>
          </div>
          <div>
            <Label>Amount</Label>
            <Input inputMode="decimal" placeholder="0.00" {...register("amount")} />
            {errors.amount && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.amount.message}</p>}
          </div>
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
            <Label>Category</Label>
            <Select {...register("categoryId")}>
              <option value="">Uncategorized</option>
              {categories
                .filter((c) => c.type === type)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </Select>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <Label>Frequency</Label>
            <Select {...register("frequency")}>
              {FREQUENCIES.map((f) => (
                <option key={f} value={f}>
                  {f[0] + f.slice(1).toLowerCase()}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Every</Label>
            <Input type="number" min={1} max={365} {...register("interval")} />
          </div>
          <div>
            <Label>Start date</Label>
            <Input type="date" {...register("startDate")} />
            {errors.startDate && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.startDate.message}</p>}
          </div>
        </div>
        <div>
          <Label>Note</Label>
          <Input placeholder="Optional note shown on generated transactions" {...register("note")} />
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
          <input
            type="checkbox"
            {...register("reviewBeforePosting")}
            onChange={(e) => setValue("reviewBeforePosting", e.target.checked)}
            className="h-4 w-4 rounded accent-brand-600"
          />
          Hold for review before posting automatically
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {isEdit ? "Save changes" : "Create rule"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
