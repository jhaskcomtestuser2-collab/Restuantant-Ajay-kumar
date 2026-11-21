export type UserRole = "manager" | "kitchen" | "admin";

export type TableStatus = "available" | "occupied" | "bill_generated";

export type SessionStatus = "active" | "bill_generated" | "paid" | "closed" | "cancelled";

export type OrderStatus =
  | "placed"
  | "accepted"
  | "sent_to_kitchen"
  | "preparing"
  | "ready"
  | "completed"
  | "rejected";

export type PaymentMethod = "cash" | "upi" | "card";

export interface HotelInfo {
  id: string;
  hotel_name: string;
  restaurant_name: string;
  star_rating?: number;
  fssai_license?: string;
  gst_number?: string;
  phone?: string;
  email?: string;
  website?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  pincode?: string;
  check_in_time?: string;
  check_out_time?: string;
  room_service_enabled: boolean;
  room_service_hours?: string;
  created_at: string;
  updated_at: string;
}

export interface HotelRoom {
  id: string;
  room_number: string;
  room_type: string;
  floor?: string;
  qr_token: string;
  is_occupied: boolean;
  guest_name?: string;
  guest_phone?: string;
  created_at: string;
}

export interface RestaurantSettings {
  id: string;
  name: string;
  hotel_name?: string;
  tagline: string;
  logo: string;
  address: string;
  city?: string;
  state?: string;
  pincode?: string;
  phone: string;
  email?: string;
  gst_number: string;
  fssai_license?: string;
  tax_percentage: number;
  service_charge_percentage?: number;
  currency: string;
  invoice_footer: string;
  opening_hours: string;
  opening_time?: string;
  closing_time?: string;
  is_open?: boolean;
  closed_reason?: string;
  is_ordering_enabled?: boolean;
  closed_message?: string;
  room_service_enabled?: boolean;
  upi_id?: string;
  kitchen_rush_mode?: "normal" | "busy" | "rush";
  rush_prep_time_minutes?: number;
  updated_at: string;
}

export interface MenuItemVariant {
  id: string;
  name: string;
  price: number;
}

export interface MenuItemAddon {
  id: string;
  name: string;
  price: number;
}

export interface RestaurantTable {
  id: string;
  table_number: string;
  section?: string;
  floor?: string;
  seating_capacity: number;
  is_room_service?: boolean;
  qr_token: string;
  status: TableStatus;
  created_at: string;
  active_session?: TableSession | null;
  running_total?: number;
  is_ordering_enabled?: boolean;
}

export interface MenuCategory {
  id: string;
  name: string;
  display_order: number;
  is_active: boolean;
}

export interface MenuItem {
  id: string;
  category_id: string;
  category_name?: string;
  name: string;
  description: string;
  price: number;
  price_label?: string;
  price_status?: "fixed" | "ask_team";
  dietary_type?: "vegetarian" | "non_vegetarian" | "veg_and_non_veg";
  image_url: string;
  is_vegetarian: boolean;
  is_available: boolean;
  display_order: number;
  prep_time_minutes?: number;
  variants?: MenuItemVariant[];
  addons?: MenuItemAddon[];
  is_chef_special?: boolean;
  source_name?: string;
  source_page?: number;
}

export interface TableSession {
  id: string;
  table_id: string;
  session_number: number;
  status: SessionStatus;
  opened_at: string;
  closed_at: string | null;
  table_number?: string;
  running_total?: number;
  orders_count?: number;
  customer_phone?: string;
  customer_name?: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  menu_item_id: string;
  item_name: string;
  unit_price: number;
  quantity: number;
  special_instructions?: string;
  selected_variant?: { name: string; price: number };
  selected_addons?: { name: string; price: number }[];
  line_total: number;
}

export interface Order {
  id: string;
  order_number: number;
  table_id: string;
  session_id: string;
  status: OrderStatus;
  notes?: string;
  subtotal: number;
  coupon_id?: string;
  coupon_code?: string;
  discount?: number;
  coupon_released_at?: string;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
  table_number?: string;
  customer_phone?: string;
  customer_name?: string;
}

export type CouponDiscountType = "percentage" | "fixed";
export type CouponStatus = "active" | "used" | "expired" | "disabled";

export interface CustomerProfile {
  id: string;
  phone: string;
  name?: string;
  total_visits: number;
  total_spent: number;
  last_visit_at?: string;
  created_at: string;
  updated_at: string;
}

export interface CustomerVisit {
  id: string;
  customer_id: string;
  phone: string;
  session_id: string;
  payment_id: string;
  amount: number;
  visit_number: number;
  visited_at: string;
}

