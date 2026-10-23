import { redirect } from "next/navigation";

export default function OrdersRoute() {
  redirect("/admin?tab=orders");
}
