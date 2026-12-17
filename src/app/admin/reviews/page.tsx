"use client";

import Link from "next/link";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { Review } from "@/types";
import { btnGhost, ErrorNote, PageHeader, Panel, runAction, Table, tdCls, useLoad } from "@/components/admin/ui";

export default function AdminReviewsPage() {
  const { data: reviews, error, setError, reload } = useLoad<Review[]>(() => api.reviews(), []);

  return (
    <div className="space-y-6">
      <PageHeader title="Reviews" subtitle="REVIEW table — customer ratings per product. Remove anything inappropriate." />
      <ErrorNote message={error} />
      <Panel>
        <Table head={["Date", "Product", "Customer", "Rating", "Review", ""]}>
          {reviews.map((r) => (
            <tr key={r.REVIEW_ID} className="hover:bg-[#201f1f]/50 align-top">
              <td className={`${tdCls} whitespace-nowrap`}>{formatDate(r.REV_DATE)}</td>
              <td className={tdCls}>
                <Link href={`/products/${r.PRODUCT_ID}`} target="_blank" className="hover:text-[#e8c179]">
                  {r.PROD_NAME}
                </Link>
                <span className="block text-[10px] text-[#d1c5b4] font-mono">{r.PROD_SKU}</span>
              </td>
              <td className={tdCls}>{r.CUST_FNAME} {r.CUST_LNAME}</td>
              <td className={`${tdCls} text-[#e8c179] whitespace-nowrap`}>{"★".repeat(r.REV_RATING)}</td>
              <td className={`${tdCls} max-w-md`}>
                {r.REV_TITLE && <p className="font-medium">{r.REV_TITLE}</p>}
                <p className="text-[#d1c5b4]">{r.REV_BODY}</p>
              </td>
              <td className={`${tdCls} text-right`}>
                <button
                  onClick={() => confirm("Delete this review?") && runAction(() => api.deleteReview(r.REVIEW_ID), reload, setError)}
                  className={`${btnGhost} hover:!text-red-300`}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </Table>
        {reviews.length === 0 && <p className="p-4 text-xs text-[#d1c5b4]">No reviews yet.</p>}
      </Panel>
    </div>
  );
}
