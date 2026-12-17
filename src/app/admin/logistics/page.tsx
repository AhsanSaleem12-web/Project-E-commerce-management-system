"use client";

import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatDate, formatPKR } from "@/lib/utils";
import { Carrier, Shipment } from "@/types";
import {
  Badge, btnGhost, btnPrimary, ErrorNote, Field, inputCls, inputErr, Modal, PageHeader, Panel, runAction, Table, tdCls, useFieldErrors, useLoad, StatusStep, SHIP_NEXT,
} from "@/components/admin/ui";
import { validateForm } from "@/lib/validation";

const emptyCarrier = { CAR_NAME: "", CAR_SERVICE: "", CAR_PHONE: "", CAR_TRACK_URL: "", CAR_RATE: "" };

export default function AdminLogisticsPage() {
  const { data: shipments, error, setError, reload } = useLoad<Shipment[]>(() => api.shipments(), []);
  const [carriers, setCarriers] = useState<Carrier[]>([]);
  const [modal, setModal] = useState<number | "new" | null>(null);
  const [form, setForm] = useState(emptyCarrier);
  const { errors, setErrors, clear } = useFieldErrors();
  const set = (col: keyof typeof emptyCarrier, value: string) => {
    setForm((f) => ({ ...f, [col]: value }));
    clear(col);
  };

  const loadCarriers = () => api.carriers().then(setCarriers).catch(() => {});
  useEffect(() => {
    loadCarriers();
  }, []);
  const reloadAll = () => {
    reload();
    loadCarriers();
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateForm(form, ["CAR_NAME", "CAR_SERVICE", "CAR_PHONE", "CAR_TRACK_URL", "CAR_RATE"]);
    setErrors(v.errors);
    if (!v.ok) return;
    const body = v.data as Partial<Carrier>;
    const ok = await runAction(
      () => (modal === "new" ? api.createCarrier(body) : api.updateCarrier(modal as number, body)),
      reloadAll,
      setError,
      setErrors
    );
    if (ok) setModal(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Shipping & Carriers"
        subtitle="CARRIER records and every SHIPMENT. Create shipments from an order on the Orders page."
        action={
          <button
            onClick={() => {
              setForm(emptyCarrier);
              setErrors({});
              setError("");
              setModal("new");
            }}
            className={`${btnPrimary} self-start`}
          >
            + New Carrier
          </button>
        }
      />
      {modal === null && <ErrorNote message={error} />}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {carriers.map((c) => (
          <div key={c.CARRIER_ID} className="p-4 bg-[#1c1b1b] border border-[#2a2a2a] rounded text-xs space-y-1.5">
            <div className="flex justify-between">
              <h3 className="text-sm font-semibold text-[#e5e2e1]">{c.CAR_NAME}</h3>
              <span className="font-mono text-[#e8c179]">{formatPKR(c.CAR_RATE)}</span>
            </div>
            <p className="text-[#d1c5b4]">{c.CAR_SERVICE} · {c.CAR_PHONE}</p>
            <p className="text-[#d1c5b4] truncate">{c.CAR_TRACK_URL}</p>
            <p className="font-mono text-[#d1c5b4]">{c.SHIPMENT_COUNT} shipments</p>
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => {
                  setForm({
                    CAR_NAME: c.CAR_NAME,
                    CAR_SERVICE: c.CAR_SERVICE || "",
                    CAR_PHONE: c.CAR_PHONE || "",
                    CAR_TRACK_URL: c.CAR_TRACK_URL || "",
                    CAR_RATE: String(c.CAR_RATE),
                  });
                  setErrors({});
                  setError("");
                  setModal(c.CARRIER_ID);
                }}
                className={btnGhost}
              >
                Edit
              </button>
              <button
                onClick={() => confirm(`Delete ${c.CAR_NAME}?`) && runAction(() => api.deleteCarrier(c.CARRIER_ID), reloadAll, setError)}
                className={`${btnGhost} hover:!text-red-300`}
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      <Panel title="Shipments">
        <Table head={["Ship #", "Order", "Customer", "City", "Carrier", "Tracking", "Shipped", "Delivered", "Status"]}>
          {shipments.map((s) => (
            <tr key={s.SHIP_ID} className="hover:bg-[#201f1f]/50">
              <td className={`${tdCls} font-mono`}>{s.SHIP_ID}</td>
              <td className={`${tdCls} font-mono text-[#e8c179]`}>#{s.ORDER_ID}</td>
              <td className={tdCls}>{s.CUST_FNAME} {s.CUST_LNAME}</td>
              <td className={tdCls}>{s.ADDR_CITY}</td>
              <td className={tdCls}>{s.CAR_NAME}</td>
              <td className={`${tdCls} font-mono`}>{s.SHIP_TRACKING}</td>
              <td className={tdCls}>{formatDate(s.SHIP_DATE)}</td>
              <td className={tdCls}>{s.SHIP_DELIVERED ? formatDate(s.SHIP_DELIVERED) : "—"}</td>
              <td className={tdCls}>
                <StatusStep
                  value={s.SHIP_STATUS}
                  next={SHIP_NEXT[s.SHIP_STATUS]}
                  disabled={s.ORD_STATUS === "Cancelled"}
                  onChange={(st) => runAction(() => api.setShipmentStatus(s.SHIP_ID, st), reloadAll, setError)}
                />
              </td>
            </tr>
          ))}
        </Table>
        {shipments.length === 0 && <p className="p-4 text-xs text-[#d1c5b4]">No shipments yet.</p>}
      </Panel>

      {modal !== null && (
        <Modal title={modal === "new" ? "New Carrier" : "Edit Carrier"} onClose={() => setModal(null)}>
          <form onSubmit={save} noValidate className="space-y-3">
            <ErrorNote message={Object.values(errors).some(Boolean) ? "" : error} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Name" error={errors.CAR_NAME}>
                <input maxLength={80} value={form.CAR_NAME} onChange={(e) => set("CAR_NAME", e.target.value)} className={inputErr(errors.CAR_NAME)} />
              </Field>
              <Field label="Service" error={errors.CAR_SERVICE} hint="e.g. Overnight Insured">
                <input maxLength={80} value={form.CAR_SERVICE} onChange={(e) => set("CAR_SERVICE", e.target.value)} className={inputErr(errors.CAR_SERVICE)} />
              </Field>
              <Field label="Phone" error={errors.CAR_PHONE} hint="10-15 digits">
                <input type="tel" maxLength={20} value={form.CAR_PHONE} onChange={(e) => set("CAR_PHONE", e.target.value)} className={inputErr(errors.CAR_PHONE)} />
              </Field>
              <Field label="Rate PKR" error={errors.CAR_RATE}>
                <input type="number" min="0" step="0.01" value={form.CAR_RATE} onChange={(e) => set("CAR_RATE", e.target.value)} className={inputErr(errors.CAR_RATE)} />
              </Field>
            </div>
            <Field label="Tracking URL (tracking number is appended)" error={errors.CAR_TRACK_URL} hint="Must start with https://">
              <input type="url" maxLength={255} value={form.CAR_TRACK_URL} onChange={(e) => set("CAR_TRACK_URL", e.target.value)} className={inputErr(errors.CAR_TRACK_URL)} />
            </Field>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className={btnGhost}>Cancel</button>
              <button type="submit" className={btnPrimary}>Save Carrier</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