export interface Coupon {
  id: string;
  code: string;
  title: string;
  discount_type: CouponDiscountType;
  discount_value: number;
  minimum_order_value: number;
  max_discount_amount?: number;
  max_uses?: number;
  used_count: number;
  status: CouponStatus;
  customer_id?: string;
  customer_phone?: string;
  expires_at?: string;
  created_at: string;
  updated_at: string;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  session_id: string;
  table_id: string;
  table_number: string;
  subtotal: number;
  tax: number;
  service_charge?: number;
  discount: number;
  grand_total: number;
  pdf_url?: string;
  /** Random, public-safe token used only by the customer invoice link. */
  public_token?: string;
  generated_at: string;
  revisions_count?: number;
  items?: {
    item_name: string;
    unit_price: number;
    quantity: number;
    line_total: number;
  }[];
}

export interface Payment {
  id: string;
  invoice_id: string;
  method: PaymentMethod;
  amount: number;
  paid_at: string;
}

export interface CustomerCartItem {
  menu_item_id: string;
  name: string;
  price: number;
  quantity: number;
  is_vegetarian: boolean;
  special_instructions?: string;
  selected_variant?: { name: string; price: number };
  selected_addons?: { name: string; price: number }[];
}

export type ServiceRequestType = "server" | "water" | "cutlery" | "bill" | "cleaning";
export type ServiceRequestStatus = "pending" | "acknowledged" | "resolved" | "cancelled";

export interface ServiceRequest {
  id: string;
  table_id: string;
  table_number: string;
  type: ServiceRequestType;
  status: ServiceRequestStatus;
  notes?: string;
  created_at: string;
  acknowledged_at?: string | null;
  resolved_at?: string | null;
}

export interface CustomerReview {
  id: string;
  table_id: string;
  table_number: string;
  session_id?: string;
  customer_name?: string;
  customer_phone?: string;
  rating: number; // 1 to 5
  tags: string[];
  comment: string;
  created_at: string;
}

export type PrebookingEventType = "birthday" | "anniversary" | "corporate" | "family" | "other";
export type PrebookingStatus = "pending" | "confirmed" | "declined" | "cancelled" | "completed";

export interface PrebookingMenuItem {
  menu_item_id: string;
  name: string;
  quantity: number;
  unit_price: number;
}

export interface PrebookingPayment {
  id: string;
  amount: number;
  method: PaymentMethod;
  kind: "payment" | "refund";
  paid_at: string;
  note?: string;
}

export interface Prebooking {
  id: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  event_type: PrebookingEventType;
  event_at: string;
  guest_count: number;
  menu_items: PrebookingMenuItem[];
  menu_notes?: string;
  special_requests?: string;
  status: PrebookingStatus;
  created_at: string;
  updated_at: string;
  confirmed_at?: string;
  completed_at?: string;
  cancelled_at?: string;
  payments?: PrebookingPayment[];
  bill_generated_at?: string;
}

export interface ReviewStats {
  average_rating: number;
  total_reviews: number;
  distribution: {
    stars_5: number;
    stars_4: number;
    stars_3: number;
    stars_2: number;
    stars_1: number;
  };
}

export interface HourlySalesPoint {
  hour: number;
  label: string;
  orders_count: number;
  revenue: number;
}

export interface CategorySalesPoint {
  category_name: string;
  items_count: number;
  revenue: number;
  percentage: number;
}

export interface DietBreakdown {
  veg_quantity: number;
  non_veg_quantity: number;
  veg_revenue: number;
  non_veg_revenue: number;
  veg_percentage: number;
  non_veg_percentage: number;
  catalog_veg_count: number;
  catalog_non_veg_count: number;
  catalog_veg_percentage: number;
  catalog_non_veg_percentage: number;
  has_order_data: boolean;
}

export interface TaxAndDiscounts {
  total_tax_collected: number;
  total_discount_given: number;
  gross_subtotal: number;
}

export interface OperationalMetrics {
  completed_orders: number;
  open_kitchen_tickets: number;
  rejection_rate: number;
  settlement_rate: number;
  revenue_per_served_table: number;
}

export interface ReportsSummary {
  range?: "today" | "week" | "all" | "custom";
  today_sales: number;
  today_orders: number;
  average_order_value: number;
  cancelled_orders: number;
  total_items_sold?: number;
  active_tables_count?: number;
  total_tables_count?: number;
  payment_methods: {
    cash: number;
    upi: number;
    card: number;
  };
  top_items: {
    name: string;
    quantity: number;
    revenue: number;
  }[];
  table_sales: {
    table_number: string;
    orders_count: number;
    revenue: number;
  }[];
  recent_cancelled: Order[];
  hourly_sales?: HourlySalesPoint[];
  category_sales?: CategorySalesPoint[];
  diet_breakdown?: DietBreakdown;
  tax_and_discounts?: TaxAndDiscounts;
  operational_metrics?: OperationalMetrics;
}
