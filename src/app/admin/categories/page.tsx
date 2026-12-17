"use client";

import React, { useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { categoryImage } from "@/lib/media";
import { validateForm } from "@/lib/validation";
import { Category } from "@/types";
import {
  btnGhost, btnPrimary, ErrorNote, Field, inputErr, Modal, PageHeader, runAction, useFieldErrors, useLoad,
} from "@/components/admin/ui";

const emptyForm = { CAT_NAME: "", CAT_DESC: "", CAT_SLUG: "", CAT_ACTIVE: 1 };

const slugify = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default function AdminCategoriesPage() {
  const { data: categories, error, setError, reload } = useLoad<Category[]>(() => api.categories(), []);
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [form, setForm] = useState(emptyForm);
  const { errors, setErrors, clear } = useFieldErrors();

  const open = (id: number | "new", values = emptyForm) => {
    setForm(values);
    setErrors({});
    setError("");
    setEditing(id);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    // a blank slug is generated from the name
    const values = { ...form, CAT_SLUG: form.CAT_SLUG.trim() || slugify(form.CAT_NAME) };
    const v = validateForm(values, ["CAT_NAME", "CAT_SLUG", "CAT_DESC"]);
    setErrors(v.errors);
    if (!v.ok) return;
    const body = { ...v.data, CAT_ACTIVE: form.CAT_ACTIVE } as Partial<Category>;
    const ok = await runAction(
      () => (editing === "new" ? api.createCategory(body) : api.updateCategory(editing as number, body)),
      reload,
      setError,
      setErrors
    );
    if (ok) setEditing(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories"
        subtitle="CATEGORY table. Inactive categories are hidden from the storefront."
        action={
          <button onClick={() => open("new")} className={`${btnPrimary} flex items-center gap-1.5 self-start`}>
            <span className="material-symbols-outlined text-[17px]">add</span> New Category
          </button>
        }
      />
      {editing === null && <ErrorNote message={error} />}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {categories.map((c) => (
          <div key={c.CATEGORY_ID} className="p-5 bg-[#1c1b1b] border border-[#2a2a2a] rounded flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex justify-between items-start gap-3">
                <div className="flex items-center gap-3">
                  <img src={categoryImage(c.CAT_SLUG)} alt={c.CAT_NAME} className="w-12 h-12 rounded object-cover border border-[#2a2a2a]" />
                  <div>
                    <span className="text-[10px] font-mono text-[#b89552]">/{c.CAT_SLUG}</span>
                    <h3 className="text-base font-semibold text-[#e5e2e1]">{c.CAT_NAME}</h3>
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded text-[10px] font-mono ${c.CAT_ACTIVE ? "bg-emerald-900/40 text-emerald-300" : "bg-[#201f1f] text-[#d1c5b4]"}`}>
                  {c.CAT_ACTIVE ? "active" : "inactive"}
                </span>
              </div>
              <p className="text-xs text-[#d1c5b4] leading-relaxed font-light">{c.CAT_DESC}</p>
              <p className="text-xs font-mono text-[#e8c179]">
                {c.ACTIVE_COUNT} active / {c.PRODUCT_COUNT} total products
              </p>
            </div>
            <div className="pt-3 border-t border-[#201f1f] flex justify-between items-center text-xs">
              <Link href={`/collections/${c.CAT_SLUG}`} target="_blank" className="text-[#e8c179] hover:underline flex items-center gap-1">
                View on store <span className="material-symbols-outlined text-[14px]">open_in_new</span>
              </Link>
              <div className="space-x-2">
                <button
                  onClick={() => open(c.CATEGORY_ID, { CAT_NAME: c.CAT_NAME, CAT_DESC: c.CAT_DESC || "", CAT_SLUG: c.CAT_SLUG, CAT_ACTIVE: c.CAT_ACTIVE })}
                  className={btnGhost}
                >
                  Edit
                </button>
                <button
                  onClick={() => confirm(`Delete ${c.CAT_NAME}?`) && runAction(() => api.deleteCategory(c.CATEGORY_ID), reload, setError)}
                  className={`${btnGhost} hover:!text-red-300`}
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {editing !== null && (
        <Modal title={editing === "new" ? "New Category" : "Edit Category"} onClose={() => setEditing(null)}>
          <form onSubmit={save} noValidate className="space-y-3">
            <ErrorNote message={Object.values(errors).some(Boolean) ? "" : error} />
            <Field label="Name (CAT_NAME)" error={errors.CAT_NAME} hint="Letters, spaces, & and - only (no numbers)">
              <input maxLength={60} value={form.CAT_NAME} onChange={(e) => { setForm({ ...form, CAT_NAME: e.target.value }); clear("CAT_NAME"); }} className={inputErr(errors.CAT_NAME)} />
            </Field>
            <Field label="Slug (CAT_SLUG)" error={errors.CAT_SLUG} hint={`Leave blank to use "${slugify(form.CAT_NAME) || "from-the-name"}"`}>
              <input
                maxLength={80}
                value={form.CAT_SLUG}
                onChange={(e) => { setForm({ ...form, CAT_SLUG: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") }); clear("CAT_SLUG"); }}
                className={`${inputErr(errors.CAT_SLUG)} font-mono`}
              />
            </Field>
            <Field label="Description (CAT_DESC)" error={errors.CAT_DESC} hint="10-1000 characters">
              <textarea rows={3} maxLength={1000} value={form.CAT_DESC} onChange={(e) => { setForm({ ...form, CAT_DESC: e.target.value }); clear("CAT_DESC"); }} className={inputErr(errors.CAT_DESC)} />
            </Field>
            <label className="flex items-center gap-2 text-[#d1c5b4]">
              <input type="checkbox" checked={!!form.CAT_ACTIVE} onChange={(e) => setForm({ ...form, CAT_ACTIVE: e.target.checked ? 1 : 0 })} className="accent-[#b89552]" />
              Active (CAT_ACTIVE)
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className={btnGhost}>Cancel</button>
              <button type="submit" className={btnPrimary}>Save Category</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
