"use client";

// Remembers which CUSTOMER is signed in on this browser, and lets components
// know when the cart changed so the header count can refresh.
import type { Customer } from "../types";

const KEY = "la_verno_customer";
export const CART_EVENT = "la_verno_cart_changed";
export const SESSION_EVENT = "la_verno_session_changed";

export function getCustomer(): Customer | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Customer) : null;
  } catch {
    return null;
  }
}

export function setCustomer(c: Customer | null) {
  if (c) localStorage.setItem(KEY, JSON.stringify(c));
  else localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(SESSION_EVENT));
  window.dispatchEvent(new Event(CART_EVENT));
}

export function notifyCartChanged() {
  window.dispatchEvent(new Event(CART_EVENT));
}
