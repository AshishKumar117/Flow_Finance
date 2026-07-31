"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Pencil, Trash2, PiggyBank, Target, Plane, Home, Car, Gem, GraduationCap, Star, CalendarDays } from "lucide-react";
import { goalSchema, contributionSchema, type GoalInput, type ContributionInput } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty";
import { useToast } from "@/components/toast";
import { useUIStore } from "@/store/ui";
import { formatMoney } from "@/lib/money";
import { cn, formatDate } from "@/lib/utils";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  target: Target,
  piggy: PiggyBank,
  plane: Plane,
  home: Home,
  car: Car,
  gem: Gem,
  graduation: GraduationCap,
  star: Star,
};

interface ContributionRow {
  id: string;
  amount: number;
  date: string | Date;
  note: string | null;
}

interface GoalRow {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string | Date | null;
  icon: string | null;
  contributions: ContributionRow[];
}

export function GoalsView() {
  const router = useRouter();
  const toast = useToast();
  const bumpRefresh = useUIStore((s) => s.bumpRefresh);

  const [data, setData] = useState<GoalRow[]>([]);
  const [baseCurrency, setBaseCurrency] = useState("USD");
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<GoalRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GoalRow | null>(null);
  const [contributing, setContributing] = useState<GoalRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [goalsRes, ratesRes] = await Promise.all([fetch("/api/goals"), fetch("/api/rates")]);
    const goals = await goalsRes.json().catch(() => null);
    const rates = await ratesRes.json().catch(() => null);
    if (goals) setData(goals.data ?? []);
    if (rates) setBaseCurrency(rates.baseCurrency ?? "USD");
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function confirmDelete() {
    if (!deleteTarget) return;
    const res = await fetch(`/api/goals/${deleteTarget.id}`, { method: "DELETE" });
    if (!res.ok) {
      toast("Failed to delete goal", "error");
      return;
    }
    toast("Goal deleted");
    setDeleteTarget(null);
    load();
    bumpRefresh();
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Goals</h1>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
            Save toward the things that matter. Track progress and log contributions.
          </p>
        </div>
        <Button onClick={() => { setEditing(null); setShowForm(true); }}>
          <Plus className="h-4 w-4" /> New goal
        </Button>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-zinc-400">Loading…</div>
      ) : data.length === 0 ? (
        <EmptyState
          title="No goals yet"
          description="Create a savings goal and start tracking your progress toward it."
          action={
            <Button onClick={() => { setEditing(null); setShowForm(true); }}>
              <Plus className="h-4 w-4" /> Create goal
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map((g) => {
            const pct = g.targetAmount > 0 ? Math.min(100, (g.currentAmount / g.targetAmount) * 100) : 0;
            const projection = useProjection(g);
            const Icon = ICONS[g.icon ?? "target"] ?? Star;
            return (
              <Card key={g.id}>
                <CardHeader className="flex-row items-start justify-between">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <CardTitle>{g.name}</CardTitle>
                      <p className="text-xs text-zinc-400">
                        {g.targetDate ? `Target ${formatDate(g.targetDate)}` : "No target date"}
                      </p>
                    </div>
                  </div>
                  {pct >= 100 && <Badge variant="success">Achieved</Badge>}
                </CardHeader>
                <CardContent>
                  <div className="mb-2 flex items-baseline justify-between">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                      {formatMoney(g.currentAmount, baseCurrency)}
                      <span className="text-xs font-normal text-zinc-400"> of {formatMoney(g.targetAmount, baseCurrency)}</span>
                    </p>
                    <span className="text-xs text-zinc-400">{pct.toFixed(0)}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div
                      className={cn("h-full rounded-full bg-brand-600 transition-all", pct >= 100 && "bg-emerald-500")}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {projection
                        ? projection.done
                          ? "Complete!"
                          : `On pace to finish ${projection.eta}`
                        : "Add contributions to see a projection"}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                    <Button size="sm" onClick={() => setContributing(g)}>
                      <PiggyBank className="h-3.5 w-3.5" /> Contribute
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => { setEditing(g); setShowForm(true); }}>
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(g)}>
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </Button>
                  </div>

                  {g.contributions.length > 0 && (
                    <ul className="mt-3 space-y-1 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                      {g.contributions.slice(0, 3).map((c) => (
                        <li key={c.id} className="flex items-center justify-between text-xs">
                          <span className="text-zinc-500 dark:text-zinc-400">
                            {formatDate(c.date)}
                            {c.note ? ` · ${c.note}` : ""}
                          </span>
                          <span className="font-medium text-emerald-600 dark:text-emerald-400">
                            +{formatMoney(c.amount, baseCurrency)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <GoalFormModal
        open={showForm}
        onClose={() => setShowForm(false)}
        onSaved={() => { setShowForm(false); load(); }}
        goal={editing}
      />

      <ContributionModal goal={contributing} onClose={() => setContributing(null)} onSaved={() => { setContributing(null); load(); bumpRefresh(); router.refresh(); }} />

      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete goal"
        description="This permanently removes the goal and all of its contributions."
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

function useProjection(g: GoalRow): { eta: string; done: boolean } | null {
  return useMemo(() => {
    const remaining = g.targetAmount - g.currentAmount;
    if (remaining <= 0) return { eta: "", done: true };
    const now = Date.now();
    const sorted = [...g.contributions].sort((a, b) => +new Date(a.date) - +new Date(b.date));
    if (sorted.length === 0) return null;
    const cutoff = now - 90 * 24 * 60 * 60 * 1000;
    const recent = sorted.filter((c) => +new Date(c.date) >= cutoff);
    const window = recent.length > 0 ? recent : sorted;
    const first = +new Date(window[0].date);
    const sum = window.reduce((acc, c) => acc + c.amount, 0);
    const days = Math.max(1, (now - first) / (24 * 60 * 60 * 1000));
    const perDay = sum / days;
    if (perDay <= 0) return null;
    const daysLeft = Math.ceil(remaining / perDay);
    if (daysLeft > 3650) return null;
    const d = new Date(now + daysLeft * 24 * 60 * 60 * 1000);
    return { eta: formatDate(d), done: false };
  }, [g]);
}

const GOAL_ICONS = [
  { value: "target", label: "Target" },
  { value: "piggy", label: "Piggy bank" },
  { value: "plane", label: "Travel" },
  { value: "home", label: "Home" },
  { value: "car", label: "Car" },
  { value: "gem", label: "Luxury" },
  { value: "graduation", label: "Education" },
  { value: "star", label: "Other" },
];

function GoalFormModal({
  open,
  onClose,
  onSaved,
  goal,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  goal: GoalRow | null;
}) {
  const toast = useToast();
  const isEdit = !!goal;
  const { register, handleSubmit, watch, setValue, reset, formState: { errors, isSubmitting } } = useForm<GoalInput>({
    resolver: zodResolver(goalSchema),
    defaultValues: { name: "", targetAmount: "", targetDate: "", icon: "target" },
  });

  useEffect(() => {
    if (open) {
      reset(
        goal
          ? {
              name: goal.name,
              targetAmount: (goal.targetAmount / 100).toFixed(2),
              targetDate: goal.targetDate ? String(goal.targetDate).slice(0, 10) : "",
              icon: goal.icon ?? "target",
            }
          : { name: "", targetAmount: "", targetDate: "", icon: "target" }
      );
    }
  }, [open, goal, reset]);

  const icon = watch("icon");

  async function onSubmit(data: GoalInput) {
    const res = await fetch(isEdit ? `/api/goals/${goal!.id}` : "/api/goals", {
      method: isEdit ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      toast(body?.error ?? "Failed to save goal", "error");
      return;
    }
    toast(isEdit ? "Goal updated" : "Goal created");
    onSaved();
  }

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? "Edit goal" : "New goal"}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <Label>Name</Label>
          <Input placeholder="e.g. Emergency fund" {...register("name")} />
          {errors.name && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.name.message}</p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Target amount</Label>
            <Input inputMode="decimal" placeholder="0.00" {...register("targetAmount")} />
            {errors.targetAmount && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.targetAmount.message}</p>}
          </div>
          <div>
            <Label>Target date</Label>
            <Input type="date" {...register("targetDate")} />
          </div>
        </div>
        <div>
          <Label>Icon</Label>
          <div className="flex flex-wrap gap-2 pt-1">
            {GOAL_ICONS.map((opt) => {
              const Icon = ICONS[opt.value] ?? Star;
              return (
                <button
                  type="button"
                  key={opt.value}
                  onClick={() => setValue("icon", opt.value)}
                  title={opt.label}
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-lg border",
                    icon === opt.value
                      ? "border-brand-600 bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"
                      : "border-zinc-200 text-zinc-400 hover:border-zinc-300 dark:border-zinc-700 dark:hover:border-zinc-600"
                  )}
                >
                  <Icon className="h-5 w-5" />
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {isEdit ? "Save changes" : "Create goal"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ContributionModal({
  goal,
  onClose,
  onSaved,
}: {
  goal: GoalRow | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<ContributionInput>({
    resolver: zodResolver(contributionSchema),
    defaultValues: { amount: "", date: new Date().toISOString().slice(0, 10), note: "" },
  });

  useEffect(() => {
    if (goal) reset({ amount: "", date: new Date().toISOString().slice(0, 10), note: "" });
  }, [goal, reset]);

  async function onSubmit(data: ContributionInput) {
    if (!goal) return;
    const res = await fetch(`/api/goals/${goal.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      toast(body?.error ?? "Failed to record contribution", "error");
      return;
    }
    toast("Contribution recorded");
    onSaved();
  }

  return (
    <Modal open={!!goal} onClose={onClose} title={goal ? `Contribute to ${goal.name}` : ""}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Amount</Label>
            <Input inputMode="decimal" placeholder="0.00" {...register("amount")} />
            {errors.amount && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.amount.message}</p>}
          </div>
          <div>
            <Label>Date</Label>
            <Input type="date" {...register("date")} />
            {errors.date && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.date.message}</p>}
          </div>
        </div>
        <div>
          <Label>Note</Label>
          <Input placeholder="Optional (e.g. bonus)" {...register("note")} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            Add contribution
          </Button>
        </div>
      </form>
    </Modal>
  );
}
