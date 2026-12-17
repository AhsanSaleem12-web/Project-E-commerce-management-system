"use client";

import React, { useState, useEffect } from "react";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import ProductCard from "../../components/ProductCard";
import Toast from "../../components/Toast";
import { api } from "../../lib/api";
import { useAddToCart } from "../../lib/useCart";
import { Category, Product } from "../../types";

type SortKey = "newest" | "price-asc" | "price-desc" | "rating";

export default function ShopPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [sortBy, setSortBy] = useState<SortKey>("newest");
  const [searchFilter, setSearchFilter] = useState("");
  const [error, setError] = useState("");
  const { add, toast } = useAddToCart();

  useEffect(() => {
    api.products({ status: "active" }).then(setProducts).catch((e) => setError(e.message));
    api.categories(true).then(setCategories).catch(() => {});
    const cat = new URLSearchParams(window.location.search).get("category");
    if (cat) setSelectedCategory(cat);
  }, []);

  const handleQuickAdd = (p: Product, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (p.STOCK > 0) add(p, 1);
  };

  const q = searchFilter.trim().toLowerCase();
  const filtered = products.filter(
    (p) =>
      (selectedCategory === "all" || p.CAT_SLUG === selectedCategory) &&
      (!q ||
        p.PROD_NAME.toLowerCase().includes(q) ||
        p.PROD_SKU.toLowerCase().includes(q) ||
        (p.PROD_DESC || "").toLowerCase().includes(q))
  );

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === "price-asc") return a.PROD_PRICE - b.PROD_PRICE;
    if (sortBy === "price-desc") return b.PROD_PRICE - a.PROD_PRICE;
    if (sortBy === "rating") return (b.AVG_RATING || 0) - (a.AVG_RATING || 0);
    return b.PRODUCT_ID - a.PRODUCT_ID;
  });

  return (
    <div className="bg-obsidian min-h-screen flex flex-col text-warm-ivory font-jost">
      <Header />
      <Toast toast={toast} />

      <main className="w-full pt-32 pb-32 flex-1">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-12 lg:px-20">
          <div className="text-center max-w-3xl mx-auto mb-14 space-y-4 animate-hero-reveal">
            <div className="inline-flex items-center space-x-3 text-[10px] tracking-[0.34em] uppercase text-antique-gold font-light">
              <span className="w-6 h-px bg-antique-gold/40"></span>
              <span>CURATED ARCHIVE • PRICES IN PKR</span>
              <span className="w-6 h-px bg-antique-gold/40"></span>
            </div>
            <h1 className="font-cormorant font-light text-4xl sm:text-6xl text-warm-ivory">The Complete Collection</h1>
            <p className="text-[14px] sm:text-[15px] text-ivory-muted font-light leading-relaxed max-w-xl mx-auto">
              Watches, silk ties, cufflinks and signature perfumes.
            </p>
          </div>

          <div className="border-y border-hairline py-6 mb-14 space-y-5">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
              {[{ CAT_SLUG: "all", CAT_NAME: "All Products" }, ...categories].map((cat) => (
                <button
                  key={cat.CAT_SLUG}
                  onClick={() => setSelectedCategory(cat.CAT_SLUG)}
                  className={`text-[10px] uppercase tracking-[0.2em] px-4 py-2 transition-all cursor-pointer ${
                    selectedCategory === cat.CAT_SLUG
                      ? "bg-obsidian-surface text-antique-gold border border-antique-gold/50"
                      : "text-ivory-muted hover:text-warm-ivory border border-hairline/60"
                  }`}
                >
                  {cat.CAT_NAME}
                </button>
              ))}
            </div>

            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 pt-2">
              <span className="text-xs text-ivory-muted font-mono">
                {sorted.length} {sorted.length === 1 ? "Product" : "Products"}
              </span>

              <div className="flex flex-wrap items-center gap-4">
                <div className="relative flex-1 sm:w-64">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-ivory-muted text-[17px]">search</span>
                  <input
                    type="text"
                    placeholder="Filter by name or SKU..."
                    value={searchFilter}
                    onChange={(e) => setSearchFilter(e.target.value)}
                    className="w-full bg-obsidian-surface border border-hairline pl-9 pr-3 py-2 text-xs text-warm-ivory placeholder:text-ivory-muted/40 focus:outline-none focus:border-antique-gold"
                  />
                </div>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                  className="bg-obsidian-surface border border-hairline text-ivory-muted text-[11px] uppercase tracking-[0.15em] px-3 py-2 focus:outline-none focus:border-antique-gold cursor-pointer"
                >
                  <option value="newest">Sort: Newest</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="rating">Top Rated</option>
                </select>
              </div>
            </div>
          </div>

          {error ? (
            <p className="text-center text-ruby-crimson py-20">{error}</p>
          ) : sorted.length === 0 ? (
            <div className="py-24 text-center space-y-4 border border-hairline bg-obsidian-surface/30">
              <span className="material-symbols-outlined text-4xl text-antique-gold">search_off</span>
              <h3 className="font-cormorant text-3xl text-warm-ivory">No Products Found</h3>
              <button
                onClick={() => {
                  setSelectedCategory("all");
                  setSearchFilter("");
                }}
                className="mt-4 px-8 py-3 border border-antique-gold text-antique-gold text-[11px] tracking-[0.22em] uppercase hover:bg-antique-gold hover:text-obsidian transition-colors cursor-pointer"
              >
                Reset Filter
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
              {sorted.map((p) => (
                <ProductCard key={p.PRODUCT_ID} product={p} surfaceWorld="obsidian" onQuickAdd={handleQuickAdd} />
              ))}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
