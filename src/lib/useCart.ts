"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./api";
import { getCustomer, notifyCartChanged } from "./session";
import type { Product } from "../types";

// Shared "Add to Bag" behaviour: the ERD ties every CART to a CUSTOMER,
// so guests are sent to sign in first.
export function useAddToCart() {
  const router = useRouter();
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);

  const show = (text: string, error = false) => {
    setToast({ text, error });
    setTimeout(() => setToast(null), 3000);
  };

  const add = useCallback(
    async (product: Product, qty = 1) => {
      const customer = getCustomer();
      if (!customer) {
        router.push(`/account?next=${encodeURIComponent(`/products/${product.PRODUCT_ID}`)}`);
        return;
      }
      try {
        await api.addToCart(customer.CUSTOMER_ID, product.PRODUCT_ID, qty);
        notifyCartChanged();
        show(product.PROD_NAME);
      } catch (e) {
        show((e as Error).message, true);
      }
    },
    [router]
  );

  return { add, toast };
}
