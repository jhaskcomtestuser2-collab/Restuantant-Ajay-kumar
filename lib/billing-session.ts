import type { OrderStatus } from "@/lib/types";

export const billableOrderStatuses: readonly OrderStatus[] = [
  "placed",
  "accepted",
  "sent_to_kitchen",
  "preparing",
  "ready",
  "completed",
];

export function isBillableOrderStatus(status: OrderStatus): boolean {
  return billableOrderStatuses.includes(status);
}
