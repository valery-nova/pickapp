import { redirect } from "next/navigation";
import type { AnalyticsReport, BusinessDTO, DashboardMetrics, InventoryDTO, LiveSessionDTO, OrderDTO, ProductDTO } from "@pickapp/contracts";
import { DashboardShell, type DashboardTab } from "@/components/dashboard-shell";
import { LiveManager } from "@/components/live-manager";
import { OrdersManager } from "@/components/orders-manager";
import { SiteHeader } from "@/components/site-header";
import { StoreBuilder } from "@/components/store-builder";
import { SummaryPanel } from "@/components/summary-panel";
import { backendGet, getSessionUser } from "@/lib/backend";

async function authedGet<T>(path: string): Promise<T> {
  const result = await backendGet<T>(path, { auth: true });
  if (!result) throw new Error(`BACKEND_404:${path}`);
  return result;
}

const TABS: DashboardTab[] = ["tienda", "pedidos", "live", "resumen"];

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const initialTab = TABS.find((item) => item === tab) ?? "tienda";
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const business = (await backendGet<{ business: BusinessDTO | null }>("/businesses/me", { auth: true }))?.business;
  if (!business) redirect("/onboarding");
  const [{ metrics }, { products }, { inventory }, { orders }, { sessions: liveSessions }, { report }] = await Promise.all([
    authedGet<{ metrics: DashboardMetrics }>("/dashboard"),
    authedGet<{ products: ProductDTO[] }>("/products"),
    authedGet<{ inventory: InventoryDTO[] }>("/inventory"),
    authedGet<{ orders: OrderDTO[] }>("/orders"),
    authedGet<{ sessions: LiveSessionDTO[] }>("/live/sessions"),
    authedGet<{ report: AnalyticsReport }>("/analytics?days=30"),
  ]);
  const published = products.filter((product) => product.status === "published");

  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
        <DashboardShell
          businessName={business.name}
          logoUrl={business.logo_url}
          storeSlug={business.slug}
          productCount={products.length}
          publishedCount={published.length}
          pendingOrders={metrics.orders_pending}
          initialTab={initialTab}
          panels={{
            tienda: <StoreBuilder products={products} inventory={inventory} />,
            pedidos: <OrdersManager orders={orders} />,
            live: (
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Ventas en vivo</h2>
                <p className="mb-3 text-sm text-slate-600">Programa una transmisión y elige las prendas que vas a mostrar.</p>
                <LiveManager sessions={liveSessions} products={published} />
              </div>
            ),
            resumen: <SummaryPanel metrics={metrics} report={report} />,
          }}
        />
      </main>
    </div>
  );
}

export const instant = false
