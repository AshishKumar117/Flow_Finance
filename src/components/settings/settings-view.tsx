"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Pencil, Trash2, Download, AlertTriangle } from "lucide-react";
import { profileSchema, categorySchema, type ProfileInput, type CategoryInput } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/toast";
import { CURRENCY_CODES } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface CategoryRow {
  id: string;
  name: string;
  type: string;
  userId: string | null;
  colorHex: string | null;
}

const COLORS = ["#0ea5e9", "#8b5cf6", "#f59e0b", "#10b981", "#ef4444", "#ec4899", "#6366f1", "#14b8a6"];

export function SettingsView({ user }: { user: { name: string; email: string; currency: string } }) {
  const router = useRouter();
  const toast = useToast();
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryRow | null>(null);
  const [deleteCategory, setDeleteCategory] = useState<CategoryRow | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);

  const loadCategories = useCallback(async () => {
    const res = await fetch("/api/categories");
    const body = await res.json().catch(() => null);
    if (body) setCategories(body.data ?? []);
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user.name ?? "", email: user.email ?? "", currency: user.currency },
  });

  async function onProfile(data: ProfileInput) {
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      toast(body?.error ?? "Failed to save profile", "error");
      return;
    }
    toast("Profile updated");
    router.refresh();
  }

  async function exportData() {
    const res = await fetch("/api/settings");
    if (!res.ok) {
      toast("Failed to export data", "error");
      return;
    }
    const disposition = res.headers.get("Content-Disposition") ?? "";
    const match = disposition.match(/filename="?([^";]+)"?/);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = match?.[1] ?? "flowfinance-export.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function deleteAccount() {
    const res = await fetch("/api/settings", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirm: deleteConfirm }),
    });
    if (!res.ok) {
      toast("Confirmation text did not match", "error");
      return;
    }
    await signOut({ redirect: false });
    router.push("/login");
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Settings</h1>
        <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">Manage your profile, categories and data.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Profile</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onProfile)} className="space-y-4" noValidate>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Label>Name</Label>
                <Input placeholder="Your name" {...register("name")} />
                {errors.name && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.name.message}</p>}
              </div>
              <div>
                <Label>Email</Label>
                <Input type="email" placeholder="you@example.com" {...register("email")} />
                {errors.email && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.email.message}</p>}
              </div>
              <div>
                <Label>Base currency</Label>
                <Select {...register("currency")}>
                  {CURRENCY_CODES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
                {errors.currency && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.currency.message}</p>}
              </div>
            </div>
            <div className="text-xs text-zinc-400">
              Changing your base currency re-evaluates existing transactions using your saved exchange rates.{" "}
              <a href="/app/reports" className="text-brand-600 underline dark:text-brand-400">
                Review rates
              </a>{" "}
              if totals look off.
            </div>
            <Button type="submit" isLoading={isSubmitting}>
              Save profile
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base">Categories</CardTitle>
          <Button size="sm" onClick={() => { setEditingCategory(null); setShowCategoryForm(true); }}>
            <Plus className="h-4 w-4" /> Add category
          </Button>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 sm:grid-cols-2">
            {categories.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-800"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.colorHex ?? "#a1a1aa" }} />
                  <span className="truncate text-sm font-medium text-zinc-800 dark:text-zinc-200">{c.name}</span>
                  <Badge variant={c.type === "INCOME" ? "success" : "danger"} className="uppercase">
                    {c.type === "INCOME" ? "Inc" : "Exp"}
                  </Badge>
                  {!c.userId && <span className="text-[10px] text-zinc-400">default</span>}
                </div>
                {c.userId && (
                  <div className="flex shrink-0 gap-0.5">
                    <button
                      className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                      onClick={() => { setEditingCategory(c); setShowCategoryForm(true); }}
                      aria-label="Edit category"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      className="rounded-md p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                      onClick={() => setDeleteCategory(c)}
                      aria-label="Delete category"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
            {categories.length === 0 && <p className="text-sm text-zinc-400">No categories yet.</p>}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Data</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Download a JSON archive of all your accounts, transactions, budgets, goals and recurring rules.
            </p>
            <Button variant="outline" onClick={exportData}>
              <Download className="h-4 w-4" /> Export data
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-red-200 dark:border-red-500/30">
        <CardHeader className="flex-row items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-red-500" />
          <CardTitle className="text-base">Danger zone</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Permanently delete your account and all associated data. This cannot be undone.
          </p>
          <Button variant="destructive" onClick={() => { setDeleteOpen(true); setDeleteConfirm(""); }}>
            Delete account
          </Button>
        </CardContent>
      </Card>

      <CategoryFormModal
        open={showCategoryForm}
        onClose={() => setShowCategoryForm(false)}
        onSaved={() => {
          setShowCategoryForm(false);
          loadCategories();
        }}
        category={editingCategory}
      />

      <Modal
        open={!!deleteCategory}
        onClose={() => setDeleteCategory(null)}
        title="Delete category"
        description="Existing transactions keep their current category name but become unmanaged."
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeleteCategory(null)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={async () => {
              const res = await fetch(`/api/categories/${deleteCategory!.id}`, { method: "DELETE" });
              if (!res.ok) {
                toast("Failed to delete category", "error");
                return;
              }
              toast("Category deleted");
              setDeleteCategory(null);
              loadCategories();
            }}
          >
            Delete
          </Button>
        </div>
      </Modal>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete your account"
        description="This permanently removes your account and all data. Type DELETE MY DATA to confirm."
      >
        <div className="space-y-4">
          <Input
            placeholder="DELETE MY DATA"
            value={deleteConfirm}
            onChange={(e) => setDeleteConfirm(e.target.value)}
            className={cn(deleteConfirm !== "DELETE MY DATA" && deleteConfirm.length > 0 && "border-red-500")}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={deleteConfirm !== "DELETE MY DATA"} onClick={deleteAccount}>
              Delete permanently
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function CategoryFormModal({
  open,
  onClose,
  onSaved,
  category,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  category: CategoryRow | null;
}) {
  const toast = useToast();
  const isEdit = !!category;
  const { register, handleSubmit, watch, setValue, reset, formState: { errors, isSubmitting } } = useForm<CategoryInput>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: "", type: "EXPENSE", colorHex: COLORS[0] },
  });

  useEffect(() => {
    if (open) {
      reset(
        category
          ? { name: category.name, type: category.type as CategoryInput["type"], colorHex: category.colorHex ?? COLORS[0] }
          : { name: "", type: "EXPENSE", colorHex: COLORS[0] }
      );
    }
  }, [open, category, reset]);

  const color = watch("colorHex");

  async function onSubmit(data: CategoryInput) {
    const res = await fetch(isEdit ? `/api/categories/${category!.id}` : "/api/categories", {
      method: isEdit ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      toast(body?.error ?? "Failed to save category", "error");
      return;
    }
    toast(isEdit ? "Category updated" : "Category added");
    onSaved();
  }

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? "Edit category" : "Add category"}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <Label>Name</Label>
          <Input placeholder="e.g. Pet supplies" {...register("name")} />
          {errors.name && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.name.message}</p>}
        </div>
        <div>
          <Label>Type</Label>
          <Select {...register("type")}>
            <option value="EXPENSE">Expense</option>
            <option value="INCOME">Income</option>
          </Select>
        </div>
        <div>
          <Label>Color</Label>
          <div className="flex flex-wrap gap-2 pt-1">
            {COLORS.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => setValue("colorHex", c)}
                className={cn("h-8 w-8 rounded-full border-2", color === c ? "border-zinc-900 dark:border-white" : "border-transparent")}
                style={{ backgroundColor: c }}
                aria-label={c}
              />
            ))}
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {isEdit ? "Save changes" : "Add category"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
