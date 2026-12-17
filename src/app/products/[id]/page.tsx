"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Header from "../../../components/Header";
import Footer from "../../../components/Footer";
import ProductCard from "../../../components/ProductCard";
import Toast from "../../../components/Toast";
import { api } from "../../../lib/api";
import { getCustomer } from "../../../lib/session";
import { useAddToCart } from "../../../lib/useCart";
import { AURA_WORLDS, productAura, productImages } from "../../../lib/media";
import { formatDate, formatPKR } from "../../../lib/utils";
import FieldError, { errCls } from "../../../components/FieldError";
import { apiFieldErrors, FieldErrors, validateForm } from "../../../lib/validation";
import { Customer, Product, Review } from "../../../types";

export default function ProductDetailPage({ params }: { params: { id: string } }) {
  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [notFound, setNotFound] = useState(false);
  const [activeImage, setActiveImage] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [customer, setCustomerState] = useState<Customer | null>(null);
  const [reviewForm, setReviewForm] = useState({ REV_RATING: 5, REV_TITLE: "", REV_BODY: "" });
  const [reviewMsg, setReviewMsg] = useState("");
  const [reviewErrors, setReviewErrors] = useState<FieldErrors>({});
  const { add, toast } = useAddToCart();

  const load = async () => {
    try {
      const p = await api.product(params.id);
      setProduct(p);
      setActiveImage(productImages(p.PROD_SKU)[0]);
      const [all, revs] = await Promise.all([api.products({ status: "active" }), api.productReviews(p.PRODUCT_ID)]);
      setReviews(revs);
      setRelated(
        all
          .filter((x) => x.PRODUCT_ID !== p.PRODUCT_ID)
          .sort((a, b) => (b.CATEGORY_ID === p.CATEGORY_ID ? 1 : 0) - (a.CATEGORY_ID === p.CATEGORY_ID ? 1 : 0))
          .slice(0, 4)
      );
    } catch {
      setNotFound(true);
    }
  };

  useEffect(() => {
    setCustomerState(getCustomer());
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  if (notFound || (product && product.PROD_STATUS !== "active")) {
    return (
      <div className="bg-obsidian min-h-screen flex flex-col text-warm-ivory font-jost">
        <Header />
        <main className="flex-1 flex flex-col items-center justify-center px-6 pt-32 pb-20 text-center space-y-5">
          <span className="material-symbols-outlined text-5xl text-antique-gold">inventory_2</span>
          <h1 className="font-cormorant text-4xl text-warm-ivory font-light">Product Unavailable</h1>
          <Link href="/shop" className="px-8 py-3 bg-antique-gold text-obsidian text-[11px] uppercase tracking-[0.22em] font-medium">
            Return to Collection
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="bg-obsidian min-h-screen text-warm-ivory flex items-center justify-center font-jost">
        <p className="font-cormorant text-2xl text-antique-gold">Loading...</p>
      </div>
    );
  }

  const images = productImages(product.PROD_SKU);
  const aura = productAura(product.PROD_SKU);
  const isOutOfStock = product.STOCK <= 0;
  const bgClass = aura === "emerald" ? "bg-emerald-deep" : aura === "ruby" ? "bg-ruby-deep" : "bg-obsidian";

  const handleQuickAddRelated = (rel: Product, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (rel.STOCK > 0) add(rel, 1);
  };

  const alreadyReviewed = !!customer && reviews.some((r) => r.CUSTOMER_ID === customer.CUSTOMER_ID);

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;
    const v = validateForm(reviewForm, ["REV_TITLE", "REV_BODY"], ["REV_BODY"]);
    setReviewErrors(v.errors);
    setReviewMsg("");
    if (!v.ok) return;
    try {
      await api.addReview(product.PRODUCT_ID, { ...v.data, REV_RATING: reviewForm.REV_RATING, CUSTOMER_ID: customer.CUSTOMER_ID } as Partial<Review>);
      setReviewForm({ REV_RATING: 5, REV_TITLE: "", REV_BODY: "" });
      setReviewMsg("Thank you — your review has been posted.");
      load();
    } catch (err) {
      setReviewErrors(apiFieldErrors(err));
      setReviewMsg((err as Error).message);
    }
  };

  return (
    <div className={`${bgClass} min-h-screen flex flex-col text-warm-ivory font-jost relative`}>
      <Header />
      <Toast toast={toast} />

      <div className="fixed inset-x-0 top-0 h-[62vh] z-0 pointer-events-none overflow-hidden opacity-30">
        <img src={AURA_WORLDS[aura].bgImage} alt="" className="w-full h-full object-cover animate-aura-drift" />
        <div
          className={`absolute inset-0 bg-gradient-to-b from-black/60 via-transparent ${
            aura === "emerald" ? "to-[#041F17]" : aura === "ruby" ? "to-[#1B050B]" : "to-[#090909]"
          }`}
        ></div>
      </div>

      <main className="relative z-10 w-full pt-32 pb-32 flex-1">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-12 lg:px-20">
          <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-warm-ivory/65 mb-10">
            <Link href="/" className="hover:text-antique-gold transition-colors">Home</Link>
            <span>/</span>
            <Link href="/shop" className="hover:text-antique-gold transition-colors">Collection</Link>
            <span>/</span>
            <Link href={`/collections/${product.CAT_SLUG}`} className="hover:text-antique-gold transition-colors">
              {product.CAT_NAME}
            </Link>
            <span>/</span>
            <span className="text-antique-gold">{product.PROD_NAME}</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            {/* Gallery */}
            <div className="lg:col-span-7 space-y-5">
              <div className="relative aspect-[4/5] max-h-[760px] w-full bg-black/50 border border-white/15 overflow-hidden group">
                <img
                  src={activeImage || images[0]}
                  alt={product.PROD_NAME}
                  className="w-full h-full object-cover object-center group-hover:scale-[1.04] transition-transform duration-1000"
                />
                <div className="absolute top-4 left-4">
                  {isOutOfStock ? (
                    <span className="text-[10px] tracking-[0.22em] uppercase bg-ruby-crimson text-warm-ivory px-3 py-1.5">Out of Stock</span>
                  ) : (
                    <span className="text-[10px] tracking-[0.24em] uppercase bg-black/80 px-3 py-1.5 text-antique-gold border border-white/15">
                      {product.CAT_NAME}
                    </span>
                  )}
                </div>
              </div>

              {images.length > 1 && (
                <div className="flex flex-wrap items-center gap-4">
                  {images.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setActiveImage(img)}
                      className={`relative w-20 h-24 bg-black/40 border overflow-hidden transition-all cursor-pointer ${
                        activeImage === img ? "border-antique-gold" : "border-white/15 hover:border-antique-gold/40 opacity-75 hover:opacity-100"
                      }`}
                    >
                      <img src={img} alt={`${product.PROD_NAME} ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Details */}
            <div className="lg:col-span-5 space-y-7">
              <div className="space-y-3">
                <div className="flex items-center justify-between text-[10px] tracking-[0.28em] uppercase text-antique-gold font-light">
                  <span>{product.CAT_NAME}</span>
                  <span className="font-mono text-warm-ivory/60">{product.PROD_SKU}</span>
                </div>

                <h1 className="font-cormorant font-light text-3xl sm:text-5xl text-warm-ivory leading-[1.12]">{product.PROD_NAME}</h1>

                {product.REVIEW_COUNT > 0 && (
                  <p className="text-xs text-antique-gold font-mono">
                    ★ {Number(product.AVG_RATING).toFixed(1)} · {product.REVIEW_COUNT} review{product.REVIEW_COUNT === 1 ? "" : "s"}
                  </p>
                )}

                <div className="pt-2">
                  <span className="font-mono text-2xl text-antique-gold">{formatPKR(product.PROD_PRICE)}</span>
                </div>

                <div className="pt-1 flex items-center gap-2 text-xs">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isOutOfStock ? "bg-ruby-crimson" : product.STOCK <= 4 ? "bg-antique-gold" : "bg-emerald-500"
                    }`}
                  ></span>
                  <span className="text-warm-ivory/90 font-light">
                    {isOutOfStock
                      ? "Out of Stock"
                      : product.STOCK <= 4
                      ? `Low Stock — Only ${product.STOCK} remaining`
                      : `In stock (${product.STOCK} available)`}
                  </span>
                </div>

                <p className="text-[14px] text-warm-ivory/85 font-light leading-relaxed pt-2">{product.PROD_DESC}</p>
              </div>

              <div className="space-y-4 pt-4 border-t border-white/15">
                <div className="flex items-center gap-3">
                  <div className="flex items-center border border-white/20 bg-black/40 px-3 py-1.5">
                    <button
                      type="button"
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      disabled={isOutOfStock}
                      className="text-warm-ivory/70 hover:text-antique-gold px-2 py-1 text-sm cursor-pointer"
                    >
                      -
                    </button>
                    <span className="font-mono text-sm px-4">{isOutOfStock ? 0 : quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity(Math.min(Math.max(1, product.STOCK), quantity + 1))}
                      disabled={isOutOfStock || quantity >= product.STOCK}
                      className="text-warm-ivory/70 hover:text-antique-gold px-2 py-1 text-sm cursor-pointer"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => add(product, quantity)}
                    disabled={isOutOfStock}
                    className="flex-1 py-4 bg-antique-gold text-obsidian text-[11px] tracking-[0.24em] uppercase font-medium hover:bg-antique-gold-light transition-all disabled:opacity-40 cursor-pointer"
                  >
                    {isOutOfStock ? "Out of Stock" : "Add to Bag"}
                  </button>
                </div>
                {!customer && (
                  <p className="text-[11px] text-warm-ivory/60">
                    You will be asked to <Link href={`/account?next=/products/${product.PRODUCT_ID}`} className="underline text-antique-gold">sign in</Link> before adding to your bag.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Reviews */}
          <section className="mt-24 pt-12 border-t border-white/15 grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-7 space-y-6">
              <div>
                <p className="text-[10px] tracking-[0.3em] uppercase text-antique-gold font-light mb-2">CUSTOMER REVIEWS</p>
                <h2 className="font-cormorant font-light text-3xl text-warm-ivory">
                  {reviews.length ? `${reviews.length} Review${reviews.length === 1 ? "" : "s"}` : "No reviews yet"}
                </h2>
              </div>
              <div className="space-y-4">
                {reviews.map((r) => (
                  <div key={r.REVIEW_ID} className="border border-white/15 bg-black/30 p-5 space-y-2">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-antique-gold font-mono">{"★".repeat(r.REV_RATING)}{"☆".repeat(5 - r.REV_RATING)}</span>
                      <span className="text-warm-ivory/50">{formatDate(r.REV_DATE)}</span>
                    </div>
                    {r.REV_TITLE && <h3 className="font-cormorant text-xl text-warm-ivory">{r.REV_TITLE}</h3>}
                    {r.REV_BODY && <p className="text-[13px] text-warm-ivory/80 font-light leading-relaxed">{r.REV_BODY}</p>}
                    <p className="text-[10px] uppercase tracking-[0.2em] text-warm-ivory/50">
                      {r.CUST_FNAME} {r.CUST_LNAME?.charAt(0)}.
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="border border-white/15 bg-black/30 p-6 space-y-4">
                <h3 className="font-cormorant text-2xl text-warm-ivory font-light">Write a Review</h3>
                {alreadyReviewed ? (
                  <p className="text-xs text-warm-ivory/70">{reviewMsg || "You have already reviewed this product. Thank you!"}</p>
                ) : customer ? (
                  <form onSubmit={submitReview} noValidate className="space-y-3 text-xs">
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          type="button"
                          key={n}
                          onClick={() => setReviewForm({ ...reviewForm, REV_RATING: n })}
                          className={`text-2xl cursor-pointer ${n <= reviewForm.REV_RATING ? "text-antique-gold" : "text-warm-ivory/30"}`}
                          aria-label={`${n} star`}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                    <div>
                      <input
                        type="text"
                        placeholder="Title"
                        maxLength={120}
                        value={reviewForm.REV_TITLE}
                        onChange={(e) => {
                          setReviewForm({ ...reviewForm, REV_TITLE: e.target.value });
                          setReviewErrors((x) => ({ ...x, REV_TITLE: "" }));
                        }}
                        className={"w-full bg-obsidian border border-hairline px-3 py-2 text-warm-ivory focus:outline-none focus:border-antique-gold" + errCls(reviewErrors.REV_TITLE)}
                      />
                      <FieldError message={reviewErrors.REV_TITLE} />
                    </div>
                    <div>
                      <textarea
                        rows={4}
                        maxLength={2000}
                        placeholder="Your thoughts (optional, at least 10 characters)"
                        value={reviewForm.REV_BODY}
                        onChange={(e) => {
                          setReviewForm({ ...reviewForm, REV_BODY: e.target.value });
                          setReviewErrors((x) => ({ ...x, REV_BODY: "" }));
                        }}
                        className={"w-full bg-obsidian border border-hairline px-3 py-2 text-warm-ivory focus:outline-none focus:border-antique-gold" + errCls(reviewErrors.REV_BODY)}
                      />
                      <FieldError message={reviewErrors.REV_BODY} />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-3 bg-antique-gold text-obsidian text-[10px] tracking-[0.22em] uppercase font-medium hover:bg-antique-gold-light cursor-pointer"
                    >
                      Post Review
                    </button>
                    {reviewMsg && <p className="text-antique-gold">{reviewMsg}</p>}
                  </form>
                ) : (
                  <p className="text-xs text-warm-ivory/70">
                    <Link href={`/account?next=/products/${product.PRODUCT_ID}`} className="underline text-antique-gold">Sign in</Link> to write a review.
                  </p>
                )}
              </div>
            </div>
          </section>

          {related.length > 0 && (
            <section className="mt-24 pt-16 border-t border-white/15">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
                <div>
                  <p className="text-[10px] tracking-[0.3em] uppercase text-antique-gold font-light mb-2">YOU MAY ALSO LIKE</p>
                  <h2 className="font-cormorant font-light text-3xl sm:text-4xl text-warm-ivory">Related Products</h2>
                </div>
                <Link href="/shop" className="text-[11px] tracking-[0.2em] uppercase text-antique-gold border-b border-antique-gold/40 pb-1">
                  Explore Full Catalogue →
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                {related.map((rel) => (
                  <ProductCard key={rel.PRODUCT_ID} product={rel} surfaceWorld={aura} onQuickAdd={handleQuickAddRelated} />
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
