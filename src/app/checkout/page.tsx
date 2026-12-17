"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import { api } from "../../lib/api";
import { getCustomer, notifyCartChanged } from "../../lib/session";
import { PAKISTANI_CITIES, productImage } from "../../lib/media";
import FieldError, { errCls } from "../../components/FieldError";
import { apiFieldErrors, CITY_PROVINCE, FieldErrors, validateForm } from "../../lib/validation";
import { formatPKR } from "../../lib/utils";
import { Address, Cart, Customer, PayMethod } from "../../types";

const PAY_OPTIONS: { id: PayMethod; title: string; desc: string }[] = [
  { id: "Cash on Delivery", title: "Cash on Delivery", desc: "Pay the courier when your parcel arrives." },
  { id: "Card", title: "Card (Visa / Mastercard)", desc: "Demo card authorisation — the order is marked paid immediately." },
  { id: "Bank Transfer", title: "Bank Transfer", desc: "Transfer after ordering; we confirm the payment manually." },
];

const inputCls =
  "w-full bg-obsidian border border-hairline px-4 py-2.5 text-warm-ivory focus:outline-none focus:border-antique-gold";
const labelCls = "text-[10px] uppercase tracking-[0.2em] text-ivory-muted block";

export default function CheckoutPage() {
  const router = useRouter();
  const [customer, setCustomerState] = useState<Customer | null>(null);
  const [cart, setCart] = useState<Cart | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressId, setAddressId] = useState<number | "new">("new");
  const [newAddr, setNewAddr] = useState({ ADDR_LINE1: "", ADDR_CITY: "Lahore", ADDR_POSTAL: "", ADDR_TYPE: "Shipping" });
  const [payMethod, setPayMethod] = useState<PayMethod>("Cash on Delivery");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const clearErr = (col: string) => setErrors((e) => (e[col] ? { ...e, [col]: "" } : e));

  useEffect(() => {
    const c = getCustomer();
    if (!c) {
      router.replace("/account?next=/checkout");
      return;
    }
    setCustomerState(c);
    api.cart(c.CUSTOMER_ID).then(setCart).catch((e) => setError(e.message));
    // orders can only be delivered to Shipping addresses
    api.addresses(c.CUSTOMER_ID).then((all) => {
      const list = all.filter((a) => a.ADDR_TYPE === "Shipping");
      setAddresses(list);
      if (list.length) setAddressId(list[0].ADDRESS_ID);
    });
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer || !cart?.items.length) return;
    // check the new address (if any) and the note before sending anything
    const cols = [...(addressId === "new" ? ["ADDR_LINE1", "ADDR_CITY", "ADDR_POSTAL", "ADDR_TYPE"] : []), "ORD_NOTES"];
    const v = validateForm({ ...newAddr, ORD_NOTES: notes }, cols, ["ORD_NOTES"]);
    setErrors(v.errors);
    setError("");
    if (!v.ok) return;
    setSubmitting(true);
    try {
      let useAddressId = addressId;
      if (useAddressId === "new") {
        const { ORD_NOTES: _n, ...addr } = v.data;
        const created = await api.addAddress(customer.CUSTOMER_ID, addr as Partial<Address>);
        useAddressId = created.ADDRESS_ID;
      }
      const order = await api.checkout({
        CUSTOMER_ID: customer.CUSTOMER_ID,
        ADDRESS_ID: useAddressId as number,
        PAY_METHOD: payMethod,
        ORD_NOTES: (v.data.ORD_NOTES as string) || undefined,
      });
      notifyCartChanged();
      router.push(`/order-confirmation/${order.ORDER_ID}`);
    } catch (err) {
      setErrors(apiFieldErrors(err));
      setError((err as Error).message);
      setSubmitting(false);
    }
  };

  const items = cart?.items || [];

  return (
    <div className="bg-obsidian min-h-screen flex flex-col text-warm-ivory font-jost">
      <Header />

      <main className="w-full pt-28 pb-32 flex-1">
        <div className="max-w-[1300px] mx-auto px-6 sm:px-12 lg:px-16">
          <div className="text-center max-w-xl mx-auto mb-14 space-y-3">
            <p className="text-[10px] tracking-[0.32em] uppercase text-antique-gold font-light">CHECKOUT</p>
            <h1 className="font-cormorant font-light text-3xl sm:text-5xl text-warm-ivory">Delivery &amp; Payment</h1>
            <div className="w-12 h-px bg-antique-gold/40 mx-auto"></div>
          </div>

          {cart && items.length === 0 ? (
            <div className="text-center space-y-4 py-16">
              <p className="font-cormorant text-2xl">Your bag is empty.</p>
              <Link href="/shop" className="text-antique-gold underline text-sm">Continue shopping</Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
              <div className="lg:col-span-7 space-y-8">
                {/* 01 Customer */}
                <div className="border border-hairline bg-obsidian-surface/60 p-6 sm:p-8 space-y-3">
                  <div className="flex items-center space-x-3 pb-3 border-b border-hairline">
                    <span className="font-cormorant text-xl text-antique-gold font-light">01</span>
                    <h3 className="font-cormorant text-2xl text-warm-ivory font-light">Customer</h3>
                  </div>
                  {customer && (
                    <div className="text-xs text-ivory-muted font-light space-y-1">
                      <p className="text-warm-ivory text-sm">
                        {customer.CUST_FNAME} {customer.CUST_LNAME}
                      </p>
                      <p>{customer.CUST_EMAIL}</p>
                      <p>{customer.CUST_PHONE}</p>
                    </div>
                  )}
                </div>

                {/* 02 Address */}
                <div className="border border-hairline bg-obsidian-surface/60 p-6 sm:p-8 space-y-5">
                  <div className="flex items-center space-x-3 pb-3 border-b border-hairline">
                    <span className="font-cormorant text-xl text-antique-gold font-light">02</span>
                    <h3 className="font-cormorant text-2xl text-warm-ivory font-light">Delivery Address</h3>
                  </div>

                  <div className="space-y-3">
                    {addresses.map((a) => (
                      <label
                        key={a.ADDRESS_ID}
                        className={`flex items-start gap-4 p-4 border cursor-pointer transition-all ${
                          addressId === a.ADDRESS_ID ? "border-antique-gold bg-obsidian" : "border-hairline bg-obsidian/40 hover:border-antique-gold/40"
                        }`}
                      >
                        <input
                          type="radio"
                          name="address"
                          checked={addressId === a.ADDRESS_ID}
                          onChange={() => setAddressId(a.ADDRESS_ID)}
                          className="mt-1 accent-[#B89552]"
                        />
                        <div className="text-xs font-light">
                          <span className="uppercase tracking-[0.15em] text-[10px] text-antique-gold">{a.ADDR_TYPE}</span>
                          <p className="text-warm-ivory">{a.ADDR_LINE1}</p>
                          <p className="text-ivory-muted">
                            {a.ADDR_CITY}
                            {a.ADDR_STATE ? `, ${a.ADDR_STATE}` : ""} {a.ADDR_POSTAL}
                          </p>
                        </div>
                      </label>
                    ))}
                    <label
                      className={`flex items-center gap-4 p-4 border cursor-pointer transition-all ${
                        addressId === "new" ? "border-antique-gold bg-obsidian" : "border-hairline bg-obsidian/40 hover:border-antique-gold/40"
                      }`}
                    >
                      <input
                        type="radio"
                        name="address"
                        checked={addressId === "new"}
                        onChange={() => setAddressId("new")}
                        className="accent-[#B89552]"
                      />
                      <span className="text-xs uppercase tracking-[0.15em]">Use a new address</span>
                    </label>
                  </div>

                  {addressId === "new" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-light">
                      <div className="space-y-1 sm:col-span-2">
                        <label className={labelCls}>Street Address</label>
                        <input
                          type="text"
                          maxLength={150}
                          placeholder="House / street / area"
                          value={newAddr.ADDR_LINE1}
                          onChange={(e) => {
                            setNewAddr({ ...newAddr, ADDR_LINE1: e.target.value });
                            clearErr("ADDR_LINE1");
                          }}
                          className={inputCls + errCls(errors.ADDR_LINE1)}
                        />
                        <FieldError message={errors.ADDR_LINE1} />
                      </div>
                      <div className="space-y-1">
                        <label className={labelCls}>City</label>
                        <select
                          value={newAddr.ADDR_CITY}
                          onChange={(e) => setNewAddr({ ...newAddr, ADDR_CITY: e.target.value })}
                          className={`${inputCls} cursor-pointer`}
                        >
                          {PAKISTANI_CITIES.map((c) => (
                            <option key={c} value={c} className="bg-obsidian">{c}</option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className={labelCls}>Province</label>
                        <input readOnly value={CITY_PROVINCE[newAddr.ADDR_CITY]} title="Province is set from the city" className={`${inputCls} opacity-60`} />
                      </div>
                      <div className="space-y-1">
                        <label className={labelCls}>Postal Code</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={5}
                          placeholder="5 digits"
                          value={newAddr.ADDR_POSTAL}
                          onChange={(e) => {
                            setNewAddr({ ...newAddr, ADDR_POSTAL: e.target.value.replace(/\D/g, "") });
                            clearErr("ADDR_POSTAL");
                          }}
                          className={`${inputCls} font-mono` + errCls(errors.ADDR_POSTAL)}
                        />
                        <FieldError message={errors.ADDR_POSTAL} />
                      </div>
                      <p className="sm:col-span-2 text-[11px] text-ivory-muted/70">This will be saved as a Shipping address.</p>
                    </div>
                  )}
                </div>

                {/* 03 Payment */}
                <div className="border border-hairline bg-obsidian-surface/60 p-6 sm:p-8 space-y-5">
                  <div className="flex items-center space-x-3 pb-3 border-b border-hairline">
                    <span className="font-cormorant text-xl text-antique-gold font-light">03</span>
                    <h3 className="font-cormorant text-2xl text-warm-ivory font-light">Payment Method</h3>
                  </div>
                  <div className="space-y-3">
                    {PAY_OPTIONS.map((p) => (
                      <label
                        key={p.id}
                        className={`flex items-start gap-4 p-4 border cursor-pointer transition-all ${
                          payMethod === p.id ? "border-antique-gold bg-obsidian" : "border-hairline bg-obsidian/40 hover:border-antique-gold/40"
                        }`}
                      >
                        <input
                          type="radio"
                          name="payMethod"
                          checked={payMethod === p.id}
                          onChange={() => setPayMethod(p.id)}
                          className="mt-1 accent-[#B89552]"
                        />
                        <div className="space-y-1">
                          <span className="text-xs uppercase tracking-[0.15em] text-warm-ivory font-medium block">{p.title}</span>
                          <p className="text-[12px] text-ivory-muted font-light leading-relaxed">{p.desc}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                  <div className="space-y-1">
                    <label className={labelCls}>Order notes (optional)</label>
                    <input
                      type="text"
                      maxLength={255}
                      value={notes}
                      onChange={(e) => {
                        setNotes(e.target.value);
                        clearErr("ORD_NOTES");
                      }}
                      className={`${inputCls} text-xs` + errCls(errors.ORD_NOTES)}
                    />
                    <FieldError message={errors.ORD_NOTES} />
                  </div>
                </div>
              </div>

              {/* Summary */}
              <div className="lg:col-span-5 border border-hairline bg-obsidian-surface p-6 sm:p-8 space-y-6 sticky top-28">
                <h3 className="font-cormorant text-2xl text-warm-ivory pb-4 border-b border-hairline font-light">Order Summary</h3>

                <div className="space-y-4 max-h-72 overflow-y-auto divide-y divide-hairline/60">
                  {items.map((i) => (
                    <div key={i.PRODUCT_ID} className="pt-3 first:pt-0 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-14 bg-obsidian flex-shrink-0 border border-hairline overflow-hidden">
                          <img src={productImage(i.PROD_SKU)} alt={i.PROD_NAME} className="w-full h-full object-cover" />
                        </div>
                        <div>
                          <p className="text-xs text-warm-ivory font-light leading-snug">{i.PROD_NAME}</p>
                          <p className="text-[10px] text-ivory-muted">Qty: {i.CI_QTY}</p>
                        </div>
                      </div>
                      <span className="font-mono text-xs text-antique-gold font-medium">{formatPKR(i.CI_UNIT_PRICE * i.CI_QTY)}</span>
                    </div>
                  ))}
                </div>

                {cart && (
                  <div className="pt-4 border-t border-hairline space-y-2 text-xs text-ivory-muted font-light">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span className="font-mono text-warm-ivory">{formatPKR(cart.SUBTOTAL)}</span>
                    </div>
                    {cart.DISCOUNT > 0 && (
                      <div className="flex justify-between text-antique-gold">
                        <span>Coupon {cart.CART_COUPON}</span>
                        <span className="font-mono">-{formatPKR(cart.DISCOUNT)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Delivery</span>
                      <span className="font-mono text-warm-ivory">Complimentary</span>
                    </div>
                    <div className="pt-3 border-t border-hairline flex justify-between text-sm text-warm-ivory font-normal">
                      <span className="uppercase text-xs tracking-wider">Total</span>
                      <span className="font-mono text-antique-gold text-lg font-medium">{formatPKR(cart.TOTAL)}</span>
                    </div>
                  </div>
                )}

                {Object.values(errors).some(Boolean) ? (
                  <p className="text-[12px] text-error">Please fix the highlighted fields.</p>
                ) : (
                  error && <p className="text-[12px] text-error">{error}</p>
                )}

                <button
                  type="submit"
                  disabled={submitting || items.length === 0}
                  className="w-full py-4 text-center bg-antique-gold text-obsidian text-[11px] tracking-[0.25em] uppercase font-medium hover:bg-antique-gold-light transition-all disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? "Placing Order..." : "Place Order"}
                </button>
                <p className="text-[10px] text-center text-ivory-muted/70">Demo store — no real payment is taken.</p>
              </div>
            </form>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
