"use client";

import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatDate, formatPKR } from "@/lib/utils";
import { Carrier, Order, OrderDetail, OrderStatus } from "@/types";
import {
  Badge, btnGhost, btnPrimary, ErrorNote, Field, inputCls, inputErr, Modal, PageHeader, Panel, runAction, Table, tdCls,
  useFieldErrors, useLoad, StatusStep, PAY_NEXT, SHIP_NEXT,
} from "@/components/admin/ui";
import { validateForm } from "@/lib/validation";

const STATUSES: OrderStatus[] = ["Pending", "Paid", "Shipped", "Delivered", "Cancelled"];

// Why an order cannot get a (new) shipment right now — same rules as the API
function shipBlocker(o: OrderDetail): string | null {
  if (o.ORD_STATUS === "Cancelled") return "Cancelled orders are not shipped.";
  if (o.ORD_STATUS === "Delivered") return "This order has been delivered.";
  if (o.shipments.some((s) => s.SHIP_STATUS === "Preparing" || s.SHIP_STATUS === "In Transit")) return "A shipment is already on the way.";
  if (o.payment && o.payment.PAY_METHOD !== "Cash on Delivery" && o.payment.PAY_STATUS !== "Completed") {
    return `${o.payment.PAY_METHOD} orders ship after the payment is confirmed.`;
  }
  return null;
}

