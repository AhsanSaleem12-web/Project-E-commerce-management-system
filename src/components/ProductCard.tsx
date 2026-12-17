"use client";

import React from "react";
import Link from "next/link";
import { Product } from "../types";
import { formatPKR } from "../lib/utils";
import { AuraWorld, productImage } from "../lib/media";

interface ProductCardProps {
  product: Product;
  surfaceWorld?: AuraWorld;
  onQuickAdd?: (product: Product, e: React.MouseEvent) => void;
}

const SURFACE_STYLES: Record<AuraWorld, string> = {
  obsidian: "border-hairline bg-obsidian-surface/85 hover:border-antique-gold/50",
  emerald: "border-emerald-luxury/50 bg-emerald-surface/85 hover:border-antique-gold/50",
  ruby: "border-ruby-crimson/55 bg-ruby-surface/85 hover:border-antique-gold/50",
};

export default function ProductCard({ product, surfaceWorld = "obsidian", onQuickAdd }: ProductCardProps) {
  const isOutOfStock = product.STOCK <= 0;
  const href = `/products/${product.PRODUCT_ID}`;

  return (
    <div className={`group flex flex-col justify-between border p-5 transition-all duration-500 ${SURFACE_STYLES[surfaceWorld]}`}>
      <div>
        <div className="relative aspect-[4/5] overflow-hidden bg-black/50 mb-5">
          <Link href={href} className="block w-full h-full">
            <img
              alt={product.PROD_NAME}
              src={productImage(product.PROD_SKU)}
              className={`w-full h-full object-cover object-center transition-transform duration-[900ms] ease-out ${
                isOutOfStock ? "opacity-50 grayscale-[35%]" : "group-hover:scale-[1.05]"
              }`}
            />
          </Link>

          <div className="absolute top-3 left-3 flex flex-col gap-1.5 pointer-events-none">
            {isOutOfStock ? (
              <span className="text-[9px] tracking-[0.22em] uppercase bg-ruby-crimson text-warm-ivory px-2.5 py-1">
                Out of Stock
              </span>
            ) : (
              <span className="text-[9px] tracking-[0.24em] uppercase bg-black/75 backdrop-blur-sm px-2.5 py-1 text-antique-gold border border-white/10">
                {product.CAT_NAME}
              </span>
            )}
          </div>

          {product.AVG_RATING !== null && (
            <span className="absolute top-3 right-3 text-[10px] font-mono bg-black/70 border border-white/15 px-2 py-1 text-antique-gold">
              ★ {Number(product.AVG_RATING).toFixed(1)}
            </span>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[9px] tracking-[0.24em] uppercase text-antique-gold/85">
            <span>{product.CAT_NAME}</span>
            <span className="text-warm-ivory/50 font-mono">{product.PROD_SKU}</span>
          </div>

          <Link href={href}>
            <h3 className="font-cormorant text-[22px] leading-snug text-warm-ivory group-hover:text-antique-gold transition-colors duration-300 font-light">
              {product.PROD_NAME}
            </h3>
          </Link>

          <p className="text-[12px] text-ivory-muted/85 font-light line-clamp-2 leading-relaxed">{product.PROD_DESC}</p>
        </div>
      </div>

      <div className="pt-4 mt-5 border-t border-white/10 flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-mono text-[14px] text-antique-gold font-normal tracking-wide">
            {formatPKR(product.PROD_PRICE)}
          </span>
          {product.STOCK > 0 && product.STOCK <= 5 && (
            <span className="text-[9px] uppercase tracking-[0.16em] text-antique-gold/80 font-mono">{product.STOCK} Left</span>
          )}
        </div>

        <div className="flex gap-2">
          <Link
            href={href}
            className="flex-1 text-center py-2.5 border border-white/15 text-[10px] tracking-[0.22em] uppercase text-warm-ivory hover:border-antique-gold hover:text-antique-gold transition-all duration-300"
          >
            View Details
          </Link>
          {onQuickAdd && (
            <button
              onClick={(e) => onQuickAdd(product, e)}
              disabled={isOutOfStock}
              className="px-3.5 py-2.5 bg-antique-gold text-obsidian text-[10px] tracking-[0.22em] uppercase font-medium hover:bg-antique-gold-light transition-all duration-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {isOutOfStock ? "Sold Out" : "Add to Bag"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
