import { NextResponse } from "next/server";
import { ZONES } from "@/lib/city";
import { cityNow } from "@/lib/time";
import { besttimeEnabled, besttimeUsage } from "@/lib/server/busyness";
import { supabaseEnabled } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    now: cityNow(),
    zones: ZONES.map((z) => ({ id: z.id, name: z.name, lat: z.lat, lng: z.lng, radiusM: z.radiusM })),
    backend: {
      besttime: besttimeEnabled ? await besttimeUsage() : null,
      supabase: supabaseEnabled,
    },
  });
}
