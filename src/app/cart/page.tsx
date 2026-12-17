"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import { api } from "../../lib/api";
import { getCustomer, notifyCartChanged } from "../../lib/session";
import { productImage } from "../../lib/media";
import { validateForm } from "../../lib/validation";
import { formatPKR } from "../../lib/utils";
import { Cart, Customer } from "../../types";

export default function CartPage() {
  const [customer, setCustomerState] = useState<Customer | null>(null);
  const [cart, setCart] = useState<Cart | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [coupon, setCoupon] = useState("");
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    const c = getCustomer();
    setCustomerState(c);
    if (!c) return setLoaded(true);
    api
      .cart(c.CUSTOMER_ID)
      .then((data) => {
        setCart(data);
        setCoupon(data.CART_COUPON || "");
      })
      .catch((e) => setMessage({ text: e.message, error: true }))
      .finally(() => setLoaded(true));
  }, []);

  // run a cart update and refresh state + header count
  const run = async (fn: () => Promise<Cart>, okText?: string) => {
    try {
      const updated = await fn();
      setCart(updated);
      notifyCartChanged();
      setMessage(okText ? { text: okText } : null);
    } catch (e) {
      setMessage({ text: (e as Error).message, error: true });
    }
  };

  if (!loaded) {
    return (
      <div className="bg-obsidian min-h-screen text-warm-ivory flex items-center justify-center font-jost">
        <p className="font-cormorant text-2xl text-antique-gold">Loading bag...</p>
      </div>
    );
  }

  const items = cart?.items || [];
  const id = customer?.CUSTOMER_ID || 0;

  return (
    <div className="bg-obsidian min-h-screen flex flex-col text-warm-ivory font-jost">
      <Header />

      <main className="w-full pt-28 pb-32 flex-1">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-12 lg:px-20">
          <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
            <p className="text-[10px] tracking-[0.32em] uppercase text-antique-gold font-light">YOUR SELECTION</p>
            <h1 className="font-cormorant font-light text-4xl sm:text-5xl text-warm-ivory">Shopping Bag</h1>
            <div className="w-12 h-px bg-antique-gold/40 mx-auto my-3"></div>
          </div>

          {!customer ? (
            <div className="max-w-xl mx-auto text-center py-20 px-8 border border-hairline bg-obsidian-surface/60 space-y-6">
              <h2 className="font-cormorant text-3xl text-warm-ivory">Sign in to view your bag</h2>
              <p className="text-[14px] text-ivory-muted font-light">Your bag is saved to your account.</p>
              <Link
                href="/account?next=/cart"
                className="inline-block px-10 py-3.5 bg-antique-gold text-obsidian text-[11px] tracking-[0.24em] uppercase font-medium hover:bg-antique-gold-light transition-all"
              >
                Sign In
              </Link>
            </div>
          ) : items.length === 0 ? (
            <div className="max-w-xl mx-auto text-center py-20 px-8 border border-hairline bg-obsidian-surface/60 space-y-6">
              <div className="w-16 h-16 rounded-full border border-hairline mx-auto flex items-center justify-center text-antique-gold">
                <span className="material-symbols-outlined text-2xl">work_outline</span>
              </div>
              <h2 className="font-cormorant text-3xl text-warm-ivory">Your Shopping Bag is Empty</h2>
              <Link
                href="/shop"
                className="inline-block px-10 py-3.5 bg-antique-gold text-obsidian text-[11px] tracking-[0.24em] uppercase font-medium hover:bg-antique-gold-light transition-all"
              >
                Explore Full Catalogue
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
              <div className="lg:col-span-8 space-y-6">
                <div className="border border-hairline bg-obsidian-surface/40 divide-y divide-hairline">
                  {items.map((item) => (
                    <div key={item.PRODUCT_ID} className="p-6 sm:p-8 space-y-4">
                      <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-center justify-between">
                        <div className="flex gap-5 items-center">
                          <div className="w-20 h-24 bg-obsidian flex-shrink-0 border border-hairline overflow-hidden">
                            <img src={productImage(item.PROD_SKU)} alt={item.PROD_NAME} className="w-full h-full object-cover" />
                          </div>
                          <div className="space-y-1">
                            <p className="text-[9px] uppercase tracking-[0.2em] text-antique-gold">
                              {item.CAT_NAME} • {item.PROD_SKU}
                            </p>
                            <Link href={`/products/${item.PRODUCT_ID}`}>
                              <h3 className="font-cormorant text-xl text-warm-ivory hover:text-antique-gold transition-colors font-light">
                                {item.PROD_NAME}
                              </h3>
                            </Link>
                            <p className="font-mono text-sm text-antique-gold">{formatPKR(item.CI_UNIT_PRICE)}</p>
                            {item.CI_QTY > item.STOCK && (
                              <p className="text-[11px] text-ruby-crimson">Only {item.STOCK} left in stock</p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-6 w-full sm:w-auto justify-between sm:justify-end">
                          <div className="flex items-center border border-hairline bg-obsidian px-2.5 py-1">
                            <button
                              onClick={() => run(() => api.updateCartItem(id, item.PRODUCT_ID, { CI_QTY: item.CI_QTY - 1 }))}
                              className="text-ivory-muted hover:text-antique-gold px-2 text-xs cursor-pointer"
                            >
                              -
                            </button>
                            <span className="font-mono text-xs px-3">{item.CI_QTY}</span>
                            <button
                              onClick={() => run(() => api.updateCartItem(id, item.PRODUCT_ID, { CI_QTY: item.CI_QTY + 1 }))}
                              disabled={item.CI_QTY >= item.STOCK}
                              className="text-ivory-muted hover:text-antique-gold px-2 text-xs cursor-pointer disabled:opacity-30"
                            >
                              +
                            </button>
                          </div>

                          <span className="font-mono text-sm text-warm-ivory font-medium min-w-[100px] text-right">
                            {formatPKR(item.CI_UNIT_PRICE * item.CI_QTY)}
                          </span>

                          <button
                            onClick={() => run(() => api.removeCartItem(id, item.PRODUCT_ID))}
                            aria-label="Remove item"
                            className="text-ivory-muted hover:text-error transition-colors p-1 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[18px]">close</span>
                          </button>
                        </div>
                      </div>

                      {/* CI_NOTES */}
                      <input
                        type="text"
                        maxLength={255}
                        placeholder="Add a note for this item (e.g. gift wrap)"
                        defaultValue={item.CI_NOTES || ""}
                        onBlur={(e) => {
                          if (e.target.value !== (item.CI_NOTES || "")) {
                            const v = validateForm({ CI_NOTES: e.target.value }, ["CI_NOTES"], ["CI_NOTES"]);
                            if (!v.ok) return setMessage({ text: `${item.PROD_NAME}: ${v.errors.CI_NOTES}`, error: true });
                            run(
                              () => api.updateCartItem(id, item.PRODUCT_ID, { CI_QTY: item.CI_QTY, CI_NOTES: (v.data.CI_NOTES as string) || "" }),
                              "Note saved"
                            );
                          }
                        }}
                        className="w-full bg-obsidian border border-hairline px-3 py-2 text-xs text-warm-ivory placeholder:text-ivory-muted/40 focus:outline-none focus:border-antique-gold"
                      />
                    </div>
                  ))}
                </div>

                <Link href="/shop" className="text-antique-gold hover:underline uppercase text-[11px] tracking-[0.2em]">
                  ← Continue Shopping
                </Link>
              </div>

              <div className="lg:col-span-4 border border-hairline bg-obsidian-surface p-6 sm:p-8 space-y-6">
                <h3 className="font-cormorant text-2xl text-warm-ivory pb-4 border-b border-hairline font-light">Order Summary</h3>

                <div className="space-y-3 text-[13px] text-ivory-muted font-light">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-mono text-warm-ivory">{formatPKR(cart!.SUBTOTAL)}</span>
                  </div>
                  {cart!.DISCOUNT > 0 && (
                    <div className="flex justify-between text-antique-gold">
                      <span>Coupon {cart!.CART_COUPON} (-{cart!.DISCOUNT_PCT}%)</span>
                      <span className="font-mono">-{formatPKR(cart!.DISCOUNT)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Delivery</span>
                    <span className="font-mono text-warm-ivory">Complimentary</span>
                  </div>
                  <div className="pt-4 border-t border-hairline flex justify-between text-base text-warm-ivory font-normal">
                    <span className="uppercase text-xs tracking-[0.2em]">Total</span>
                    <span className="font-mono text-antique-gold text-lg font-medium">{formatPKR(cart!.TOTAL)}</span>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const v = validateForm({ CART_COUPON: coupon }, ["CART_COUPON"], ["CART_COUPON"]);
                    if (!v.ok) return setMessage({ text: v.errors.CART_COUPON, error: true });
                    run(() => api.applyCoupon(id, (v.data.CART_COUPON as string) || ""), coupon ? "Coupon applied" : "Coupon removed");
                  }}
                  className="space-y-2 pt-2"
                >
                  <label className="text-[10px] uppercase tracking-[0.2em] text-ivory-muted block">
                    Coupon code (try PRIVILEGE10 or SALON15)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="e.g. PRIVILEGE10"
                      value={coupon}
                      maxLength={30}
                      onChange={(e) => setCoupon(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ""))}
                      className="flex-1 bg-obsidian border border-hairline px-3 py-2 text-xs text-warm-ivory uppercase focus:outline-none focus:border-antique-gold"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 border border-hairline text-xs uppercase tracking-wider text-warm-ivory hover:border-antique-gold hover:text-antique-gold transition-colors cursor-pointer"
                    >
                      {coupon ? "Apply" : "Clear"}
                    </button>
                  </div>
                </form>

                {message && (
                  <p className={`text-[11px] ${message.error ? "text-error" : "text-antique-gold"}`}>{message.text}</p>
                )}

                <Link
                  href="/checkout"
                  className="block w-full py-4 text-center bg-antique-gold text-obsidian text-[11px] tracking-[0.25em] uppercase font-medium hover:bg-antique-gold-light transition-all duration-200"
                >
                  Proceed to Checkout
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
