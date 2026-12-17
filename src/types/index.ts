// Types mirror the MySQL tables in backend/db/schema.sql (column names are kept as-is).
// Fields in UPPER_CASE that are not ERD columns (STOCK, CAT_NAME, ...) are values the API
// joins or computes for convenience.

export interface Category {
  CATEGORY_ID: number;
  CAT_NAME: string;
  CAT_DESC: string | null;
  CAT_SLUG: string;
  CAT_ACTIVE: number;
  PRODUCT_COUNT?: number;
  ACTIVE_COUNT?: number;
}

export type ProductStatus = "active" | "draft";

export interface Product {
  PRODUCT_ID: number;
  PROD_NAME: string;
  PROD_SKU: string;
  PROD_DESC: string | null;
  PROD_PRICE: number;
  PROD_STATUS: ProductStatus;
  CATEGORY_ID: number;
  // joined / computed
  CAT_NAME: string;
  CAT_SLUG: string;
  STOCK: number;
  AVG_RATING: number | null;
  REVIEW_COUNT: number;
}

export interface Review {
  REVIEW_ID: number;
  REV_RATING: number;
  REV_TITLE: string | null;
  REV_BODY: string | null;
  REV_DATE: string;
  CUSTOMER_ID: number;
  PRODUCT_ID: number;
  CUST_FNAME?: string;
  CUST_LNAME?: string;
  PROD_NAME?: string;
  PROD_SKU?: string;
}

export interface Customer {
  CUSTOMER_ID: number;
  CUST_FNAME: string;
  CUST_LNAME: string;
  CUST_EMAIL: string;
  CUST_PHONE: string | null;
  CUST_JOIN_DATE: string;
  ORDER_COUNT?: number;
  TOTAL_SPENT?: number;
}

export type AddressType = "Shipping" | "Billing";

export interface Address {
  ADDRESS_ID: number;
  ADDR_LINE1: string;
  ADDR_CITY: string;
  ADDR_STATE: string | null;
  ADDR_POSTAL: string | null;
  ADDR_TYPE: AddressType;
  CUSTOMER_ID: number;
}

export interface CartItem {
  CART_ID: number;
  PRODUCT_ID: number;
  CI_QTY: number;
  CI_UNIT_PRICE: number;
  CI_ADDED_DATE: string;
  CI_NOTES: string | null;
  PROD_NAME: string;
  PROD_SKU: string;
  PROD_PRICE: number;
  PROD_STATUS: ProductStatus;
  CAT_NAME: string;
  STOCK: number;
}

export interface Cart {
  CART_ID: number;
  CART_CREATED: string;
  CART_UPDATED: string;
  CART_STATUS: "active" | "ordered" | "abandoned";
  CART_COUPON: string | null;
  CUSTOMER_ID: number;
  items: CartItem[];
  DISCOUNT_PCT: number;
  SUBTOTAL: number;
  DISCOUNT: number;
  TOTAL: number;
}

export type OrderStatus = "Pending" | "Paid" | "Shipped" | "Delivered" | "Cancelled";
export type PayMethod = "Cash on Delivery" | "Card" | "Bank Transfer";
export type PayStatus = "Pending" | "Completed" | "Failed" | "Refunded";
export type ShipStatus = "Preparing" | "In Transit" | "Delivered" | "Returned";

export interface OrderItem {
  ORDER_ID: number;
  PRODUCT_ID: number;
  OI_QTY: number;
  OI_UNIT_PRICE: number;
  OI_DISCOUNT: number;
  OI_LINE_TOTAL: number;
  PROD_NAME: string;
  PROD_SKU: string;
}

export interface Payment {
  ORDER_ID: number;
  PAY_METHOD: PayMethod;
  PAY_AMOUNT: number;
  PAY_DATE: string | null;
  PAY_STATUS: PayStatus;
  PAY_REF: string | null;
}

export interface Shipment {
  SHIP_ID: number;
  SHIP_DATE: string;
  SHIP_TRACKING: string | null;
  SHIP_STATUS: ShipStatus;
  SHIP_DELIVERED: string | null;
  ORDER_ID: number;
  CARRIER_ID: number;
  CAR_NAME?: string;
  CAR_SERVICE?: string;
  CAR_TRACK_URL?: string;
  ORD_STATUS?: OrderStatus;
  CUST_FNAME?: string;
  CUST_LNAME?: string;
  ADDR_CITY?: string;
}

