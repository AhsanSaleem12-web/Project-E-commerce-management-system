"use client";

import { api } from "@/lib/api";
import { formatPKR } from "@/lib/utils";
import { FinanceReport } from "@/types";
import { Badge, ErrorNote, PageHeader, Panel, Table, tdCls, useLoad } from "@/components/admin/ui";

function Row({ label, value, strong, minus, note }: { label: string; value: number; strong?: boolean; minus?: boolean; note?: string }) {
  return (
    <div className={`flex justify-between py-2 text-xs ${strong ? "border-t border-[#2a2a2a] font-semibold text-[#e5e2e1]" : "text-[#d1c5b4]"}`}>
      <span>
        {label}
        {note && <span className="block text-[10px] text-[#d1c5b4]/60 font-normal">{note}</span>}
      </span>
      <span className={`font-mono ${strong ? "text-[#e8c179]" : ""}`}>
        {minus ? "− " : ""}
        {formatPKR(value)}
      </span>
    </div>
  );
}

export default function AdminFinancePage() {
  const { data, error } = useLoad<FinanceReport | null>(() => api.finance(), null);
  const s = data?.sales;
  const a = data?.accounts;

  // Accounts must add up: every non-cancelled order's money is either collected, receivable or failed.
  // (Completed payments only exist on non-cancelled orders: cancelling turns them into Refunded.)
  const reconciled = s && a ? Math.abs(s.NET_SALES - (a.COLLECTED + a.RECEIVABLE + a.FAILED_OPEN)) < 0.01 : true;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance & Accounts"
        subtitle="Revenue from ORDER_ITEM, money status from PAYMENT, cost from PRODUCT_SUPPLIER, stock value from INVENTORY. Cancelled orders are excluded from revenue."
      />
      <ErrorNote message={error} />

      {s && a && data && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[
              { label: "Net Sales", value: formatPKR(s.NET_SALES), sub: `${s.ORDERS} orders · ${s.UNITS_SOLD} units` },
              { label: "Gross Profit", value: formatPKR(s.GROSS_PROFIT), sub: `${s.MARGIN_PCT}% margin` },
              { label: "Cash Collected", value: formatPKR(a.COLLECTED), sub: "payments completed" },
              { label: "Receivable", value: formatPKR(a.RECEIVABLE), sub: "awaiting payment" },
            ].map((k) => (
              <div key={k.label} className="p-5 bg-[#1c1b1b] border border-[#2a2a2a] rounded space-y-1">
                <span className="text-[10px] uppercase tracking-wider text-[#d1c5b4]">{k.label}</span>
                <p className="text-2xl font-semibold text-[#e5e2e1] font-mono">{k.value}</p>
                <p className="text-[11px] text-[#d1c5b4]/70">{k.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <Panel title="Profit & Loss">
              <div className="p-4">
                <Row label="Gross sales" value={s.GROSS_SALES} note="quantity × unit price" />
                <Row label="Coupon discounts" value={s.DISCOUNTS} minus />
                <Row label="Net sales" value={s.NET_SALES} strong />
                <Row label="Cost of goods sold" value={s.COGS} minus note="units sold × preferred supplier cost" />
                <Row label="Gross profit" value={s.GROSS_PROFIT} strong />
              </div>
            </Panel>

            <Panel title="Accounts (where the money is)">
              <div className="p-4">
                <Row label="Collected" value={a.COLLECTED} note="PAY_STATUS = Completed" />
                <Row label="Receivable" value={a.RECEIVABLE} note="pending payments on open orders" />
                {a.FAILED_OPEN > 0 && <Row label="Failed (open orders)" value={a.FAILED_OPEN} />}
                <Row label="Net sales" value={a.COLLECTED + a.RECEIVABLE + a.FAILED_OPEN} strong />
                <div className="pt-3 text-[11px]">
                  {reconciled ? (
                    <span className="text-emerald-300">✓ Reconciles with net sales from orders</span>
                  ) : (
                    <span className="text-red-300">✗ Does not match net sales — check payments</span>
                  )}
                </div>
                <div className="pt-3 border-t border-[#2a2a2a] mt-3">
                  <Row label="Refunded (cancelled orders)" value={a.REFUNDED} />
                  <Row label="Value of cancelled orders" value={a.CANCELLED_VALUE} />
                </div>
              </div>
            </Panel>

            <Panel title="Inventory Value">
              <div className="p-4">
                <div className="flex justify-between py-2 text-xs text-[#d1c5b4]">
                  <span>Units on hand</span>
                  <span className="font-mono">{data.stock.UNITS_ON_HAND}</span>
                </div>
                <Row label="Value at cost" value={data.stock.VALUE_AT_COST} note="qty × supplier cost" />
                <Row label="Value at retail" value={data.stock.VALUE_AT_RETAIL} note="qty × PROD_PRICE" />
                <Row label="Potential margin in stock" value={data.stock.VALUE_AT_RETAIL - data.stock.VALUE_AT_COST} strong />
              </div>
            </Panel>
          </div>

          <Panel title="Payments by Method & Status">
            <Table head={["Method", "Status", "Payments", "Amount"]}>
              {data.byMethod.map((m) => (
                <tr key={`${m.PAY_METHOD}-${m.PAY_STATUS}`}>
                  <td className={tdCls}>{m.PAY_METHOD}</td>
                  <td className={tdCls}><Badge value={m.PAY_STATUS} /></td>
                  <td className={`${tdCls} font-mono`}>{m.N}</td>
                  <td className={`${tdCls} font-mono`}>{formatPKR(m.AMOUNT)}</td>
                </tr>
              ))}
            </Table>
          </Panel>

          <Panel title="Profit by Product">
            <Table head={["Product", "Units", "Unit Cost", "Price", "Net Sales", "COGS", "Profit"]}>
              {data.byProduct.map((p) => (
                <tr key={p.PRODUCT_ID}>
                  <td className={tdCls}>
                    {p.PROD_NAME}
                    <span className="block text-[10px] text-[#d1c5b4] font-mono">{p.PROD_SKU}</span>
                  </td>
                  <td className={`${tdCls} font-mono`}>{p.UNITS}</td>
                  <td className={`${tdCls} font-mono`}>{formatPKR(p.UNIT_COST)}</td>
                  <td className={`${tdCls} font-mono`}>{formatPKR(p.PROD_PRICE)}</td>
                  <td className={`${tdCls} font-mono`}>{formatPKR(p.NET_SALES)}</td>
                  <td className={`${tdCls} font-mono`}>{formatPKR(p.COGS)}</td>
                  <td className={`${tdCls} font-mono ${p.PROFIT >= 0 ? "text-emerald-300" : "text-red-300"}`}>{formatPKR(p.PROFIT)}</td>
                </tr>
              ))}
            </Table>
          </Panel>
        </>
      )}
    </div>
  );
}