export default function AdminOrdersPage() {
  const { data: orders, error, setError, reload } = useLoad<Order[]>(() => api.orders(), []);
  const [carriers, setCarriers] = useState<Carrier[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [shipForm, setShipForm] = useState({ CARRIER_ID: "", SHIP_TRACKING: "" });
  const { errors, setErrors, clear } = useFieldErrors();

  useEffect(() => {
    api.carriers().then(setCarriers).catch(() => {});
  }, []);

  const open = async (id: number) => {
    try {
      const d = await api.order(id);
      setErrors({});
      setError("");
      setDetail(d);
      setShipForm({ CARRIER_ID: String(carriers[0]?.CARRIER_ID || ""), SHIP_TRACKING: "" });
    } catch (e) {
      setError((e as Error).message);
    }
  };

  // run an action on the open order, then refresh both the list and the detail
  const act = (fn: () => Promise<unknown>) =>
    runAction(fn, () => {
      reload();
      setShipForm((f) => ({ ...f, SHIP_TRACKING: "" }));
      if (detail) api.order(detail.ORDER_ID).then(setDetail);
    }, setError, setErrors);

  const visible = orders.filter((o) => filter === "all" || o.ORD_STATUS === filter);

  return (
    <div className="space-y-6">
      <PageHeader title="Orders & Payments" subtitle="ORDERS with their ORDER_ITEM lines, PAYMENT and SHIPMENT records." />
      {!detail && <ErrorNote message={error} />}

      <div className="flex flex-wrap gap-2">
        {["all", ...STATUSES].map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`px-3 py-1.5 rounded text-xs cursor-pointer ${filter === s ? "bg-[#b89552] text-[#432e00] font-semibold" : "bg-[#1c1b1b] border border-[#2a2a2a] text-[#d1c5b4]"}`}
          >
            {s === "all" ? "All" : s} ({s === "all" ? orders.length : orders.filter((o) => o.ORD_STATUS === s).length})
          </button>
        ))}
      </div>

      <Panel>
        <Table head={["Order", "Date", "Customer", "Items", "Total", "Payment", "Status", ""]}>
          {visible.map((o) => (
            <tr key={o.ORDER_ID} className="hover:bg-[#201f1f]/50">
              <td className={`${tdCls} font-mono text-[#e8c179]`}>#{o.ORDER_ID}</td>
              <td className={tdCls}>{formatDate(o.ORD_DATE)}</td>
              <td className={tdCls}>
                {o.CUST_FNAME} {o.CUST_LNAME}
                <span className="block text-[10px] text-[#d1c5b4]">{o.CUST_EMAIL}</span>
              </td>
              <td className={`${tdCls} font-mono`}>{o.ITEM_COUNT}</td>
              <td className={`${tdCls} font-mono`}>{formatPKR(o.ORD_TOTAL)}</td>
              <td className={tdCls}>
                <span className="block text-[10px] text-[#d1c5b4]">{o.PAY_METHOD}</span>
                {o.PAY_STATUS && <Badge value={o.PAY_STATUS} />}
              </td>
              <td className={tdCls}><Badge value={o.ORD_STATUS} /></td>
              <td className={`${tdCls} text-right`}>
                <button onClick={() => open(o.ORDER_ID)} className={btnGhost}>Manage</button>
              </td>
            </tr>
          ))}
        </Table>
      </Panel>

      {detail && (
        <Modal title={`Order #${detail.ORDER_ID}`} onClose={() => setDetail(null)}>
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[#d1c5b4]">
                {formatDate(detail.ORD_DATE)} · <Badge value={detail.ORD_STATUS} />
              </div>
              {detail.ORD_STATUS !== "Cancelled" && (
                <button
                  onClick={() => {
                    const refund = detail.payment?.PAY_STATUS === "Completed";
                    if (!confirm(`Cancel order #${detail.ORDER_ID}? Stock goes back to inventory${refund ? " and the payment is refunded" : ""}.`)) return;
                    act(() => api.setOrderStatus(detail.ORDER_ID, "Cancelled"));
                  }}
                  className={`${btnGhost} hover:!text-red-300`}
                >
                  Cancel order
                </button>
              )}
            </div>
            <p className="text-[11px] text-[#d1c5b4]/70 -mt-3">
              Status follows the payment and shipment: confirm payment → Paid, create shipment → Shipped, deliver shipment → Delivered.
            </p>
            <ErrorNote message={error} />

            <div className="grid grid-cols-2 gap-3 text-[#d1c5b4]">
              <div className="p-3 bg-[#131313] rounded border border-[#2a2a2a] space-y-0.5">
                <p className="text-[10px] uppercase text-[#b89552]">Customer</p>
                <p className="text-[#e5e2e1]">{detail.CUST_FNAME} {detail.CUST_LNAME}</p>
                <p>{detail.CUST_EMAIL}</p>
                <p>{detail.CUST_PHONE}</p>
              </div>
              <div className="p-3 bg-[#131313] rounded border border-[#2a2a2a] space-y-0.5">
                <p className="text-[10px] uppercase text-[#b89552]">{detail.ADDR_TYPE} address</p>
                <p className="text-[#e5e2e1]">{detail.ADDR_LINE1}</p>
                <p>{detail.ADDR_CITY}{detail.ADDR_STATE ? `, ${detail.ADDR_STATE}` : ""} {detail.ADDR_POSTAL}</p>
              </div>
            </div>

            {detail.ORD_NOTES && <p className="text-[#d1c5b4]">Note: <span className="text-[#e5e2e1]">{detail.ORD_NOTES}</span></p>}

            <div className="border border-[#2a2a2a] rounded">
              <Table head={["Item", "Qty", "Unit", "Discount", "Line"]}>
                {detail.items.map((i) => (
                  <tr key={i.PRODUCT_ID}>
                    <td className={tdCls}>{i.PROD_NAME}<span className="block text-[10px] text-[#d1c5b4] font-mono">{i.PROD_SKU}</span></td>
                    <td className={`${tdCls} font-mono`}>{i.OI_QTY}</td>
                    <td className={`${tdCls} font-mono`}>{formatPKR(i.OI_UNIT_PRICE)}</td>
                    <td className={`${tdCls} font-mono`}>{i.OI_DISCOUNT ? `-${formatPKR(i.OI_DISCOUNT)}` : "—"}</td>
                    <td className={`${tdCls} font-mono`}>{formatPKR(i.OI_LINE_TOTAL)}</td>
                  </tr>
                ))}
              </Table>
              <div className="px-4 py-2 border-t border-[#2a2a2a] flex justify-between text-sm">
                <span className="text-[#d1c5b4]">ORD_TOTAL</span>
                <span className="font-mono text-[#e8c179]">{formatPKR(detail.ORD_TOTAL)}</span>
              </div>
            </div>

            {/* PAYMENT */}
            {detail.payment && (
              <div className="p-3 bg-[#131313] rounded border border-[#2a2a2a] flex flex-wrap items-center justify-between gap-3">
                <div className="text-[#d1c5b4] space-y-0.5">
                  <p className="text-[10px] uppercase text-[#b89552]">Payment</p>
                  <p className="text-[#e5e2e1]">{detail.payment.PAY_METHOD} · {formatPKR(detail.payment.PAY_AMOUNT)}</p>
                  <p>
                    {detail.payment.PAY_REF ? `Ref ${detail.payment.PAY_REF}` : "No reference"}
                    {detail.payment.PAY_DATE ? ` · ${formatDate(detail.payment.PAY_DATE)}` : ""}
                  </p>
                </div>
                <StatusStep
                  value={detail.payment.PAY_STATUS}
                  next={PAY_NEXT[detail.payment.PAY_STATUS]}
                  disabled={detail.ORD_STATUS === "Cancelled"}
                  onChange={(s) => act(() => api.setPaymentStatus(detail.ORDER_ID, s))}
                />
              </div>
            )}

            {/* SHIPMENTS */}
            <div className="space-y-2">
              <p className="text-[10px] uppercase text-[#b89552]">Shipments</p>
              {detail.shipments.length === 0 && <p className="text-[#d1c5b4]">Not shipped yet.</p>}
              {detail.shipments.map((s) => (
                <div key={s.SHIP_ID} className="p-3 bg-[#131313] rounded border border-[#2a2a2a] flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[#d1c5b4]">
                    <span className="text-[#e5e2e1]">{s.CAR_NAME}</span> · <span className="font-mono">{s.SHIP_TRACKING}</span>
                    <span className="block text-[10px]">
                      shipped {formatDate(s.SHIP_DATE)}{s.SHIP_DELIVERED ? ` · delivered ${formatDate(s.SHIP_DELIVERED)}` : ""}
                    </span>
                  </div>
                  <StatusStep
                    value={s.SHIP_STATUS}
                    next={SHIP_NEXT[s.SHIP_STATUS]}
                    disabled={detail.ORD_STATUS === "Cancelled"}
                    onChange={(st) => act(() => api.setShipmentStatus(s.SHIP_ID, st))}
                  />
                </div>
              ))}

              {shipBlocker(detail) ? (
                <p className="text-[11px] text-[#d1c5b4]/70">{shipBlocker(detail)}</p>
              ) : (
                <form
                  noValidate
                  onSubmit={(e) => {
                    e.preventDefault();
                    const v = validateForm(shipForm, ["SHIP_TRACKING"], ["SHIP_TRACKING"]);
                    setErrors(v.errors);
                    if (!v.ok) return;
                    act(() =>
                      api.createShipment({
                        ORDER_ID: detail.ORDER_ID,
                        CARRIER_ID: Number(shipForm.CARRIER_ID),
                        SHIP_TRACKING: (v.data.SHIP_TRACKING as string) || undefined,
                      })
                    );
                  }}
                  className="grid grid-cols-3 gap-2 items-start pt-1"
                >
                  <Field label="Carrier">
                    <select value={shipForm.CARRIER_ID} onChange={(e) => setShipForm({ ...shipForm, CARRIER_ID: e.target.value })} className={inputCls}>
                      {carriers.map((c) => (
                        <option key={c.CARRIER_ID} value={c.CARRIER_ID}>{c.CAR_NAME}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Tracking (optional)" error={errors.SHIP_TRACKING} hint="Blank = auto. Letters, digits, dashes">
                    <input
                      maxLength={30}
                      value={shipForm.SHIP_TRACKING}
                      onChange={(e) => {
                        setShipForm({ ...shipForm, SHIP_TRACKING: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "") });
                        clear("SHIP_TRACKING");
                      }}
                      className={`${inputErr(errors.SHIP_TRACKING)} font-mono`}
                    />
                  </Field>
                  <button type="submit" className={`${btnPrimary} mt-5`}>Create Shipment</button>
                </form>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
