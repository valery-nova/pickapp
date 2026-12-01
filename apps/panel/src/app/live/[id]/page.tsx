import { notFound } from "next/navigation";
import { LiveShopping } from "@/components/live-shopping";
import type { BusinessDTO, LiveSessionDTO } from "@pickapp/contracts";
import { backendGet } from "@/lib/backend";

export default async function LivePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await backendGet<{ session: LiveSessionDTO; business: BusinessDTO }>(`/live/sessions/${encodeURIComponent(id)}`);
  if (!result) notFound();
  const { session, business } = result;
  return <LiveShopping session={session} storeSlug={business.slug} businessName={business.name} />;
}

export const instant = false
