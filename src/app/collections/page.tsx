"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import Reveal from "../../components/Reveal";
import { api } from "../../lib/api";
import { categoryImage } from "../../lib/media";
import { Category } from "../../types";

// Lists every active CATEGORY
export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    api.categories(true).then(setCategories).catch(() => setCategories([]));
  }, []);

  return (
    <div className="bg-obsidian min-h-screen flex flex-col text-warm-ivory font-jost">
      <Header />

      <main className="w-full pt-32 pb-32 flex-1">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-12 lg:px-20 space-y-16">
          <div className="text-center max-w-2xl mx-auto space-y-4 animate-hero-reveal">
            <p className="text-[10px] tracking-[0.34em] uppercase text-antique-gold font-light">THE HOUSE DISCIPLINES</p>
            <h1 className="font-cormorant font-light text-4xl sm:text-6xl text-warm-ivory">Shop by Category</h1>
            <div className="w-12 h-px bg-antique-gold/40 mx-auto"></div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {categories.map((c, idx) => (
              <Reveal key={c.CATEGORY_ID} delayMs={idx * 70}>
                <Link
                  href={`/collections/${c.CAT_SLUG}`}
                  className="group border border-hairline bg-obsidian-surface overflow-hidden flex flex-col justify-between hover:border-antique-gold/50 transition-all h-full"
                >
                  <div>
                    <div className="relative aspect-[4/5] overflow-hidden bg-obsidian">
                      <img
                        src={categoryImage(c.CAT_SLUG)}
                        alt={c.CAT_NAME}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                      />
                      <span className="absolute bottom-3 left-3 text-[9px] uppercase tracking-[0.2em] bg-obsidian/90 px-3 py-1 text-antique-gold border border-hairline font-mono">
                        {c.ACTIVE_COUNT} Pieces
                      </span>
                    </div>
                    <div className="p-5 space-y-2">
                      <h3 className="font-cormorant text-2xl text-warm-ivory group-hover:text-antique-gold transition-colors font-light">
                        {c.CAT_NAME}
                      </h3>
                      <p className="text-xs text-ivory-muted font-light line-clamp-3">{c.CAT_DESC}</p>
                    </div>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
