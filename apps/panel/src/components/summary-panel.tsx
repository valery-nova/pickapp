import type { AnalyticsReport, DashboardMetrics } from "@pickapp/contracts";
import { formatMoney } from "@/lib/format";

/** "Resumen": sales and stock at a glance, plus the AI analyst's plain-language advice. */
export function SummaryPanel({ metrics, report }: { metrics: DashboardMetrics; report: AnalyticsReport }) {
  const stockAlerts = metrics.low_stock_count + metrics.out_of_stock_count;
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <p className="text-sm text-emerald-800">Ventas confirmadas</p>
          <p className="mt-1 text-3xl font-bold text-emerald-900">{formatMoney(metrics.confirmed_revenue, metrics.currency)}</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <p className="text-sm text-amber-800">Pendiente de confirmar o pagar</p>
          <p className="mt-1 text-3xl font-bold text-amber-900">{formatMoney(metrics.pending_revenue, metrics.currency)}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Pedidos", metrics.orders_total],
          ["Pedidos por atender", metrics.orders_pending],
          ["Prendas visibles", metrics.products_published],
          ["Prendas con poco stock", stockAlerts],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
          </div>
        ))}
      </div>

      {stockAlerts > 0 ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Tienes {metrics.low_stock_count} {metrics.low_stock_count === 1 ? "producto con poco stock" : "productos con poco stock"} y {metrics.out_of_stock_count} {metrics.out_of_stock_count === 1 ? "agotado" : "agotados"}. Actualiza las cantidades en <strong>Mi tienda</strong> antes de promocionar.
        </div>
      ) : null}

      <section className="rounded-3xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-slate-900">Consejos para vender más</h2>
        <p className="mt-2 text-sm text-slate-600">{report.narrative}</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700">
          {report.recommendations.slice(0, 5).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
