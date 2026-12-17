"use client";

import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { productImage } from "@/lib/media";
import { formatPKR } from "@/lib/utils";
import { Category, Product } from "@/types";
import {
  Badge, btnGhost, btnPrimary, ErrorNote, Field, inputCls, inputErr, Modal, PageHeader, Panel, runAction, Table, tdCls, useFieldErrors, useLoad,
} from "@/components/admin/ui";
import { validateForm } from "@/lib/validation";

type Form = {
  PROD_NAME: string;
  PROD_SKU: string;
  PROD_DESC: string;
  PROD_PRICE: string;
  PROD_STATUS: "active" | "draft";
  CATEGORY_ID: string;
};

const emptyForm: Form = { PROD_NAME: "", PROD_SKU: "", PROD_DESC: "", PROD_PRICE: "", PROD_STATUS: "draft", CATEGORY_ID: "" };

export default function AdminProductsPage() {
  const { data: products, error, setError, reload } = useLoad<Product[]>(() => api.products(), []);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [form, setForm] = useState<Form>(emptyForm);
  const { errors, setErrors, clear } = useFieldErrors();

  useEffect(() => {
    api.categories().then(setCategories).catch(() => {});
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setSearch(q);
  }, []);

  const openNew = () => {
    setForm({ ...emptyForm, CATEGORY_ID: String(categories[0]?.CATEGORY_ID || "") });
    setErrors({});
    setError("");
    setEditing("new");
  };

  const openEdit = (p: Product) => {
    setForm({
      PROD_NAME: p.PROD_NAME,
      PROD_SKU: p.PROD_SKU,
      PROD_DESC: p.PROD_DESC || "",
      PROD_PRICE: String(p.PROD_PRICE),
      PROD_STATUS: p.PROD_STATUS,
      CATEGORY_ID: String(p.CATEGORY_ID),
    });
    setErrors({});
    setError("");
    setEditing(p.PRODUCT_ID);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateForm(form, ["PROD_NAME", "PROD_SKU", "PROD_DESC", "PROD_PRICE"]);
    if (!form.CATEGORY_ID) v.errors.CATEGORY_ID = "Category is required";
    setErrors(v.errors);
    if (Object.keys(v.errors).length) return;
    const body = { ...v.data, PROD_STATUS: form.PROD_STATUS, CATEGORY_ID: Number(form.CATEGORY_ID) } as Partial<Product>;
    const ok = await runAction(
      () => (editing === "new" ? api.createProduct(body) : api.updateProduct(editing as number, body)),
      reload,
      setError,
      setErrors
    );
    if (ok) setEditing(null);
  };

  const q = search.trim().toLowerCase();
  const visible = products.filter(
    (p) =>
      (catFilter === "all" || String(p.CATEGORY_ID) === catFilter) &&
      (!q || p.PROD_NAME.toLowerCase().includes(q) || p.PROD_SKU.toLowerCase().includes(q))
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products"
        subtitle="PRODUCT table. Stock is the total of the product's INVENTORY rows — change it on the Inventory page."
        action={
          <button onClick={openNew} className={`${btnPrimary} flex items-center gap-1.5 self-start`}>
            <span className="material-symbols-outlined text-[17px]">add</span> New Product
          </button>
        }
      />
      <ErrorNote message={error} />

      <div className="flex flex-wrap gap-3">
        <input placeholder="Search name or SKU..." value={search} onChange={(e) => setSearch(e.target.value)} className={`${inputCls} max-w-xs`} />
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className={`${inputCls} max-w-[180px]`}>
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.CATEGORY_ID} value={c.CATEGORY_ID}>{c.CAT_NAME}</option>
          ))}
        </select>
        <span className="text-xs text-[#d1c5b4] self-center font-mono">{visible.length} products</span>
      </div>

      <Panel>
        <Table head={["Product", "SKU", "Category", "Price", "Stock", "Rating", "Status", ""]}>
          {visible.map((p) => (
            <tr key={p.PRODUCT_ID} className="hover:bg-[#201f1f]/50">
              <td className={tdCls}>
                <div className="flex items-center gap-3">
                  <img src={productImage(p.PROD_SKU)} alt="" className="w-9 h-9 rounded object-cover border border-[#2a2a2a]" />
                  <span>{p.PROD_NAME}</span>
                </div>
              </td>
              <td className={`${tdCls} font-mono text-[#d1c5b4]`}>{p.PROD_SKU}</td>
              <td className={tdCls}>{p.CAT_NAME}</td>
              <td className={`${tdCls} font-mono`}>{formatPKR(p.PROD_PRICE)}</td>
              <td className={`${tdCls} font-mono ${p.STOCK <= 3 ? "text-amber-300" : ""}`}>{p.STOCK}</td>
              <td className={`${tdCls} font-mono`}>{p.AVG_RATING !== null ? `★ ${p.AVG_RATING} (${p.REVIEW_COUNT})` : "—"}</td>
              <td className={tdCls}>
                <button
                  onClick={() =>
                    runAction(() => api.updateProduct(p.PRODUCT_ID, { PROD_STATUS: p.PROD_STATUS === "active" ? "draft" : "active" }), reload, setError)
                  }
                  title="Toggle status"
                  className="cursor-pointer"
                >
                  <Badge value={p.PROD_STATUS} />
                </button>
              </td>
              <td className={`${tdCls} whitespace-nowrap text-right space-x-2`}>
                <button onClick={() => openEdit(p)} className={btnGhost}>Edit</button>
                <button
                  onClick={() => confirm(`Delete ${p.PROD_NAME}?`) && runAction(() => api.deleteProduct(p.PRODUCT_ID), reload, setError)}
                  className={`${btnGhost} hover:!text-red-300`}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </Table>
      </Panel>

      {editing !== null && (
        <Modal title={editing === "new" ? "New Product" : "Edit Product"} onClose={() => setEditing(null)}>
          <form onSubmit={save} noValidate className="space-y-3">
            <ErrorNote message={Object.values(errors).some(Boolean) ? "" : error} />
            <Field label="Name (PROD_NAME)" error={errors.PROD_NAME} hint="3-120 characters, letters required">
              <input maxLength={120} value={form.PROD_NAME} onChange={(e) => { setForm({ ...form, PROD_NAME: e.target.value }); clear("PROD_NAME"); }} className={inputErr(errors.PROD_NAME)} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="SKU (PROD_SKU)" error={errors.PROD_SKU} hint="Format LV-WAT-001">
                <input
                  maxLength={12}
                  value={form.PROD_SKU}
                  onChange={(e) => { setForm({ ...form, PROD_SKU: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "") }); clear("PROD_SKU"); }}
                  className={`${inputErr(errors.PROD_SKU)} font-mono`}
                />
              </Field>
              <Field label="Price PKR (PROD_PRICE)" error={errors.PROD_PRICE}>
                <input type="number" min="0.01" step="0.01" value={form.PROD_PRICE} onChange={(e) => { setForm({ ...form, PROD_PRICE: e.target.value }); clear("PROD_PRICE"); }} className={`${inputErr(errors.PROD_PRICE)} font-mono`} />
              </Field>
              <Field label="Category" error={errors.CATEGORY_ID}>
                <select required value={form.CATEGORY_ID} onChange={(e) => setForm({ ...form, CATEGORY_ID: e.target.value })} className={inputCls}>
                  {categories.map((c) => (
                    <option key={c.CATEGORY_ID} value={c.CATEGORY_ID}>{c.CAT_NAME}</option>
                  ))}
                </select>
              </Field>
              <Field label="Status (PROD_STATUS)">
                <select value={form.PROD_STATUS} onChange={(e) => setForm({ ...form, PROD_STATUS: e.target.value as Form["PROD_STATUS"] })} className={inputCls}>
                  <option value="active">active</option>
                  <option value="draft">draft</option>
                </select>
              </Field>
            </div>
            <Field label="Description (PROD_DESC)" error={errors.PROD_DESC} hint="10-2000 characters">
              <textarea rows={4} maxLength={2000} value={form.PROD_DESC} onChange={(e) => { setForm({ ...form, PROD_DESC: e.target.value }); clear("PROD_DESC"); }} className={inputErr(errors.PROD_DESC)} />
            </Field>
            {editing === "new" && (
              <p className="text-[11px] text-[#d1c5b4]/70">After saving, add stock for it on the Inventory page.</p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className={btnGhost}>Cancel</button>
              <button type="submit" className={btnPrimary}>Save Product</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
