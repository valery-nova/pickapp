"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const SAMPLE_STORES = [
  { name: "Aurora Beauty", kind: "Maquillaje", email: "aurora@pickapp.local", fullName: "Aurora Salinas" },
  { name: "Essence Parfums", kind: "Perfumería", email: "essence@pickapp.local", fullName: "Mariana Ortiz" },
  { name: "Glow Lab", kind: "Cuidado de la piel", email: "glow@pickapp.local", fullName: "Sofía Alarcón" },
  { name: "Bloom Natural", kind: "Cuerpo y cabello", email: "bloom@pickapp.local", fullName: "Elena Montaño" },
  { name: "Casa Nova", kind: "Moda y accesorios", email: "demo@pickapp.local", fullName: "Valentina Nova" },
];

export function DemoLoginForm() {
  const router = useRouter();
  const [role, setRole] = useState<"entrepreneur" | "customer">("entrepreneur");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    await enter(email, fullName, role);
  }

  async function enter(entryEmail: string, entryName: string, entryRole: "entrepreneur" | "customer") {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: entryEmail, full_name: entryName, role: entryRole }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "No se pudo iniciar sesión");
      if (entryRole === "entrepreneur") {
        router.push("/onboarding");
      } else {
        const stores = await fetch("/api/businesses").then((res) => res.json());
        const first = stores.businesses?.[0]?.slug;
        router.push(first ? `/store/${first}` : "/stores");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1">
        {(["entrepreneur", "customer"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setRole(item)}
            className={`rounded-xl px-3 py-2 text-sm font-semibold ${role === item ? "bg-white text-slate-900 shadow" : "text-slate-500"}`}
          >
            {item === "entrepreneur" ? "Emprendedora" : "Cliente"}
          </button>
        ))}
      </div>
      <label className="block text-sm font-medium text-slate-700">
        Nombre
        <input required value={fullName} onChange={(event) => setFullName(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" />
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Email
        <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" />
      </label>
      {error ? <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
      <button disabled={loading} className="w-full rounded-xl bg-red-600 px-4 py-3 font-semibold text-white hover:bg-red-700 disabled:opacity-60">
        {loading ? "Entrando…" : "Continuar"}
      </button>
      {role === "entrepreneur" ? (
        <div className="border-t border-slate-200 pt-4">
          <p className="text-sm font-medium text-slate-700">O explora una tienda de ejemplo</p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {SAMPLE_STORES.map((store) => (
              <li key={store.email}>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => enter(store.email, store.fullName, "entrepreneur")}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-left hover:border-red-300 hover:bg-red-50 disabled:opacity-60"
                >
                  <span className="block text-sm font-semibold text-slate-900">{store.name}</span>
                  <span className="block text-xs text-slate-500">{store.kind}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </form>
  );
}
