import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AdminAiClient from "@/components/admin/AdminAiClient";
import { getStaffFromCookies } from "@/lib/auth";
import { getSettings } from "@/lib/mongo-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "AI DB Analyst | Z CAFE & RESTRO Admin",
  description: "Read-only real-time database AI analyst for Z CAFE & RESTRO managers.",
};

export default async function AdminAiPage() {
  const cookieStore = await cookies();
  const staff = await getStaffFromCookies(cookieStore, ["manager"]);
  if (!staff) {
    redirect("/auth?redirect=/admin/ai");
  }

  const settings = await getSettings().catch(() => null);

  return (
    <AdminAiClient
      staffName={staff.profile.full_name}
      staffEmail={staff.user.email}
      restaurantName={settings?.name || settings?.hotel_name || "Z CAFE & RESTRO"}
    />
  );
}
