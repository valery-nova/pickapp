"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { OrderDTO, OrderStatus } from "@pickapp/contracts";
import { friendlyError } from "@/lib/errors";
import { formatDate, formatMoney } from "@/lib/format";

const STATUS: Record<OrderStatus, { label: string; badge: string }> = {
  pending: { label: "Nuevo", badge: "bg-amber-100 text-amber-800 ring-amber-200" },
  awaiting_payment: { label: "Esperando pago", badge: "bg-orange-100 text-orange-800 ring-orange-200" },
  confirmed: { label: "Confirmado", badge: "bg-blue-100 text-blue-800 ring-blue-200" },
  processing: { label: "En preparación", badge: "bg-indigo-100 text-indigo-800 ring-indigo-200" },
  shipped: { label: "Enviado", badge: "bg-sky-100 text-sky-800 ring-sky-200" },
  delivered: { label: "Entregado", badge: "bg-emerald-100 text-emerald-800 ring-emerald-200" },
  cancelled: { label: "Cancelado", badge: "bg-slate-200 text-slate-700 ring-slate-300" },
  expired: { label: "Expirado", badge: "bg-slate-200 text-slate-700 ring-slate-300" },
};

type Action = { status: OrderStatus; label: string };

/** What the entrepreneur does next at each step of the sale. */
const FLOW: Record<OrderStatus, { primary?: Action; secondary?: Action[]; canCancel: boolean }> = {
  pending: { primary: { status: "confirmed", label: "Confirmar pedido" }, secondary: [{ status: "awaiting_payment", label: "Esperar pago" }], canCancel: true },
  awaiting_payment: { primary: { status: "confirmed", label: "Confirmar pago" }, canCancel: true },
  confirmed: { primary: { status: "processing", label: "Preparar pedido" }, canCancel: true },
  processing: { primary: { status: "shipped", label: "Marcar enviado" }, canCancel: true },
  shipped: { primary: { status: "delivered", label: "Marcar entregado" }, canCancel: false },
  delivered: { canCancel: false },
  cancelled: { canCancel: false },
  expired: { canCancel: false },
};

const FILTERS: Array<{ id: string; label: string; statuses?: OrderStatus[] }> = [
  { id: "all", label: "Todos" },
  { id: "attention", label: "Por atender", statuses: ["pending", "awaiting_payment"] },
  { id: "confirmed", label: "Confirmados", statuses: ["confirmed"] },
  { id: "processing", label: "En preparación", statuses: ["processing"] },
  { id: "shipped", label: "Enviados", statuses: ["shipped"] },
  { id: "delivered", label: "Entregados", statuses: ["delivered"] },
  { id: "closed", label: "Cancelados", statuses: ["cancelled", "expired"] },
];

const SOLD: OrderStatus[] = ["confirmed", "processing", "shipped", "delivered"];
const OPEN: OrderStatus[] = ["pending", "awaiting_payment"];

function orderNumber(id: string) {
  return `#${id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

function itemsSummary(order: OrderDTO) {
  const [first, ...rest] = order.items;
  if (!first) return "Sin productos";
  return `${first.quantity} × ${first.product_name}${rest.length ? ` +${rest.length} más` : ""}`;
}

function whatsappUrl(phone: string | null, text: string) {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (!digits) return null;
  const full = digits.startsWith("591") ? digits : digits.length === 8 ? `591${digits}` : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}

function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${STATUS[status].badge}`}>{STATUS[status].label}</span>;
}

