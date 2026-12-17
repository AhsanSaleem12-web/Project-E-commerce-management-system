"use client";

import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { validateForm } from "@/lib/validation";
import { InventoryRow, Product, Warehouse } from "@/types";
import {
  btnGhost, btnPrimary, ErrorNote, Field, inputCls, inputErr, Modal, PageHeader, Panel, runAction, Table, tdCls, useFieldErrors, useLoad,
} from "@/components/admin/ui";

const emptyWh = { WH_NAME: "", WH_CITY: "", WH_PHONE: "", WH_CAPACITY: "", WH_MANAGER: "" };
const STOCK_COLS = ["INV_QTY", "INV_REORDER_LVL", "INV_BIN"];
const WH_COLS = ["WH_NAME", "WH_CITY", "WH_PHONE", "WH_CAPACITY", "WH_MANAGER"];
const digitsOnly = (s: string) => s.replace(/\D/g, "");
const binFormat = (s: string) => s.toUpperCase().replace(/[^A-Z0-9-]/g, "");

export default function AdminInventoryPage() {
  const { data: rows, error, setError, reload } = useLoad<InventoryRow[]>(() => api.inventory(), []);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [whFilter, setWhFilter] = useState("all");
  const [edit, setEdit] = useState<InventoryRow | null>(null);
  const [editForm, setEditForm] = useState({ INV_QTY: "", INV_REORDER_LVL: "", INV_BIN: "" });
  const [adding, setAdding] = useState(false);
  const [addForm, setAddForm] = useState({ WAREHOUSE_ID: "", PRODUCT_ID: "", INV_QTY: "0", INV_REORDER_LVL: "3", INV_BIN: "" });
  const [whModal, setWhModal] = useState<number | "new" | null>(null);
  const [whForm, setWhForm] = useState(emptyWh);
  const { errors, setErrors, clear } = useFieldErrors();
  const modalOpen = !!edit || adding || whModal !== null;

  const loadRefs = () => {
    api.warehouses().then(setWarehouses).catch(() => {});
    api.products().then(setProducts).catch(() => {});
  };
  useEffect(loadRefs, []);
  const reloadAll = () => {
    reload();
    loadRefs();
  };
  const resetErrors = () => {
    setErrors({});
    setError("");
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    const v = validateForm(editForm, STOCK_COLS);
    setErrors(v.errors);
    if (!v.ok) return;
    const ok = await runAction(() => api.updateInventory(edit.WAREHOUSE_ID, edit.PRODUCT_ID, v.data as Partial<InventoryRow>), reloadAll, setError, setErrors);
    if (ok) setEdit(null);
  };

  const saveAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateForm(addForm, STOCK_COLS);
    if (!addForm.WAREHOUSE_ID) v.errors.WAREHOUSE_ID = "Warehouse is required";
    if (!addForm.PRODUCT_ID) v.errors.PRODUCT_ID = "Product is required";
    if (rows.some((r) => String(r.WAREHOUSE_ID) === addForm.WAREHOUSE_ID && String(r.PRODUCT_ID) === addForm.PRODUCT_ID)) {
      v.errors.PRODUCT_ID = "Already stocked in this warehouse — use Update on its row";
    }
    setErrors(v.errors);
    if (Object.keys(v.errors).length) return;
    const ok = await runAction(
      () => api.addInventory({ ...v.data, WAREHOUSE_ID: Number(addForm.WAREHOUSE_ID), PRODUCT_ID: Number(addForm.PRODUCT_ID) } as Partial<InventoryRow>),
      reloadAll,
      setError,
      setErrors
    );
    if (ok) setAdding(false);
  };

  const saveWh = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateForm(whForm, WH_COLS);
    setErrors(v.errors);
    if (!v.ok) return;
    const body = v.data as Partial<Warehouse>;
    const ok = await runAction(
      () => (whModal === "new" ? api.createWarehouse(body) : api.updateWarehouse(whModal as number, body)),
      reloadAll,
      setError,
      setErrors
    );
    if (ok) setWhModal(null);
  };

  const visible = rows.filter((r) => whFilter === "all" || String(r.WAREHOUSE_ID) === whFilter);
  const formError = <ErrorNote message={Object.values(errors).some(Boolean) ? "" : error} />;
  const selectedWh = warehouses.find((w) => String(w.WAREHOUSE_ID) === addForm.WAREHOUSE_ID);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory & Warehouses"
        subtitle="INVENTORY holds the quantity of each product per WAREHOUSE. Orders take stock out automatically."
        action={
          <button
            onClick={() => {
              setAddForm({
                WAREHOUSE_ID: String(warehouses[0]?.WAREHOUSE_ID || ""),
                PRODUCT_ID: String(products[0]?.PRODUCT_ID || ""),
                INV_QTY: "0",
                INV_REORDER_LVL: "3",
                INV_BIN: "",
              });
              resetErrors();
              setAdding(true);
            }}
            className={`${btnPrimary} flex items-center gap-1.5 self-start`}
          >
            <span className="material-symbols-outlined text-[17px]">add</span> Stock a Product
          </button>
        }
      />
      {!modalOpen && <ErrorNote message={error} />}

      {/* Warehouses */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {warehouses.map((w) => (
          <div key={w.WAREHOUSE_ID} className="p-4 bg-[#1c1b1b] border border-[#2a2a2a] rounded space-y-2 text-xs">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-sm font-semibold text-[#e5e2e1]">{w.WH_NAME}</h3>
                <p className="text-[#d1c5b4]">{w.WH_CITY} · {w.WH_PHONE}</p>
              </div>
              <span className="material-symbols-outlined text-[#b89552]">warehouse</span>
            </div>
            <p className="text-[#d1c5b4]">Manager: {w.WH_MANAGER || "—"}</p>
            <p className="font-mono text-[#e8c179]">
              {w.UNITS} units{w.WH_CAPACITY ? ` / ${w.WH_CAPACITY} capacity` : ""}
            </p>
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => {
                  setWhForm({
                    WH_NAME: w.WH_NAME,
                    WH_CITY: w.WH_CITY,
                    WH_PHONE: w.WH_PHONE || "",
                    WH_CAPACITY: w.WH_CAPACITY ? String(w.WH_CAPACITY) : "",
                    WH_MANAGER: w.WH_MANAGER || "",
                  });
                  resetErrors();
                  setWhModal(w.WAREHOUSE_ID);
                }}
                className={btnGhost}
              >
                Edit
              </button>
              <button
                onClick={() => confirm(`Delete ${w.WH_NAME}?`) && runAction(() => api.deleteWarehouse(w.WAREHOUSE_ID), reloadAll, setError)}
                className={`${btnGhost} hover:!text-red-300`}
              >
                Delete
              </button>
            </div>
          </div>
        ))}
        <button
          onClick={() => {
            setWhForm(emptyWh);
            resetErrors();
            setWhModal("new");
          }}
          className="p-4 border border-dashed border-[#2a2a2a] rounded text-xs text-[#d1c5b4] hover:border-[#b89552] hover:text-[#e8c179] cursor-pointer"
        >
          + Add Warehouse
        </button>
      </div>

      {/* Stock rows */}
      <Panel
        title="Stock by Warehouse"
        action={
          <select value={whFilter} onChange={(e) => setWhFilter(e.target.value)} className={`${inputCls} max-w-[200px]`}>
            <option value="all">All warehouses</option>
            {warehouses.map((w) => (
              <option key={w.WAREHOUSE_ID} value={w.WAREHOUSE_ID}>{w.WH_NAME}</option>
            ))}
          </select>
        }
      >
        <Table head={["Product", "Warehouse", "Bin", "Qty", "Reorder Lvl", "Last Count", ""]}>
          {visible.map((r) => {
            const low = r.INV_QTY <= r.INV_REORDER_LVL;
            return (
              <tr key={`${r.WAREHOUSE_ID}-${r.PRODUCT_ID}`} className="hover:bg-[#201f1f]/50">
                <td className={tdCls}>
                  {r.PROD_NAME}
                  <span className="block text-[10px] text-[#d1c5b4] font-mono">{r.PROD_SKU} · {r.CAT_NAME}</span>
                </td>
                <td className={tdCls}>{r.WH_NAME}</td>
                <td className={`${tdCls} font-mono`}>{r.INV_BIN || "—"}</td>
                <td className={`${tdCls} font-mono ${r.INV_QTY === 0 ? "text-red-300" : low ? "text-amber-300" : ""}`}>
                  {r.INV_QTY} {low && <span className="text-[10px]">(reorder)</span>}
                </td>
                <td className={`${tdCls} font-mono`}>{r.INV_REORDER_LVL}</td>
                <td className={tdCls}>{r.INV_LAST_COUNT ? formatDate(r.INV_LAST_COUNT) : "—"}</td>
                <td className={`${tdCls} text-right whitespace-nowrap space-x-2`}>
                  <button
                    onClick={() => {
                      setEditForm({ INV_QTY: String(r.INV_QTY), INV_REORDER_LVL: String(r.INV_REORDER_LVL), INV_BIN: r.INV_BIN || "" });
                      resetErrors();
                      setEdit(r);
                    }}
                    className={btnGhost}
                  >
                    Update
                  </button>
                  <button
                    onClick={() =>
                      confirm("Remove this stock row?") && runAction(() => api.deleteInventory(r.WAREHOUSE_ID, r.PRODUCT_ID), reloadAll, setError)
                    }
                    className={`${btnGhost} hover:!text-red-300`}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            );
          })}
        </Table>
      </Panel>

      {edit && (
        <Modal title={`Update stock — ${edit.PROD_NAME} @ ${edit.WH_NAME}`} onClose={() => setEdit(null)}>
          <form onSubmit={saveEdit} noValidate className="space-y-3">
            {formError}
            <div className="grid grid-cols-3 gap-3">
              <Field label="Quantity" error={errors.INV_QTY}>
                <input inputMode="numeric" maxLength={6} value={editForm.INV_QTY} onChange={(e) => { setEditForm({ ...editForm, INV_QTY: digitsOnly(e.target.value) }); clear("INV_QTY"); }} className={inputErr(errors.INV_QTY)} />
              </Field>
              <Field label="Reorder level" error={errors.INV_REORDER_LVL}>
                <input inputMode="numeric" maxLength={5} value={editForm.INV_REORDER_LVL} onChange={(e) => { setEditForm({ ...editForm, INV_REORDER_LVL: digitsOnly(e.target.value) }); clear("INV_REORDER_LVL"); }} className={inputErr(errors.INV_REORDER_LVL)} />
              </Field>
              <Field label="Bin" error={errors.INV_BIN} hint="e.g. A-01">
                <input maxLength={20} value={editForm.INV_BIN} onChange={(e) => { setEditForm({ ...editForm, INV_BIN: binFormat(e.target.value) }); clear("INV_BIN"); }} className={`${inputErr(errors.INV_BIN)} font-mono`} />
              </Field>
            </div>
            <p className="text-[11px] text-[#d1c5b4]/70">Saving a quantity records today as the last count date. The warehouse may not go over its capacity.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEdit(null)} className={btnGhost}>Cancel</button>
              <button type="submit" className={btnPrimary}>Save</button>
            </div>
          </form>
        </Modal>
      )}

      {adding && (
        <Modal title="Stock a product in a warehouse" onClose={() => setAdding(false)}>
          <form onSubmit={saveAdd} noValidate className="space-y-3">
            {formError}
            <Field label="Warehouse" error={errors.WAREHOUSE_ID} hint={selectedWh ? `${selectedWh.UNITS} of ${selectedWh.WH_CAPACITY} units used` : undefined}>
              <select value={addForm.WAREHOUSE_ID} onChange={(e) => { setAddForm({ ...addForm, WAREHOUSE_ID: e.target.value }); clear("WAREHOUSE_ID"); clear("PRODUCT_ID"); }} className={inputErr(errors.WAREHOUSE_ID)}>
                {warehouses.map((w) => (
                  <option key={w.WAREHOUSE_ID} value={w.WAREHOUSE_ID}>{w.WH_NAME}</option>
                ))}
              </select>
            </Field>
            <Field label="Product" error={errors.PRODUCT_ID}>
              <select value={addForm.PRODUCT_ID} onChange={(e) => { setAddForm({ ...addForm, PRODUCT_ID: e.target.value }); clear("PRODUCT_ID"); }} className={inputErr(errors.PRODUCT_ID)}>
                {products.map((p) => (
                  <option key={p.PRODUCT_ID} value={p.PRODUCT_ID}>{p.PROD_SKU} — {p.PROD_NAME}</option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Quantity" error={errors.INV_QTY}>
                <input inputMode="numeric" maxLength={6} value={addForm.INV_QTY} onChange={(e) => { setAddForm({ ...addForm, INV_QTY: digitsOnly(e.target.value) }); clear("INV_QTY"); }} className={inputErr(errors.INV_QTY)} />
              </Field>
              <Field label="Reorder level" error={errors.INV_REORDER_LVL}>
                <input inputMode="numeric" maxLength={5} value={addForm.INV_REORDER_LVL} onChange={(e) => { setAddForm({ ...addForm, INV_REORDER_LVL: digitsOnly(e.target.value) }); clear("INV_REORDER_LVL"); }} className={inputErr(errors.INV_REORDER_LVL)} />
              </Field>
              <Field label="Bin" error={errors.INV_BIN} hint="e.g. A-01">
                <input maxLength={20} value={addForm.INV_BIN} onChange={(e) => { setAddForm({ ...addForm, INV_BIN: binFormat(e.target.value) }); clear("INV_BIN"); }} className={`${inputErr(errors.INV_BIN)} font-mono`} />
              </Field>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAdding(false)} className={btnGhost}>Cancel</button>
              <button type="submit" className={btnPrimary}>Add Stock</button>
            </div>
          </form>
        </Modal>
      )}

      {whModal !== null && (
        <Modal title={whModal === "new" ? "New Warehouse" : "Edit Warehouse"} onClose={() => setWhModal(null)}>
          <form onSubmit={saveWh} noValidate className="space-y-3">
            {formError}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Name" error={errors.WH_NAME}>
                <input maxLength={80} value={whForm.WH_NAME} onChange={(e) => { setWhForm({ ...whForm, WH_NAME: e.target.value }); clear("WH_NAME"); }} className={inputErr(errors.WH_NAME)} />
              </Field>
              <Field label="City" error={errors.WH_CITY} hint="Letters only">
                <input maxLength={60} value={whForm.WH_CITY} onChange={(e) => { setWhForm({ ...whForm, WH_CITY: e.target.value }); clear("WH_CITY"); }} className={inputErr(errors.WH_CITY)} />
              </Field>
              <Field label="Phone" error={errors.WH_PHONE} hint="10-15 digits, e.g. +92 21 3587 9000">
                <input type="tel" maxLength={20} value={whForm.WH_PHONE} onChange={(e) => { setWhForm({ ...whForm, WH_PHONE: e.target.value }); clear("WH_PHONE"); }} className={inputErr(errors.WH_PHONE)} />
              </Field>
              <Field label="Capacity (units)" error={errors.WH_CAPACITY}>
                <input inputMode="numeric" maxLength={7} value={whForm.WH_CAPACITY} onChange={(e) => { setWhForm({ ...whForm, WH_CAPACITY: digitsOnly(e.target.value) }); clear("WH_CAPACITY"); }} className={inputErr(errors.WH_CAPACITY)} />
              </Field>
            </div>
            <Field label="Manager" error={errors.WH_MANAGER} hint="Person's name — no numbers">
              <input maxLength={80} value={whForm.WH_MANAGER} onChange={(e) => { setWhForm({ ...whForm, WH_MANAGER: e.target.value }); clear("WH_MANAGER"); }} className={inputErr(errors.WH_MANAGER)} />
            </Field>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setWhModal(null)} className={btnGhost}>Cancel</button>
              <button type="submit" className={btnPrimary}>Save Warehouse</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
