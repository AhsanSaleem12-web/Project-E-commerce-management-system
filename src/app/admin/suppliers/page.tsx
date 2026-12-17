"use client";

import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatPKR } from "@/lib/utils";
import { Product, ProductSupplier, Supplier } from "@/types";
import {
  btnGhost, btnPrimary, ErrorNote, Field, inputErr, Modal, PageHeader, Panel, runAction, Table, tdCls, useFieldErrors, useLoad,
} from "@/components/admin/ui";
import { validateForm } from "@/lib/validation";

const emptySup = { SUP_NAME: "", SUP_CONTACT: "", SUP_EMAIL: "", SUP_PHONE: "", SUP_COUNTRY: "" };

export default function AdminSuppliersPage() {
  const { data: suppliers, error, setError, reload } = useLoad<Supplier[]>(() => api.suppliers(), []);
  const [links, setLinks] = useState<ProductSupplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [supModal, setSupModal] = useState<number | "new" | null>(null);
  const [supForm, setSupForm] = useState(emptySup);
  const [linkModal, setLinkModal] = useState(false);
  const [linkForm, setLinkForm] = useState({ PRODUCT_ID: "", SUPPLIER_ID: "", PS_COST: "", PS_LEAD_DAYS: "", PS_MIN_ORDER: "", PS_PREFERRED: 0 });
  const { errors, setErrors, clear } = useFieldErrors();
  const modalOpen = supModal !== null || linkModal;
  const resetErrors = () => {
    setErrors({});
    setError("");
  };
  const setSup = (col: keyof typeof emptySup, value: string) => {
    setSupForm((f) => ({ ...f, [col]: value }));
    clear(col);
  };
  const setLink = (col: "PS_COST" | "PS_LEAD_DAYS" | "PS_MIN_ORDER", value: string) => {
    setLinkForm((f) => ({ ...f, [col]: value }));
    clear(col);
  };

  const loadLinks = () => api.productSuppliers().then(setLinks).catch(() => {});
  useEffect(() => {
    loadLinks();
    api.products().then(setProducts).catch(() => {});
  }, []);
  const reloadAll = () => {
    reload();
    loadLinks();
  };

  const saveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateForm(supForm, ["SUP_NAME", "SUP_CONTACT", "SUP_EMAIL", "SUP_PHONE", "SUP_COUNTRY"]);
    setErrors(v.errors);
    if (!v.ok) return;
    const body = v.data as Partial<Supplier>;
    const ok = await runAction(
      () => (supModal === "new" ? api.createSupplier(body) : api.updateSupplier(supModal as number, body)),
      reloadAll,
      setError,
      setErrors
    );
    if (ok) setSupModal(null);
  };

  const selectedProduct = products.find((p) => String(p.PRODUCT_ID) === linkForm.PRODUCT_ID);

  const saveLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateForm(linkForm, ["PS_COST", "PS_LEAD_DAYS", "PS_MIN_ORDER"]);
    if (!linkForm.PRODUCT_ID) v.errors.PRODUCT_ID = "Product is required";
    if (!linkForm.SUPPLIER_ID) v.errors.SUPPLIER_ID = "Supplier is required";
    if (!v.errors.PS_COST && selectedProduct && Number(v.data.PS_COST) >= selectedProduct.PROD_PRICE) {
      v.errors.PS_COST = `Cost must be lower than the selling price (${formatPKR(selectedProduct.PROD_PRICE)})`;
    }
    setErrors(v.errors);
    if (Object.keys(v.errors).length) return;
    const ok = await runAction(
      () =>
        api.linkProductSupplier({
          ...v.data,
          PRODUCT_ID: Number(linkForm.PRODUCT_ID),
          SUPPLIER_ID: Number(linkForm.SUPPLIER_ID),
          PS_PREFERRED: linkForm.PS_PREFERRED,
        } as Partial<ProductSupplier>),
      reloadAll,
      setError,
      setErrors
    );
    if (ok) setLinkModal(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Suppliers"
        subtitle="SUPPLIER records and the products each one supplies (PRODUCT_SUPPLIER: cost, lead time, minimum order)."
        action={
          <div className="flex gap-2 self-start">
            <button
              onClick={() => {
                setSupForm(emptySup);
                resetErrors();
                setSupModal("new");
              }}
              className={btnPrimary}
            >
              + New Supplier
            </button>
            <button
              onClick={() => {
                setLinkForm({
                  PRODUCT_ID: String(products[0]?.PRODUCT_ID || ""),
                  SUPPLIER_ID: String(suppliers[0]?.SUPPLIER_ID || ""),
                  PS_COST: "",
                  PS_LEAD_DAYS: "",
                  PS_MIN_ORDER: "",
                  PS_PREFERRED: 0,
                });
                resetErrors();
                setLinkModal(true);
              }}
              className={btnGhost}
            >
              + Link Product
            </button>
          </div>
        }
      />
      {!modalOpen && <ErrorNote message={error} />}

      <Panel title="Suppliers">
        <Table head={["Supplier", "Contact", "Email", "Phone", "Country", "Products", ""]}>
          {suppliers.map((s) => (
            <tr key={s.SUPPLIER_ID} className="hover:bg-[#201f1f]/50">
              <td className={`${tdCls} font-medium`}>{s.SUP_NAME}</td>
              <td className={tdCls}>{s.SUP_CONTACT}</td>
              <td className={tdCls}>{s.SUP_EMAIL}</td>
              <td className={`${tdCls} font-mono`}>{s.SUP_PHONE}</td>
              <td className={tdCls}>{s.SUP_COUNTRY}</td>
              <td className={`${tdCls} font-mono`}>{s.PRODUCT_COUNT}</td>
              <td className={`${tdCls} text-right whitespace-nowrap space-x-2`}>
                <button
                  onClick={() => {
                    setSupForm({
                      SUP_NAME: s.SUP_NAME,
                      SUP_CONTACT: s.SUP_CONTACT || "",
                      SUP_EMAIL: s.SUP_EMAIL || "",
                      SUP_PHONE: s.SUP_PHONE || "",
                      SUP_COUNTRY: s.SUP_COUNTRY || "",
                    });
                    resetErrors();
                    setSupModal(s.SUPPLIER_ID);
                  }}
                  className={btnGhost}
                >
                  Edit
                </button>
                <button
                  onClick={() => confirm(`Delete ${s.SUP_NAME} and its product links?`) && runAction(() => api.deleteSupplier(s.SUPPLIER_ID), reloadAll, setError)}
                  className={`${btnGhost} hover:!text-red-300`}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </Table>
      </Panel>

      <Panel title="Product ↔ Supplier">
        <Table head={["Product", "Supplier", "Cost", "Retail", "Margin", "Lead Days", "Min Order", "Preferred", ""]}>
          {links.map((l) => (
            <tr key={`${l.PRODUCT_ID}-${l.SUPPLIER_ID}`} className="hover:bg-[#201f1f]/50">
              <td className={tdCls}>
                {l.PROD_NAME}
                <span className="block text-[10px] text-[#d1c5b4] font-mono">{l.PROD_SKU}</span>
              </td>
              <td className={tdCls}>{l.SUP_NAME}</td>
              <td className={`${tdCls} font-mono`}>{formatPKR(l.PS_COST)}</td>
              <td className={`${tdCls} font-mono`}>{formatPKR(l.PROD_PRICE)}</td>
              <td className={`${tdCls} font-mono text-emerald-300`}>
                {l.PROD_PRICE > 0 ? `${Math.round(((l.PROD_PRICE - l.PS_COST) / l.PROD_PRICE) * 100)}%` : "—"}
              </td>
              <td className={`${tdCls} font-mono`}>{l.PS_LEAD_DAYS ?? "—"}</td>
              <td className={`${tdCls} font-mono`}>{l.PS_MIN_ORDER ?? "—"}</td>
              <td className={tdCls}>{l.PS_PREFERRED ? <span className="text-[#e8c179]">★ Preferred</span> : "—"}</td>
              <td className={`${tdCls} text-right`}>
                <button
                  onClick={() => runAction(() => api.unlinkProductSupplier(l.PRODUCT_ID, l.SUPPLIER_ID), reloadAll, setError)}
                  className={`${btnGhost} hover:!text-red-300`}
                >
                  Unlink
                </button>
              </td>
            </tr>
          ))}
        </Table>
      </Panel>

      {supModal !== null && (
        <Modal title={supModal === "new" ? "New Supplier" : "Edit Supplier"} onClose={() => setSupModal(null)}>
          <form onSubmit={saveSupplier} noValidate className="space-y-3">
            <ErrorNote message={Object.values(errors).some(Boolean) ? "" : error} />
            <Field label="Name" error={errors.SUP_NAME}>
              <input maxLength={100} value={supForm.SUP_NAME} onChange={(e) => setSup("SUP_NAME", e.target.value)} className={inputErr(errors.SUP_NAME)} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Contact person" error={errors.SUP_CONTACT} hint="Person's name — no numbers">
                <input maxLength={80} value={supForm.SUP_CONTACT} onChange={(e) => setSup("SUP_CONTACT", e.target.value)} className={inputErr(errors.SUP_CONTACT)} />
              </Field>
              <Field label="Country" error={errors.SUP_COUNTRY} hint="Letters only">
                <input maxLength={60} value={supForm.SUP_COUNTRY} onChange={(e) => setSup("SUP_COUNTRY", e.target.value)} className={inputErr(errors.SUP_COUNTRY)} />
              </Field>
              <Field label="Email" error={errors.SUP_EMAIL}>
                <input type="email" maxLength={120} value={supForm.SUP_EMAIL} onChange={(e) => setSup("SUP_EMAIL", e.target.value)} className={inputErr(errors.SUP_EMAIL)} />
              </Field>
              <Field label="Phone" error={errors.SUP_PHONE} hint="10-15 digits, + allowed">
                <input type="tel" maxLength={20} value={supForm.SUP_PHONE} onChange={(e) => setSup("SUP_PHONE", e.target.value)} className={inputErr(errors.SUP_PHONE)} />
              </Field>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSupModal(null)} className={btnGhost}>Cancel</button>
              <button type="submit" className={btnPrimary}>Save Supplier</button>
            </div>
          </form>
        </Modal>
      )}

      {linkModal && (
        <Modal title="Link a product to a supplier" onClose={() => setLinkModal(false)}>
          <form onSubmit={saveLink} noValidate className="space-y-3">
            <ErrorNote message={Object.values(errors).some(Boolean) ? "" : error} />
            <Field label="Product" error={errors.PRODUCT_ID} hint={selectedProduct ? `Sells for ${formatPKR(selectedProduct.PROD_PRICE)}` : undefined}>
              <select value={linkForm.PRODUCT_ID} onChange={(e) => { setLinkForm({ ...linkForm, PRODUCT_ID: e.target.value }); clear("PRODUCT_ID"); clear("PS_COST"); }} className={inputErr(errors.PRODUCT_ID)}>
                {products.map((p) => (
                  <option key={p.PRODUCT_ID} value={p.PRODUCT_ID}>{p.PROD_SKU} — {p.PROD_NAME}</option>
                ))}
              </select>
            </Field>
            <Field label="Supplier" error={errors.SUPPLIER_ID}>
              <select value={linkForm.SUPPLIER_ID} onChange={(e) => { setLinkForm({ ...linkForm, SUPPLIER_ID: e.target.value }); clear("SUPPLIER_ID"); }} className={inputErr(errors.SUPPLIER_ID)}>
                {suppliers.map((s) => (
                  <option key={s.SUPPLIER_ID} value={s.SUPPLIER_ID}>{s.SUP_NAME}</option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Cost PKR" error={errors.PS_COST}>
                <input type="number" min="0.01" step="0.01" value={linkForm.PS_COST} onChange={(e) => setLink("PS_COST", e.target.value)} className={inputErr(errors.PS_COST)} />
              </Field>
              <Field label="Lead days" error={errors.PS_LEAD_DAYS} hint="0-365">
                <input inputMode="numeric" maxLength={3} value={linkForm.PS_LEAD_DAYS} onChange={(e) => setLink("PS_LEAD_DAYS", e.target.value.replace(/\D/g, ""))} className={inputErr(errors.PS_LEAD_DAYS)} />
              </Field>
              <Field label="Min order" error={errors.PS_MIN_ORDER} hint="1 or more">
                <input inputMode="numeric" maxLength={5} value={linkForm.PS_MIN_ORDER} onChange={(e) => setLink("PS_MIN_ORDER", e.target.value.replace(/\D/g, ""))} className={inputErr(errors.PS_MIN_ORDER)} />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-[#d1c5b4]">
              <input
                type="checkbox"
                checked={!!linkForm.PS_PREFERRED}
                onChange={(e) => setLinkForm({ ...linkForm, PS_PREFERRED: e.target.checked ? 1 : 0 })}
                className="accent-[#b89552]"
              />
              Preferred supplier for this product
            </label>
            <p className="text-[11px] text-[#d1c5b4]/70">If the pair already exists its terms are updated.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setLinkModal(false)} className={btnGhost}>Cancel</button>
              <button type="submit" className={btnPrimary}>Save Link</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
