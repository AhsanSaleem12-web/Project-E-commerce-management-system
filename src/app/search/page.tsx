"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import ProductCard from "../../components/ProductCard";
import Toast from "../../components/Toast";
import { api } from "../../lib/api";
import { useAddToCart } from "../../lib/useCart";
import { Product } from "../../types";

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const { add, toast } = useAddToCart();

  useEffect(() => {
    const qParam = new URLSearchParams(window.location.search).get("q");
    if (qParam) setQuery(qParam);
  }, []);

  const hasSearched = query.trim().length > 0;

  // search in MySQL (name, SKU, description, category) with a short debounce
  useEffect(() => {
    if (!hasSearched) {
      setResults([]);
      return;
    }
    const t = setTimeout(() => {
      api.products({ status: "active", q: query.trim() }).then(setResults).catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(t);
  }, [query, hasSearched]);

  const handleQuickAdd = (p: Product, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (p.STOCK > 0) add(p, 1);
  };

  return (
    <div className="bg-obsidian min-h-screen flex flex-col text-warm-ivory font-jost">
      <Header />
      <Toast toast={toast} />

      <main className="w-full pt-28 pb-32 flex-1">
        <div className="max-w-[1400px] mx-auto px-6 sm:px-12 lg:px-20">
          <div className="text-center max-w-2xl mx-auto mb-16 space-y-4">
            <p className="text-[10px] tracking-[0.32em] uppercase text-antique-gold font-light">
              CATALOGUE SEARCH
            </p>
            <h1 className="font-cormorant font-light text-4xl sm:text-5xl text-warm-ivory">
              Archive Query
            </h1>
            <div className="w-12 h-px bg-antique-gold/40 mx-auto"></div>

            {/* Search Input */}
            <div className="pt-4 max-w-xl mx-auto relative">
              <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-antique-gold text-2xl">
                search
              </span>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, SKU or category..."
                className="w-full bg-obsidian-surface border border-hairline pl-14 pr-6 py-4 text-warm-ivory text-sm placeholder:text-ivory-muted/40 focus:outline-none focus:border-antique-gold"
                autoFocus
              />
            </div>

            {!hasSearched && (
              <div className="flex flex-wrap justify-center gap-2 pt-3">
                {[
                  "Obsidian Watch",
                  "Emerald Veil",
                  "Crimson Ember",
                  "Frostline",
                  "Silk Tie",
                  "Perfume",
                ].map((term) => (
                  <button
                    key={term}
                    onClick={() => setQuery(term)}
                    className="text-[11px] px-3.5 py-1.5 border border-hairline bg-obsidian-surface text-ivory-muted hover:text-antique-gold hover:border-antique-gold transition-colors cursor-pointer"
                  >
                    {term}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Zero Results State */}
          {hasSearched && results.length === 0 && (
            <div className="max-w-xl mx-auto text-center py-20 px-8 border border-hairline bg-obsidian-surface/60 space-y-5">
              <span className="material-symbols-outlined text-4xl text-antique-gold">manage_search</span>
              <h2 className="font-cormorant text-3xl text-warm-ivory">Zero Results in Archive</h2>
              <p className="text-sm text-ivory-muted font-light leading-relaxed">
                The query “{query}” yielded no matching objects in our active watches, ties, cufflinks, or perfumes archive.
              </p>
              <div className="pt-3 flex justify-center gap-4">
                <button
                  onClick={() => setQuery("")}
                  className="px-8 py-3 border border-antique-gold text-antique-gold text-[11px] tracking-[0.2em] uppercase hover:bg-antique-gold hover:text-obsidian transition-colors cursor-pointer"
                >
                  Clear Query
                </button>
                <Link
                  href="/shop"
                  className="px-8 py-3 bg-antique-gold text-obsidian text-[11px] tracking-[0.2em] uppercase font-medium"
                >
                  Browse Full Catalogue
                </Link>
              </div>
            </div>
          )}

          {/* Results Grid */}
          {results.length > 0 && (
            <div className="space-y-6">
              <p className="text-xs text-ivory-muted font-mono">
                Found {results.length} matching {results.length === 1 ? "piece" : "pieces"} for “{query}”
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                {results.map((p) => (
                  <ProductCard key={p.PRODUCT_ID} product={p} onQuickAdd={handleQuickAdd} />
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
