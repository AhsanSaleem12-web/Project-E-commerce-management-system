"use client";

import React, { useState } from "react";
import { api } from "@/lib/api";
import { formatDate, formatPKR } from "@/lib/utils";
import { Address, Customer, Order } from "@/types";
import { Badge, btnGhost, ErrorNote, inputCls, Modal, PageHeader, Panel, Table, tdCls, useLoad } from "@/components/admin/ui";

export default function AdminCustomersPage() {
  const { data: customers, error, setError } = useLoad<Customer[]>(() => api.customers(), []);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Customer | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  const open = async (c: Customer) => {
    try {
      setSelected(c);
      const [a, o] = await Promise.all([api.addresses(c.CUSTOMER_ID), api.customerOrders(c.CUSTOMER_ID)]);
      setAddresses(a);
      setOrders(o);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const q = search.trim().toLowerCase();
  const visible = customers.filter(
    (c) => !q || `${c.CUST_FNAME} ${c.CUST_LNAME} ${c.CUST_EMAIL}`.toLowerCase().includes(q)
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Customers" subtitle="CUSTOMER table with their ADDRESS records and ORDERS." />
      <ErrorNote message={error} />

      <input placeholder="Search name or email..." value={search} onChange={(e) => setSearch(e.target.value)} className={`${inputCls} max-w-xs`} />

      <Panel>
        <Table head={["#", "Name", "Email", "Phone", "Joined", "Orders", "Spent", ""]}>
          {visible.map((c) => (
            <tr key={c.CUSTOMER_ID} className="hover:bg-[#201f1f]/50">
              <td className={`${tdCls} font-mono text-[#d1c5b4]`}>{c.CUSTOMER_ID}</td>
              <td className={tdCls}>{c.CUST_FNAME} {c.CUST_LNAME}</td>
              <td className={tdCls}>{c.CUST_EMAIL}</td>
              <td className={`${tdCls} font-mono`}>{c.CUST_PHONE || "—"}</td>
              <td className={tdCls}>{formatDate(c.CUST_JOIN_DATE)}</td>
              <td className={`${tdCls} font-mono`}>{c.ORDER_COUNT}</td>
              <td className={`${tdCls} font-mono`}>{formatPKR(c.TOTAL_SPENT || 0)}</td>
              <td className={`${tdCls} text-right`}>
                <button onClick={() => open(c)} className={btnGhost}>View</button>
              </td>
            </tr>
          ))}
        </Table>
      </Panel>

      {selected && (
        <Modal title={`${selected.CUST_FNAME} ${selected.CUST_LNAME}`} onClose={() => setSelected(null)}>
          <div className="space-y-4 text-[#d1c5b4]">
            <p>
              {selected.CUST_EMAIL} · {selected.CUST_PHONE || "no phone"} · joined {formatDate(selected.CUST_JOIN_DATE)}
            </p>
            <div className="space-y-2">
              <p className="text-[10px] uppercase text-[#b89552]">Addresses</p>
              {addresses.length === 0 && <p>None saved.</p>}
              {addresses.map((a) => (
                <div key={a.ADDRESS_ID} className="p-3 bg-[#131313] rounded border border-[#2a2a2a]">
                  <span className="text-[10px] uppercase">{a.ADDR_TYPE}</span>
                  <p className="text-[#e5e2e1]">{a.ADDR_LINE1}</p>
                  <p>{a.ADDR_CITY}{a.ADDR_STATE ? `, ${a.ADDR_STATE}` : ""} {a.ADDR_POSTAL}</p>
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <p className="text-[10px] uppercase text-[#b89552]">Orders</p>
              {orders.length === 0 && <p>No orders.</p>}
              {orders.map((o) => (
                <div key={o.ORDER_ID} className="p-3 bg-[#131313] rounded border border-[#2a2a2a] flex justify-between items-center">
                  <span>
                    <span className="font-mono text-[#e8c179]">#{o.ORDER_ID}</span> · {formatDate(o.ORD_DATE)}
                  </span>
                  <span className="flex items-center gap-2">
                    <Badge value={o.ORD_STATUS} />
                    <span className="font-mono text-[#e5e2e1]">{formatPKR(o.ORD_TOTAL)}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
