"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Header from "../../../components/Header";
import Footer from "../../../components/Footer";
import ProductCard from "../../../components/ProductCard";
import Toast from "../../../components/Toast";
import { api } from "../../../lib/api";
import { useAddToCart } from "../../../lib/useCart";
import { AURA_WORLDS, categoryImage } from "../../../lib/media";
import { Category, Product } from "../../../types";

// One CATEGORY and its active products
export default function CategoryPage({ params }: { params: { slug: string } }) {
  const [category, setCategory] = useState<Category | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [notFound, setNotFound] = useState(false);
  const [sortBy, setSortBy] = useState<"newest" | "price-asc" | "price-desc">("newest");
  const { add, toast } = useAddToCart();

  useEffect(() => {
    api
      .category(params.slug)
      .then((c) => {
        if (!c.CAT_ACTIVE) return setNotFound(true);
        setCategory(c);
        return api.products({ status: "active", category: c.CAT_SLUG }).then(setProducts);
      })
      .catch(() => setNotFound(true));
  }, [params.slug]);

  const sorted = [...products].sort((a, b) => {
    if (sortBy === "price-asc") return a.PROD_PRICE - b.PROD_PRICE;
    if (sortBy === "price-desc") return b.PROD_PRICE - a.PROD_PRICE;
    return b.PRODUCT_ID - a.PRODUCT_ID;
  });

  const handleQuickAdd = (p: Product, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (p.STOCK > 0) add(p, 1);
  };

  return (
    <div className="bg-obsidian min-h-screen flex flex-col text-warm-ivory font-jost relative">
      <Header />
      <Toast toast={toast} />

      <div className="fixed inset-x-0 top-0 h-[52vh] z-0 pointer-events-none overflow-hidden opacity-40">
        <img
          src={category ? categoryImage(category.CAT_SLUG) : AURA_WORLDS.obsidian.bgImage}
          alt=""
          className="w-full h-full object-cover animate-aura-drift"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/40 to-[#090909]"></div>
      </div>

      <main className="relative z-10 w-full pt-32 pb-32 flex-1">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-12 lg:px-20">
          <div className="flex items-center space-x-3 text-[10px] uppercase tracking-[0.25em] text-warm-ivory/65 mb-10">
            <Link href="/" className="hover:text-antique-gold transition-colors">Home</Link>
            <span>/</span>
            <Link href="/collections" className="hover:text-antique-gold transition-colors">Categories</Link>
            <span>/</span>
            <span className="text-antique-gold">{category?.CAT_NAME || params.slug}</span>
          </div>

          {notFound ? (
            <div className="text-center py-24 space-y-4">
              <h1 className="font-cormorant text-4xl">Category not found</h1>
              <Link href="/collections" className="text-antique-gold underline text-sm">See all categories</Link>
            </div>
          ) : (
            <>
              <div className="text-center max-w-2xl mx-auto mb-14 space-y-4 animate-hero-reveal">
                <p className="text-[10px] tracking-[0.34em] uppercase text-antique-gold font-light">CATEGORY</p>
                <h1 className="font-cormorant font-light text-4xl sm:text-6xl text-warm-ivory">{category?.CAT_NAME}</h1>
                <div className="w-12 h-px bg-antique-gold/40 mx-auto"></div>
                <p className="text-sm text-warm-ivory/80 font-light leading-relaxed">{category?.CAT_DESC}</p>
              </div>

              <div className="border-y border-white/15 py-4 mb-12 flex flex-col sm:flex-row items-center justify-between gap-4">
                <span className="text-xs text-warm-ivory/75 font-mono">
                  {sorted.length} {sorted.length === 1 ? "Product" : "Products"}
                </span>
                <div className="flex items-center gap-4">
                  <Link href="/shop" className="text-[11px] uppercase tracking-[0.2em] hover:text-antique-gold">Browse All</Link>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    className="bg-black/50 border border-white/15 text-warm-ivory text-[11px] uppercase tracking-[0.15em] px-3 py-2 focus:outline-none focus:border-antique-gold cursor-pointer"
                  >
                    <option value="newest" className="bg-obsidian">Sort: Newest</option>
                    <option value="price-asc" className="bg-obsidian">Price: Low to High</option>
                    <option value="price-desc" className="bg-obsidian">Price: High to Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
                {sorted.map((p) => (
                  <ProductCard key={p.PRODUCT_ID} product={p} onQuickAdd={handleQuickAdd} />
                ))}
              </div>
            </>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
