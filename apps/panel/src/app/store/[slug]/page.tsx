import { notFound } from "next/navigation";
import { AssistantWidget } from "@/components/assistant-widget";
import { CatalogBrowser } from "@/components/catalog-browser";
import { SiteHeader } from "@/components/site-header";
import type { BusinessDTO, LiveSessionDTO, ProductDTO } from "@pickapp/contracts";
import { backendGet } from "@/lib/backend";

export default async function StorePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ q?: string; category?: string; inStock?: string; featured?: string }> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const query = new URLSearchParams();
  if (sp.q) query.set("q", sp.q);
  if (sp.category) query.set("category", sp.category);
  if (sp.inStock === "1") query.set("inStock", "1");
  if (sp.featured === "1") query.set("featured", "1");
  const catalog = await backendGet<{ business: BusinessDTO; products: ProductDTO[]; live_sessions: LiveSessionDTO[] }>(
    `/stores/${encodeURIComponent(slug)}/catalog?${query}`,
  );
  if (!catalog) notFound();
  const { business, products, live_sessions: liveSessions } = catalog;

  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 sm:px-6 lg:px-10 py-8">
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="h-40 bg-gradient-to-r from-red-600 to-red-400 sm:h-52">
            {business.cover_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={business.cover_url} alt={business.name} className="h-full w-full object-cover" />
            ) : null}
          </div>
          <div className="flex flex-col gap-4 px-5 pb-5 sm:flex-row sm:items-start">
            {business.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={business.logo_url} alt={`Logo de ${business.name}`} className="-mt-12 h-24 w-24 shrink-0 rounded-3xl border-4 border-white bg-white object-cover shadow-md sm:-mt-14 sm:h-28 sm:w-28" />
            ) : null}
            <div className="flex-1 sm:pt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-red-600">{business.category || "Tienda"}</p>
              <h1 className="text-3xl font-bold text-slate-900">{business.name}</h1>
              <p className="mt-2 max-w-2xl text-slate-600">{business.description}</p>
              <p className="mt-2 text-sm text-slate-500">{[business.contact_email, business.contact_phone].filter(Boolean).join(" · ")}</p>
            </div>
          </div>
        </section>
        <section className="mt-8">
          <CatalogBrowser business={business} products={products} liveSessions={liveSessions} />
        </section>
      </main>
      <AssistantWidget businessSlug={business.slug} businessName={business.name} />
    </div>
  );
}

export const instant = false
