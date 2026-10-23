import { redirect } from "next/navigation";

export default function ReportsRoute() {
  redirect("/admin?tab=reports");
}
