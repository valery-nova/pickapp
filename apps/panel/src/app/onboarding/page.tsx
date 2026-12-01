import { redirect } from "next/navigation";
import { BusinessForm } from "@/components/business-form";
import { SiteHeader } from "@/components/site-header";
import type { BusinessDTO } from "@pickapp/contracts";
import { backendGet, getSessionUser } from "@/lib/backend";
import { env } from "@/lib/env";

export default async function OnboardingPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (env.authMode === "demo" && user.role !== "entrepreneur") redirect("/store/casa-nova");
  const mine = await backendGet<{ business: BusinessDTO | null }>("/businesses/me", { auth: true });
  if (mine?.business) redirect("/dashboard");
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-12">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-wide text-red-600">Paso 1 de 2</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Crea tu tienda</h1>
          <p className="mt-2 text-sm text-slate-600">Solo necesitamos 3 datos. Después subes tus prendas con foto y precio.</p>
          <div className="mt-6"><BusinessForm /></div>
        </div>
      </main>
    </div>
  );
}

export const instant = false
