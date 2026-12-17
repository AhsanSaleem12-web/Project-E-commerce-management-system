"use client";

import Link from "next/link";

export default function Toast({ toast }: { toast: { text: string; error?: boolean } | null }) {
  if (!toast) return null;
  return (
    <div
      className={`fixed bottom-8 right-8 z-50 bg-obsidian-surface/95 backdrop-blur-md border px-6 py-4 shadow-2xl flex items-center space-x-3 text-sm animate-hero-reveal ${
        toast.error ? "border-ruby-crimson" : "border-antique-gold/60"
      }`}
    >
      <span className={`w-2 h-2 rounded-full ${toast.error ? "bg-ruby-crimson" : "bg-antique-gold"}`}></span>
      {toast.error ? (
        <span>{toast.text}</span>
      ) : (
        <>
          <span>
            Added to Bag: <strong className="text-antique-gold font-medium">{toast.text}</strong>
          </span>
          <Link href="/cart" className="underline text-antique-gold hover:text-antique-gold-light ml-2 text-xs uppercase tracking-wider">
            View Bag
          </Link>
        </>
      )}
    </div>
  );
}
