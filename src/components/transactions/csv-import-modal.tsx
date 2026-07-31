"use client";

import { useRef, useState } from "react";
import Papa from "papaparse";
import { Upload, FileSpreadsheet, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/toast";
import { cn } from "@/lib/utils";

interface CsvRow {
  [key: string]: string;
}

interface PreviewRow {
  date: string;
  amount: string;
  category?: string;
  note?: string;
  accountId: string;
  type: "INCOME" | "EXPENSE";
}

interface Props {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
  accounts: { id: string; name: string; currency: string }[];
}

const STEPS = ["Upload", "Map columns", "Preview"];

export function CsvImportModal({ open, onClose, onImported, accounts }: Props) {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState(0);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<CsvRow[]>([]);
  const [mapping, setMapping] = useState({ date: "", amount: "", note: "", category: "" });
  const [accountId, setAccountId] = useState("");
  const [type, setType] = useState<"INCOME" | "EXPENSE">("EXPENSE");
  const [preview, setPreview] = useState<PreviewRow[]>([]);
  const [importErrors, setImportErrors] = useState<{ row: number; error: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function close() {
    setStep(0);
    setHeaders([]);
    setRawRows([]);
    setMapping({ date: "", amount: "", note: "", category: "" });
    setPreview([]);
    setImportErrors([]);
    setError(null);
    if (fileRef.current) fileRef.current.value = "";
    onClose();
  }

  function handleFile(file: File | undefined | null) {
    if (!file) return;
    Papa.parse<CsvRow>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (result) => {
        setHeaders((result.meta.fields ?? []).filter(Boolean));
        setRawRows(result.data.filter((r) => Object.values(r).some((v) => String(v ?? "").trim() !== "")));
        setStep(1);
      },
      error: () => {
        setError("Could not read the CSV file. Make sure it's a valid CSV.");
      },
    });
  }

  function normalizeDate(s: string): string | null {
    const t = s.trim();
    if (!t) return null;
    if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10);
    const m = t.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
    if (m) return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
    const d = new Date(t);
    if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
    return null;
  }

  function normalizeAmount(s: string): string | null {
    const t = s.trim().replace(/[^\d.,-]/g, "");
    if (!/^\d+([.,]\d{1,4})?$/.test(t)) return null;
    return t;
  }

  function buildPreview() {
    if (!accountId) {
      setError("Select an account to import into first.");
      return;
    }
    setError(null);
    const errs: { row: number; error: string }[] = [];
    const rows: PreviewRow[] = [];
    for (let i = 0; i < rawRows.length; i++) {
      const r = rawRows[i];
      const date = normalizeDate(r[mapping.date] ?? "");
      const amount = normalizeAmount(r[mapping.amount] ?? "");
      if (!date) {
        errs.push({ row: i + 2, error: "Invalid or missing date" });
        continue;
      }
      if (!amount) {
        errs.push({ row: i + 2, error: "Invalid amount" });
        continue;
      }
      const category = (r[mapping.category] ?? "").trim();
      const note = (r[mapping.note] ?? "").trim();
      rows.push({
        date,
        amount,
        accountId,
        type,
        ...(category ? { category } : {}),
        ...(note ? { note } : {}),
      });
    }
    setPreview(rows);
    setImportErrors(errs);
    setStep(2);
  }

  async function commit() {
    setSubmitting(true);
    setError(null);
    const res = await fetch("/api/transactions/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows: preview }),
    });
    const body = await res.json().catch(() => null);
    setSubmitting(false);
    if (!res.ok) {
      setError(body?.error ?? "Import failed");
      return;
    }
    toast(`Imported ${body.imported} transaction${body.imported === 1 ? "" : "s"}${body.failed ? ` (${body.failed} failed)` : ""}`);
    onImported();
    close();
  }

  const canPreview = mapping.date && mapping.amount && accountId;

  return (
    <Modal
      open={open}
      onClose={close}
      title="Import transactions from CSV"
      description="Upload, map your columns, preview, then commit."
      maxWidth="lg"
    >
      {/* Stepper */}
      <div className="mb-5 flex items-center gap-2">
        {STEPS.map((s, i) => (
          <div key={s} className="flex flex-1 items-center last:flex-none">
            <span
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold",
                i < step
                  ? "bg-brand-600 text-white"
                  : i === step
                    ? "bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300"
                    : "bg-zinc-100 text-zinc-400 dark:bg-zinc-800"
              )}
            >
              {i + 1}
            </span>
            <span className={cn("ml-2 text-xs font-medium", i === step ? "text-zinc-800 dark:text-zinc-100" : "text-zinc-400")}>
              {s}
            </span>
            {i < STEPS.length - 1 && (
              <div className={cn("mx-2 h-px flex-1", i < step ? "bg-brand-600" : "bg-zinc-200 dark:bg-zinc-700")} />
            )}
          </div>
        ))}
      </div>

      {step === 0 && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-zinc-300 py-10 text-center transition-colors hover:border-brand-500 hover:bg-brand-50/50 dark:border-zinc-700 dark:hover:border-brand-500 dark:hover:bg-brand-500/5"
          >
            <Upload className="h-8 w-8 text-zinc-400" />
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">Click to choose a CSV file</span>
            <span className="text-xs text-zinc-400">Headers on row 1 · dates as YYYY-MM-DD or MM/DD/YYYY</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              const sample =
                "Date,Amount,Category,Note\r\n2026-07-01,12.50,Groceries,Weekly shop\r\n2026-07-02,45.00,Dining Out,Lunch";
              const blob = new Blob([sample], { type: "text/csv" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "flowfinance-import-template.csv";
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="inline-flex items-center gap-1.5 text-xs text-brand-600 hover:underline dark:text-brand-400"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Download a sample template
          </a>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {(["date", "amount", "category", "note"] as const).map((field) => (
              <div key={field}>
                <Label>{field === "category" || field === "note" ? `${field[0].toUpperCase()}${field.slice(1)} (optional)` : field[0].toUpperCase() + field.slice(1)} column</Label>
                <Select value={mapping[field]} onChange={(e) => setMapping((m) => ({ ...m, [field]: e.target.value }))}>
                  <option value="">— not mapped —</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </Select>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Import into account</Label>
              <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                <option value="">Select account</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.currency})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Row type</Label>
              <div className="grid grid-cols-2 gap-2">
                {(["EXPENSE", "INCOME"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={cn(
                      "rounded-lg border px-2 py-2 text-sm font-medium",
                      type === t
                        ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400"
                        : "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                    )}
                  >
                    {t[0] + t.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-lg bg-zinc-50 px-3 py-2 text-xs text-zinc-500 dark:bg-zinc-800/50 dark:text-zinc-400">
            <span>
              {rawRows.length} data rows · {headers.length} columns found
            </span>
            <Button size="sm" disabled={!canPreview} onClick={buildPreview}>
              Preview import
            </Button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success">
              <CheckCircle2 className="h-3 w-3" /> {preview.length} valid rows
            </Badge>
            {importErrors.length > 0 && (
              <Badge variant="danger">
                <AlertTriangle className="h-3 w-3" /> {importErrors.length} rows skipped
              </Badge>
            )}
          </div>

          <div className="max-h-56 overflow-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-zinc-50 dark:bg-zinc-800">
                <tr>
                  <th className="px-3 py-2 font-medium text-zinc-500">Date</th>
                  <th className="px-3 py-2 font-medium text-zinc-500">Amount</th>
                  <th className="px-3 py-2 font-medium text-zinc-500">Category</th>
                  <th className="px-3 py-2 font-medium text-zinc-500">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {preview.slice(0, 12).map((r, i) => (
                  <tr key={i} className="text-zinc-700 dark:text-zinc-300">
                    <td className="px-3 py-2">{r.date}</td>
                    <td className="px-3 py-2">
                      {r.type === "INCOME" ? "+" : "−"}
                      {r.amount}
                    </td>
                    <td className="px-3 py-2">{r.category ?? "—"}</td>
                    <td className="max-w-[160px] truncate px-3 py-2">{r.note ?? "—"}</td>
                  </tr>
                ))}
                {preview.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-zinc-400">
                      No valid rows to import.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {importErrors.length > 0 && (
            <div className="max-h-28 overflow-auto rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-500/10 dark:text-red-400">
              {importErrors.slice(0, 10).map((e) => (
                <p key={e.row}>
                  Row {e.row}: {e.error}
                </p>
              ))}
              {importErrors.length > 10 && <p>…and {importErrors.length - 10} more</p>}
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setStep(1)}>
              Back
            </Button>
            <Button onClick={commit} disabled={preview.length === 0} isLoading={submitting}>
              Import {preview.length} row{preview.length === 1 ? "" : "s"}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
