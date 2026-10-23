import { redirect } from "next/navigation";

export default function BillingRoute() {
  redirect("/admin?tab=billing");
}
