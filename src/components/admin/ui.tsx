"use client";

// Small shared building blocks for the admin pages (same dark/gold styling as before).
import React, { useCallback, useEffect, useState } from "react";

export const inputCls =
  "w-full bg-[#131313] border border-[#2a2a2a] px-3 py-2 rounded text-xs text-[#e5e2e1] focus:outline-none focus:border-[#b89552]";
export const btnPrimary =
  "px-4 py-2 bg-[#b89552] text-[#432e00] hover:bg-[#e8c179] transition-colors rounded text-xs font-semibold cursor-pointer disabled:opacity-50";
export const btnGhost =
  "px-3 py-1.5 rounded bg-[#201f1f] text-[#d1c5b4] hover:text-[#e5e2e1] text-xs cursor-pointer disabled:opacity-50";
export const thCls = "px-4 py-3 text-left text-[10px] uppercase tracking-wider text-[#d1c5b4] font-medium";
export const tdCls = "px-4 py-3 text-xs text-[#e5e2e1]";

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#201f1f]">
      <div>
        <h1 className="text-2xl font-semibold text-[#e5e2e1]">{title}</h1>
        {subtitle && <p className="text-xs text-[#d1c5b4]/80 mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Panel({ title, children, action }: { title?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="bg-[#1c1b1b] border border-[#2a2a2a] rounded">
      {title && (
        <div className="px-4 py-3 border-b border-[#2a2a2a] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#e5e2e1]">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </div>
  );
}

export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead className="border-b border-[#2a2a2a]">
          <tr>
            {head.map((h) => (
              <th key={h} className={thCls}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#2a2a2a]">{children}</tbody>
      </table>
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-[#1c1b1b] border border-[#2a2a2a] rounded p-6 max-w-lg w-full space-y-4 text-xs max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#e5e2e1]">{title}</h3>
          <button onClick={onClose} className="text-[#d1c5b4] hover:text-[#e5e2e1] cursor-pointer" aria-label="Close">
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children, error, hint }: { label: string; children: React.ReactNode; error?: string; hint?: string }) {
  return (
    <div>
      <label className="text-[10px] uppercase text-[#d1c5b4] block mb-1">{label}</label>
      {children}
      {error ? (
        <p className="text-[11px] text-red-300 mt-1">{error}</p>
      ) : (
        hint && <p className="text-[10px] text-[#d1c5b4]/60 mt-1">{hint}</p>
      )}
    </div>
  );
}

// Allowed status moves — same rules as the API, so the admin is only offered valid steps
export const SHIP_NEXT: Record<string, string[]> = {
  Preparing: ["In Transit", "Returned"],
  "In Transit": ["Delivered", "Returned"],
  Delivered: [],
  Returned: [],
};
export const PAY_NEXT: Record<string, string[]> = {
  Pending: ["Completed", "Failed"],
  Failed: ["Pending", "Completed"],
  Completed: [],
  Refunded: [],
};

// Status badge plus a dropdown of the next allowed steps (nothing to pick when final)
export function StatusStep({ value, next, onChange, disabled }: { value: string; next: string[]; onChange: (v: string) => void; disabled?: boolean }) {
  if (!next.length || disabled) return <Badge value={value} />;
  return (
    <div className="flex items-center gap-2">
      <Badge value={value} />
      <select value="" onChange={(e) => e.target.value && onChange(e.target.value)} className={`${inputCls} max-w-[140px]`}>
        <option value="">Move to…</option>
        {next.map((s) => (
          <option key={s} value={s}>{s}</option>
        ))}
      </select>
    </div>
  );
}

// input class with a red border when the field has an error
export const inputErr = (error?: string) => inputCls + (error ? " !border-red-400" : "");

// Per-field error messages for a form: set them from validateForm or from the API reply.
export function useFieldErrors() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const clear = (col: string) => setErrors((e) => (e[col] ? { ...e, [col]: "" } : e));
  return { errors, setErrors, clear };
}

const BADGE: Record<string, string> = {
  active: "bg-emerald-900/40 text-emerald-300",
  draft: "bg-[#201f1f] text-[#d1c5b4]",
  Pending: "bg-amber-900/40 text-amber-300",
  Paid: "bg-sky-900/40 text-sky-300",
  Shipped: "bg-indigo-900/40 text-indigo-300",
  "In Transit": "bg-indigo-900/40 text-indigo-300",
  Preparing: "bg-amber-900/40 text-amber-300",
  Delivered: "bg-emerald-900/40 text-emerald-300",
  Completed: "bg-emerald-900/40 text-emerald-300",
  Cancelled: "bg-red-900/40 text-red-300",
  Failed: "bg-red-900/40 text-red-300",
  Refunded: "bg-red-900/40 text-red-300",
  Returned: "bg-red-900/40 text-red-300",
};

export function Badge({ value }: { value: string }) {
  return <span className={`px-2 py-0.5 rounded text-[10px] font-mono ${BADGE[value] || "bg-[#201f1f] text-[#d1c5b4]"}`}>{value}</span>;
}

export function ErrorNote({ message }: { message: string }) {
  if (!message) return null;
  return <div className="p-3 rounded border border-red-900/60 bg-red-950/40 text-xs text-red-300">{message}</div>;
}

// Load data on mount; reload() refetches. Errors are surfaced as a string.
export function useLoad<T>(loader: () => Promise<T>, initial: T) {
  const [data, setData] = useState<T>(initial);
  const [error, setError] = useState("");
  const reload = useCallback(() => {
    loader()
      .then((d) => {
        setData(d);
        setError("");
      })
      .catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);
  return { data, error, setError, reload };
}

// Run a mutation, then reload; shows the API error message on failure.
// If setFieldErrors is given, the API's per-field messages go next to the inputs.
export async function runAction(
  fn: () => Promise<unknown>,
  reload: () => void,
  setError: (m: string) => void,
  setFieldErrors?: (f: Record<string, string>) => void
) {
  try {
    await fn();
    setError("");
    setFieldErrors?.({});
    reload();
    return true;
  } catch (e) {
    const fields = (e as { fields?: Record<string, string> }).fields;
    setError((e as Error).message);
    if (fields) setFieldErrors?.(fields);
    return false;
  }
}
