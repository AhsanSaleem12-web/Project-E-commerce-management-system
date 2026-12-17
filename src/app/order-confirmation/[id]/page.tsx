"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { api } from "@/lib/api";
import { productImage } from "@/lib/media";
import { formatPKR, formatDate } from "@/lib/utils";
import { OrderDetail } from "@/types";

export default function OrderConfirmationPage({ params }: { params: { id: string } }) {
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.order(params.id).then(setOrder).catch((e) => setError(e.message));
  }, [params.id]);

  if (!order) {
    return (
      <div className="bg-obsidian min-h-screen text-warm-ivory flex items-center justify-center font-jost">
        <p className="font-cormorant text-2xl text-antique-gold">{error || "Loading order..."}</p>
      </div>
    );
  }

  return (
    <div className="bg-obsidian min-h-screen flex flex-col text-warm-ivory font-jost">
      <Header />

      <main className="w-full pt-28 pb-32 flex-1">
        <div className="max-w-3xl mx-auto px-6 sm:px-10">
          <div className="text-center space-y-4 mb-12">
            <div className="w-16 h-16 rounded-full border border-antique-gold/60 mx-auto flex items-center justify-center text-antique-gold bg-obsidian-surface">
              <span className="material-symbols-outlined text-3xl">verified</span>
            </div>
            <p className="text-[10px] tracking-[0.32em] uppercase text-antique-gold font-light">ORDER CONFIRMED</p>
            <h1 className="font-cormorant font-light text-4xl sm:text-5xl text-warm-ivory">Thank you, {order.CUST_FNAME}</h1>
            <p className="text-sm text-ivory-muted font-light max-w-lg mx-auto leading-relaxed">
              Your order <strong className="text-antique-gold font-mono font-medium">#{order.ORDER_ID}</strong> has been placed.
            </p>
          </div>

          <div className="border border-hairline bg-obsidian-surface p-6 sm:p-10 space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-3 pb-6 border-b border-hairline gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-ivory-muted">Order</p>
                <p className="font-mono text-xl text-antique-gold font-medium">#{order.ORDER_ID}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-ivory-muted">Date</p>
                <p className="text-xs text-warm-ivory font-mono">{formatDate(order.ORD_DATE)}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-ivory-muted">Status</p>
                <span className="inline-block mt-1 text-[11px] px-2.5 py-0.5 rounded bg-surface-tint/20 text-surface-tint font-mono">
                  {order.ORD_STATUS}
                </span>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-xs uppercase tracking-[0.2em] text-warm-ivory font-medium">Items</h3>
              <div className="divide-y divide-hairline">
                {order.items.map((i) => (
                  <div key={i.PRODUCT_ID} className="py-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 bg-obsidian border border-hairline overflow-hidden flex-shrink-0">
                        <img src={productImage(i.PROD_SKU)} alt={i.PROD_NAME} className="w-full h-full object-cover" />
                      </div>
                      <div>
                        <h4 className="font-cormorant text-lg text-warm-ivory">{i.PROD_NAME}</h4>
                        <p className="text-[11px] text-ivory-muted font-light">
                          {i.OI_QTY} × {formatPKR(i.OI_UNIT_PRICE)}
                          {i.OI_DISCOUNT > 0 && ` · discount -${formatPKR(i.OI_DISCOUNT)}`}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-sm text-antique-gold">{formatPKR(i.OI_LINE_TOTAL)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-hairline flex justify-between items-center text-sm">
              <span className="uppercase text-xs tracking-wider text-ivory-muted">Order Total</span>
              <span className="font-mono text-xl text-antique-gold font-medium">{formatPKR(order.ORD_TOTAL)}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 border border-hairline bg-obsidian/60 space-y-1 text-xs font-light text-ivory-muted">
                <p className="uppercase text-[10px] tracking-[0.2em] text-antique-gold font-normal">Delivery Address</p>
                <p className="text-warm-ivory">{order.CUST_FNAME} {order.CUST_LNAME}</p>
                <p>{order.ADDR_LINE1}</p>
                <p>{order.ADDR_CITY}{order.ADDR_STATE ? `, ${order.ADDR_STATE}` : ""} {order.ADDR_POSTAL}</p>
                {order.CUST_PHONE && <p>{order.CUST_PHONE}</p>}
              </div>
              {order.payment && (
                <div className="p-4 border border-hairline bg-obsidian/60 space-y-1 text-xs font-light text-ivory-muted">
                  <p className="uppercase text-[10px] tracking-[0.2em] text-antique-gold font-normal">Payment</p>
                  <p className="text-warm-ivory">{order.payment.PAY_METHOD}</p>
                  <p>Status: {order.payment.PAY_STATUS}</p>
                  {order.payment.PAY_REF && <p className="font-mono">Ref: {order.payment.PAY_REF}</p>}
                </div>
              )}
            </div>

            {order.shipments.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs uppercase tracking-[0.2em] text-warm-ivory font-medium">Shipments</h3>
                {order.shipments.map((s) => (
                  <div key={s.SHIP_ID} className="p-4 border border-hairline bg-obsidian/60 text-xs font-light text-ivory-muted flex flex-wrap justify-between gap-2">
                    <span className="text-warm-ivory">
                      {s.CAR_NAME} {s.CAR_SERVICE ? `· ${s.CAR_SERVICE}` : ""}
                    </span>
                    <span className="font-mono">
                      {s.CAR_TRACK_URL && s.SHIP_TRACKING ? (
                        <a href={`${s.CAR_TRACK_URL}${s.SHIP_TRACKING}`} target="_blank" rel="noreferrer" className="text-antique-gold underline">
                          {s.SHIP_TRACKING}
                        </a>
                      ) : (
                        s.SHIP_TRACKING
                      )}
                    </span>
                    <span>
                      {s.SHIP_STATUS}
                      {s.SHIP_DELIVERED ? ` on ${formatDate(s.SHIP_DELIVERED)}` : ` · shipped ${formatDate(s.SHIP_DATE)}`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/account"
              className="px-8 py-3.5 bg-antique-gold text-obsidian text-[11px] tracking-[0.22em] uppercase font-medium hover:bg-antique-gold-light transition-all"
            >
              View My Orders
            </Link>
            <Link
              href="/shop"
              className="px-8 py-3.5 border border-hairline text-warm-ivory text-[11px] tracking-[0.22em] uppercase hover:border-antique-gold transition-all"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
