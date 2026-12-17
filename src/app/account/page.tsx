"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import FieldError, { errCls } from "../../components/FieldError";
import { api } from "../../lib/api";
import { getCustomer, setCustomer } from "../../lib/session";
import { PAKISTANI_CITIES } from "../../lib/media";
import { apiFieldErrors, CITY_PROVINCE, FieldErrors, validateForm } from "../../lib/validation";
import { formatPKR, formatDate } from "../../lib/utils";
import { Address, Customer, Order } from "../../types";

const inputCls =
  "w-full bg-obsidian border border-hairline px-4 py-2.5 text-xs text-warm-ivory focus:outline-none focus:border-antique-gold";
const labelCls = "text-[10px] uppercase tracking-[0.2em] text-ivory-muted block";
const emptyAddr = { ADDR_LINE1: "", ADDR_CITY: "Karachi", ADDR_POSTAL: "", ADDR_TYPE: "Shipping" };
const ADDRESS_COLS = ["ADDR_LINE1", "ADDR_CITY", "ADDR_POSTAL", "ADDR_TYPE"];

export default function AccountPage() {
  const router = useRouter();
  const [user, setUser] = useState<Customer | null>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [loginEmail, setLoginEmail] = useState("");
  const [reg, setReg] = useState({ CUST_FNAME: "", CUST_LNAME: "", CUST_EMAIL: "", CUST_PHONE: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");

  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [editing, setEditing] = useState(false);
  const [profile, setProfile] = useState({ CUST_FNAME: "", CUST_LNAME: "", CUST_EMAIL: "", CUST_PHONE: "" });
  const [newAddr, setNewAddr] = useState(emptyAddr);
  const [showAddrForm, setShowAddrForm] = useState(false);

  const loadDashboard = (c: Customer) => {
    api.customerOrders(c.CUSTOMER_ID).then(setOrders).catch(() => setOrders([]));
    api.addresses(c.CUSTOMER_ID).then(setAddresses).catch(() => setAddresses([]));
  };

  useEffect(() => {
    const c = getCustomer();
    setUser(c);
    if (c) loadDashboard(c);
    setReady(true);
  }, []);

  // clears a field's message as soon as the user edits it
  const clearErr = (col: string) => setErrors((e) => (e[col] ? { ...e, [col]: "" } : e));

  const signedIn = (c: Customer) => {
    setCustomer(c);
    setUser(c);
    setError("");
    setErrors({});
    const next = new URLSearchParams(window.location.search).get("next");
    if (next && next.startsWith("/")) router.push(next);
    else loadDashboard(c);
  };

  const fail = (err: unknown) => {
    setErrors(apiFieldErrors(err));
    setError((err as Error).message);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateForm({ CUST_EMAIL: loginEmail }, ["CUST_EMAIL"]);
    setErrors(v.errors);
    setError("");
    if (!v.ok) return;
    try {
      signedIn(await api.login(v.data.CUST_EMAIL as string));
    } catch (err) {
      fail(err);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateForm(reg, ["CUST_FNAME", "CUST_LNAME", "CUST_EMAIL", "CUST_PHONE"]);
    setErrors(v.errors);
    setError("");
    if (!v.ok) return;
    try {
      signedIn(await api.register(v.data as Partial<Customer>));
    } catch (err) {
      fail(err);
    }
  };

  const handleLogout = () => {
    setCustomer(null);
    setUser(null);
    setOrders([]);
    setAddresses([]);
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const v = validateForm(profile, ["CUST_FNAME", "CUST_LNAME", "CUST_EMAIL", "CUST_PHONE"]);
    setErrors(v.errors);
    setError("");
    if (!v.ok) return;
    try {
      const updated = await api.updateCustomer(user.CUSTOMER_ID, v.data as Partial<Customer>);
      setCustomer(updated);
      setUser(updated);
      setEditing(false);
    } catch (err) {
      fail(err);
    }
  };

  const addAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const v = validateForm(newAddr, ADDRESS_COLS);
    setErrors(v.errors);
    setError("");
    if (!v.ok) return;
    try {
      await api.addAddress(user.CUSTOMER_ID, v.data as Partial<Address>);
      setNewAddr(emptyAddr);
      setShowAddrForm(false);
      setAddresses(await api.addresses(user.CUSTOMER_ID));
    } catch (err) {
      fail(err);
    }
  };

  const removeAddress = async (id: number) => {
    if (!user) return;
    try {
      await api.deleteAddress(id);
      setAddresses(await api.addresses(user.CUSTOMER_ID));
    } catch (err) {
      fail(err);
    }
  };

  if (!ready) return null;

  return (
    <div className="bg-obsidian min-h-screen flex flex-col text-warm-ivory font-jost">
      <Header />

      <main className="w-full pt-28 pb-32 flex-1">
        <div className="max-w-[1300px] mx-auto px-6 sm:px-12 lg:px-16">
          {!user ? (
            <div className="max-w-md mx-auto border border-hairline bg-obsidian-surface p-8 sm:p-10 space-y-6">
              <div className="text-center space-y-2">
                <span className="font-cormorant text-4xl text-antique-gold font-light">V</span>
                <h1 className="font-cormorant text-2xl uppercase tracking-[0.15em] text-warm-ivory">
                  {mode === "login" ? "Sign In" : "Create Account"}
                </h1>
              </div>

              <div className="grid grid-cols-2 border border-hairline text-[10px] uppercase tracking-[0.2em]">
                {(["login", "register"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setMode(m);
                      setError("");
                      setErrors({});
                    }}
                    className={`py-2.5 cursor-pointer ${mode === m ? "bg-antique-gold text-obsidian" : "text-ivory-muted hover:text-warm-ivory"}`}
                  >
                    {m === "login" ? "Sign In" : "Register"}
                  </button>
                ))}
              </div>

              {mode === "login" ? (
                <form onSubmit={handleLogin} noValidate className="space-y-4">
                  <div className="space-y-1">
                    <label className={labelCls}>Email</label>
                    <input
                      type="email"
                      maxLength={120}
                      autoComplete="email"
                      value={loginEmail}
                      onChange={(e) => {
                        setLoginEmail(e.target.value);
                        clearErr("CUST_EMAIL");
                      }}
                      className={inputCls + errCls(errors.CUST_EMAIL)}
                    />
                    <FieldError message={errors.CUST_EMAIL} />
                  </div>
                  <button type="submit" className="w-full py-3.5 bg-antique-gold text-obsidian text-[11px] tracking-[0.22em] uppercase font-medium hover:bg-antique-gold-light transition-all cursor-pointer">
                    Sign In
                  </button>
                  <p className="text-[10px] text-ivory-muted/70 text-center">Demo account: jahangir.tareen@estate.pk</p>
                </form>
              ) : (
                <form onSubmit={handleRegister} noValidate className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className={labelCls}>First Name</label>
                      <input
                        type="text"
                        maxLength={50}
                        autoComplete="given-name"
                        value={reg.CUST_FNAME}
                        onChange={(e) => {
                          setReg({ ...reg, CUST_FNAME: e.target.value });
                          clearErr("CUST_FNAME");
                        }}
                        className={inputCls + errCls(errors.CUST_FNAME)}
                      />
                      <FieldError message={errors.CUST_FNAME} />
                    </div>
                    <div className="space-y-1">
                      <label className={labelCls}>Last Name</label>
                      <input
                        type="text"
                        maxLength={50}
                        autoComplete="family-name"
                        value={reg.CUST_LNAME}
                        onChange={(e) => {
                          setReg({ ...reg, CUST_LNAME: e.target.value });
                          clearErr("CUST_LNAME");
                        }}
                        className={inputCls + errCls(errors.CUST_LNAME)}
                      />
                      <FieldError message={errors.CUST_LNAME} />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className={labelCls}>Email</label>
                    <input
                      type="email"
                      maxLength={120}
                      autoComplete="email"
                      value={reg.CUST_EMAIL}
                      onChange={(e) => {
                        setReg({ ...reg, CUST_EMAIL: e.target.value });
                        clearErr("CUST_EMAIL");
                      }}
                      className={inputCls + errCls(errors.CUST_EMAIL)}
                    />
                    <FieldError message={errors.CUST_EMAIL} />
                  </div>
                  <div className="space-y-1">
                    <label className={labelCls}>Mobile Number</label>
                    <input
                      type="tel"
                      inputMode="tel"
                      maxLength={20}
                      placeholder="0300 1234567"
                      autoComplete="tel"
                      value={reg.CUST_PHONE}
                      onChange={(e) => {
                        setReg({ ...reg, CUST_PHONE: e.target.value });
                        clearErr("CUST_PHONE");
                      }}
                      className={inputCls + errCls(errors.CUST_PHONE)}
                    />
                    <FieldError message={errors.CUST_PHONE} />
                  </div>
                  <button type="submit" className="w-full py-3.5 bg-antique-gold text-obsidian text-[11px] tracking-[0.22em] uppercase font-medium hover:bg-antique-gold-light transition-all cursor-pointer">
                    Create Account
                  </button>
                </form>
              )}

              {error && !Object.values(errors).some(Boolean) && <p className="text-[12px] text-error text-center">{error}</p>}
            </div>
          ) : (
            <div className="space-y-12">
              <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-hairline pb-8 gap-6">
                <div className="space-y-2">
                  <div className="inline-flex items-center space-x-2 text-[10px] uppercase tracking-[0.25em] text-antique-gold">
                    <span className="w-2 h-2 rounded-full bg-antique-gold"></span>
                    <span>MY ACCOUNT</span>
                  </div>
                  <h1 className="font-cormorant font-light text-3xl sm:text-5xl text-warm-ivory">
                    {user.CUST_FNAME} {user.CUST_LNAME}
                  </h1>
                  <p className="text-xs text-ivory-muted font-light">
                    {user.CUST_EMAIL} • {user.CUST_PHONE || "no phone"} • Member since {formatDate(user.CUST_JOIN_DATE)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      setProfile({ CUST_FNAME: user.CUST_FNAME, CUST_LNAME: user.CUST_LNAME, CUST_EMAIL: user.CUST_EMAIL, CUST_PHONE: user.CUST_PHONE || "" });
                      setErrors({});
                      setError("");
                      setEditing(!editing);
                    }}
                    className="text-xs uppercase tracking-[0.15em] text-antique-gold border border-antique-gold/60 px-3.5 py-1.5 cursor-pointer"
                  >
                    Edit Profile
                  </button>
                  <button
                    onClick={handleLogout}
                    className="text-xs uppercase tracking-[0.15em] text-ivory-muted hover:text-warm-ivory border border-hairline px-3.5 py-1.5 transition-colors cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              </div>

              {editing && (
                <form onSubmit={saveProfile} noValidate className="border border-hairline bg-obsidian-surface p-6 grid grid-cols-1 sm:grid-cols-5 gap-4 items-start">
                  {(
                    [
                      ["CUST_FNAME", "First Name", "text", 50],
                      ["CUST_LNAME", "Last Name", "text", 50],
                      ["CUST_EMAIL", "Email", "email", 120],
                      ["CUST_PHONE", "Mobile Number", "tel", 20],
                    ] as const
                  ).map(([col, label, type, max]) => (
                    <div key={col} className="space-y-1">
                      <label className={labelCls}>{label}</label>
                      <input
                        type={type}
                        maxLength={max}
                        value={profile[col]}
                        onChange={(e) => {
                          setProfile({ ...profile, [col]: e.target.value });
                          clearErr(col);
                        }}
                        className={inputCls + errCls(errors[col])}
                      />
                      <FieldError message={errors[col]} />
                    </div>
                  ))}
                  <button type="submit" className="mt-5 py-2.5 bg-antique-gold text-obsidian text-[11px] uppercase tracking-[0.2em] font-medium cursor-pointer">
                    Save
                  </button>
                </form>
              )}

              {error && !Object.values(errors).some(Boolean) && <p className="text-[12px] text-error">{error}</p>}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                {/* Orders */}
                <div className="lg:col-span-8 border border-hairline bg-obsidian-surface p-6 sm:p-8 space-y-6">
                  <div className="flex items-center justify-between pb-4 border-b border-hairline">
                    <h3 className="font-cormorant text-2xl text-warm-ivory font-light">My Orders</h3>
                    <span className="text-xs text-ivory-muted font-mono">{orders.length} orders</span>
                  </div>

                  {orders.length === 0 && <p className="text-sm text-ivory-muted">No orders yet.</p>}

                  <div className="space-y-4 divide-y divide-hairline">
                    {orders.map((o) => (
                      <div key={o.ORDER_ID} className="pt-4 first:pt-0 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <Link href={`/order-confirmation/${o.ORDER_ID}`} className="font-mono text-sm text-antique-gold font-medium hover:underline">
                              #{o.ORDER_ID}
                            </Link>
                            <span className="text-xs text-ivory-muted font-light ml-3">{formatDate(o.ORD_DATE)}</span>
                          </div>
                          <span className="text-[10px] uppercase tracking-[0.15em] px-2.5 py-0.5 rounded bg-surface-tint/20 text-surface-tint self-start sm:self-auto font-mono">
                            {o.ORD_STATUS}
                          </span>
                        </div>
                        <div className="space-y-1">
                          {o.items?.map((item) => (
                            <p key={item.PRODUCT_ID} className="text-xs text-warm-ivory font-light">
                              • {item.PROD_NAME} (x{item.OI_QTY})
                            </p>
                          ))}
                        </div>
                        <div className="flex justify-between items-center text-xs pt-1">
                          <span className="text-ivory-muted">
                            {o.PAY_METHOD} · {o.PAY_STATUS}
                          </span>
                          <span className="font-mono text-antique-gold font-medium">{formatPKR(o.ORD_TOTAL)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Addresses */}
                <div className="lg:col-span-4 border border-hairline bg-obsidian-surface p-6 sm:p-8 space-y-5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-cormorant text-2xl text-warm-ivory font-light">Addresses</h3>
                    <button
                      onClick={() => {
                        setShowAddrForm(!showAddrForm);
                        setErrors({});
                      }}
                      className="text-[10px] uppercase tracking-[0.2em] text-antique-gold cursor-pointer"
                    >
                      {showAddrForm ? "Cancel" : "+ Add"}
                    </button>
                  </div>

                  {showAddrForm && (
                    <form onSubmit={addAddress} noValidate className="space-y-3">
                      <div>
                        <input
                          placeholder="House / street / area"
                          maxLength={150}
                          value={newAddr.ADDR_LINE1}
                          onChange={(e) => {
                            setNewAddr({ ...newAddr, ADDR_LINE1: e.target.value });
                            clearErr("ADDR_LINE1");
                          }}
                          className={inputCls + errCls(errors.ADDR_LINE1)}
                        />
                        <FieldError message={errors.ADDR_LINE1} />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <select value={newAddr.ADDR_CITY} onChange={(e) => setNewAddr({ ...newAddr, ADDR_CITY: e.target.value })} className={inputCls}>
                          {PAKISTANI_CITIES.map((c) => (
                            <option key={c} value={c} className="bg-obsidian">{c}</option>
                          ))}
                        </select>
                        <input readOnly value={CITY_PROVINCE[newAddr.ADDR_CITY]} title="Province is set from the city" className={`${inputCls} opacity-60`} />
                      </div>
                      <div>
                        <input
                          placeholder="Postal code (5 digits)"
                          inputMode="numeric"
                          maxLength={5}
                          value={newAddr.ADDR_POSTAL}
                          onChange={(e) => {
                            setNewAddr({ ...newAddr, ADDR_POSTAL: e.target.value.replace(/\D/g, "") });
                            clearErr("ADDR_POSTAL");
                          }}
                          className={`${inputCls} font-mono` + errCls(errors.ADDR_POSTAL)}
                        />
                        <FieldError message={errors.ADDR_POSTAL} />
                      </div>
                      <select value={newAddr.ADDR_TYPE} onChange={(e) => setNewAddr({ ...newAddr, ADDR_TYPE: e.target.value })} className={inputCls}>
                        <option value="Shipping" className="bg-obsidian">Shipping</option>
                        <option value="Billing" className="bg-obsidian">Billing</option>
                      </select>
                      <button type="submit" className="w-full py-2.5 bg-antique-gold text-obsidian text-[10px] uppercase tracking-[0.2em] font-medium cursor-pointer">
                        Save Address
                      </button>
                    </form>
                  )}

                  {addresses.length === 0 && !showAddrForm && <p className="text-xs text-ivory-muted">No saved addresses.</p>}
                  {addresses.map((a) => (
                    <div key={a.ADDRESS_ID} className="border border-hairline p-4 text-xs font-light space-y-1">
                      <div className="flex justify-between">
                        <span className="text-[10px] uppercase tracking-[0.2em] text-antique-gold">{a.ADDR_TYPE}</span>
                        <button onClick={() => removeAddress(a.ADDRESS_ID)} className="text-ivory-muted hover:text-error cursor-pointer" aria-label="Remove address">
                          <span className="material-symbols-outlined text-[16px]">delete</span>
                        </button>
                      </div>
                      <p className="text-warm-ivory">{a.ADDR_LINE1}</p>
                      <p className="text-ivory-muted">
                        {a.ADDR_CITY}
                        {a.ADDR_STATE ? `, ${a.ADDR_STATE}` : ""} {a.ADDR_POSTAL}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
