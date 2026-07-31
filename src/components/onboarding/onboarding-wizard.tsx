"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { ACCOUNT_TYPES, ACCOUNT_TYPE_META, CURRENCIES, DEFAULT_CATEGORIES } from "@/lib/constants";

const STEPS = ["Currency", "First account", "Categories"];

export function OnboardingWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [currency, setCurrency] = useState("USD");
  const [accountName, setAccountName] = useState("");
  const [accountType, setAccountType] = useState<string>("BANK");
  const [selectedCats, setSelectedCats] = useState<Set<string>>(
    () => new Set(DEFAULT_CATEGORIES.slice(0, 6).map((c) => c.name))
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function complete() {
    setError(null);
    setSubmitting(true);
    const res = await fetch("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currency,
        accountName: accountName.trim() || undefined,
        accountType: accountType as string,
      }),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      setError(body?.error ?? "Something went wrong");
      setSubmitting(false);
      return;
    }
    router.push("/app/dashboard");
    router.refresh();
  }

  function toggle(name: string) {
    setSelectedCats((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  const canNext = step === 0 ? true : step === 1 ? true : true;

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-8">
      {/* Stepper */}
      <div className="mb-6 flex items-center justify-between">
        {STEPS.map((s, i) => (
          <div key={s} className="flex flex-1 items-center last:flex-none">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold",
                  i < step
                    ? "bg-brand-600 text-white"
                    : i === step
                      ? "bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300"
                      : "bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500"
                )}
              >
                {i < step ? <Check className="h-4 w-4" /> : i + 1}
              </span>
              <span
                className={cn(
                  "hidden text-xs font-medium sm:block",
                  i === step ? "text-zinc-900 dark:text-zinc-100" : "text-zinc-400"
                )}
              >
                {s}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div className={cn("mx-2 h-px flex-1", i < step ? "bg-brand-600" : "bg-zinc-200 dark:bg-zinc-700")} />
            )}
          </div>
        ))}
      </div>

      {step === 0 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Set your base currency</h2>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              The dashboard consolidates all accounts into this currency.
            </p>
          </div>
          <div>
            <Label>Base currency</Label>
            <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {Object.entries(CURRENCIES).map(([code, meta]) => (
                <option key={code} value={code}>
                  {code} — {meta.name}
                </option>
              ))}
            </Select>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Create your first account</h2>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              An account is a bucket for your money — a bank account, cash wallet or credit card. You can add more later.
            </p>
          </div>
          <div>
            <Label>Account name</Label>
            <Input
              placeholder="e.g. Main Checking"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
            />
          </div>
          <div>
            <Label>Account type</Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {ACCOUNT_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setAccountType(t)}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                    accountType === t
                      ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400"
                      : "border-zinc-300 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  )}
                >
                  {ACCOUNT_TYPE_META[t].label}
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs text-zinc-400">Tip: leave the name empty and we&apos;ll skip this step.</p>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Starter categories</h2>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Pick the categories you want enabled by default. You can manage them anytime in Settings.
            </p>
          </div>
          <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
            {DEFAULT_CATEGORIES.map((c) => {
              const active = selectedCats.has(c.name);
              return (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => toggle(c.name)}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors",
                    active
                      ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300"
                      : "border-zinc-300 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
                  )}
                >
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: c.colorHex }} />
                  <span className="truncate">{c.name}</span>
                </button>
              );
            })}
          </div>
          <p className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Sparkles className="h-3.5 w-3.5" /> Unselected categories can be re-enabled in Settings.
          </p>
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="mt-8 flex items-center justify-between">
        <Button type="button" variant="ghost" onClick={() => (step === 0 ? router.push("/app/dashboard") : setStep(step - 1))}>
          {step === 0 ? "Skip for now" : (
            <>
              <ArrowLeft className="h-4 w-4" /> Back
            </>
          )}
        </Button>
        {step < STEPS.length - 1 ? (
          <Button type="button" disabled={!canNext} onClick={() => setStep(step + 1)}>
            Continue <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button type="button" isLoading={submitting} onClick={complete}>
            <Check className="h-4 w-4" /> Finish
          </Button>
        )}
      </div>
    </div>
  );
}
