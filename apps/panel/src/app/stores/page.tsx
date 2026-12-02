import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import type { BusinessDTO } from "@pickapp/contracts";
import { backendGet } from "@/lib/backend";

export default async function StoresPage() {
  const businesses = (await backendGet<{ businesses: BusinessDTO[] }>("/businesses"))?.businesses ?? [];
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 sm:px-6 lg:px-10 py-10">
        <h1 className="text-3xl font-bold text-slate-900">Tiendas</h1>
        <p className="mt-2 text-slate-600">Descubre negocios publicados en PICKAPP.</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {businesses.map((business) => (
            <Link key={business.id} href={`/store/${business.slug}`} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={business.cover_url ?? business.logo_url ?? "/brand/product-placeholder.svg"} alt="" className="h-36 w-full object-cover" />
                {business.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={business.logo_url} alt={`Logo de ${business.name}`} className="absolute -bottom-7 left-4 h-14 w-14 rounded-2xl border-4 border-white bg-white object-cover shadow" />
                ) : null}
              </div>
              <div className="p-4 pt-9">
                <h2 className="font-semibold text-slate-900">{business.name}</h2>
                <p className="mt-1 line-clamp-2 text-sm text-slate-500">{business.description}</p>
                <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-red-600">{business.category || "Tienda"}</p>
              </div>
            </Link>
          ))}
        </div>
        {businesses.length === 0 ? <p className="mt-6 rounded-2xl bg-slate-50 p-6 text-center text-slate-500">No hay tiendas publicadas todavía.</p> : null}
      </main>
    </div>
  );
}

export const instant = false