function csvCell(value: string | number | null) {
  const text = String(value ?? "");
  return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function downloadCsv(orders: OrderDTO[]) {
  const header = ["Pedido", "Fecha", "Cliente", "Telefono", "Correo", "Productos", "Total", "Moneda", "Estado"];
  const rows = orders.map((order) => [
    orderNumber(order.id),
    order.created_at,
    order.customer_name,
    order.customer_phone,
    order.customer_email,
    order.items.map((item) => `${item.quantity} x ${item.product_name}`).join(" | "),
    order.total,
    order.currency,
    STATUS[order.status].label,
  ]);
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `pedidos-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

/** Sales register: KPIs, status filters, search, an operational table and an order detail panel. */
export function OrdersManager({ orders }: { orders: OrderDTO[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sorted = useMemo(() => [...orders].sort((a, b) => b.created_at.localeCompare(a.created_at)), [orders]);

  const stats = useMemo(() => {
    const sold = sorted.filter((order) => SOLD.includes(order.status));
    const open = sorted.filter((order) => OPEN.includes(order.status));
    const soldTotal = sold.reduce((sum, order) => sum + order.total, 0);
    return {
      attention: open.length,
      receivable: open.reduce((sum, order) => sum + order.total, 0),
      soldTotal,
      soldCount: sold.length,
      average: sold.length ? soldTotal / sold.length : 0,
      currency: sorted[0]?.currency ?? "BOB",
    };
  }, [sorted]);

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((item) => [item.id, item.statuses ? sorted.filter((order) => item.statuses?.includes(order.status)).length : sorted.length])),
    [sorted],
  );

  const visible = useMemo(() => {
    const statuses = FILTERS.find((item) => item.id === filter)?.statuses;
    const q = query.trim().toLowerCase();
    return sorted.filter((order) => {
      if (statuses && !statuses.includes(order.status)) return false;
      if (!q) return true;
      const haystack = [orderNumber(order.id), order.customer_name, order.customer_email, order.customer_phone, ...order.items.map((item) => item.product_name)].join(" ").toLowerCase();
      return haystack.includes(q);
    });
  }, [sorted, filter, query]);

  const selected = selectedId ? (sorted.find((order) => order.id === selectedId) ?? null) : null;

  async function move(order: OrderDTO, status: OrderStatus) {
    if (status === "cancelled" && !window.confirm(`¿Cancelar el pedido ${orderNumber(order.id)}? Se liberará el stock reservado.`)) return;
    setBusyId(order.id);
    setError(null);
    try {
      const response = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(friendlyError(data.error, "No se pudo actualizar el pedido."));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar el pedido.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Registro de ventas</h2>
          <p className="text-sm text-slate-600">Atiende cada pedido en orden: confirma, prepara, envía y entrega.</p>
        </div>
        <button
          onClick={() => downloadCsv(visible)}
          disabled={visible.length === 0}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
        >
          Descargar CSV
        </button>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Por atender", value: String(stats.attention), hint: "pedidos nuevos o sin pago", tone: stats.attention ? "text-amber-700" : "text-slate-900" },
          { label: "Por cobrar", value: formatMoney(stats.receivable, stats.currency), hint: "en pedidos abiertos", tone: "text-slate-900" },
          { label: "Ventas confirmadas", value: formatMoney(stats.soldTotal, stats.currency), hint: `${stats.soldCount} pedidos`, tone: "text-emerald-700" },
          { label: "Ticket promedio", value: formatMoney(stats.average, stats.currency), hint: "por pedido confirmado", tone: "text-slate-900" },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl border border-slate-200 bg-white p-4">
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{item.label}</dt>
            <dd className={`mt-1 text-2xl font-bold ${item.tone}`}>{item.value}</dd>
            <p className="text-xs text-slate-500">{item.hint}</p>
          </div>
        ))}
      </dl>

      <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="tablist" aria-label="Filtrar por estado" className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              role="tab"
              aria-selected={filter === item.id}
              onClick={() => setFilter(item.id)}
              className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium ${filter === item.id ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}
            >
              {item.label}
              <span className={`rounded-full px-1.5 text-xs ${filter === item.id ? "bg-white/20" : "bg-slate-100 text-slate-600"}`}>{counts[item.id]}</span>
            </button>
          ))}
        </div>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar por cliente, pedido o producto"
          aria-label="Buscar pedidos"
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-200 lg:w-80"
        />
      </div>

      {error ? <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}

      {visible.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          {orders.length === 0 ? "Todavía no tienes pedidos. Comparte el enlace de tu tienda para recibir los primeros." : "No hay pedidos con ese filtro."}
        </div>
      ) : (
        <>
          <div className="mt-4 hidden overflow-hidden rounded-2xl border border-slate-200 bg-white md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Pedido</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Cliente</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Productos</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Total</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Estado</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((order) => {
                  const next = FLOW[order.status].primary;
                  return (
                    <tr key={order.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 align-top">
                        <button onClick={() => setSelectedId(order.id)} className="font-mono text-sm font-semibold text-slate-900 hover:text-red-700 hover:underline">{orderNumber(order.id)}</button>
                        <p className="text-xs text-slate-500">{formatDate(order.created_at)}</p>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <p className="font-medium text-slate-900">{order.customer_name ?? "Cliente"}</p>
                        <p className="text-xs text-slate-500">{order.customer_phone ?? order.customer_email ?? "Sin contacto"}</p>
                      </td>
                      <td className="max-w-56 px-4 py-3 align-top text-slate-700"><span className="line-clamp-2">{itemsSummary(order)}</span></td>
                      <td className="px-4 py-3 text-right align-top font-semibold tabular-nums text-slate-900">{formatMoney(order.total, order.currency)}</td>
                      <td className="px-4 py-3 align-top"><StatusBadge status={order.status} /></td>
                      <td className="px-4 py-3 text-right align-top">
                        <div className="flex justify-end gap-2">
                          {next ? (
                            <button onClick={() => move(order, next.status)} disabled={busyId === order.id} className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-60">
                              {busyId === order.id ? "…" : next.label}
                            </button>
                          ) : null}
                          <button onClick={() => setSelectedId(order.id)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">Ver</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="mt-4 space-y-3 md:hidden">
            {visible.map((order) => {
              const next = FLOW[order.status].primary;
              return (
                <li key={order.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <button onClick={() => setSelectedId(order.id)} className="font-mono text-sm font-semibold text-slate-900">{orderNumber(order.id)}</button>
                      <p className="truncate font-medium text-slate-900">{order.customer_name ?? "Cliente"}</p>
                      <p className="text-xs text-slate-500">{formatDate(order.created_at)}</p>
                    </div>
                    <StatusBadge status={order.status} />
                  </div>
                  <p className="mt-2 text-sm text-slate-700">{itemsSummary(order)}</p>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <p className="text-lg font-bold tabular-nums text-slate-900">{formatMoney(order.total, order.currency)}</p>
                    <div className="flex gap-2">
                      {next ? (
                        <button onClick={() => move(order, next.status)} disabled={busyId === order.id} className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-60">
                          {busyId === order.id ? "…" : next.label}
                        </button>
                      ) : null}
                      <button onClick={() => setSelectedId(order.id)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Ver</button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {selected ? <OrderDetail order={selected} busy={busyId === selected.id} onClose={() => setSelectedId(null)} onMove={(status) => move(selected, status)} /> : null}
    </div>
  );
}

function OrderDetail({ order, busy, onClose, onMove }: { order: OrderDTO; busy: boolean; onClose: () => void; onMove: (status: OrderStatus) => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const flow = FLOW[order.status];
  const whatsapp = whatsappUrl(order.customer_phone, `Hola ${order.customer_name ?? ""}, te escribo por tu pedido ${orderNumber(order.id)}.`);
  const timeline = [
    { label: "Pedido recibido", at: order.created_at },
    { label: "Confirmado", at: order.confirmed_at },
    { label: "Pago registrado", at: order.paid_at },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section role="dialog" aria-modal="true" aria-labelledby="order-title" className="flex max-h-[95vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-xl sm:rounded-3xl">
        <header className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h3 id="order-title" className="font-mono text-lg font-semibold text-slate-900">Pedido {orderNumber(order.id)}</h3>
            <p className="text-xs text-slate-500">{formatDate(order.created_at)}</p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={order.status} />
            <button onClick={onClose} aria-label="Cerrar" className="rounded-full px-2 py-1 text-slate-500 hover:bg-slate-100">✕</button>
          </div>
        </header>

        <div className="space-y-5 overflow-y-auto px-5 py-5">
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Cliente</h4>
            <p className="mt-1 font-medium text-slate-900">{order.customer_name ?? "Cliente"}</p>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
              {order.customer_phone ? <span>{order.customer_phone}</span> : null}
              {order.customer_email ? <a href={`mailto:${order.customer_email}`} className="text-red-700 hover:underline">{order.customer_email}</a> : null}
            </div>
            {whatsapp ? (
              <a href={whatsapp} target="_blank" rel="noreferrer" className="mt-2 inline-block rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
                Escribir por WhatsApp
              </a>
            ) : null}
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Productos</h4>
            <table className="mt-2 w-full text-sm">
              <thead className="text-xs text-slate-500">
                <tr>
                  <th scope="col" className="py-1 text-left font-medium">Producto</th>
                  <th scope="col" className="py-1 text-right font-medium">Cant.</th>
                  <th scope="col" className="py-1 text-right font-medium">Precio</th>
                  <th scope="col" className="py-1 text-right font-medium">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {order.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 pr-2 text-slate-900">{item.product_name}</td>
                    <td className="py-2 text-right tabular-nums">{item.quantity}</td>
                    <td className="py-2 text-right tabular-nums text-slate-600">{formatMoney(item.unit_price, order.currency)}</td>
                    <td className="py-2 text-right font-medium tabular-nums">{formatMoney(item.unit_price * item.quantity, order.currency)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-300">
                  <td colSpan={3} className="pt-2 text-right font-semibold text-slate-900">Total</td>
                  <td className="pt-2 text-right text-base font-bold tabular-nums text-slate-900">{formatMoney(order.total, order.currency)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {order.notes ? (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Nota de la clienta</h4>
              <p className="mt-1 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{order.notes}</p>
            </div>
          ) : null}

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Historial</h4>
            <ol className="mt-2 space-y-2 border-l-2 border-slate-200 pl-4 text-sm">
              {timeline.map((step) => (
                <li key={step.label} className={step.at ? "text-slate-900" : "text-slate-400"}>
                  <span className="font-medium">{step.label}</span>
                  <span className="ml-2 text-xs">{step.at ? formatDate(step.at) : "pendiente"}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {flow.primary || flow.secondary?.length || flow.canCancel ? (
          <footer className="flex flex-wrap gap-2 border-t border-slate-200 px-5 py-4">
            {flow.primary ? (
              <button onClick={() => onMove(flow.primary!.status)} disabled={busy} className="flex-1 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60">
                {busy ? "Guardando…" : flow.primary.label}
              </button>
            ) : null}
            {flow.secondary?.map((action) => (
              <button key={action.status} onClick={() => onMove(action.status)} disabled={busy} className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60">
                {action.label}
              </button>
            ))}
            {flow.canCancel ? (
              <button onClick={() => onMove("cancelled")} disabled={busy} className="rounded-xl border border-red-200 px-4 py-3 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">
                Cancelar pedido
              </button>
            ) : null}
          </footer>
        ) : null}
      </section>
    </div>
  );
}
