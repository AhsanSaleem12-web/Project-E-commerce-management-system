"use client";

import Link from "next/link";
import { api } from "@/lib/api";
import { formatDate, formatPKR } from "@/lib/utils";
import { ReportSummary } from "@/types";
import { Badge, ErrorNote, PageHeader, Panel, Table, tdCls, useLoad } from "@/components/admin/ui";

export default function AdminOverviewPage() {
  const { data, error } = useLoad<ReportSummary | null>(() => api.summary(), null);
  const t = data?.totals;

  const stats = t
    ? [
        { label: "Revenue", value: formatPKR(t.REVENUE), icon: "payments" },
        { label: "Orders", value: t.ORDER_COUNT, icon: "shopping_cart", sub: `${t.OPEN_ORDERS} awaiting shipment` },
        { label: "Customers", value: t.CUSTOMER_COUNT, icon: "group" },
        { label: "Active Products", value: t.ACTIVE_PRODUCTS, icon: "inventory_2", sub: `${t.UNITS_IN_STOCK} units in stock` },
      ]
    : [];

  return (
    <div className="space-y-6">
      <PageHeader title="Overview" subtitle="Live figures from the MySQL database." />
      <ErrorNote message={error} />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="p-5 bg-[#1c1b1b] border border-[#2a2a2a] rounded space-y-2">
            <div className="flex items-center justify-between text-[#d1c5b4]">
              <span className="text-[10px] uppercase tracking-wider">{s.label}</span>
              <span className="material-symbols-outlined text-[18px] text-[#b89552]">{s.icon}</span>
            </div>
            <p className="text-2xl font-semibold text-[#e5e2e1] font-mono">{s.value}</p>
            {s.sub && <p className="text-[11px] text-[#d1c5b4]/70">{s.sub}</p>}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Panel title="Recent Orders" action={<Link href="/admin/orders" className="text-xs text-[#e8c179]">All orders →</Link>}>
          <Table head={["Order", "Customer", "Date", "Status", "Total"]}>
            {data?.recentOrders.map((o) => (
              <tr key={o.ORDER_ID}>
                <td className={`${tdCls} font-mono text-[#e8c179]`}>#{o.ORDER_ID}</td>
                <td className={tdCls}>{o.CUST_FNAME} {o.CUST_LNAME}</td>
                <td className={tdCls}>{formatDate(o.ORD_DATE)}</td>
                <td className={tdCls}><Badge value={o.ORD_STATUS} /></td>
                <td className={`${tdCls} font-mono`}>{formatPKR(o.ORD_TOTAL)}</td>
              </tr>
            ))}
          </Table>
        </Panel>

        <Panel title="Low Stock (at or below reorder level)" action={<Link href="/admin/inventory" className="text-xs text-[#e8c179]">Inventory →</Link>}>
          {data && data.lowStock.length === 0 ? (
            <p className="p-4 text-xs text-[#d1c5b4]">Everything is above its reorder level.</p>
          ) : (
            <Table head={["Product", "Warehouse", "Qty", "Reorder at"]}>
              {data?.lowStock.map((r) => (
                <tr key={`${r.WAREHOUSE_ID}-${r.PRODUCT_ID}`}>
                  <td className={tdCls}>
                    {r.PROD_NAME}
                    <span className="block text-[10px] text-[#d1c5b4] font-mono">{r.PROD_SKU}</span>
                  </td>
                  <td className={tdCls}>{r.WH_NAME}</td>
                  <td className={`${tdCls} font-mono ${r.INV_QTY === 0 ? "text-red-300" : "text-amber-300"}`}>{r.INV_QTY}</td>
                  <td className={`${tdCls} font-mono`}>{r.INV_REORDER_LVL}</td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
      </div>
    </div>
  );
}
