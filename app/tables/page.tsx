import { redirect } from "next/navigation";

export default function TablesRoute() {
  redirect("/admin?tab=tables");
}
