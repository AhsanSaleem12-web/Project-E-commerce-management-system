"use client";

// Thin client for the Node.js/Express backend (see /backend).
import type {
  Address, Cart, Carrier, Category, Customer, FinanceReport, InventoryRow, Order, OrderDetail,
  PayMethod, Product, ProductSupplier, ReportSummary, Review, Shipment, Supplier, Warehouse,
} from "../types";

export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      cache: "no-store",
    });
  } catch {
    throw new Error("Cannot reach the API server. Is the backend running on port 5000?");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // keep the API's per-field messages so forms can show them next to the right input
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & { fields?: Record<string, string> };
    if (data.fields) err.fields = data.fields;
    throw err;
  }
  return data as T;
}

const get = <T>(path: string) => request<T>(path);
const post = <T>(path: string, body: unknown) => request<T>(path, { method: "POST", body: JSON.stringify(body) });
const put = <T>(path: string, body: unknown) => request<T>(path, { method: "PUT", body: JSON.stringify(body) });
const del = <T>(path: string) => request<T>(path, { method: "DELETE" });

type Ok = { ok: true };

export const api = {
  // CATEGORY
  categories: (activeOnly = false) => get<Category[]>(`/categories${activeOnly ? "?active=1" : ""}`),
  category: (slug: string) => get<Category>(`/categories/${encodeURIComponent(slug)}`),
  createCategory: (c: Partial<Category>) => post<Category>("/categories", c),
  updateCategory: (id: number, c: Partial<Category>) => put<Ok>(`/categories/${id}`, c),
  deleteCategory: (id: number) => del<Ok>(`/categories/${id}`),

  // PRODUCT
  products: (params: { status?: string; category?: string; q?: string } = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]).toString();
    return get<Product[]>(`/products${qs ? `?${qs}` : ""}`);
  },
  product: (id: number | string) => get<Product>(`/products/${id}`),
  createProduct: (p: Partial<Product>) => post<Product>("/products", p),
  updateProduct: (id: number, p: Partial<Product>) => put<Ok>(`/products/${id}`, p),
  deleteProduct: (id: number) => del<Ok>(`/products/${id}`),

  // REVIEW
  productReviews: (productId: number) => get<Review[]>(`/products/${productId}/reviews`),
  addReview: (productId: number, r: Partial<Review>) => post<Review>(`/products/${productId}/reviews`, r),
  reviews: () => get<Review[]>("/reviews"),
  deleteReview: (id: number) => del<Ok>(`/reviews/${id}`),

  // CUSTOMER / ADDRESS
  customers: () => get<Customer[]>("/customers"),
  register: (c: Partial<Customer>) => post<Customer>("/customers", c),
  login: (email: string) => post<Customer>("/customers/login", { CUST_EMAIL: email }),
  updateCustomer: (id: number, c: Partial<Customer>) => put<Customer>(`/customers/${id}`, c),
  addresses: (customerId: number) => get<Address[]>(`/customers/${customerId}/addresses`),
  addAddress: (customerId: number, a: Partial<Address>) => post<Address>(`/customers/${customerId}/addresses`, a),
  deleteAddress: (id: number) => del<Ok>(`/addresses/${id}`),
  customerOrders: (customerId: number) => get<Order[]>(`/customers/${customerId}/orders`),

  // CART / CART_ITEM
  cart: (customerId: number) => get<Cart>(`/customers/${customerId}/cart`),
  addToCart: (customerId: number, productId: number, qty = 1) =>
    post<Cart>(`/customers/${customerId}/cart/items`, { PRODUCT_ID: productId, CI_QTY: qty }),
  updateCartItem: (customerId: number, productId: number, body: { CI_QTY: number; CI_NOTES?: string }) =>
    put<Cart>(`/customers/${customerId}/cart/items/${productId}`, body),
  removeCartItem: (customerId: number, productId: number) => del<Cart>(`/customers/${customerId}/cart/items/${productId}`),
  applyCoupon: (customerId: number, code: string) => put<Cart>(`/customers/${customerId}/cart/coupon`, { CART_COUPON: code }),

  // ORDERS / PAYMENT
  orders: () => get<Order[]>("/orders"),
  order: (id: number | string) => get<OrderDetail>(`/orders/${id}`),
  checkout: (body: { CUSTOMER_ID: number; ADDRESS_ID: number; PAY_METHOD: PayMethod; ORD_NOTES?: string }) =>
    post<OrderDetail>("/orders", body),
  setOrderStatus: (id: number, status: string) => put<OrderDetail>(`/orders/${id}/status`, { ORD_STATUS: status }),
  setPaymentStatus: (orderId: number, status: string) => put<OrderDetail>(`/payments/${orderId}`, { PAY_STATUS: status }),

  // SHIPMENT / CARRIER
  shipments: () => get<Shipment[]>("/shipments"),
  createShipment: (body: { ORDER_ID: number; CARRIER_ID: number; SHIP_TRACKING?: string }) => post<Shipment>("/shipments", body),
  setShipmentStatus: (id: number, status: string) => put<Ok>(`/shipments/${id}`, { SHIP_STATUS: status }),
  carriers: () => get<Carrier[]>("/carriers"),
  createCarrier: (c: Partial<Carrier>) => post<Carrier>("/carriers", c),
  updateCarrier: (id: number, c: Partial<Carrier>) => put<Ok>(`/carriers/${id}`, c),
  deleteCarrier: (id: number) => del<Ok>(`/carriers/${id}`),

  // WAREHOUSE / INVENTORY
  warehouses: () => get<Warehouse[]>("/warehouses"),
  createWarehouse: (w: Partial<Warehouse>) => post<Warehouse>("/warehouses", w),
  updateWarehouse: (id: number, w: Partial<Warehouse>) => put<Ok>(`/warehouses/${id}`, w),
  deleteWarehouse: (id: number) => del<Ok>(`/warehouses/${id}`),
  inventory: () => get<InventoryRow[]>("/inventory"),
  addInventory: (row: Partial<InventoryRow>) => post<InventoryRow>("/inventory", row),
  updateInventory: (warehouseId: number, productId: number, row: Partial<InventoryRow>) =>
    put<Ok>(`/inventory/${warehouseId}/${productId}`, row),
  deleteInventory: (warehouseId: number, productId: number) => del<Ok>(`/inventory/${warehouseId}/${productId}`),

  // SUPPLIER / PRODUCT_SUPPLIER
  suppliers: () => get<Supplier[]>("/suppliers"),
  createSupplier: (s: Partial<Supplier>) => post<Supplier>("/suppliers", s),
  updateSupplier: (id: number, s: Partial<Supplier>) => put<Ok>(`/suppliers/${id}`, s),
  deleteSupplier: (id: number) => del<Ok>(`/suppliers/${id}`),
  productSuppliers: () => get<ProductSupplier[]>("/product-suppliers"),
  linkProductSupplier: (ps: Partial<ProductSupplier>) => post<ProductSupplier>("/product-suppliers", ps),
  unlinkProductSupplier: (productId: number, supplierId: number) => del<Ok>(`/product-suppliers/${productId}/${supplierId}`),

  // REPORTS
  summary: () => get<ReportSummary>("/reports/summary"),
  finance: () => get<FinanceReport>("/reports/finance"),
};
