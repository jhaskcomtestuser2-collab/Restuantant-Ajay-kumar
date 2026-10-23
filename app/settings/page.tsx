import { redirect } from "next/navigation";

export default function SettingsRoute() {
  redirect("/admin?tab=settings");
}