export interface Order {
  ORDER_ID: number;
  ORD_DATE: string;
  ORD_STATUS: OrderStatus;
  ORD_TOTAL: number;
  ORD_NOTES: string | null;
  CUSTOMER_ID: number;
  ADDRESS_ID: number;
  CUST_FNAME: string;
  CUST_LNAME: string;
  CUST_EMAIL: string;
  // list view
  PAY_METHOD?: PayMethod;
  PAY_STATUS?: PayStatus;
  ITEM_COUNT?: number;
  items?: OrderItem[];
}

export interface OrderDetail extends Order {
  CUST_PHONE: string | null;
  ADDR_LINE1: string;
  ADDR_CITY: string;
  ADDR_STATE: string | null;
  ADDR_POSTAL: string | null;
  ADDR_TYPE: AddressType;
  items: OrderItem[];
  payment: Payment | null;
  shipments: Shipment[];
}

export interface Carrier {
  CARRIER_ID: number;
  CAR_NAME: string;
  CAR_SERVICE: string | null;
  CAR_PHONE: string | null;
  CAR_TRACK_URL: string | null;
  CAR_RATE: number;
  SHIPMENT_COUNT?: number;
}

export interface Warehouse {
  WAREHOUSE_ID: number;
  WH_NAME: string;
  WH_CITY: string;
  WH_PHONE: string | null;
  WH_CAPACITY: number | null;
  WH_MANAGER: string | null;
  UNITS?: number;
}

export interface InventoryRow {
  WAREHOUSE_ID: number;
  PRODUCT_ID: number;
  INV_QTY: number;
  INV_REORDER_LVL: number;
  INV_BIN: string | null;
  INV_LAST_COUNT: string | null;
  WH_NAME: string;
  WH_CITY: string;
  PROD_NAME: string;
  PROD_SKU: string;
  CAT_NAME: string;
}

export interface Supplier {
  SUPPLIER_ID: number;
  SUP_NAME: string;
  SUP_CONTACT: string | null;
  SUP_EMAIL: string | null;
  SUP_PHONE: string | null;
  SUP_COUNTRY: string | null;
  PRODUCT_COUNT?: number;
}

export interface ProductSupplier {
  PRODUCT_ID: number;
  SUPPLIER_ID: number;
  PS_COST: number;
  PS_LEAD_DAYS: number | null;
  PS_MIN_ORDER: number | null;
  PS_PREFERRED: number;
  PROD_NAME: string;
  PROD_SKU: string;
  PROD_PRICE: number;
  SUP_NAME: string;
  SUP_COUNTRY: string | null;
}

export interface FinanceReport {
  sales: {
    GROSS_SALES: number;
    DISCOUNTS: number;
    NET_SALES: number;
    UNITS_SOLD: number;
    COGS: number;
    ORDERS: number;
    ORDER_TOTALS: number;
    GROSS_PROFIT: number;
    MARGIN_PCT: number;
  };
  accounts: {
    COLLECTED: number;
    RECEIVABLE: number;
    FAILED_OPEN: number;
    REFUNDED: number;
    CANCELLED_VALUE: number;
  };
  byMethod: { PAY_METHOD: PayMethod; PAY_STATUS: PayStatus; N: number; AMOUNT: number }[];
  stock: { UNITS_ON_HAND: number; VALUE_AT_COST: number; VALUE_AT_RETAIL: number };
  byProduct: {
    PRODUCT_ID: number;
    PROD_NAME: string;
    PROD_SKU: string;
    UNIT_COST: number;
    PROD_PRICE: number;
    UNITS: number;
    NET_SALES: number;
    COGS: number;
    PROFIT: number;
  }[];
}

export interface ReportSummary {
  totals: {
    REVENUE: number;
    ORDER_COUNT: number;
    OPEN_ORDERS: number;
    CUSTOMER_COUNT: number;
    ACTIVE_PRODUCTS: number;
    UNITS_IN_STOCK: number;
  };
  byCategory: { CAT_NAME: string; REVENUE: number; UNITS: number }[];
  topProducts: { PRODUCT_ID: number; PROD_NAME: string; PROD_SKU: string; UNITS: number; REVENUE: number }[];
  lowStock: (InventoryRow & { WH_NAME: string })[];
  byStatus: { ORD_STATUS: OrderStatus; N: number }[];
  recentOrders: Pick<Order, "ORDER_ID" | "ORD_DATE" | "ORD_STATUS" | "ORD_TOTAL" | "CUST_FNAME" | "CUST_LNAME">[];
}
