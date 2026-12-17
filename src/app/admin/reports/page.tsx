"use client";

import { api } from "@/lib/api";
import { formatPKR } from "@/lib/utils";
import { ReportSummary } from "@/types";
import { Badge, ErrorNote, PageHeader, Panel, Table, tdCls, useLoad } from "@/components/admin/ui";

export default function AdminReportsPage() {
  const { data, error } = useLoad<ReportSummary | null>(() => api.summary(), null);
  const maxCat = Math.max(1, ...(data?.byCategory.map((c) => c.REVENUE) || [1]));

  return (
    <div className="space-y-6">
      <PageHeader title="Reports" subtitle="Aggregated with SQL over ORDERS, ORDER_ITEM, PRODUCT and CATEGORY (cancelled orders excluded)." />
      <ErrorNote message={error} />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Panel title="Revenue by Category">
          <div className="p-4 space-y-3">
            {data?.byCategory.map((c) => (
              <div key={c.CAT_NAME} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-[#e5e2e1]">{c.CAT_NAME}</span>
                  <span className="font-mono text-[#d1c5b4]">
                    {formatPKR(c.REVENUE)} · {c.UNITS} units
                  </span>
                </div>
                <div className="h-2 bg-[#131313] rounded">
                  <div className="h-2 rounded bg-[#b89552]" style={{ width: `${(c.REVENUE / maxCat) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Orders by Status">
          <div className="p-4 flex flex-wrap gap-3">
            {data?.byStatus.map((s) => (
              <div key={s.ORD_STATUS} className="px-4 py-3 bg-[#131313] border border-[#2a2a2a] rounded text-center space-y-1">
                <Badge value={s.ORD_STATUS} />
                <p className="text-xl font-mono text-[#e5e2e1]">{s.N}</p>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Panel title="Top 5 Products by Revenue">
        <Table head={["Product", "SKU", "Units Sold", "Revenue"]}>
          {data?.topProducts.map((p) => (
            <tr key={p.PRODUCT_ID}>
              <td className={tdCls}>{p.PROD_NAME}</td>
              <td className={`${tdCls} font-mono text-[#d1c5b4]`}>{p.PROD_SKU}</td>
              <td className={`${tdCls} font-mono`}>{p.UNITS}</td>
              <td className={`${tdCls} font-mono text-[#e8c179]`}>{formatPKR(p.REVENUE)}</td>
            </tr>
          ))}
        </Table>
      </Panel>
    </div>
  );
}
