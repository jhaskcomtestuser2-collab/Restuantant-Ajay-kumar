"use client";

import React, { useEffect, useState, useMemo, useCallback, useRef } from "react";
import Link from "next/link";
import {
  RestaurantTable,
  MenuCategory,
  MenuItem,
  Order,
  OrderItem,
  TableSession,
  Invoice,
  RestaurantSettings,
  ReportsSummary,
  OrderStatus,
  PaymentMethod,
  CustomerProfile,
  Coupon,
  ServiceRequest,
  CustomerReview,
  ReviewStats,
  MenuItemVariant,
  MenuItemAddon,
} from "@/lib/types";
import QRCodeSVG from "@/components/QRCodeSVG";
import BrandLogo from "@/components/BrandLogo";
import PrebookingsPanel from "@/components/admin/PrebookingsPanel";
import { isBillableOrderStatus } from "@/lib/billing-session";
import { generateInvoicePDF } from "@/lib/invoice-pdf";
import ReportsPanel from "@/components/admin/ReportsPanel";
import BillingHealthAlerts from "@/components/admin/BillingHealthAlerts";
import ExpensesPanel from "@/components/admin/ExpensesPanel";
import {
  ChipGroup,
  DateRangeFilter,
  EmptyState,
  ExportButton,
  FilterBar,
  ORDER_STATUS_META,
  Pagination,
  SearchInput,
  SectionHeader,
  SelectFilter,
  StatCard,
  StatusBadge,
  downloadCsv,
  inr,
  rangeBounds,
  rangeLabel,
  rangeQuery,
  usePaged,
  type DateRangeValue,
} from "@/components/admin/AdminUI";
import { formatIstDateTime, formatIstTime, isInRange, istDateKey } from "@/lib/report-range";

type AdminTab =
  | "dashboard"
  | "orders"
  | "tables"
  | "menu"
  | "prebookings"
  | "billing"
  | "expenses"
  | "reports"
  | "customers"
  | "coupons"
  | "reviews"
  | "settings";

export default function AdminPortal() {
  const [activeTab, setActiveTab] = useState<AdminTab>("dashboard");
  const activeTabRef = useRef<AdminTab>(activeTab);
  activeTabRef.current = activeTab;
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isVerifyingAuth, setIsVerifyingAuth] = useState(true);

  // Guard: Protect admin portal from customer access
  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error("Session expired");
        if (active) setIsVerifyingAuth(false);
      })
      .catch(() => {
        localStorage.removeItem("zcafe_access_token");
        document.cookie = "restaurant_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
        window.location.href = "/auth?redirect=/admin";
      });
    return () => { active = false; };
  }, []);

  // Sync tab with URL search parameter (?tab=tables, ?tab=billing, etc.)
  useEffect(() => {
    if (typeof window !== "undefined") {
      const tabParam = new URLSearchParams(window.location.search).get("tab") as AdminTab | null;
      if (tabParam && [
        "dashboard", "orders", "tables", "menu", "prebookings", "billing", "expenses", "reports", "customers", "coupons", "reviews", "settings"
      ].includes(tabParam)) {
        setActiveTab(tabParam);
      }
    }
  }, []);

  const handleSignOut = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("zcafe_access_token");
      document.cookie = "restaurant_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
      window.location.href = "/auth";
    }
  };

  // Core Data States
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [sessions, setSessions] = useState<TableSession[]>([]);
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);
  // Today's summary for the dashboard (always "today", independent of the Reports tab filter)
  const [reports, setReports] = useState<ReportsSummary | null>(null);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [reviewStats, setReviewStats] = useState<ReviewStats | null>(null);
  const [reviewRating, setReviewRating] = useState<"all" | "5" | "4" | "3" | "2" | "1" | "low">("all");
  const [reviewTable, setReviewTable] = useState("all");
  const [reviewOnlyComments, setReviewOnlyComments] = useState(false);
  const [reviewSearch, setReviewSearch] = useState("");
  const [reviewSort, setReviewSort] = useState<"newest" | "lowest" | "highest">("newest");
  const [reviewRange, setReviewRange] = useState<DateRangeValue>({ preset: "all", startDate: "", endDate: "" });
  const [reviewPage, setReviewPage] = useState(1);
  const [isPrintingAllStandees, setIsPrintingAllStandees] = useState(false);
  const [splitWays, setSplitWays] = useState<number>(2);
  const [customerSearch, setCustomerSearch] = useState("");
  const [couponForm, setCouponForm] = useState({
    code: "",
    title: "",
    discount_type: "percentage" as "percentage" | "fixed",
    discount_value: "10",
    minimum_order_value: "",
    max_discount_amount: "",
    max_uses: "",
    customer_phone: "",
    expires_at: "",
  });
  const [couponSearch, setCouponSearch] = useState("");
  const [couponStatusFilter, setCouponStatusFilter] = useState<"all" | "active" | "disabled" | "expired" | "used">("all");
  const [couponTypeFilter, setCouponTypeFilter] = useState<"all" | "percentage" | "fixed" | "personal" | "public">("all");
  // Effective status: an "active" coupon past its expiry date or out of uses is not really live.
  const couponEffectiveStatus = useCallback((coupon: Coupon): "active" | "disabled" | "expired" | "used" => {
    if (coupon.status === "disabled") return "disabled";
    if (coupon.status === "expired" || (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now())) return "expired";
    if (coupon.status === "used" || (coupon.max_uses && coupon.used_count >= coupon.max_uses)) return "used";
    return "active";
  }, []);
  const couponStatusCounts = useMemo(() => {
    const counts = { active: 0, disabled: 0, expired: 0, used: 0 };
    coupons.forEach((c) => { counts[couponEffectiveStatus(c)] += 1; });
    return counts;
  }, [coupons, couponEffectiveStatus]);
  const couponFiltered = useMemo(() => {
    const q = couponSearch.trim().toLowerCase();
    const digits = couponSearch.replace(/\D/g, "");
    return coupons.filter((coupon) => {
      const matchesSearch = !q || coupon.code.toLowerCase().includes(q) || coupon.title.toLowerCase().includes(q) || Boolean(digits && coupon.customer_phone?.includes(digits));
      const matchesStatus = couponStatusFilter === "all" || couponEffectiveStatus(coupon) === couponStatusFilter;
      const matchesType =
        couponTypeFilter === "all" ||
        (couponTypeFilter === "personal" ? Boolean(coupon.customer_phone) : couponTypeFilter === "public" ? !coupon.customer_phone : coupon.discount_type === couponTypeFilter);
      return matchesSearch && matchesStatus && matchesType;
    });
  }, [coupons, couponSearch, couponStatusFilter, couponTypeFilter, couponEffectiveStatus]);
  const [copiedCouponCode, setCopiedCouponCode] = useState<string | null>(null);

  // Notification Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // -------------------------------------------------------------
  // Data Fetching
  // -------------------------------------------------------------
  const loadAllData = useCallback(async () => {
    setLoadError(null);
    try {
      const [tRes, mRes, oRes, sRes, setRes, rRes, cRes, cpRes, srRes, revRes] = await Promise.all([
        fetch("/api/tables"),
        fetch("/api/menu?all=true"),
        fetch("/api/orders"),
        fetch("/api/sessions"),
        fetch("/api/settings"),
        fetch("/api/reports?range=today", { cache: "no-store" }),
        fetch("/api/customers"),
        fetch("/api/coupons"),
        fetch("/api/service-requests?status=all"),
        fetch("/api/reviews?limit=200"),
      ]);

      if (tRes.ok) {
        const d = await tRes.json();
        setTables(d.tables || []);
      }
      if (mRes.ok) {
        const d = await mRes.json();
        setCategories(d.categories || []);
        setMenuItems(d.items || []);
      } else {
        setLoadError(`The menu could not load (HTTP ${mRes.status}). Retry refresh to load the latest menu.`);
      }
      if (oRes.ok) {
        const d = await oRes.json();
        setOrders(d.orders || []);
      }
      if (sRes.ok) {
        const d = await sRes.json();
        setSessions(d.sessions || []);
      }
      if (setRes.ok) {
        const d = await setRes.json();
        setSettings(d.settings || null);
      }
      if (rRes.ok) {
        const d = await rRes.json();
        setReports(d.reports || null);
      }
      if (cRes.ok) setCustomers((await cRes.json()).customers || []);
      if (cpRes.ok) setCoupons((await cpRes.json()).coupons || []);
      if (srRes.ok) {
        const d = await srRes.json();
        setServiceRequests(d.requests || []);
      }
      if (revRes.ok) {
        const d = await revRes.json();
        setReviews(d.reviews || []);
        setReviewStats(d.stats || null);
      }
    } catch (e) {
      console.error("Error loading admin data", e);
      setLoadError("The workspace could not refresh its latest data. Check the connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLiveData = useCallback(async () => {
    try {
      const requests: Promise<Response>[] = [
        fetch("/api/tables"),
        fetch("/api/orders"),
        fetch("/api/service-requests?status=all"),
      ];
      const includeSessions = activeTabRef.current === "billing";
      if (includeSessions) {
        requests.push(fetch("/api/sessions"));
      }

      const responses = await Promise.all(requests);
      const [tRes, oRes, srRes, sRes] = responses;

      if (tRes?.ok) {
        const d = await tRes.json();
        setTables(d.tables || []);
      }
      if (oRes?.ok) {
        const d = await oRes.json();
        setOrders(d.orders || []);
      }
      if (srRes?.ok) {
        const d = await srRes.json();
        setServiceRequests(d.requests || []);
      }
      if (sRes?.ok) {
        const d = await sRes.json();
        setSessions(d.sessions || []);
      }
    } catch (e) {
      console.error("Error refreshing live admin data", e);
    }
  }, []);

  // Service Request Status Handler (Feature 1)
  const handleUpdateServiceStatus = async (id: string, status: "acknowledged" | "completed" | "cancelled") => {
    try {
      const res = await fetch(`/api/service-requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Could not update service request status");
      showToast(`Table request marked as ${status.toUpperCase()}`);
      loadAllData();
    } catch (err: any) {
      alert(err.message || "Failed to update service request");
    }
  };

  const pendingServiceRequests = serviceRequests.filter((r) => r.status === "pending" || r.status === "acknowledged");

  const [customerSegment, setCustomerSegment] = useState<"all" | "new" | "repeat" | "loyal" | "none">("all");
  const [customerSort, setCustomerSort] = useState<"recent" | "spent" | "visits" | "name">("recent");
  const [customerRange, setCustomerRange] = useState<DateRangeValue>({ preset: "all", startDate: "", endDate: "" });
  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    const digits = customerSearch.replace(/\D/g, "");
    const bounds = rangeBounds(customerRange);
    return customers
      .filter((customer) => {
        if (q && !(customer.name?.toLowerCase().includes(q) || (digits && customer.phone.includes(digits)))) return false;
        const v = customer.total_visits || 0;
        if (customerSegment === "new" && v !== 1) return false;
        if (customerSegment === "repeat" && (v < 2 || v > 4)) return false;
        if (customerSegment === "loyal" && v < 5) return false;
        if (customerSegment === "none" && v !== 0) return false;
        if (bounds.start && !isInRange(customer.last_visit_at, bounds)) return false;
        return true;
      })
      .sort((a, b) => {
        if (customerSort === "spent") return b.total_spent - a.total_spent;
        if (customerSort === "visits") return b.total_visits - a.total_visits;
        if (customerSort === "name") return (a.name || "~").localeCompare(b.name || "~");
        return (b.last_visit_at || "").localeCompare(a.last_visit_at || "");
      });
  }, [customers, customerSearch, customerSegment, customerSort, customerRange]);
  const customersPaged = usePaged(filteredCustomers, 25, `${customerSearch}|${customerSegment}|${customerSort}|${rangeQuery(customerRange)}`);

  const handleCreateCoupon = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const response = await fetch("/api/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(couponForm),
      });
      const data = await response.json();
      if (!response.ok) return alert(data.error || "Unable to create coupon");
      setCoupons((current) => [data.coupon, ...current]);
      setCouponForm({
        code: "",
        title: "",
        discount_type: "percentage",
        discount_value: "10",
        minimum_order_value: "",
        max_discount_amount: "",
        max_uses: "",
        customer_phone: "",
        expires_at: "",
      });
      showToast("Coupon campaign created successfully!");
    } catch {
      alert("Failed to create coupon.");
    }
  };

  const handleDeleteCoupon = async (couponId: string) => {
    if (!window.confirm("Are you sure you want to delete this coupon? This action cannot be undone.")) return;
    try {
      const response = await fetch(`/api/coupons?id=${couponId}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) return alert(data.error || "Unable to delete coupon");
      setCoupons((current) => current.filter((item) => item.id !== couponId));
      showToast("Coupon campaign deleted.");
    } catch {
      alert("Failed to delete coupon.");
    }
  };

  const copyCouponCode = (code: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(code);
    }
    setCopiedCouponCode(code);
    setTimeout(() => setCopiedCouponCode(null), 2000);
    showToast(`Promo code "${code}" copied!`);
  };

  const handleCouponStatus = async (coupon: Coupon) => {
    const status = coupon.status === "active" ? "disabled" : "active";
    const response = await fetch("/api/coupons", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: coupon.id, status }),
    });
    const data = await response.json();
    if (!response.ok) return alert(data.error || "Unable to update coupon");
    setCoupons((current) => current.map((item) => (item.id === coupon.id ? data.coupon : item)));
    showToast(`Coupon marked as ${status.toUpperCase()}`);
  };

  const handleCustomerName = async (customer: CustomerProfile) => {
    const name = window.prompt("Customer name", customer.name || "");
    if (name === null) return;
    const response = await fetch("/api/customers", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: customer.id, name }) });
    const data = await response.json();
    if (!response.ok) return alert(data.error || "Unable to update customer");
    setCustomers((current) => current.map((item) => item.id === customer.id ? data.customer : item));
  };

  useEffect(() => {
    if (isVerifyingAuth) return;
    loadAllData();
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      loadLiveData();
    }, 30000);
    return () => clearInterval(interval);
  }, [isVerifyingAuth, loadAllData, loadLiveData]);

  useEffect(() => {
    if (isVerifyingAuth || activeTab !== "billing") return;
    fetch("/api/sessions")
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (d?.sessions) setSessions(d.sessions);
      })
      .catch(() => {});
  }, [isVerifyingAuth, activeTab]);

  // Derived counts for dashboard & floor telemetry
  const activeTablesCount = tables.filter((t) => t.status !== "available").length;
  const availableTablesCount = tables.filter((t) => t.status === "available").length;
  const occupiedTablesCount = tables.filter((t) => t.status === "occupied").length;
  const billGenTablesCount = tables.filter((t) => t.status === "bill_generated").length;
  const totalFloorSeats = useMemo(() => tables.reduce((acc, t) => acc + (t.seating_capacity || 0), 0), [tables]);
  const availableSeats = useMemo(() => tables.filter((t) => t.status === "available").reduce((acc, t) => acc + (t.seating_capacity || 0), 0), [tables]);
  const occupiedSeats = useMemo(() => tables.filter((t) => t.status !== "available").reduce((acc, t) => acc + (t.seating_capacity || 0), 0), [tables]);
  const floorRunningRevenue = useMemo(() => tables.reduce((acc, t) => acc + (t.running_total || 0), 0), [tables]);

  const pendingOrders = orders.filter((o) => o.status === "placed");
  const kitchenOrders = orders.filter((o) => o.status === "preparing" || o.status === "accepted" || o.status === "sent_to_kitchen");
  const readyOrders = orders.filter((o) => o.status === "ready");

  // Order status transition handler
  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Failed to update order status");
      }
      showToast(`Order status updated to ${status.toUpperCase()}`);
      loadAllData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  // -------------------------------------------------------------
  // TABLE MANAGEMENT MODAL & ACTIONS
  // -------------------------------------------------------------
  const [selectedTableForQR, setSelectedTableForQR] = useState<RestaurantTable | null>(null);
  const [isAddTableOpen, setIsAddTableOpen] = useState(false);
  const [newTableNumber, setNewTableNumber] = useState("");
  const [newTableCapacity, setNewTableCapacity] = useState(4);
  const [tableFilter, setTableFilter] = useState<"all" | "available" | "occupied" | "bill_generated">("all");
  const [tableSearchQuery, setTableSearchQuery] = useState("");
  const [tableCapacityFilter, setTableCapacityFilter] = useState<string>("all");
  const [tableViewMode, setTableViewMode] = useState<"table" | "grid">("table");
  const [copiedTableId, setCopiedTableId] = useState<string | null>(null);

  const handleCopyTableLink = (token: string, tableId: string) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/t/${token}`;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        setCopiedTableId(tableId);
        setTimeout(() => setCopiedTableId(null), 2000);
        showToast("Table menu link copied to clipboard");
      });
    }
  };

  const filteredTables = useMemo(() => {
    return tables.filter((t) => {
      if (tableFilter === "available" && t.status !== "available") return false;
      if (tableFilter === "occupied" && t.status !== "occupied") return false;
      if (tableFilter === "bill_generated" && t.status !== "bill_generated") return false;

      if (tableCapacityFilter !== "all") {
        const cap = Number(tableCapacityFilter);
        if (cap === 8) {
          if (t.seating_capacity < 8) return false;
        } else if (t.seating_capacity !== cap) {
          return false;
        }
      }

      if (tableSearchQuery.trim()) {
        const q = tableSearchQuery.toLowerCase().trim();
        const numMatch = t.table_number.toLowerCase().includes(q);
        const tokenMatch = t.qr_token.toLowerCase().includes(q);
        const capMatch =
          `${t.seating_capacity}` === q ||
          `${t.seating_capacity} seats`.includes(q) ||
          `${t.seating_capacity} guests`.includes(q);
        if (!numMatch && !tokenMatch && !capMatch) return false;
      }

      return true;
    });
  }, [tables, tableFilter, tableCapacityFilter, tableSearchQuery]);

  const [billingFilter, setBillingFilter] = useState<"all" | "unsettled" | "bill_generated" | "active" | "paid" | "closed">("all");
  const [billingSearchQuery, setBillingSearchQuery] = useState("");
  const [billingRange, setBillingRange] = useState<DateRangeValue>({ preset: "all", startDate: "", endDate: "" });
  const [rangeSessions, setRangeSessions] = useState<TableSession[] | null>(null);
  const [billingPage, setBillingPage] = useState(1);
  const BILLING_PAGE_SIZE = 20;

  useEffect(() => {
    if (activeTab !== "billing" || isVerifyingAuth || billingRange.preset === "all") {
      setRangeSessions(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/sessions?${rangeQuery(billingRange)}&limit=2000`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setRangeSessions(data.sessions || []);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [activeTab, billingRange, sessions, isVerifyingAuth]);

  // "paid" = settled with money; "closed" = closed WITHOUT a bill (empty / rejected-only session).
  const billingSource = billingRange.preset === "all" ? sessions : (rangeSessions ?? []);
  const billingStats = useMemo(() => {
    let unsettledCount = 0;
    let unsettledAmount = 0;
    let billGeneratedCount = 0;
    let activeCount = 0;
    let paidCount = 0;
    let closedCount = 0;

    for (const s of billingSource) {
      if (s.status === "paid") paidCount += 1;
      else if (s.status === "closed" || s.status === "cancelled") closedCount += 1;
      else {
        unsettledCount += 1;
        unsettledAmount += s.running_total || 0;
        if (s.status === "bill_generated") billGeneratedCount += 1;
        else activeCount += 1;
      }
    }

    return {
      total: billingSource.length,
      unsettledCount,
      unsettledAmount,
      billGeneratedCount,
      activeCount,
      paidCount,
      closedCount,
    };
  }, [billingSource]);

  const filteredBillingSessions = useMemo(() => {
    const q = billingSearchQuery.toLowerCase().trim();
    return billingSource.filter((s) => {
      const isOpen = s.status === "active" || s.status === "bill_generated";
      if (billingFilter === "unsettled" && !isOpen) return false;
      if (billingFilter === "bill_generated" && s.status !== "bill_generated") return false;
      if (billingFilter === "active" && s.status !== "active") return false;
      if (billingFilter === "paid" && s.status !== "paid") return false;
      if (billingFilter === "closed" && s.status !== "closed" && s.status !== "cancelled") return false;
      if (q) {
        const tableMatch = (s.table_number || "").toLowerCase().includes(q);
        const sessionMatch = `ts-${s.session_number}`.toLowerCase().includes(q) || `${s.session_number}`.includes(q);
        const customerMatch = (s.customer_name || "").toLowerCase().includes(q) || (s.customer_phone || "").includes(q.replace(/\D/g, "") || "~");
        if (!tableMatch && !sessionMatch && !customerMatch) return false;
      }
      return true;
    });
  }, [billingSource, billingFilter, billingSearchQuery]);

  const billingTotalPages = Math.max(1, Math.ceil(filteredBillingSessions.length / BILLING_PAGE_SIZE));
  const safeBillingPage = Math.min(billingPage, billingTotalPages);
  const paginatedBillingSessions = useMemo(() => {
    const start = (safeBillingPage - 1) * BILLING_PAGE_SIZE;
    return filteredBillingSessions.slice(start, start + BILLING_PAGE_SIZE);
  }, [filteredBillingSessions, safeBillingPage]);

  const handleCreateTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTableNumber.trim()) return;
    try {
      const res = await fetch("/api/tables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          table_number: newTableNumber.trim(),
          seating_capacity: Number(newTableCapacity),
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Failed to create table");
      }
      showToast(`Created ${newTableNumber}`);
      setNewTableNumber("");
      setIsAddTableOpen(false);
      loadAllData();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleRegenerateQR = async (tableId: string) => {
    if (!confirm("Regenerate QR token for this table? Any old QR codes will be invalidated.")) return;
    try {
      const res = await fetch(`/api/tables/${tableId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "regenerate_qr" }),
      });
      if (res.ok) {
        const d = await res.json();
        showToast("QR code token regenerated.");
        if (selectedTableForQR?.id === tableId) {
          setSelectedTableForQR(d.table);
        }
        loadAllData();
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleDeleteTable = async (tableId: string) => {
    if (!confirm("Are you sure you want to delete this table?")) return;
    try {
      const res = await fetch(`/api/tables/${tableId}`, { method: "DELETE" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed to delete table");
      showToast("Table deleted successfully.");
      loadAllData();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const [togglingTableId, setTogglingTableId] = useState<string | null>(null);

  const handleToggleTableOrdering = async (table: RestaurantTable) => {
    const isCurrentlyEnabled = table.is_ordering_enabled !== false;
    const nextState = !isCurrentlyEnabled;
    setTogglingTableId(table.id);
    try {
      const res = await fetch(`/api/tables/${table.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_ordering_enabled: nextState }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed to update table ordering");
      setTables((prev) => prev.map((t) => (t.id === table.id ? { ...t, is_ordering_enabled: nextState } : t)));
      showToast(
        nextState
          ? `Online ordering RESUMED for ${table.table_number}`
          : `Online ordering STOPPED for ${table.table_number}`
      );
    } catch (err: any) {
      alert(err.message || "Failed to toggle table ordering");
    } finally {
      setTogglingTableId(null);
    }
  };

  // -------------------------------------------------------------
  // MENU MANAGEMENT STATES & MODALS
  // -------------------------------------------------------------
  const [menuSubTab, setMenuSubTab] = useState<"items" | "categories">("items");
  const [menuSearchQuery, setMenuSearchQuery] = useState("");
  const [menuDietFilter, setMenuDietFilter] = useState<"all" | "veg" | "non-veg">("all");
  const [menuCategoryFilter, setMenuCategoryFilter] = useState<string>("all");
  const [menuStatusFilter, setMenuStatusFilter] = useState<"all" | "active" | "deactive">("all");
  const [isAddItemModalOpen, setIsAddItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [newItemName, setNewItemName] = useState("");
  const [newItemCategory, setNewItemCategory] = useState("");
  const [newItemPrice, setNewItemPrice] = useState(250);
  const [newItemDesc, setNewItemDesc] = useState("");
  const [newItemImage, setNewItemImage] = useState("");
  const [newItemVeg, setNewItemVeg] = useState(true);
  const [newItemAvailable, setNewItemAvailable] = useState(true);
  const [newItemVariants, setNewItemVariants] = useState<MenuItemVariant[]>([]);
  const [newItemAddons, setNewItemAddons] = useState<MenuItemAddon[]>([]);
  const [togglingItemId, setTogglingItemId] = useState<string | null>(null);
  const [isBulkUpdatingMenu, setIsBulkUpdatingMenu] = useState(false);

  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isAddMenuDropdownOpen, setIsAddMenuDropdownOpen] = useState(false);

  const handleImageUpload = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return alert("Please choose an image file.");
    if (file.size > 5 * 1024 * 1024) return alert("Please choose an image smaller than 5 MB.");

    const previousImage = newItemImage;
    let uploadFinished = false;

    // Instant local preview while uploading
    const reader = new FileReader();
    reader.onload = () => {
      if (!uploadFinished && typeof reader.result === "string") setNewItemImage(reader.result);
    };
    reader.readAsDataURL(file);

    // Compress and upload to Supabase Storage's menu folder
    try {
      setIsUploadingImage(true);
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "menu");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data?.error || "Failed to upload image to Supabase.");
      }
      uploadFinished = true;
      setNewItemImage(data.url);
      showToast("Image compressed & saved to Supabase!");
    } catch (e) {
      uploadFinished = true;
      setNewItemImage(previousImage);
      alert(e instanceof Error ? e.message : "Failed to upload image to Supabase.");
    } finally {
      setIsUploadingImage(false);
    }
  };

  // Category modal
  const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCategory, setEditingCategory] = useState<MenuCategory | null>(null);
  const [editCategoryName, setEditCategoryName] = useState("");
  const [editCategoryOrder, setEditCategoryOrder] = useState<number>(1);

  const handleOpenEditCategory = (cat: MenuCategory) => {
    setEditingCategory(cat);
    setEditCategoryName(cat.name);
    setEditCategoryOrder(cat.display_order ?? 1);
  };

  const handleUpdateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory || !editCategoryName.trim()) return;
    try {
      const res = await fetch(`/api/menu/categories/${editingCategory.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editCategoryName.trim(),
          display_order: Number(editCategoryOrder) || 1,
        }),
      });
      if (res.ok) {
        showToast(`Category "${editCategoryName.trim()}" updated.`);
        setEditingCategory(null);
        loadAllData();
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      const res = await fetch("/api/menu/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newCategoryName.trim() }),
      });
      if (res.ok) {
        showToast("Menu category added.");
        setNewCategoryName("");
        setIsAddCategoryOpen(false);
        loadAllData();
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  const [isInlineCategoryOpen, setIsInlineCategoryOpen] = useState(false);
  const [inlineCategoryName, setInlineCategoryName] = useState("");
  const [isCreatingInlineCategory, setIsCreatingInlineCategory] = useState(false);

  const handleQuickCreateCategory = async () => {
    if (!inlineCategoryName.trim()) return;
    setIsCreatingInlineCategory(true);
    try {
      const res = await fetch("/api/menu/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: inlineCategoryName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create category");
      setCategories((prev) => [...prev, data.category]);
      setNewItemCategory(data.category.id);
      setInlineCategoryName("");
      setIsInlineCategoryOpen(false);
      showToast(`Category "${data.category.name}" created and selected!`);
      loadAllData();
    } catch (err: any) {
      alert(err.message || "Could not add category");
    } finally {
      setIsCreatingInlineCategory(false);
    }
  };

  const handleToggleCategoryActive = async (cat: MenuCategory) => {
    const nextState = !cat.is_active;
    setCategories((prev) => prev.map((c) => (c.id === cat.id ? { ...c, is_active: nextState } : c)));
    try {
      const res = await fetch(`/api/menu/categories/${cat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: nextState }),
      });
      if (!res.ok) throw new Error("Failed to update category status");
      showToast(nextState ? `Category "${cat.name}" is now ACTIVE.` : `Category "${cat.name}" is now DEACTIVATED.`);
      loadAllData();
    } catch (e: any) {
      console.error(e);
      setCategories((prev) => prev.map((c) => (c.id === cat.id ? { ...c, is_active: cat.is_active } : c)));
      alert(e.message || "Failed to toggle category");
    }
  };

  const handleDeleteCategory = async (catId: string) => {
    if (!confirm("Delete this category? Items in this category will also be removed.")) return;
    try {
      await fetch(`/api/menu/categories/${catId}`, { method: "DELETE" });
      showToast("Category removed.");
      loadAllData();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleSaveMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim() || !newItemCategory) {
      alert("Name and category are required.");
      return;
    }

    try {
      const payload = {
        name: newItemName.trim(),
        category_id: newItemCategory,
        price: Number(newItemPrice),
        description: newItemDesc.trim(),
        image_url:
          newItemImage.trim() ||
          "https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=600&auto=format&fit=crop&q=80",
        is_vegetarian: newItemVeg,
        is_available: newItemAvailable,
        variants: newItemVariants.filter((v) => v.name.trim() && v.price >= 0),
        addons: newItemAddons.filter((a) => a.name.trim() && a.price >= 0),
      };

      if (editingItem) {
        await fetch(`/api/menu/items/${editingItem.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        showToast(`Dish "${newItemName.trim()}" updated.`);
      } else {
        await fetch("/api/menu/items", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        showToast(`New dish "${newItemName.trim()}" added to menu.`);
      }

      setIsAddItemModalOpen(false);
      setEditingItem(null);
      loadAllData();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleToggleItemAvailability = async (item: MenuItem) => {
    const nextState = !item.is_available;
    setTogglingItemId(item.id);
    setMenuItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, is_available: nextState } : i)));
    try {
      const res = await fetch(`/api/menu/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_available: nextState }),
      });
      if (!res.ok) throw new Error("Failed to update item availability");
      showToast(nextState ? `"${item.name}" is now ACTIVE on menu.` : `"${item.name}" is now DEACTIVATED.`);
      loadAllData();
    } catch (e: any) {
      console.error(e);
      setMenuItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, is_available: item.is_available } : i)));
      alert(e.message || "Failed to update item availability");
    } finally {
      setTogglingItemId(null);
    }
  };

  const handleBulkToggleItems = async (is_available: boolean, category_id?: string) => {
    const actionWord = is_available ? "ACTIVATE" : "DEACTIVATE";
    const catName = category_id && category_id !== "all" ? categories.find((c) => c.id === category_id)?.name : null;
    const scopeMsg = catName ? `all dishes in "${catName}"` : "all dishes";
    if (!confirm(`Are you sure you want to ${actionWord} ${scopeMsg}?`)) return;

    setIsBulkUpdatingMenu(true);
    try {
      const res = await fetch("/api/menu/items", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_available, category_id: category_id && category_id !== "all" ? category_id : undefined }),
      });
      if (!res.ok) throw new Error("Failed to update items");
      showToast(`Successfully ${is_available ? "ACTIVATED" : "DEACTIVATED"} ${scopeMsg}!`);
      loadAllData();
    } catch (e: any) {
      alert(e.message || "Failed to update items");
    } finally {
      setIsBulkUpdatingMenu(false);
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    if (!confirm("Are you sure you want to delete this menu item?")) return;
    try {
      await fetch(`/api/menu/items/${itemId}`, { method: "DELETE" });
      showToast("Menu item removed.");
      loadAllData();
    } catch (e: any) {
      alert(e.message);
    }
  };

  // -------------------------------------------------------------
  // ORDERS QUEUE FILTER & SEARCH
  // -------------------------------------------------------------
  // Orders tab: its own date-filtered list from the server (IST days)
  const [ordersRange, setOrdersRange] = useState<DateRangeValue>({ preset: "today", startDate: "", endDate: "" });
  const [rangeOrders, setRangeOrders] = useState<Order[]>([]);
  const [isLoadingRangeOrders, setIsLoadingRangeOrders] = useState(false);
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>("all");
  const [orderSearchQuery, setOrderSearchQuery] = useState("");
  const [orderTableFilter, setOrderTableFilter] = useState<string>("all");
  const [orderSort, setOrderSort] = useState<"newest" | "oldest" | "amount_desc" | "amount_asc">("newest");

  useEffect(() => {
    if (activeTab !== "orders" || isVerifyingAuth) return;
    let cancelled = false;
    setIsLoadingRangeOrders(true);
    fetch(`/api/orders?${rangeQuery(ordersRange)}&limit=5000`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setRangeOrders(data.orders || []);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setIsLoadingRangeOrders(false);
      });
    return () => {
      cancelled = true;
    };
    // `orders` changes on every background refresh / status update, which re-syncs this list too.
  }, [activeTab, ordersRange, orders, isVerifyingAuth]);

  const orderStatusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: rangeOrders.length, active: 0 };
    for (const o of rangeOrders) {
      counts[o.status] = (counts[o.status] || 0) + 1;
      if (["accepted", "sent_to_kitchen", "preparing"].includes(o.status)) counts.active += 1;
    }
    return counts;
  }, [rangeOrders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearchQuery.toLowerCase().trim();
    const rows = rangeOrders.filter((o) => {
      if (orderStatusFilter === "active") {
        if (!["accepted", "sent_to_kitchen", "preparing"].includes(o.status)) return false;
      } else if (orderStatusFilter !== "all" && o.status !== orderStatusFilter) return false;
      if (orderTableFilter !== "all" && (o.table_number || "") !== orderTableFilter) return false;
      if (q) {
        const haystack = [
          `ord-${o.order_number}`,
          String(o.order_number),
          o.table_number,
          o.customer_name,
          o.customer_phone,
          o.notes,
          ...(o.items || []).map((it) => it.item_name),
        ].filter(Boolean).join(" ").toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
    return rows.sort((a, b) => {
      if (orderSort === "oldest") return a.created_at.localeCompare(b.created_at);
      if (orderSort === "amount_desc") return (b.subtotal || 0) - (a.subtotal || 0);
      if (orderSort === "amount_asc") return (a.subtotal || 0) - (b.subtotal || 0);
      return b.created_at.localeCompare(a.created_at);
    });
  }, [rangeOrders, orderStatusFilter, orderSearchQuery, orderTableFilter, orderSort]);

  const filteredOrdersValue = useMemo(() => filteredOrders.filter((o) => o.status !== "rejected").reduce((sum, o) => sum + (o.subtotal || 0), 0), [filteredOrders]);
  const filteredValidCount = useMemo(() => filteredOrders.filter((o) => o.status !== "rejected").length, [filteredOrders]);
  const orderTableOptions = useMemo(() => [...new Set(rangeOrders.map((o) => o.table_number || "").filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), [rangeOrders]);
  const ordersPaged = usePaged(filteredOrders, 25, `${orderStatusFilter}|${orderSearchQuery}|${orderTableFilter}|${orderSort}|${rangeQuery(ordersRange)}`);
  const ordersFiltersActive = orderStatusFilter !== "all" || orderSearchQuery.trim() !== "" || orderTableFilter !== "all" || orderSort !== "newest";

  // -------------------------------------------------------------
  // BILLING & INVOICE MANAGEMENT
  // -------------------------------------------------------------
  const [selectedSessionForBill, setSelectedSessionForBill] = useState<TableSession | null>(null);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [orderItemDraft, setOrderItemDraft] = useState<OrderItem[]>([]);
  const [isSavingOrderItems, setIsSavingOrderItems] = useState(false);
  const [sessionDetail, setSessionDetail] = useState<{
    session: TableSession;
    orders: Order[];
    invoice?: Invoice;
  } | null>(null);
  const [isSessionDetailLoading, setIsSessionDetailLoading] = useState(false);
  const [sessionDetailError, setSessionDetailError] = useState<string | null>(null);
  const [billDiscount, setBillDiscount] = useState<number>(0);
  const [generatedInvoice, setGeneratedInvoice] = useState<Invoice | null>(null);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethod>("cash");
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [isBillPaidSuccess, setIsBillPaidSuccess] = useState(false);

  const hasOpenDialog = Boolean(
    selectedTableForQR || isAddTableOpen || isAddItemModalOpen || isAddCategoryOpen || selectedSessionForBill || editingOrder,
  );

  useEffect(() => {
    if (!hasOpenDialog) return;

    const dialog = document.querySelector<HTMLElement>('[data-active-dialog="true"]');
    if (!dialog) return;

    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    const focusableSelector =
      'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector));
    (focusable[0] || dialog).focus();
    document.body.style.overflow = "hidden";

    function closeDialog() {
      if (selectedTableForQR) setSelectedTableForQR(null);
      else if (isAddTableOpen) setIsAddTableOpen(false);
      else if (isAddItemModalOpen) setIsAddItemModalOpen(false);
      else if (isAddCategoryOpen) setIsAddCategoryOpen(false);
      else if (editingOrder) setEditingOrder(null);
      else if (selectedSessionForBill) {
        setSelectedSessionForBill(null);
        setIsBillPaidSuccess(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeDialog();
        return;
      }
      if (event.key !== "Tab" || focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [hasOpenDialog, editingOrder, isAddCategoryOpen, isAddItemModalOpen, isAddTableOpen, selectedSessionForBill, selectedTableForQR]);

  const openBillingModal = async (session: TableSession) => {
    setSelectedSessionForBill(session);
    setSessionDetail(null);
    setSessionDetailError(null);
    setIsSessionDetailLoading(true);
    setBillDiscount(0);
    setGeneratedInvoice(null);
    setIsBillPaidSuccess(false);
    try {
      const res = await fetch(`/api/sessions/${session.id}`);
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not load the dining session.");
      // The API returns one flat object (session fields + orders + invoice); keep the modal's {session, orders, invoice} shape.
      const detail = d.session ?? {};
      setSessionDetail({ session: detail, orders: Array.isArray(detail.orders) ? detail.orders : [], invoice: detail.invoice ?? undefined });
      if (d.session.invoice) {
        setGeneratedInvoice(d.session.invoice);
        if (d.session.status === "paid") {
          setIsBillPaidSuccess(true);
        }
      }
    } catch (error) {
      setSessionDetailError(error instanceof Error ? error.message : "Could not load the dining session.");
    } finally {
      setIsSessionDetailLoading(false);
    }
  };

  const hasBillableOrders = Boolean(sessionDetail?.orders?.some((order) => isBillableOrderStatus(order.status)));
  const canCloseUnbillableSession = Boolean(
    sessionDetail?.session &&
    !hasBillableOrders &&
    (sessionDetail.session.status === "active" || sessionDetail.session.status === "bill_generated"),
  );

  const openOrderEditor = (order: Order) => {
    setEditingOrder(order);
    setOrderItemDraft((order.items || []).map((item) => ({ ...item })));
  };

  const saveOrderItems = async () => {
    if (!editingOrder || orderItemDraft.length === 0 || isSavingOrderItems) return;
    try {
      setIsSavingOrderItems(true);
      const response = await fetch(`/api/orders/${editingOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: orderItemDraft.map((item) => ({ menu_item_id: item.menu_item_id, quantity: item.quantity, order_item_id: item.id.startsWith("draft-") ? undefined : item.id })) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to update order items.");
      setOrders((current) => current.map((order) => order.id === data.order.id ? data.order : order));
      setSessionDetail((current) => current ? { ...current, orders: current.orders.map((order) => order.id === data.order.id ? data.order : order) } : current);
      setEditingOrder(null);
      showToast("Order items updated. The bill total has been recalculated.");
      loadAllData();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Unable to update order items.");
    } finally {
      setIsSavingOrderItems(false);
    }
  };

  const printInvoiceReceipt = (inv: Invoice, ordersList?: Order[]) => {
    const rawItems = inv.items && inv.items.length > 0
      ? inv.items
      : (ordersList || []).flatMap((o) => o.items || []);
    const items = rawItems;
    const taxRate = settings?.tax_percentage ?? 5;
    const formattedDate = new Date(inv.generated_at || Date.now()).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const formattedTime = new Date(inv.generated_at || Date.now()).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

    const receiptHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Receipt - ${inv.invoice_number}</title>
  <style>
    @media print {
      @page { size: 80mm auto; margin: 0; }
      body { margin: 0; padding: 10px 14px; width: 80mm; font-size: 12px; }
      .no-print { display: none !important; }
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Courier New", monospace;
      padding: 16px;
      max-width: 320px;
      margin: 0 auto;
      color: #111;
      font-size: 12px;
      line-height: 1.4;
      background: #fff;
    }
    .header { text-align: center; margin-bottom: 8px; }
    .brand { font-size: 16px; font-weight: 900; letter-spacing: 0.5px; text-transform: uppercase; margin: 0; }
    .sub { font-size: 10px; color: #444; margin: 2px 0; }
    .dashed { border-top: 1px dashed #555; margin: 8px 0; }
    .meta { font-size: 11px; margin: 6px 0; }
    .meta-row { display: flex; justify-content: space-between; margin-bottom: 2px; }
    table { width: 100%; font-size: 11px; border-collapse: collapse; margin: 6px 0; }
    th { text-align: left; padding: 4px 0; border-bottom: 1px dashed #555; font-size: 10px; text-transform: uppercase; }
    td { padding: 4px 0; vertical-align: top; }
    .num { text-align: right; }
    .center { text-align: center; }
    .totals { margin-top: 6px; font-size: 11px; }
    .tot-row { display: flex; justify-content: space-between; padding: 2px 0; }
    .grand { font-size: 14px; font-weight: 900; border-top: 1px dashed #222; border-bottom: 1px dashed #222; padding: 6px 0; margin: 6px 0; }
    .paid-stamp { text-align: center; font-size: 12px; font-weight: 800; padding: 5px; border: 1.5px solid #111; margin: 10px 0; letter-spacing: 1px; text-transform: uppercase; }
    .footer { text-align: center; font-size: 10px; color: #555; margin-top: 10px; }
    .print-btn-bar { margin-bottom: 12px; text-align: center; }
    .print-btn { background: #ff7a00; color: #fff; border: none; padding: 8px 16px; border-radius: 8px; font-weight: bold; cursor: pointer; font-size: 12px; }
  </style>
</head>
<body>
  <div class="print-btn-bar no-print">
    <button class="print-btn" onclick="window.print()">Print Receipt</button>
  </div>
  <div class="header">
    <div class="brand">${settings?.name || "Z CAFE & RESTRO"}</div>
    <div class="sub">${settings?.address || "Beur Jail Road, Anisabad, Patna, Bihar 800002"}</div>
    <div class="sub">Phone: ${settings?.phone || "+91 88093 61802"}</div>
    ${settings?.gst_number ? `<div class="sub">GSTIN: ${settings.gst_number}</div>` : ""}
  </div>
  <div class="dashed"></div>
  <div class="meta">
    <div class="meta-row"><span><strong>Invoice:</strong> ${inv.invoice_number}</span><span><strong>Table:</strong> ${inv.table_number || selectedSessionForBill?.table_number || ""}</span></div>
    <div class="meta-row"><span><strong>Date:</strong> ${formattedDate}</span><span><strong>Time:</strong> ${formattedTime}</span></div>
    <div class="meta-row"><span><strong>Session:</strong> TS-${selectedSessionForBill?.session_number || ""}</span><span><strong>Mode:</strong> ${((inv as any).payment_method || selectedPaymentMethod).toUpperCase()}</span></div>
  </div>
  <div class="dashed"></div>
  <table>
    <thead>
      <tr>
        <th style="width: 50%;">Item</th>
        <th class="center" style="width: 15%;">Qty</th>
        <th class="num" style="width: 15%;">Rate</th>
        <th class="num" style="width: 20%;">Total</th>
      </tr>
    </thead>
    <tbody>
      ${items.map((it: any) => `
        <tr>
          <td>${it.item_name}</td>
          <td class="center">${it.quantity}</td>
          <td class="num">₹${Number(it.unit_price).toFixed(0)}</td>
          <td class="num">₹${Number(it.line_total).toFixed(0)}</td>
        </tr>
      `).join("")}
    </tbody>
  </table>
  <div class="dashed"></div>
  <div class="totals">
    <div class="tot-row"><span>Subtotal:</span><span>₹${Number(inv.subtotal).toFixed(2)}</span></div>
    <div class="tot-row"><span>GST / Tax (${taxRate}%):</span><span>₹${Number(inv.tax).toFixed(2)}</span></div>
    ${Number(inv.discount) > 0 ? `<div class="tot-row"><span>Discount:</span><span>-₹${Number(inv.discount).toFixed(2)}</span></div>` : ""}
    <div class="tot-row grand"><span>NET PAYABLE:</span><span>₹${Number(inv.grand_total).toFixed(2)}</span></div>
  </div>
  <div class="paid-stamp">PAID BY ${((inv as any).payment_method || selectedPaymentMethod).toUpperCase()}</div>
  <div class="footer">
    ${settings?.invoice_footer || "Thank you for dining at Z CAFE & RESTRO!"}<br>
    Please visit us again
  </div>
  <script>
    window.addEventListener("load", function() {
      setTimeout(function() {
        window.print();
      }, 150);
    });
  </script>
</body>
</html>`;

    const printWindow = window.open("", "_blank", "width=380,height=620");
    if (printWindow) {
      printWindow.document.open();
      printWindow.document.write(receiptHtml);
      printWindow.document.close();
    } else {
      const printIframe = document.createElement("iframe");
      printIframe.style.position = "fixed";
      printIframe.style.right = "0";
      printIframe.style.bottom = "0";
      printIframe.style.width = "0";
      printIframe.style.height = "0";
      printIframe.style.border = "none";
      document.body.appendChild(printIframe);
      const doc = printIframe.contentWindow?.document;
      if (doc) {
        doc.open();
        doc.write(receiptHtml);
        doc.close();
        printIframe.contentWindow?.focus();
        setTimeout(() => {
          printIframe.contentWindow?.print();
          setTimeout(() => {
            if (document.body.contains(printIframe)) {
              document.body.removeChild(printIframe);
            }
          }, 3000);
        }, 300);
      }
    }
  };

  const brandLogoDataUrlRef = useRef<string | null | undefined>(undefined);

  const loadBrandLogoDataUrl = async (): Promise<string | null> => {
    if (brandLogoDataUrlRef.current !== undefined) return brandLogoDataUrlRef.current;
    try {
      const res = await fetch("/z-cafe-mark.png");
      if (!res.ok) {
        brandLogoDataUrlRef.current = null;
        return null;
      }
      const blob = await res.blob();
      const dataUrl = await new Promise<string | null>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      });
      brandLogoDataUrlRef.current = dataUrl;
      return dataUrl;
    } catch {
      brandLogoDataUrlRef.current = null;
      return null;
    }
  };

  const uploadInvoicePdfToSupabase = async (inv: Invoice, paymentMethod?: string): Promise<string | null> => {
    try {
      const logoDataUrl = await loadBrandLogoDataUrl();
      const doc = generateInvoicePDF(inv, settings, { logoDataUrl, paymentMethod });
      const pdfBlob = doc.output("blob");
      const file = new File([pdfBlob], `${inv.invoice_number}.pdf`, { type: "application/pdf" });
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "invoices");
      const upRes = await fetch("/api/upload", { method: "POST", body: fd });
      const upData = await upRes.json();
      if (upRes.ok && upData.url) {
        return upData.url;
      }
    } catch (err) {
      console.warn("Invoice PDF upload warning:", err);
    }
    return null;
  };

  const saveInvoicePdfUrl = async (invoiceId: string, pdfUrl: string) => {
    const response = await fetch("/api/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "attach", invoice_id: invoiceId, pdf_url: pdfUrl }),
    });
    if (!response.ok) throw new Error("Invoice was uploaded but could not be linked to the invoice record.");
  };

  const handleCopyCustomerBillLink = async (inv: Invoice) => {
    if (!inv.public_token) return;
    const shareUrl = `${window.location.origin}/invoice/${inv.public_token}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast("Customer bill link copied!");
    } catch {
      window.prompt("Copy customer bill link:", shareUrl);
    }
  };

  const handleShareCustomerBill = async (inv: Invoice) => {
    if (!inv.public_token) return;
    const shareUrl = `${window.location.origin}/invoice/${inv.public_token}`;
    const pdfShareUrl = `${window.location.origin}/api/invoice/${inv.public_token}/pdf`;
    const shareText = `Z CAFE & RESTRO — Tax Invoice ${inv.invoice_number}\nTotal: ₹${Number(inv.grand_total).toFixed(2)}\nView Bill: ${shareUrl}\nDownload PDF: ${pdfShareUrl}`;

    try {
      if (navigator.share) {
        const logoDataUrl = await loadBrandLogoDataUrl();
        const doc = generateInvoicePDF(inv, settings, { logoDataUrl, paymentMethod: selectedPaymentMethod });
        const pdfFile = new File([doc.output("blob")], `Z-Cafe-${inv.invoice_number}.pdf`, { type: "application/pdf" });
        if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
          await navigator.share({
            title: `Z CAFE & RESTRO Bill ${inv.invoice_number}`,
            text: `Z CAFE & RESTRO — Bill ${inv.invoice_number} (₹${Number(inv.grand_total).toFixed(2)})`,
            url: shareUrl,
            files: [pdfFile],
          });
          return;
        }
        await navigator.share({
          title: `Z CAFE & RESTRO Bill ${inv.invoice_number}`,
          text: shareText,
          url: shareUrl,
        });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      showToast("Customer bill link copied for sharing!");
    } catch {
      // User cancelled share dialog
    }
  };

  const openWhatsAppBillShare = (inv: Invoice) => {
    if (!inv.public_token) return;
    const shareUrl = `${window.location.origin}/invoice/${inv.public_token}`;
    const pdfShareUrl = `${window.location.origin}/api/invoice/${inv.public_token}/pdf`;
    const message = [
      `*Z CAFE & RESTRO*`,
      `Thank you for dining with us!`,
      `Invoice: *${inv.invoice_number}*`,
      `Table: ${inv.table_number}`,
      `Total: *₹${Number(inv.grand_total).toFixed(2)}*`,
      ``,
      `View Bill: ${shareUrl}`,
      `Download PDF: ${pdfShareUrl}`,
    ].join("\n");
    const rawPhone = String(sessionDetail?.session?.customer_phone || "").replace(/\D/g, "");
    const target = rawPhone.length >= 10 ? `https://wa.me/${rawPhone}?text=${encodeURIComponent(message)}` : `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(target, "_blank", "noopener,noreferrer");
  };

  const handleGenerateBill = async () => {
    if (!selectedSessionForBill) return;
    try {
      const res = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate",
          session_id: selectedSessionForBill.id,
          discount: Number(billDiscount) || 0,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed to generate bill");

      setGeneratedInvoice(d.invoice);
      showToast(`Bill generated: ${d.invoice.invoice_number}`);
      loadAllData();

      // Automatically trigger clean print for bill slip
      printInvoiceReceipt(d.invoice, sessionDetail?.orders);

      uploadInvoicePdfToSupabase(d.invoice).then((pdfUrl) => {
        if (pdfUrl) {
          setGeneratedInvoice((prev) => (prev && prev.id === d.invoice.id ? { ...prev, pdf_url: pdfUrl } : prev));
          saveInvoicePdfUrl(d.invoice.id, pdfUrl);
        }
      });
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleMarkAsPaid = async () => {
    if (!selectedSessionForBill || isProcessingPayment || !hasBillableOrders) return;
    try {
      setIsProcessingPayment(true);
      const res = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "pay",
          session_id: selectedSessionForBill.id,
          method: selectedPaymentMethod,
          discount: Number(billDiscount) || 0,
          pdf_url: generatedInvoice?.pdf_url,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed to record payment");

      setGeneratedInvoice(d.invoice);
      setIsBillPaidSuccess(true);
      showToast(d.message || "Payment completed & bill generated. Table is now available.");
      await loadAllData();

      // Automatically trigger receipt print!
      printInvoiceReceipt(d.invoice, sessionDetail?.orders);

      uploadInvoicePdfToSupabase(d.invoice, selectedPaymentMethod).then((pdfUrl) => {
        if (pdfUrl) {
          setGeneratedInvoice((prev) => (prev && prev.id === d.invoice.id ? { ...prev, pdf_url: pdfUrl } : prev));
          saveInvoicePdfUrl(d.invoice.id, pdfUrl);
        }
      });
    } catch (e: any) {
      alert(e.message);
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleCloseUnbillableSession = async () => {
    if (!selectedSessionForBill || !canCloseUnbillableSession || isProcessingPayment) return;
    if (!window.confirm("Close this empty or rejected-only session without recording a payment? The table will become available.")) return;
    try {
      setIsProcessingPayment(true);
      const res = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "close_unbillable", session_id: selectedSessionForBill.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not close the session.");
      showToast(data.message);
      setSelectedSessionForBill(null);
      setSessionDetail(null);
      await loadAllData();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Could not close the session.");
    } finally {
      setIsProcessingPayment(false);
    }
  };

  // -------------------------------------------------------------
  // RESTAURANT SETTINGS FORM
  // -------------------------------------------------------------
  const [settingsForm, setSettingsForm] = useState<Partial<RestaurantSettings>>({});
  useEffect(() => {
    if (settings) {
      setSettingsForm(settings);
    }
  }, [settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settingsForm),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed to save settings");
      showToast("Restaurant settings saved successfully.");
      setSettings(d.settings);
    } catch (e: any) {
      alert(e.message);
    }
  };

  const [isTogglingOrders, setIsTogglingOrders] = useState(false);

  const handleToggleOrdering = async () => {
    const isCurrentlyEnabled = settings?.is_ordering_enabled !== false;
    const nextState = !isCurrentlyEnabled;
    setIsTogglingOrders(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_ordering_enabled: nextState }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed to update ordering status");
      setSettings(d.settings);
      setSettingsForm(d.settings);
      showToast(nextState ? "Online QR ordering is now ACCEPTING orders." : "Online QR ordering is now STOPPED / PAUSED.");
    } catch (err: any) {
      alert(err.message || "Failed to toggle ordering");
    } finally {
      setIsTogglingOrders(false);
    }
  };

  if (isVerifyingAuth) {
    return (
      <div className="app-shell flex min-h-screen flex-col items-center justify-center p-6 text-center" role="status" aria-live="polite">
        <div className="mb-4 flex h-14 w-14 animate-pulse items-center justify-center rounded-2xl bg-[#fff3e8] text-[#ff7a00] shadow-lg">
          <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </div>
        <h2 className="text-xl font-bold tracking-tight">Verifying Staff Access...</h2>
        <p className="mt-2 max-w-sm text-xs leading-relaxed text-stone-500">
          The restaurant administration suite is restricted to authenticated managers and kitchen staff.
        </p>
      </div>
    );
  }

  return (
    <div className="app-shell flex w-full min-w-0 flex-col overflow-x-clip font-sans text-stone-900 md:flex-row">
      {/* Toast message popup */}
      {toastMessage && (
        <div role="status" aria-live="polite" className="fixed left-4 right-4 top-4 z-[100] mx-auto flex w-fit max-w-[calc(100vw-2rem)] items-center gap-2.5 rounded-2xl border border-emerald-200 bg-white px-5 py-3 text-xs font-semibold text-emerald-800 shadow-2xl shadow-black/10 animate-in slide-in-from-top-3 md:left-auto md:right-5 md:mx-0 md:max-w-md md:text-sm">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
            ✓
          </span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SIDEBAR NAVIGATION */}
      {/* ------------------------------------------------------------- */}
      {/* ------------------------------------------------------------- */}
      {/* MOBILE STICKY TOP BAR (PHONE ONLY) */}
      {/* ------------------------------------------------------------- */}
      <div className="sticky top-0 z-30 flex min-h-[64px] items-center justify-between gap-2 border-b border-[#303030] bg-[#171717] px-3 py-2.5 text-stone-200 shadow-md md:hidden">
        <BrandLogo name={settings?.name || "Z CAFE & RESTRO"} subtitle="MANAGER" size="sm" inverse className="min-w-0 max-w-[11rem]" />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Open sidebar menu"
            className="flex min-h-11 items-center gap-2 rounded-xl bg-[#242424] border border-[#383838] px-3 text-xs font-bold text-white shadow-sm hover:bg-[#2e2e2e]"
          >
            <span className="capitalize text-[#ff7a00] font-black">{activeTab}</span>
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <line x1="4" y1="6" x2="20" y2="6" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <line x1="4" y1="18" x2="20" y2="18" />
            </svg>
          </button>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* MOBILE SLIDE-OVER SIDEBAR DRAWER (PHONE ONLY) */}
      {/* ------------------------------------------------------------- */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true">
          {/* Backdrop Overlay */}
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />

          {/* Slide-in Panel */}
          <div className="relative flex w-72 max-w-[85vw] flex-col justify-between border-r border-[#303030] bg-[#171717] text-stone-300 shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-[#303030] p-4">
              <BrandLogo name={settings?.name || "Z CAFE & RESTRO"} subtitle="MANAGER SUITE" size="md" inverse />
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(false)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#242424] text-stone-400 hover:text-white"
                aria-label="Close sidebar"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {/* Drawer Navigation List */}
            <nav className="flex-1 space-y-1 overflow-y-auto p-3 text-xs font-semibold [&_button]:min-h-11">
              <button
                onClick={() => { setActiveTab("dashboard"); setMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-bold transition ${activeTab === "dashboard"
                    ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                    : "hover:bg-[#292929] text-stone-300 hover:text-white"
                  }`}
              >
                <div className="flex items-center gap-3">
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="7" height="9" rx="1.5" />
                    <rect x="14" y="3" width="7" height="5" rx="1.5" />
                    <rect x="14" y="12" width="7" height="9" rx="1.5" />
                    <rect x="3" y="16" width="7" height="5" rx="1.5" />
                  </svg>
                  <span>Dashboard</span>
                </div>
                {pendingOrders.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-stone-950 text-amber-400 animate-pulse">
                    {pendingOrders.length} New
                  </span>
                )}
              </button>

              <button
                onClick={() => { setActiveTab("orders"); setMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-bold transition ${activeTab === "orders"
                    ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                    : "hover:bg-[#292929] text-stone-300 hover:text-white"
                  }`}
              >
                <div className="flex items-center gap-3">
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                    <rect x="8" y="2" width="8" height="4" rx="1" />
                    <path d="M9 12h6M9 16h4" />
                  </svg>
                  <span>Orders Queue</span>
                </div>
                <span className="text-[11px] font-mono opacity-70">{orders.length}</span>
              </button>

              <button
                onClick={() => { setActiveTab("tables"); setMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-bold transition ${activeTab === "tables"
                    ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                    : "hover:bg-[#292929] text-stone-300 hover:text-white"
                  }`}
              >
                <div className="flex items-center gap-3">
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="8" width="18" height="4" rx="2" />
                    <path d="M6 12v8M18 12v8M10 8V5M14 8V5" />
                  </svg>
                  <span>Tables &amp; QR</span>
                </div>
                <span className="text-[11px] font-mono opacity-70">{tables.length}</span>
              </button>

              <button
                onClick={() => { setActiveTab("menu"); setMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-bold transition ${activeTab === "menu"
                    ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                    : "hover:bg-[#292929] text-stone-300 hover:text-white"
                  }`}
              >
                <div className="flex items-center gap-3">
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
                  </svg>
                  <span>Menu Management</span>
                </div>
                <span className="text-[11px] font-mono opacity-70">{menuItems.length}</span>
              </button>

              <button
                onClick={() => { setActiveTab("prebookings"); setMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-bold transition ${activeTab === "prebookings"
                    ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                    : "hover:bg-[#292929] text-stone-300 hover:text-white"
                  }`}
              >
                <div className="flex items-center gap-3">
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /><path d="M8 15h3M13 15h3" />
                  </svg>
                  <span>Event Pre-bookings</span>
                </div>
              </button>

              <Link
                href="/kitchen"
                target="_blank"
                onClick={() => setMobileSidebarOpen(false)}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-bold text-stone-300 hover:bg-[#292929] hover:text-white transition"
              >
                <div className="flex items-center gap-3">
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z" />
                    <line x1="6" y1="17" x2="18" y2="17" />
                  </svg>
                  <span>Kitchen Display (KDS)</span>
                </div>
                <span className="text-xs text-amber-400 font-mono">↗</span>
              </Link>

              <button
                onClick={() => { setActiveTab("billing"); setMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-bold transition ${activeTab === "billing"
                    ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                    : "hover:bg-[#292929] text-stone-300 hover:text-white"
                  }`}
              >
                <div className="flex items-center gap-3">
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
                    <path d="M8 7h8M8 11h8M8 15h5" />
                  </svg>
                  <span>Billing &amp; Settle</span>
                </div>
              </button>

              <button
                onClick={() => { setActiveTab("expenses"); setMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-bold transition ${activeTab === "expenses"
                    ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                    : "hover:bg-[#292929] text-stone-300 hover:text-white"
                  }`}
              >
                <div className="flex items-center gap-3">
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="5" width="20" height="14" rx="2" />
                    <path d="M2 10h20M6 15h4" />
                  </svg>
                  <span>Expense Desk</span>
                </div>
              </button>

              <button
                onClick={() => { setActiveTab("reports"); setMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-bold transition ${activeTab === "reports"
                    ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                    : "hover:bg-[#292929] text-stone-300 hover:text-white"
                  }`}
              >
                <div className="flex items-center gap-3">
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="20" x2="18" y2="10" />
                    <line x1="12" y1="20" x2="12" y2="4" />
                    <line x1="6" y1="20" x2="6" y2="14" />
                  </svg>
                  <span>Reports &amp; Sales</span>
                </div>
              </button>

              <button
                onClick={() => { setActiveTab("customers"); setMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-bold transition ${activeTab === "customers"
                    ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                    : "hover:bg-[#292929] text-stone-300 hover:text-white"
                  }`}
              >
                <div className="flex items-center gap-3">
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                  <span>Customers</span>
                </div>
                <span className="text-[11px] font-mono opacity-70">{customers.length}</span>
              </button>

              <button
                onClick={() => { setActiveTab("coupons"); setMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-bold transition ${activeTab === "coupons"
                    ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                    : "hover:bg-[#292929] text-stone-300 hover:text-white"
                  }`}
              >
                <div className="flex items-center gap-3">
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                    <line x1="7" y1="7" x2="7.01" y2="7" />
                  </svg>
                  <span>Coupons</span>
                </div>
                <span className="text-[11px] font-mono opacity-70">{coupons.filter((c) => c.status === "active").length}</span>
              </button>

              <button
                onClick={() => { setActiveTab("reviews"); setMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-bold transition ${activeTab === "reviews"
                    ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                    : "hover:bg-[#292929] text-stone-300 hover:text-white"
                  }`}
              >
                <div className="flex items-center gap-3">
                  <svg className="w-4 h-4 shrink-0 text-amber-400" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                  </svg>
                  <span>Reviews &amp; Ratings</span>
                </div>
                {reviewStats && reviewStats.total_reviews > 0 ? (
                  <span className="text-[11px] font-mono font-bold text-amber-300 bg-[#333333] px-2 py-0.5 rounded-full">
                    {reviewStats.average_rating.toFixed(1)} / 5
                  </span>
                ) : (
                  <span className="text-[11px] font-mono opacity-70">{reviews.length}</span>
                )}
              </button>

              <button
                onClick={() => { setActiveTab("settings"); setMobileSidebarOpen(false); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-bold transition ${activeTab === "settings"
                    ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                    : "hover:bg-[#292929] text-stone-300 hover:text-white"
                  }`}
              >
                <div className="flex items-center gap-3">
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                  </svg>
                  <span>Settings</span>
                </div>
              </button>
            </nav>

            {/* Drawer Footer */}
            <div className="border-t border-[#303030] bg-[#111111] p-4 text-xs text-stone-400 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-stone-400">Customer QR Link:</span>
                <Link
                  href="/"
                  target="_blank"
                  className="text-amber-400 hover:underline font-bold text-xs"
                >
                  Preview Menu →
                </Link>
              </div>
              <button
                onClick={handleSignOut}
                className="w-full py-2.5 bg-[#292929] hover:bg-[#343434] text-rose-300 hover:text-rose-200 rounded-xl text-xs font-bold border border-rose-900/30 transition flex items-center justify-center gap-2"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                <span>Staff Sign Out</span>
              </button>
              <div className="pt-2 border-t border-[#262626] flex items-center justify-between text-[10px] text-stone-400">
                <span>Support:</span>
                <a href="mailto:contact@zcaferestro.in" className="text-amber-400 hover:underline font-medium">
                  contact@zcaferestro.in
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* DESKTOP PERMANENT SIDEBAR NAVIGATION (MD & ABOVE) */}
      {/* ------------------------------------------------------------- */}
      <aside className="hidden md:flex md:sticky md:top-0 md:h-screen md:w-64 xl:w-72 md:overflow-y-auto shrink-0 flex-col justify-between border-r border-[#303030] bg-[#171717] text-stone-300 shadow-xl">
        <div>
          {/* Brand Header */}
          <div className="p-6 border-b border-[#303030] flex items-center justify-between">
            <BrandLogo name={settings?.name || "Z CAFE & RESTRO"} subtitle="MANAGER SUITE" size="lg" inverse />
          </div>

          {/* Nav Items */}
          <nav className="p-4 space-y-1.5 text-xs font-semibold">
            <button
              onClick={() => setActiveTab("dashboard")}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl font-bold transition ${activeTab === "dashboard"
                  ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                  : "hover:bg-[#292929] text-stone-300 hover:text-white"
                }`}
            >
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="7" height="9" rx="1.5" />
                  <rect x="14" y="3" width="7" height="5" rx="1.5" />
                  <rect x="14" y="12" width="7" height="9" rx="1.5" />
                  <rect x="3" y="16" width="7" height="5" rx="1.5" />
                </svg>
                <span>Dashboard</span>
              </div>
              {pendingOrders.length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-stone-950 text-amber-400 animate-pulse">
                  {pendingOrders.length} New
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab("orders")}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl font-bold transition ${activeTab === "orders"
                  ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                  : "hover:bg-[#292929] text-stone-300 hover:text-white"
                }`}
            >
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                  <rect x="8" y="2" width="8" height="4" rx="1" />
                  <path d="M9 12h6M9 16h4" />
                </svg>
                <span>Orders Queue</span>
              </div>
              <span className="text-[11px] font-mono opacity-70">
                {orders.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("tables")}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl font-bold transition ${activeTab === "tables"
                  ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                  : "hover:bg-[#292929] text-stone-300 hover:text-white"
                }`}
            >
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="8" width="18" height="4" rx="2" />
                  <path d="M6 12v8M18 12v8M10 8V5M14 8V5" />
                </svg>
                <span>Tables &amp; QR</span>
              </div>
              <span className="text-[11px] font-mono opacity-70">
                {tables.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("menu")}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl font-bold transition ${activeTab === "menu"
                  ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                  : "hover:bg-[#292929] text-stone-300 hover:text-white"
                }`}
            >
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
                </svg>
                <span>Menu Management</span>
              </div>
              <span className="text-[11px] font-mono opacity-70">
                {menuItems.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("prebookings")}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl font-bold transition ${activeTab === "prebookings"
                  ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                  : "hover:bg-[#292929] text-stone-300 hover:text-white"
                }`}
            >
              <div className="flex items-center gap-3">
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /><path d="M8 15h3M13 15h3" />
                </svg>
                <span>Event Pre-bookings</span>
              </div>
            </button>

            <Link
              href="/kitchen"
              target="_blank"
              className="w-full flex items-center justify-between px-4 py-3 rounded-2xl font-bold text-stone-300 hover:bg-[#292929] hover:text-white transition"
            >
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z" />
                  <line x1="6" y1="17" x2="18" y2="17" />
                </svg>
                <span>Kitchen Display (KDS)</span>
              </div>
              <span className="text-xs text-amber-400 font-mono">↗</span>
            </Link>

            <button
              onClick={() => setActiveTab("billing")}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl font-bold transition ${activeTab === "billing"
                  ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                  : "hover:bg-[#292929] text-stone-300 hover:text-white"
                }`}
            >
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
                  <path d="M8 7h8M8 11h8M8 15h5" />
                </svg>
                <span>Billing &amp; Settle</span>
              </div>
              {sessions.filter((s) => s.status === "bill_generated" || s.status === "active").length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#333333] text-amber-300">
                  {sessions.filter((s) => s.status === "bill_generated" || s.status === "active").length} Live
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab("expenses")}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl font-bold transition ${activeTab === "expenses"
                  ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                  : "hover:bg-[#292929] text-stone-300 hover:text-white"
                }`}
            >
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="5" width="20" height="14" rx="2" />
                  <path d="M2 10h20M6 15h4" />
                </svg>
                <span>Expense Desk</span>
              </div>
            </button>

            <button
              onClick={() => setActiveTab("reports")}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl font-bold transition ${activeTab === "reports"
                  ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                  : "hover:bg-[#292929] text-stone-300 hover:text-white"
                }`}
            >
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="20" x2="18" y2="10" />
                  <line x1="12" y1="20" x2="12" y2="4" />
                  <line x1="6" y1="20" x2="6" y2="14" />
                </svg>
                <span>Reports &amp; Sales</span>
              </div>
            </button>

            <button
              onClick={() => setActiveTab("customers")}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl font-bold transition ${activeTab === "customers"
                  ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                  : "hover:bg-[#292929] text-stone-300 hover:text-white"
                }`}
            >
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
                <span>Customers</span>
              </div>
              <span className="text-[11px] font-mono opacity-70">{customers.length}</span>
            </button>

            <button
              onClick={() => setActiveTab("coupons")}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl font-bold transition ${activeTab === "coupons"
                  ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                  : "hover:bg-[#292929] text-stone-300 hover:text-white"
                }`}
            >
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                  <line x1="7" y1="7" x2="7.01" y2="7" />
                </svg>
                <span>Coupons</span>
              </div>
              <span className="text-[11px] font-mono opacity-70">{coupons.filter((coupon) => coupon.status === "active").length}</span>
            </button>

            <button
              onClick={() => setActiveTab("reviews")}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl font-bold transition ${activeTab === "reviews"
                  ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                  : "hover:bg-[#292929] text-stone-300 hover:text-white"
                }`}
            >
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4 shrink-0 text-amber-400" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
                <span>Reviews &amp; Ratings</span>
              </div>
              {reviewStats && reviewStats.total_reviews > 0 ? (
                <span className="text-[11px] font-mono font-bold text-amber-300 bg-[#333333] px-2 py-0.5 rounded-full">
                  {reviewStats.average_rating.toFixed(1)} / 5
                </span>
              ) : (
                <span className="text-[11px] font-mono opacity-70">{reviews.length}</span>
              )}
            </button>

            <button
              onClick={() => setActiveTab("settings")}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl font-bold transition ${activeTab === "settings"
                  ? "bg-[#ff7a00] text-white shadow-md shadow-[#ff7a00]/20"
                  : "hover:bg-[#292929] text-stone-300 hover:text-white"
                }`}
            >
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
                <span>Settings</span>
              </div>
            </button>
          </nav>
        </div>

        {/* Desktop Sidebar Footer */}
        <div className="p-5 border-t border-[#303030] bg-[#111111] text-xs text-stone-400 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-stone-400">Customer QR Link:</span>
            <Link
              href="/"
              target="_blank"
              className="text-amber-400 hover:underline font-bold text-xs"
            >
              Preview Menu →
            </Link>
          </div>
          <button
            onClick={handleSignOut}
            className="w-full py-2 bg-[#292929] hover:bg-[#343434] text-rose-300 hover:text-rose-200 rounded-xl text-xs font-bold border border-rose-900/30 transition flex items-center justify-center gap-2"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>Staff Sign Out</span>
          </button>
          <div className="pt-2 border-t border-[#262626] flex items-center justify-between text-[11px] text-stone-400">
            <span>Support:</span>
            <a href="mailto:contact@zcaferestro.in" className="text-amber-400 hover:underline font-medium">
              contact@zcaferestro.in
            </a>
          </div>
          <div className="text-[10px] text-stone-500 font-mono">
            ZCafe QR Dining Engine • v1.0
          </div>
        </div>
      </aside>

      {/* ------------------------------------------------------------- */}
      {/* MAIN ADMIN WORKSPACE (FULL-WIDTH ON LAPTOP & DESKTOP) */}
      {/* ------------------------------------------------------------- */}
      <main className="min-w-0 w-full flex-1 overflow-y-auto bg-[radial-gradient(circle_at_top_right,_rgba(255,226,199,0.65),_transparent_34%),#f7f7f7] p-3 sm:p-6 lg:p-8 xl:p-10">
        {/* Top Operations Command Bar */}
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-stone-200/80 w-full">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[10.5px] font-black uppercase tracking-[0.2em] text-amber-800">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
              </span>
              <span>Operations &amp; Command Center</span>
            </div>
            <div className="flex items-center gap-3 mt-1.5">
              <h1 className="text-2xl sm:text-3xl font-display font-black text-stone-900 capitalize tracking-tight">
                {activeTab === "tables"
                  ? "Table & QR Code Management"
                  : activeTab === "dashboard"
                  ? "Operations Dashboard"
                  : activeTab === "orders"
                  ? "Live Orders Queue"
                  : activeTab === "billing"
                  ? "Billing & Settlement"
                  : activeTab === "expenses"
                  ? "Expense Desk"
                  : activeTab === "reports"
                  ? "Analytics & Performance"
                  : activeTab === "prebookings"
                  ? "Event Pre-bookings"
                  : activeTab}
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-stone-100 text-stone-600 border border-stone-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Live Telemetry
              </span>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto sm:gap-3 [&_button]:min-h-11 [&_a]:min-h-11">
            {/* Toggle Stop Orders Button */}
            <button
              type="button"
              onClick={handleToggleOrdering}
              disabled={isTogglingOrders}
              className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition flex items-center gap-2.5 border shadow-xs cursor-pointer ${
                settings?.is_ordering_enabled !== false
                  ? "bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100/90"
                  : "bg-rose-50 text-rose-900 border-rose-300 hover:bg-rose-100/90 animate-pulse"
              }`}
              title={settings?.is_ordering_enabled !== false ? "Click to Stop Customer QR Orders" : "Click to Resume Customer Orders"}
            >
              <span className="flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full ${
                    settings?.is_ordering_enabled !== false ? "bg-emerald-500 animate-ping" : "bg-rose-500"
                  }`}
                />
                <span className="font-extrabold">
                  {settings?.is_ordering_enabled !== false ? "Accepting Orders" : "Orders Stopped"}
                </span>
              </span>
              <div
                className={`w-8 h-4 rounded-full p-0.5 transition-colors ${
                  settings?.is_ordering_enabled !== false ? "bg-emerald-500" : "bg-stone-300"
                }`}
              >
                <div
                  className={`w-3 h-3 rounded-full bg-white shadow transform transition-transform ${
                    settings?.is_ordering_enabled !== false ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </div>
            </button>

            <button
              onClick={loadAllData}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-bold text-stone-700 shadow-xs hover:bg-stone-50 active:scale-95 transition"
            >
              <svg className={`w-3.5 h-3.5 text-stone-600 ${loading ? "animate-spin" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>Refresh Data</span>
            </button>

            <Link
              href="/kitchen"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-2xl bg-[#ff7a00] px-4 py-2 text-xs font-black text-white shadow-[0_4px_14px_rgba(255,122,0,0.25)] hover:bg-[#e66e00] active:scale-95 transition"
            >
              <span>Kitchen Display</span>
              <span className="font-mono text-xs">↗</span>
            </Link>
          </div>
        </header>

        {loading && (
          <div className="surface-card mt-6 flex items-center gap-3 p-4 text-sm text-stone-600" role="status" aria-live="polite">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-stone-200 border-t-[#ff7a00]" aria-hidden="true" />
            Syncing the latest restaurant data…
          </div>
        )}

        {loadError && (
          <div className="mt-6 flex flex-col gap-3 rounded-3xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900 sm:flex-row sm:items-center sm:justify-between" role="alert">
            <span>{loadError}</span>
            <button type="button" onClick={loadAllData} className="secondary-button shrink-0 border-rose-200 px-4 text-xs text-rose-800">
              Retry refresh
            </button>
          </div>
        )}

        {/* ============================================================= */}
        {/* TAB 1: ADMIN DASHBOARD */}
        {/* ============================================================= */}
        {activeTab === "dashboard" && (
          <div className="space-y-6 pt-6 w-full">
            {/* Executive Operations Command Banner */}
            <div className="relative overflow-hidden rounded-3xl border border-[#d4af37]/35 bg-gradient-to-br from-[#1c1917] via-[#141210] to-[#0c0a09] p-6 sm:p-7 text-white shadow-xl w-full">
              {/* Subtle ambient lighting */}
              <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-amber-500/10 blur-3xl" />
              <div className="pointer-events-none absolute -left-20 -bottom-20 h-64 w-64 rounded-full bg-[#ff7a00]/10 blur-3xl" />

              <div className="relative z-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d4af37]/40 bg-amber-400/10 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-[0.22em] text-amber-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                      Z CAFE &amp; RESTRO • LIVE SHIFT
                    </span>
                    <span className="text-[11px] font-mono text-stone-400">
                      Floor Ops ID #{istDateKey(new Date()).replace(/-/g, "")}
                    </span>
                  </div>
                  <h2 className="mt-2 text-xl sm:text-2xl lg:text-3xl font-display font-black tracking-tight text-white">
                    Dining Room &amp; Kitchen Operations Active
                  </h2>
                  <p className="mt-1.5 text-xs sm:text-sm text-stone-300 flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-amber-300">{tables.length} Total Tables</span>
                    <span className="text-stone-500">•</span>
                    <span className="font-semibold text-emerald-300">{availableTablesCount} Ready for Guests</span>
                    <span className="text-stone-500">•</span>
                    <span className="font-semibold text-amber-400">{pendingOrders.length} Awaiting Approval</span>
                    <span className="text-stone-500">•</span>
                    <span className="font-semibold text-purple-300">{kitchenOrders.length} Cooking in Kitchen</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    onClick={() => setIsAddTableOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-2xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-md hover:bg-white/20 active:scale-95 transition"
                  >
                    <span>+ Add Table</span>
                  </button>
                  <button
                    onClick={() => setActiveTab("tables")}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-500 to-[#ff7a00] px-5 py-2.5 text-xs font-black text-white shadow-lg shadow-amber-500/25 hover:brightness-110 active:scale-95 transition"
                  >
                    <span>Manage Tables</span>
                    <span>&rarr;</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Top KPI Cards - Full Width Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3.5 sm:gap-4 w-full">
              {/* 1. Active Tables */}
              <div className="group relative overflow-hidden rounded-3xl border border-stone-200/80 bg-white p-4.5 shadow-xs hover:border-amber-400 hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-bold text-stone-500 uppercase tracking-wider">
                    Active Tables
                  </span>
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                </div>
                <div className="text-3xl font-black font-mono text-stone-900 mt-1">
                  {activeTablesCount}
                </div>
                <span className="text-[11px] text-stone-500 font-medium">Occupied dining</span>
              </div>

              {/* 2. Available Tables */}
              <div className="group relative overflow-hidden rounded-3xl border border-stone-200/80 bg-white p-4.5 shadow-xs hover:border-emerald-400 hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-bold text-emerald-800 uppercase tracking-wider">
                    Available
                  </span>
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                </div>
                <div className="text-3xl font-black font-mono text-emerald-700 mt-1">
                  {availableTablesCount}
                </div>
                <span className="text-[11px] text-stone-500 font-medium">Ready for guests</span>
              </div>

              {/* 3. New Orders */}
              <div className={`group relative overflow-hidden rounded-3xl border p-4.5 shadow-xs transition ${
                pendingOrders.length > 0
                  ? "bg-amber-50 border-amber-400 shadow-amber-500/10 ring-1 ring-amber-400/50"
                  : "bg-white border-stone-200/80 hover:border-amber-300 hover:shadow-md"
              }`}>
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-bold text-amber-900 uppercase tracking-wider">
                    New Orders
                  </span>
                  {pendingOrders.length > 0 && (
                    <span className="h-2 w-2 rounded-full bg-amber-500 animate-ping" />
                  )}
                </div>
                <div className="text-3xl font-black font-mono text-amber-700 mt-1">
                  {pendingOrders.length}
                </div>
                <span className="text-[11px] font-bold text-amber-800">
                  {pendingOrders.length > 0 ? "Action Required" : "Up to date"}
                </span>
              </div>

              {/* 4. Cooking */}
              <div className="group relative overflow-hidden rounded-3xl border border-stone-200/80 bg-white p-4.5 shadow-xs hover:border-purple-400 hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-bold text-purple-800 uppercase tracking-wider">
                    Cooking
                  </span>
                  <span className="h-2 w-2 rounded-full bg-purple-500" />
                </div>
                <div className="text-3xl font-black font-mono text-purple-700 mt-1">
                  {kitchenOrders.length}
                </div>
                <span className="text-[11px] text-stone-500 font-medium">In the kitchen</span>
              </div>

              {/* 5. Ready */}
              <div className="group relative overflow-hidden rounded-3xl border border-stone-200/80 bg-white p-4.5 shadow-xs hover:border-blue-400 hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-bold text-blue-800 uppercase tracking-wider">
                    Ready
                  </span>
                  <span className="h-2 w-2 rounded-full bg-blue-500" />
                </div>
                <div className="text-3xl font-black font-mono text-blue-700 mt-1">
                  {readyOrders.length}
                </div>
                <span className="text-[11px] text-stone-500 font-medium">Ready to serve</span>
              </div>

              {/* 6. Today Orders */}
              <div className="group relative overflow-hidden rounded-3xl border border-stone-200/80 bg-white p-4.5 shadow-xs hover:border-stone-400 hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-bold text-stone-600 uppercase tracking-wider">
                    Today Orders
                  </span>
                  <span className="h-2 w-2 rounded-full bg-stone-400" />
                </div>
                <div className="text-3xl font-black font-mono text-stone-900 mt-1">
                  {reports?.today_orders ?? 0}
                </div>
                <span className="text-[11px] text-stone-500 font-medium">
                  {inr(reports?.order_value)} value · excl. {reports?.cancelled_orders ?? 0} rejected
                </span>
              </div>

              {/* 7. Today Sales */}
              <div className="group relative overflow-hidden rounded-3xl border border-[#d4af37]/40 bg-gradient-to-br from-[#1c1917] to-[#12100e] p-4.5 text-white shadow-md hover:border-amber-400 transition">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-bold text-amber-400 uppercase tracking-wider">
                    Today Sales
                  </span>
                  <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
                </div>
                <div className="text-2xl sm:text-3xl font-black font-mono text-amber-300 mt-1">
                  {inr(reports?.collected_amount ?? reports?.today_sales ?? 0)}
                </div>
                <span className="text-[11px] text-stone-400 font-medium">
                  Collected today · {reports?.paid_bills_count ?? 0} paid bills
                </span>
              </div>
            </div>

            <BillingHealthAlerts compact onOpenSession={(id) => { const sess = sessions.find((x) => x.id === id); if (sess) openBillingModal(sess); else setActiveTab("billing"); }} />

            {/* Real-time Table Service Concierge Requests (Feature 1) */}
            {pendingServiceRequests.length > 0 && (
              <div className="rounded-3xl border-2 border-amber-400 bg-gradient-to-r from-amber-50/90 via-orange-50/60 to-amber-50/90 p-5 sm:p-6 shadow-md shadow-amber-500/10 animate-fade-in w-full">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-amber-200">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white font-black text-lg shadow-sm">
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                      </svg>
                    </span>
                    <div>
                      <h3 className="font-display font-black text-base sm:text-lg text-amber-950 flex items-center gap-2">
                        <span>Active Waiter &amp; Table Service Calls</span>
                        <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-mono font-bold text-white">
                          {pendingServiceRequests.length} Pending
                        </span>
                      </h3>
                      <p className="text-xs text-amber-900/80">
                        Guests at these tables have requested table assistance. Staff should attend immediately.
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-amber-800 bg-amber-100/80 px-3 py-1.5 rounded-full border border-amber-300 self-start sm:self-auto">
                    Live Telemetry • Auto-refresh
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 pt-4">
                  {pendingServiceRequests.map((req) => {
                    const isAck = req.status === "acknowledged";
                    const typeLabels: Record<string, { label: string; bg: string }> = {
                      server: { label: "Waiter Call", bg: "bg-blue-100 text-blue-900 border-blue-300" },
                      water: { label: "Water Refill", bg: "bg-cyan-100 text-cyan-900 border-cyan-300" },
                      cutlery: { label: "Cutlery & Napkins", bg: "bg-emerald-100 text-emerald-900 border-emerald-300" },
                      bill: { label: "Bill & Check", bg: "bg-amber-100 text-amber-900 border-amber-300" },
                    };
                    const meta = typeLabels[req.type] || { label: req.type, bg: "bg-stone-100 text-stone-900 border-stone-300" };

                    return (
                      <div
                        key={req.id}
                        className={`flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-sm transition hover:shadow-md ${isAck ? "border-amber-300 bg-amber-50/40" : "border-rose-400 shadow-rose-200/50"
                          }`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="rounded-xl bg-stone-900 px-3 py-1 font-display text-sm font-black text-white">
                              {req.table_number || "Table"}
                            </span>
                            <span className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${meta.bg}`}>
                              {meta.label}
                            </span>
                          </div>
                          {req.notes && (
                            <p className="mt-2.5 text-xs text-stone-600 line-clamp-2 italic">
                              &ldquo;{req.notes}&rdquo;
                            </p>
                          )}
                          <span className="mt-2 block text-[10px] font-mono text-stone-400">
                            Requested {Math.floor((Date.now() - new Date(req.created_at).getTime()) / 60000)}m ago
                          </span>
                        </div>

                        <div className="mt-3.5 flex gap-2 border-t border-stone-100 pt-3">
                          {!isAck ? (
                            <button
                              onClick={() => handleUpdateServiceStatus(req.id, "acknowledged")}
                              className="flex-1 rounded-xl bg-amber-500 py-2 text-xs font-bold text-white shadow-xs hover:bg-amber-600 transition"
                            >
                              Acknowledge
                            </button>
                          ) : (
                            <span className="flex-1 text-center py-2 text-xs font-bold text-amber-700 bg-amber-100 rounded-xl">
                              Attending
                            </span>
                          )}
                          <button
                            onClick={() => handleUpdateServiceStatus(req.id, "completed")}
                            className="flex-1 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition"
                          >
                            Resolved ✓
                          </button>
                          <button
                            onClick={() => handleUpdateServiceStatus(req.id, "cancelled")}
                            className="rounded-xl border border-stone-200 px-2.5 py-2 text-xs font-bold text-stone-500 hover:bg-stone-100"
                            title="Dismiss call"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Section 1: Orders Waiting For Manager Approval - Full Width */}
            <div className="bg-white rounded-3xl p-6 sm:p-7 border border-[#e8e8e8] shadow-sm space-y-4 w-full">
              <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                <div className="flex items-center gap-3">
                  <span className="w-3 h-3 rounded-full bg-amber-500 animate-ping" />
                  <h3 className="font-display font-extrabold text-lg text-stone-900">
                    Incoming Customer Orders Waiting for Approval ({pendingOrders.length})
                  </h3>
                </div>
                <span className="text-xs text-stone-500 font-medium">
                  Manager reviews before sending tickets to kitchen
                </span>
              </div>

              {pendingOrders.length === 0 ? (
                <div className="flex flex-col items-center py-12 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#fff3e8] border border-[#ffd3a3] text-2xl text-[#ff7a00]">
                    ✓
                  </div>
                  <p className="mt-4 text-base font-bold text-stone-800">No orders waiting for approval</p>
                  <p className="mt-1 max-w-md text-xs leading-5 text-stone-500">
                    When guests scan their table QR code and submit an order, it appears here in real-time for your confirmation.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4.5">
                  {pendingOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="bg-[#ffffff] border-2 border-amber-300 rounded-3xl p-5 flex flex-col justify-between shadow-sm hover:shadow-md transition"
                    >
                      <div>
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <span className="px-3 py-1 bg-amber-200/90 text-amber-950 font-black text-xs rounded-full">
                              {ord.table_number || "Table"}
                            </span>
                            <h4 className="font-mono font-bold text-stone-900 text-sm mt-1.5">
                              ORDER #ORD-{ord.order_number}
                            </h4>
                          </div>
                          <span className="text-xs font-mono text-stone-500">
                            {new Date(ord.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>

                        <div className="space-y-1.5 my-3 text-xs text-stone-800 divide-y divide-amber-200/60">
                          {ord.items?.map((it) => (
                            <div key={it.id} className="pt-1.5 flex justify-between">
                              <span className="font-semibold">
                                {it.quantity}× {it.item_name}
                              </span>
                              <span className="font-bold">₹{it.line_total}</span>
                            </div>
                          ))}
                        </div>

                        {ord.notes && (
                          <div className="bg-amber-100/70 text-amber-900 p-2.5 rounded-xl text-xs font-medium my-2 border border-amber-300/50">
                            <strong>Note:</strong> {ord.notes}
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-amber-200/80 mt-2">
                        <div className="flex justify-between items-center mb-3">
                          <span className="text-xs text-stone-600 font-semibold">Total Amount:</span>
                          <span className="font-black text-stone-900 text-lg">
                            ₹{ord.subtotal}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            onClick={() => openOrderEditor(ord)}
                            className="py-2.5 bg-white hover:bg-stone-50 text-stone-700 border border-stone-300 font-bold text-xs rounded-xl transition"
                          >
                            Edit items
                          </button>
                          <button
                            onClick={() => handleUpdateOrderStatus(ord.id, "rejected")}
                            className="py-2.5 bg-rose-100 hover:bg-rose-200 text-rose-800 font-bold text-xs rounded-xl transition"
                          >
                            Reject
                          </button>
                          <button
                            onClick={() => handleUpdateOrderStatus(ord.id, "accepted")}
                            className="py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl transition shadow-md shadow-emerald-600/20"
                          >
                            Accept &amp; Send
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Section 2: Active Table Sessions & Running Bills - Full Width */}
            <div className="bg-white rounded-3xl p-6 sm:p-7 border border-[#e8e8e8] shadow-sm space-y-4 w-full">
              <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                <div>
                  <h3 className="font-display font-extrabold text-lg text-stone-900">
                    Active Dining Sessions &amp; Running Bills
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Tables currently occupied with live guest sessions. Multiple orders stay accumulated on one running bill.
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-[#ff7a00] bg-[#fff3e8] px-3 py-1 rounded-full border border-[#ffd7b0]">
                  {sessions.filter((s) => s.status === "active" || s.status === "bill_generated").length} Active Sessions
                </span>
              </div>

              {sessions.filter((s) => s.status === "active" || s.status === "bill_generated").length === 0 ? (
                <div className="flex flex-col items-center py-12 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#fff3e8] border border-[#ffd7b0] text-[#ff7a00]">
                    <svg className="w-7 h-7 text-[#ff7a00]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                    </svg>
                  </div>
                  <p className="mt-4 text-base font-bold text-stone-800">No active dining sessions</p>
                  <p className="mt-1 max-w-md text-xs leading-5 text-stone-500">
                    Once a customer places an accepted order, their table session and live running bill will show up here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4.5">
                  {sessions
                    .filter((s) => s.status === "active" || s.status === "bill_generated")
                    .map((sess) => (
                      <div
                        key={sess.id}
                        className="border border-[#e8e8e8] rounded-3xl p-5 bg-[#f7f7f7] flex flex-col justify-between hover:shadow-md transition hover:border-[#ff7a00]/40"
                      >
                        <div>
                          <div className="flex justify-between items-center mb-2.5">
                            <span className="font-display font-black text-xl text-stone-900">
                              {sess.table_number}
                            </span>
                            <span
                              className={`text-[10px] uppercase font-black px-2.5 py-1 rounded-full ${sess.status === "bill_generated"
                                  ? "bg-purple-100 text-purple-900 border border-purple-200"
                                  : "bg-emerald-100 text-emerald-900 border border-emerald-200"
                                }`}
                            >
                              {sess.status.replace("_", " ")}
                            </span>
                          </div>
                          <div className="text-xs text-stone-500 font-mono mb-3">
                            Session TS-{sess.session_number} • Opened {new Date(sess.opened_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </div>
                          <div className="text-xs text-stone-600 flex justify-between pt-2 border-t border-stone-200">
                            <span>Billable Orders:</span>
                            <span className="font-bold text-stone-900">{sess.orders_count ?? 0}</span>
                          </div>
                        </div>

                        <div className="mt-5 pt-3 border-t border-stone-200 flex items-center justify-between">
                          <div>
                            <span className="text-[10px] text-stone-500 font-semibold block uppercase">Running Bill</span>
                            <span className="text-xl font-black text-stone-900">
                              ₹{(sess.running_total || 0).toFixed(0)}
                            </span>
                          </div>
                          <button
                            onClick={() => openBillingModal(sess)}
                            className="px-4 py-2 bg-[#1c1c1c] hover:bg-[#ff7a00] text-white rounded-xl font-bold text-xs transition shadow"
                          >
                            Bill &amp; Settle &rarr;
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============================================================= */}
        {/* TAB 2: ORDERS MANAGEMENT QUEUE - Full Width */}
        {/* ============================================================= */}
        {activeTab === "orders" && (
          <div className="w-full space-y-5 pt-6">
            <SectionHeader
              eyebrow="Order history"
              title="Orders"
              description={`Every QR order with its status. Showing ${rangeLabel(ordersRange)} (India time).`}
              actions={
                <ExportButton
                  disabled={!filteredOrders.length}
                  onClick={() =>
                    downloadCsv(
                      `zcafe-orders-${istDateKey(new Date())}.csv`,
                      ["Order #", "Date & time (IST)", "Table", "Customer", "Phone", "Status", "Items", "Amount", "Discount", "Notes"],
                      filteredOrders.map((o) => [
                        `ORD-${o.order_number}`,
                        formatIstDateTime(o.created_at),
                        o.table_number || "",
                        o.customer_name || "",
                        o.customer_phone || "",
                        ORDER_STATUS_META[o.status]?.label ?? o.status,
                        (o.items || []).map((it) => `${it.quantity}x ${it.item_name}`).join("; "),
                        o.subtotal,
                        o.discount ?? 0,
                        o.notes || "",
                      ]),
                    )
                  }
                />
              }
            />

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard label="Orders (valid)" value={filteredValidCount.toLocaleString("en-IN")} hint={`${filteredOrders.length} shown incl. rejected`} />
              <StatCard label="Order value" value={inr(filteredOrdersValue)} hint="excl. rejected, before tax" />
              <StatCard label="Avg order" value={inr(filteredValidCount ? filteredOrdersValue / filteredValidCount : 0)} hint="value ÷ valid orders" />
              <StatCard tone={(orderStatusCounts.placed ?? 0) > 0 ? "warn" : "default"} label="Need approval" value={(orderStatusCounts.placed ?? 0).toLocaleString("en-IN")} hint={`${orderStatusCounts.active ?? 0} in kitchen`} />
            </div>

            <FilterBar
              resultText={isLoadingRangeOrders && rangeOrders.length === 0 ? "Loading orders…" : `${filteredOrders.length.toLocaleString("en-IN")} of ${rangeOrders.length.toLocaleString("en-IN")} orders in ${rangeLabel(ordersRange)}`}
              canClear={ordersFiltersActive}
              onClear={() => { setOrderStatusFilter("all"); setOrderSearchQuery(""); setOrderTableFilter("all"); setOrderSort("newest"); }}
            >
              <DateRangeFilter value={ordersRange} onChange={setOrdersRange} />
              <div className="flex w-full flex-wrap items-center gap-2.5">
                <SearchInput value={orderSearchQuery} onChange={setOrderSearchQuery} placeholder="Order #, table, dish, customer…" />
                <SelectFilter label="Table" value={orderTableFilter} onChange={setOrderTableFilter} options={[{ value: "all", label: "All tables" }, ...orderTableOptions.map((t) => ({ value: t, label: t }))]} />
                <SelectFilter label="Sort" value={orderSort} onChange={setOrderSort} options={[{ value: "newest", label: "Newest first" }, { value: "oldest", label: "Oldest first" }, { value: "amount_desc", label: "Highest amount" }, { value: "amount_asc", label: "Lowest amount" }]} />
              </div>
              <ChipGroup
                ariaLabel="Order status"
                value={orderStatusFilter}
                onChange={setOrderStatusFilter}
                options={[
                  { value: "all", label: "All", count: orderStatusCounts.all ?? 0 },
                  { value: "placed", label: "Awaiting approval", count: orderStatusCounts.placed ?? 0, dot: "bg-amber-500" },
                  { value: "active", label: "In kitchen", count: orderStatusCounts.active ?? 0, dot: "bg-violet-500" },
                  { value: "ready", label: "Ready", count: orderStatusCounts.ready ?? 0, dot: "bg-emerald-500" },
                  { value: "completed", label: "Completed", count: orderStatusCounts.completed ?? 0, dot: "bg-stone-400" },
                  { value: "rejected", label: "Rejected", count: orderStatusCounts.rejected ?? 0, dot: "bg-rose-500" },
                ]}
              />
            </FilterBar>

            <div className="adm-card w-full overflow-hidden">
              {filteredOrders.length === 0 ? (
                <EmptyState title={isLoadingRangeOrders ? "Loading orders…" : "No orders match these filters"} text="Try another date range or clear the filters." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Time (IST)</th>
                        <th>Table</th>
                        <th>Items</th>
                        <th className="num">Amount</th>
                        <th>Status</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ordersPaged.rows.map((ord) => (
                        <tr key={ord.id} className={ord.status === "rejected" ? "opacity-60" : undefined}>
                          <td className="whitespace-nowrap font-mono text-xs font-bold text-stone-900">#ORD-{ord.order_number}</td>
                          <td className="whitespace-nowrap text-xs text-stone-600">
                            <div className="font-bold text-stone-800">{formatIstTime(ord.created_at)}</div>
                            <div>{new Date(ord.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}</div>
                          </td>
                          <td className="whitespace-nowrap">
                            <div className="font-display font-bold text-stone-900">{ord.table_number || "Table"}</div>
                            {ord.customer_name && <div className="text-[11px] text-stone-500">{ord.customer_name}</div>}
                          </td>
                          <td className="min-w-[220px]">
                            <div className="space-y-0.5 text-xs">
                              {ord.items?.map((it) => (
                                <div key={it.id}>
                                  <span className="font-black text-[#ff7a00]">{it.quantity}×</span> <span className="font-semibold text-stone-800">{it.item_name}</span>
                                  <span className="ml-1 text-stone-400">₹{it.line_total}</span>
                                </div>
                              ))}
                              {ord.notes && <div className="mt-1 rounded-lg bg-amber-50 px-2 py-1 text-[11px] text-amber-900">Note: {ord.notes}</div>}
                            </div>
                          </td>
                          <td className={`num whitespace-nowrap font-black ${ord.status === "rejected" ? "text-stone-400 line-through" : "text-stone-900"}`}>
                            {inr(ord.subtotal)}
                            {(ord.discount ?? 0) > 0 && <div className="text-[10.5px] font-semibold text-emerald-700">−{inr(ord.discount)} coupon</div>}
                          </td>
                          <td><StatusBadge status={ord.status} /></td>
                          <td className="space-x-1.5 whitespace-nowrap text-right">
                            {ord.status === "placed" && (
                              <>
                                <button onClick={() => handleUpdateOrderStatus(ord.id, "accepted")} className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700">Accept</button>
                                <button onClick={() => handleUpdateOrderStatus(ord.id, "rejected")} className="rounded-xl bg-rose-100 px-3 py-1.5 text-xs font-bold text-rose-800 transition hover:bg-rose-200">Reject</button>
                              </>
                            )}
                            {(ord.status === "accepted" || ord.status === "sent_to_kitchen") && (
                              <button onClick={() => handleUpdateOrderStatus(ord.id, "preparing")} className="rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-violet-700">Start prep</button>
                            )}
                            {ord.status === "preparing" && (
                              <button onClick={() => handleUpdateOrderStatus(ord.id, "ready")} className="rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-sky-700">Mark ready</button>
                            )}
                            {ord.status === "ready" && (
                              <button onClick={() => handleUpdateOrderStatus(ord.id, "completed")} className="rounded-xl bg-stone-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-stone-700">Served</button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <Pagination page={ordersPaged.page} pageCount={ordersPaged.pageCount} onPage={ordersPaged.setPage} total={filteredOrders.length} pageSize={25} />
          </div>
        )}

        {/* ============================================================= */}
        {/* TAB 3: TABLES & QR CODE MANAGEMENT - Full Width */}
        {/* ============================================================= */}
        {/* ============================================================= */}
        {/* TAB 3: TABLES & QR CODE MANAGEMENT - Full Width */}
        {/* ============================================================= */}
        {activeTab === "tables" && (
          <div className="space-y-6 pt-6 w-full">
            {/* Floor Header & Telemetry Summary Banner */}
            <div className="bg-gradient-to-br from-[#1d1d1d] via-[#2a211a] to-[#3b2414] rounded-3xl p-6 sm:p-8 text-white shadow-xl border border-[#4a3525] relative overflow-hidden">
              <div className="absolute top-0 right-0 w-96 h-96 bg-[#ff7a00]/10 rounded-full blur-3xl pointer-events-none" />
              <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div>
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[11px] font-bold text-amber-300 tracking-wider uppercase">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Floor Telemetry &amp; Smart QR Engine</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-display font-black text-white mt-2 tracking-tight">
                    Dining Room Tables &amp; Permanent QR Codes
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-300 mt-1 max-w-2xl font-light leading-relaxed">
                    Each table has a permanent unique QR token. Print luxury standees, monitor live running bills, and preview customer order menus.
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0 flex-wrap">
                  {/* Stop Orders Toggle Button */}
                  <button
                    type="button"
                    onClick={handleToggleOrdering}
                    disabled={isTogglingOrders}
                    className={`px-4 py-3 rounded-2xl font-bold text-xs transition-all flex items-center gap-2.5 shadow-sm border cursor-pointer ${
                      settings?.is_ordering_enabled !== false
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/40 hover:bg-emerald-500/30"
                        : "bg-rose-500/30 text-rose-200 border-rose-400/50 hover:bg-rose-500/40 animate-pulse"
                    }`}
                    title={settings?.is_ordering_enabled !== false ? "Click to Stop Customer QR Orders" : "Click to Resume Customer Orders"}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        settings?.is_ordering_enabled !== false ? "bg-emerald-400 animate-ping" : "bg-rose-400"
                      }`}
                    />
                    <span className="font-extrabold">
                      {settings?.is_ordering_enabled !== false ? "Accepting Orders" : "Orders Stopped"}
                    </span>
                    <div
                      className={`w-7 h-4 rounded-full p-0.5 transition-colors ${
                        settings?.is_ordering_enabled !== false ? "bg-emerald-400" : "bg-stone-500"
                      }`}
                    >
                      <div
                        className={`w-3 h-3 rounded-full bg-stone-950 shadow transform transition-transform ${
                          settings?.is_ordering_enabled !== false ? "translate-x-3" : "translate-x-0"
                        }`}
                      />
                    </div>
                  </button>

                  <button
                    onClick={() => setIsPrintingAllStandees(true)}
                    className="px-4 py-3 bg-white/10 hover:bg-white/20 text-white font-bold text-xs rounded-2xl border border-white/20 transition-all flex items-center gap-2 cursor-pointer shadow-sm"
                    title="Generate and print standee tent cards for all dining tables"
                  >
                    <svg className="w-4 h-4 text-amber-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                    </svg>
                    <span>Print All Standees</span>
                  </button>
                  <button
                    onClick={() => {
                      setNewTableNumber(`Table ${tables.length + 1}`);
                      setNewTableCapacity(4);
                      setIsAddTableOpen(true);
                    }}
                    className="px-5 py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-black text-xs rounded-2xl shadow-lg shadow-amber-500/25 transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <svg className="w-4 h-4 stroke-[2.5]" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                    <span>Add New Table</span>
                  </button>
                </div>
              </div>

              {/* 4 Floor Telemetry Metric Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mt-6 pt-6 border-t border-white/10">
                <div className="bg-white/5 backdrop-blur-sm p-4 rounded-2xl border border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-stone-300 uppercase tracking-wider">
                      Floor Capacity
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-amber-300">
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="3" y="8" width="18" height="4" rx="2" />
                        <path d="M6 12v8M18 12v8M10 8V5M14 8V5" />
                      </svg>
                    </div>
                  </div>
                  <div className="text-2xl font-black font-display text-white mt-1">
                    {tables.length} <span className="text-xs font-normal text-stone-300">Tables</span>
                  </div>
                  <span className="text-[11px] text-stone-400 mt-0.5 block">
                    {totalFloorSeats} Guest Seats Total
                  </span>
                </div>

                <div className="bg-white/5 backdrop-blur-sm p-4 rounded-2xl border border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      Vacant Now
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </div>
                  </div>
                  <div className="text-2xl font-black font-display text-emerald-300 mt-1">
                    {availableTablesCount} <span className="text-xs font-normal text-emerald-200/80">Available</span>
                  </div>
                  <span className="text-[11px] text-emerald-200/60 mt-0.5 block">
                    {availableSeats} seats ready for seating
                  </span>
                </div>

                <div className="bg-white/5 backdrop-blur-sm p-4 rounded-2xl border border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                      In Service
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-300 flex items-center justify-center">
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                      </svg>
                    </div>
                  </div>
                  <div className="text-2xl font-black font-display text-amber-300 mt-1">
                    {occupiedTablesCount + billGenTablesCount}{" "}
                    <span className="text-xs font-normal text-amber-200/80">Seated</span>
                  </div>
                  <span className="text-[11px] text-amber-200/60 mt-0.5 block">
                    {billGenTablesCount > 0 ? `${billGenTablesCount} bill requested` : `${occupiedSeats} seated guests`}
                  </span>
                </div>

                <div className="bg-white/5 backdrop-blur-sm p-4 rounded-2xl border border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-stone-300 uppercase tracking-wider">
                      Floor Unsettled Tab
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-white/10 text-white flex items-center justify-center font-bold text-xs">
                      ₹
                    </div>
                  </div>
                  <div className="text-2xl font-black font-mono text-white mt-1">
                    ₹{floorRunningRevenue.toLocaleString("en-IN")}
                  </div>
                  <span className="text-[11px] text-stone-400 mt-0.5 block">
                    Live dining tab balance
                  </span>
                </div>
              </div>
            </div>

            {/* Toolbar: Search, Status Filters & Capacity */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-3.5 sm:p-4 rounded-3xl border border-[#e8e8e8] shadow-sm">
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Search bar */}
                <div className="relative min-w-[200px] sm:min-w-[240px]">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="11" cy="11" r="8" />
                      <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    placeholder="Search table or seats..."
                    value={tableSearchQuery}
                    onChange={(e) => setTableSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-8 py-2 text-xs rounded-2xl border border-stone-200 bg-stone-50/70 focus:bg-white focus:border-[#ff7a00] outline-none transition"
                  />
                  {tableSearchQuery && (
                    <button
                      onClick={() => setTableSearchQuery("")}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-stone-400 hover:text-stone-600 text-xs"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Status Segmented Buttons */}
                <div className="flex items-center gap-1 bg-stone-100/90 p-1 rounded-2xl border border-stone-200/80 text-xs font-bold">
                  <button
                    onClick={() => setTableFilter("all")}
                    className={`px-3 py-1.5 rounded-xl transition ${tableFilter === "all" ? "bg-white text-stone-900 shadow-sm" : "text-stone-600 hover:text-stone-900"
                      }`}
                  >
                    All ({tables.length})
                  </button>
                  <button
                    onClick={() => setTableFilter("available")}
                    className={`px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 ${tableFilter === "available"
                        ? "bg-white text-emerald-800 shadow-sm font-black"
                        : "text-stone-600 hover:text-stone-900"
                      }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span>Available ({availableTablesCount})</span>
                  </button>
                  <button
                    onClick={() => setTableFilter("occupied")}
                    className={`px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 ${tableFilter === "occupied"
                        ? "bg-white text-amber-900 shadow-sm font-black"
                        : "text-stone-600 hover:text-stone-900"
                      }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    <span>Occupied ({occupiedTablesCount})</span>
                  </button>
                  <button
                    onClick={() => setTableFilter("bill_generated")}
                    className={`px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 ${tableFilter === "bill_generated"
                        ? "bg-white text-purple-900 shadow-sm font-black"
                        : "text-stone-600 hover:text-stone-900"
                      }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-purple-500" />
                    <span>Bill Due ({billGenTablesCount})</span>
                  </button>
                </div>
              </div>

              {/* Controls: Capacity Selector & View Mode Switcher */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Capacity Selector */}
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-stone-500 font-medium">Capacity:</span>
                  <select
                    value={tableCapacityFilter}
                    onChange={(e) => setTableCapacityFilter(e.target.value)}
                    className="px-3 py-2 text-xs rounded-2xl border border-stone-200 bg-stone-50 font-bold text-stone-700 outline-none focus:border-[#ff7a00]"
                  >
                    <option value="all">All Capacities</option>
                    <option value="2">2 Seats (Couples)</option>
                    <option value="4">4 Seats (Standard)</option>
                    <option value="6">6 Seats (Family)</option>
                    <option value="8">8+ Seats (Banquet)</option>
                  </select>
                </div>

                {/* View Mode Toggle: Tabular vs Cards */}
                <div className="flex items-center bg-stone-100 p-1 rounded-2xl border border-stone-200/80">
                  <button
                    type="button"
                    onClick={() => setTableViewMode("table")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                      tableViewMode === "table"
                        ? "bg-white text-stone-900 shadow-sm"
                        : "text-stone-500 hover:text-stone-800"
                    }`}
                    title="Tabular View"
                  >
                    <svg className="w-3.5 h-3.5 text-stone-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="3" width="18" height="18" rx="2" />
                      <line x1="3" y1="9" x2="21" y2="9" />
                      <line x1="3" y1="15" x2="21" y2="15" />
                      <line x1="9" y1="3" x2="9" y2="21" />
                    </svg>
                    <span>Tabular</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTableViewMode("grid")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                      tableViewMode === "grid"
                        ? "bg-white text-stone-900 shadow-sm"
                        : "text-stone-500 hover:text-stone-800"
                    }`}
                    title="Grid Cards View"
                  >
                    <svg className="w-3.5 h-3.5 text-stone-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="3" width="7" height="7" rx="1" />
                      <rect x="14" y="3" width="7" height="7" rx="1" />
                      <rect x="3" y="14" width="7" height="7" rx="1" />
                      <rect x="14" y="14" width="7" height="7" rx="1" />
                    </svg>
                    <span>Cards</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Tables Content (Empty / Tabular View / Cards Grid) */}
            {filteredTables.length === 0 ? (
              <div className="rounded-3xl border border-[#e7e7e7] bg-white p-12 text-center shadow-sm w-full">
                <div className="w-16 h-16 rounded-3xl bg-stone-100 flex items-center justify-center mx-auto text-stone-400 mb-4">
                  <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <rect x="3" y="8" width="18" height="4" rx="2" />
                    <path d="M6 12v8M18 12v8M10 8V5M14 8V5" />
                  </svg>
                </div>
                <h3 className="text-xl font-display font-black text-stone-900">
                  {tableSearchQuery || tableFilter !== "all" || tableCapacityFilter !== "all"
                    ? "No tables match this filter"
                    : "No tables registered yet"}
                </h3>
                <p className="mt-1.5 text-xs text-stone-500 max-w-sm mx-auto">
                  {tableSearchQuery || tableFilter !== "all" || tableCapacityFilter !== "all"
                    ? "Try resetting your search query or status filter to see all floor tables."
                    : "Create your first dining room table to generate permanent QR tokens and print standees."}
                </p>
                <button
                  onClick={() => {
                    setTableFilter("all");
                    setTableSearchQuery("");
                    setTableCapacityFilter("all");
                  }}
                  className="mt-4 px-5 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-bold transition"
                >
                  Reset Filters
                </button>
              </div>
            ) : tableViewMode === "table" ? (
              /* TABULAR VIEW */
              <div className="w-full bg-white rounded-3xl border border-stone-200/90 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[920px]">
                    <thead>
                      <tr className="bg-stone-50/90 border-b border-stone-200 text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                        <th className="py-3.5 px-5">Table &amp; Capacity</th>
                        <th className="py-3.5 px-4">Dining Status</th>
                        <th className="py-3.5 px-4">QR Token &amp; Customer Link</th>
                        <th className="py-3.5 px-4">Live Session / Running Tab</th>
                        <th className="py-3.5 px-5 text-right">Table Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 text-xs">
                      {filteredTables.map((table) => {
                        const isOccupied = table.status === "occupied";
                        const isBillGen = table.status === "bill_generated";
                        const isAvailable = table.status === "available";
                        const runningTotal = table.running_total ?? 0;
                        const activeSession = table.active_session || sessions.find(
                          (s) => s.table_id === table.id && (s.status === "active" || s.status === "bill_generated")
                        );
                        const isCopied = copiedTableId === table.id;

                        return (
                          <tr
                            key={table.id}
                            className={`group transition-colors ${
                              isOccupied
                                ? "hover:bg-amber-50/40 bg-amber-50/15"
                                : isBillGen
                                ? "hover:bg-purple-50/40 bg-purple-50/15"
                                : "hover:bg-stone-50/70"
                            }`}
                          >
                            {/* Table & Capacity */}
                            <td className="py-4 px-5 align-middle">
                              <div className="flex items-center gap-3">
                                <div
                                  className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${
                                    isAvailable
                                      ? "bg-emerald-50 border-emerald-200/80 text-emerald-800"
                                      : isOccupied
                                      ? "bg-amber-100/80 border-amber-300 text-amber-900"
                                      : "bg-purple-100/80 border-purple-300 text-purple-900"
                                  }`}
                                >
                                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <rect x="3" y="8" width="18" height="4" rx="2" />
                                    <path d="M6 12v8M18 12v8M10 8V5M14 8V5" />
                                  </svg>
                                </div>
                                <div>
                                  <div className="font-display font-black text-base text-stone-900 leading-tight">
                                    {table.table_number}
                                  </div>
                                  <div className="flex items-center gap-1.5 text-[11px] text-stone-500 mt-0.5">
                                    <svg className="w-3.5 h-3.5 text-stone-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                                      <circle cx="9" cy="7" r="4" />
                                    </svg>
                                    <span className="font-semibold">{table.seating_capacity} Seats</span>
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* Live Status Pill */}
                            <td className="py-4 px-4 align-middle">
                              <div className="flex flex-col gap-1 items-start">
                                <div
                                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border ${
                                    isAvailable
                                      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                      : isOccupied
                                      ? "bg-amber-100 text-amber-950 border-amber-300"
                                      : "bg-purple-100 text-purple-950 border-purple-300"
                                  }`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      isAvailable
                                        ? "bg-emerald-500"
                                        : isOccupied
                                        ? "bg-amber-500 animate-ping"
                                        : "bg-purple-500 animate-ping"
                                    }`}
                                  />
                                  <span>{isAvailable ? "Available" : isOccupied ? "Occupied" : "Bill Due"}</span>
                                </div>
                                {table.is_ordering_enabled === false && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                    <span>Orders Paused</span>
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* QR Token & Customer Link */}
                            <td className="py-4 px-4 align-middle">
                              <div className="flex items-center gap-2">
                                <div className="flex items-center gap-1.5 bg-stone-100/90 px-2.5 py-1.5 rounded-xl border border-stone-200 text-stone-700 font-mono text-[11px]">
                                  <svg className="w-3.5 h-3.5 text-stone-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <rect x="3" y="3" width="7" height="7" rx="1" />
                                    <rect x="14" y="3" width="7" height="7" rx="1" />
                                    <rect x="3" y="14" width="7" height="7" rx="1" />
                                    <path d="M14 14h3v3h-3z" />
                                  </svg>
                                  <span className="max-w-[130px] truncate">{table.qr_token}</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleCopyTableLink(table.qr_token, table.id)}
                                  className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border border-stone-200 hover:border-stone-300 bg-white hover:bg-stone-50 text-stone-600 transition flex items-center gap-1 shrink-0"
                                  title="Copy customer menu link"
                                >
                                  {isCopied ? (
                                    <span className="text-emerald-700 font-bold flex items-center gap-1">
                                      <svg className="w-3.5 h-3.5 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                                        <polyline points="20 6 9 17 4 12" />
                                      </svg>
                                      <span>Copied!</span>
                                    </span>
                                  ) : (
                                    <>
                                      <svg className="w-3.5 h-3.5 text-stone-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                                      </svg>
                                      <span>Copy</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </td>

                            {/* Session & Running Bill */}
                            <td className="py-4 px-4 align-middle">
                              {isOccupied || isBillGen ? (
                                <div className="flex items-center gap-3">
                                  <div>
                                    <div className="text-base font-black font-mono text-stone-900 leading-none">
                                      ₹{runningTotal.toLocaleString("en-IN")}
                                    </div>
                                    <div className="text-[10px] text-stone-500 font-mono mt-1">
                                      {activeSession ? `TS-${activeSession.session_number}` : "Active tab"}
                                    </div>
                                  </div>
                                  {activeSession && (
                                    <button
                                      type="button"
                                      onClick={() => openBillingModal(activeSession)}
                                      className={`px-3 py-1.5 rounded-xl text-[11px] font-black transition shadow-sm ${
                                        isBillGen
                                          ? "bg-purple-700 hover:bg-purple-800 text-white"
                                          : "bg-amber-600 hover:bg-amber-700 text-white"
                                      }`}
                                    >
                                      Settle &rarr;
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <div className="flex items-center gap-1.5 text-emerald-700 text-[11px] font-semibold">
                                  <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                                    <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                      <polyline points="20 6 9 17 4 12" />
                                    </svg>
                                  </div>
                                  <span>Vacant · Ready</span>
                                </div>
                              )}
                            </td>

                            {/* Table Actions */}
                            <td className="py-4 px-5 align-middle text-right">
                              <div className="flex items-center justify-end gap-1.5 flex-wrap">
                                {/* Table-Specific Stop Orders Toggle Button */}
                                <button
                                  type="button"
                                  onClick={() => handleToggleTableOrdering(table)}
                                  disabled={togglingTableId === table.id}
                                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition flex items-center gap-1.5 border shadow-sm cursor-pointer ${
                                    table.is_ordering_enabled !== false
                                      ? "bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100"
                                      : "bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100 animate-pulse"
                                  }`}
                                  title={
                                    table.is_ordering_enabled !== false
                                      ? `Click to STOP orders on ${table.table_number}`
                                      : `Click to RESUME orders on ${table.table_number}`
                                  }
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      table.is_ordering_enabled !== false ? "bg-emerald-500 animate-ping" : "bg-rose-500"
                                    }`}
                                  />
                                  <span>{table.is_ordering_enabled !== false ? "Orders Active" : "Stop Orders"}</span>
                                  <div
                                    className={`w-6 h-3.5 rounded-full p-0.5 transition-colors ${
                                      table.is_ordering_enabled !== false ? "bg-emerald-500" : "bg-stone-300"
                                    }`}
                                  >
                                    <div
                                      className={`w-2.5 h-2.5 rounded-full bg-white shadow transform transition-transform ${
                                        table.is_ordering_enabled !== false ? "translate-x-2.5" : "translate-x-0"
                                      }`}
                                    />
                                  </div>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setSelectedTableForQR(table)}
                                  className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-[11px] font-bold transition flex items-center gap-1.5 shadow-sm"
                                  title="View QR Code and Print Standee"
                                >
                                  <svg className="w-3.5 h-3.5 text-stone-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <rect x="3" y="3" width="7" height="7" rx="1" />
                                    <rect x="14" y="3" width="7" height="7" rx="1" />
                                    <rect x="3" y="14" width="7" height="7" rx="1" />
                                    <path d="M14 14h3v3h-3z" />
                                  </svg>
                                  <span>Print QR</span>
                                </button>

                                <Link
                                  href={`/t/${table.qr_token}`}
                                  target="_blank"
                                  className="px-3 py-1.5 bg-[#ff7a00] hover:bg-[#e96f00] text-white rounded-xl text-[11px] font-bold transition flex items-center gap-1 shadow-sm shadow-[#ff7a00]/20"
                                  title="Open Customer Dine-In Menu"
                                >
                                  <span>Open Menu</span>
                                  <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                                    <polyline points="15 3 21 3 21 9" />
                                    <line x1="10" y1="14" x2="21" y2="3" />
                                  </svg>
                                </Link>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteTable(table.id)}
                                  className="p-2 rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition"
                                  title="Delete Table"
                                >
                                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <polyline points="3 6 5 6 21 6" />
                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                  </svg>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Tabular View Footer Summary */}
                <div className="bg-stone-50/80 border-t border-stone-200 px-5 py-3.5 flex flex-wrap items-center justify-between text-xs text-stone-500 font-medium gap-3">
                  <div className="flex items-center gap-3">
                    <span>Showing <strong className="text-stone-800 font-bold">{filteredTables.length}</strong> of <strong className="text-stone-800 font-bold">{tables.length}</strong> tables</span>
                    <span className="hidden sm:inline-block text-stone-300">|</span>
                    <span className="hidden sm:inline-block">Floor Capacity: <strong className="text-stone-800 font-bold">{filteredTables.reduce((sum, t) => sum + (t.seating_capacity || 0), 0)}</strong> guest seats</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span>{availableTablesCount} Vacant</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      <span>{occupiedTablesCount + billGenTablesCount} Seated</span>
                    </span>
                    <span className="font-mono font-bold text-stone-900">
                      Floor Balance: ₹{floorRunningRevenue.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              /* GRID CARDS VIEW */
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-6 gap-5 w-full">
                {filteredTables.map((table) => {
                  const isOccupied = table.status === "occupied";
                  const isBillGen = table.status === "bill_generated";
                  const isAvailable = table.status === "available";
                  const runningTotal = table.running_total ?? 0;
                  const activeSession = table.active_session || sessions.find(
                    (s) => s.table_id === table.id && (s.status === "active" || s.status === "bill_generated")
                  );
                  const isCopied = copiedTableId === table.id;

                  return (
                    <div
                      key={table.id}
                      className={`rounded-3xl p-5 shadow-sm hover:shadow-xl transition-all duration-200 flex flex-col justify-between group ${isAvailable
                          ? "bg-white border border-stone-200/90 hover:border-emerald-500/50"
                          : isOccupied
                            ? "bg-[#ffffff] border-2 border-amber-300/80 hover:border-amber-400"
                            : "bg-[#fcfaff] border-2 border-purple-300/80 hover:border-purple-400"
                        }`}
                    >
                      <div className="space-y-3.5">
                        {/* Header: Table Icon + Name + Live Status Pill */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${isAvailable
                                  ? "bg-emerald-50/80 border-emerald-200/60 text-emerald-800"
                                  : isOccupied
                                    ? "bg-amber-100/70 border-amber-300/60 text-amber-900"
                                    : "bg-purple-100/70 border-purple-300/60 text-purple-900"
                                }`}
                            >
                              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <rect x="3" y="8" width="18" height="4" rx="2" />
                                <path d="M6 12v8M18 12v8M10 8V5M14 8V5" />
                              </svg>
                            </div>
                            <div>
                              <h3 className="font-display font-black text-lg text-stone-900 leading-tight">
                                {table.table_number}
                              </h3>
                              <div className="flex items-center gap-1.5 text-xs text-stone-500 mt-0.5">
                                <svg className="w-3.5 h-3.5 text-stone-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                                  <circle cx="9" cy="7" r="4" />
                                </svg>
                                <span className="font-semibold text-[11px]">{table.seating_capacity} Seats</span>
                              </div>
                            </div>
                          </div>

                          {/* Live Status Pill */}
                          <div
                            className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border flex items-center gap-1.5 shrink-0 ${isAvailable
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                : isOccupied
                                  ? "bg-amber-100 text-amber-950 border-amber-300"
                                  : "bg-purple-100 text-purple-950 border-purple-300"
                              }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${isAvailable
                                  ? "bg-emerald-500"
                                  : isOccupied
                                    ? "bg-amber-500 animate-ping"
                                    : "bg-purple-500 animate-ping"
                                }`}
                            />
                            <span>{isAvailable ? "Available" : isOccupied ? "Occupied" : "Bill Due"}</span>
                          </div>
                        </div>

                        {/* QR Token Strip */}
                        <div className="flex items-center justify-between bg-stone-50/80 px-2.5 py-1.5 rounded-xl border border-stone-200/70 text-[11px]">
                          <div className="flex items-center gap-1.5 text-stone-500 font-mono truncate max-w-[130px]">
                            <svg className="w-3 h-3 text-stone-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <rect x="3" y="3" width="7" height="7" rx="1" />
                              <rect x="14" y="3" width="7" height="7" rx="1" />
                              <rect x="3" y="14" width="7" height="7" rx="1" />
                              <path d="M14 14h3v3h-3z" />
                            </svg>
                            <span className="truncate">{table.qr_token.replace("tab_token_", "")}</span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleCopyTableLink(table.qr_token, table.id)}
                            className="text-stone-400 hover:text-stone-800 text-[10px] font-bold flex items-center gap-1 transition"
                            title="Copy customer menu link"
                          >
                            {isCopied ? (
                              <span className="text-emerald-700 font-bold flex items-center gap-0.5">
                                <svg className="w-3 h-3 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                                Copied!
                              </span>
                            ) : (
                              <span className="text-stone-500 hover:text-stone-800 flex items-center gap-1">
                                <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                                </svg>
                                Copy Link
                              </span>
                            )}
                          </button>
                        </div>

                        {/* Dining State Center Widget */}
                        {(isOccupied || isBillGen) ? (
                          <div
                            className={`p-3.5 rounded-2xl border text-xs space-y-2 ${isBillGen
                                ? "bg-gradient-to-br from-purple-50 to-purple-100/50 border-purple-200"
                                : "bg-gradient-to-br from-amber-50 to-amber-100/50 border-amber-200"
                              }`}
                          >
                            <div className="flex justify-between items-center text-[11px]">
                              <span className={isBillGen ? "text-purple-900 font-bold" : "text-amber-900 font-bold"}>
                                {isBillGen ? "Bill Requested" : "Running Bill"}
                              </span>
                              {activeSession && (
                                <span className="font-mono text-[10px] text-stone-500">
                                  TS-{activeSession.session_number}
                                </span>
                              )}
                            </div>

                            <div className="flex items-baseline justify-between">
                              <div className="text-xl font-black font-mono text-stone-950">
                                ₹{runningTotal}
                              </div>
                              {activeSession && (
                                <button
                                  type="button"
                                  onClick={() => openBillingModal(activeSession)}
                                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition shadow-sm ${isBillGen
                                      ? "bg-purple-700 hover:bg-purple-800 text-white"
                                      : "bg-amber-600 hover:bg-amber-700 text-white"
                                    }`}
                                >
                                  Settle Bill &rarr;
                                </button>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="p-3 bg-[#fbfbfb] rounded-2xl border border-dashed border-[#e7e7e7] flex items-center gap-2.5 text-xs text-stone-600">
                            <div className="w-6 h-6 rounded-full bg-emerald-100/80 text-emerald-800 flex items-center justify-center shrink-0">
                              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                            </div>
                            <div>
                              <div className="font-bold text-stone-800 text-[11px]">Ready for Guests</div>
                              <div className="text-[10px] text-stone-500">Scan QR at table to open tab</div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Card Footer Actions */}
                      <div className="pt-4 mt-4 border-t border-stone-100 space-y-2.5">
                        {/* Table Orders Stop/Active Toggle */}
                        <button
                          type="button"
                          onClick={() => handleToggleTableOrdering(table)}
                          disabled={togglingTableId === table.id}
                          className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-between border shadow-sm cursor-pointer ${
                            table.is_ordering_enabled !== false
                              ? "bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100/80"
                              : "bg-rose-50 text-rose-900 border-rose-300 hover:bg-rose-100/80 animate-pulse"
                          }`}
                          title={
                            table.is_ordering_enabled !== false
                              ? `Click to stop orders for ${table.table_number}`
                              : `Click to resume orders for ${table.table_number}`
                          }
                        >
                          <span className="flex items-center gap-1.5">
                            <span
                              className={`w-2 h-2 rounded-full ${
                                table.is_ordering_enabled !== false ? "bg-emerald-500 animate-ping" : "bg-rose-500"
                              }`}
                            />
                            <span>{table.is_ordering_enabled !== false ? "Orders: Active" : "Orders: Stopped"}</span>
                          </span>
                          <div
                            className={`w-7 h-4 rounded-full p-0.5 transition-colors ${
                              table.is_ordering_enabled !== false ? "bg-emerald-500" : "bg-stone-300"
                            }`}
                          >
                            <div
                              className={`w-3 h-3 rounded-full bg-white shadow transform transition-transform ${
                                table.is_ordering_enabled !== false ? "translate-x-3" : "translate-x-0"
                              }`}
                            />
                          </div>
                        </button>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedTableForQR(table)}
                            className="py-2.5 px-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm"
                            title="View QR Code and Print Standee"
                          >
                            <svg className="w-3.5 h-3.5 text-stone-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <rect x="3" y="3" width="7" height="7" rx="1" />
                              <rect x="14" y="3" width="7" height="7" rx="1" />
                              <rect x="3" y="14" width="7" height="7" rx="1" />
                              <path d="M14 14h3v3h-3z" />
                            </svg>
                            <span>Print QR</span>
                          </button>
                          <Link
                            href={`/t/${table.qr_token}`}
                            target="_blank"
                            className="py-2.5 px-2 bg-[#ff7a00] hover:bg-[#e96f00] text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm shadow-[#ff7a00]/20"
                            title="Open Customer Dine-In Menu"
                          >
                            <span>Open Menu</span>
                            <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                              <polyline points="15 3 21 3 21 9" />
                              <line x1="10" y1="14" x2="21" y2="3" />
                            </svg>
                          </Link>
                        </div>

                        <div className="flex items-center justify-end text-xs pt-0.5 px-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteTable(table.id)}
                            className="text-[11px] text-rose-500 hover:text-rose-700 transition font-medium flex items-center gap-1"
                            title="Delete table"
                          >
                            <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </svg>
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ============================================================= */}
        {/* TAB 4: MENU MANAGEMENT - Full Width */}
        {/* ============================================================= */}
        {activeTab === "menu" && (
          <div className="space-y-6 pt-6 w-full">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-display font-black text-stone-900">
                  Restaurant Menu &amp; Categories
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Manage digital food dishes, culinary categories, pricing, and live availability.
                </p>
              </div>

              <div className="relative">
                {/* Unified Single Add Button */}
                <div className="inline-flex rounded-2xl shadow-sm">
                  <button
                    type="button"
                    onClick={() => {
                      if (menuSubTab === "categories") {
                        setIsAddCategoryOpen(true);
                      } else {
                        setEditingItem(null);
                        setNewItemName("");
                        setNewItemCategory(categories[0]?.id || "");
                        setNewItemPrice(250);
                        setNewItemDesc("");
                        setNewItemImage("");
                        setNewItemVeg(true);
                        setNewItemAvailable(true);
                        setNewItemVariants([]);
                        setNewItemAddons([]);
                        setIsAddItemModalOpen(true);
                      }
                    }}
                    className="px-4 py-2.5 bg-[#ff7a00] hover:bg-[#e96f00] text-white text-xs font-black rounded-l-2xl transition flex items-center gap-2 cursor-pointer shadow-sm"
                  >
                    <svg className="w-3.5 h-3.5 stroke-[2.5]" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                    <span>
                      {menuSubTab === "categories" ? "Add Category" : "Add Food Dish"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsAddMenuDropdownOpen(!isAddMenuDropdownOpen)}
                    className="px-2.5 py-2.5 bg-[#e96f00] hover:bg-[#cf6200] text-white text-xs font-black rounded-r-2xl border-l border-white/20 transition flex items-center justify-center cursor-pointer"
                    title="Choose to add Food Dish or Category"
                  >
                    <svg
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        isAddMenuDropdownOpen ? "rotate-180" : ""
                      }`}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>
                </div>

                {/* Dropdown Menu for Combined Action */}
                {isAddMenuDropdownOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setIsAddMenuDropdownOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-stone-200/90 py-1.5 z-40 animate-in fade-in zoom-in-95 duration-100">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddMenuDropdownOpen(false);
                          setEditingItem(null);
                          setNewItemName("");
                          setNewItemCategory(categories[0]?.id || "");
                          setNewItemPrice(250);
                          setNewItemDesc("");
                          setNewItemImage("");
                          setNewItemVeg(true);
                          setNewItemAvailable(true);
                          setNewItemVariants([]);
                          setNewItemAddons([]);
                          setIsAddItemModalOpen(true);
                        }}
                        className="w-full px-4 py-2.5 text-left text-xs font-bold text-stone-800 hover:bg-orange-50 hover:text-[#ff7a00] flex items-center gap-2.5 transition"
                      >
                        <div className="w-7 h-7 rounded-lg bg-[#fff4eb] text-[#ff7a00] flex items-center justify-center shrink-0">
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <rect x="3" y="8" width="18" height="4" rx="2" />
                            <path d="M6 12v8M18 12v8M10 8V5M14 8V5" />
                          </svg>
                        </div>
                        <div>
                          <div className="font-extrabold text-stone-900">+ Add Food Dish</div>
                          <div className="text-[10px] text-stone-500 font-normal">New food item, price &amp; photo</div>
                        </div>
                      </button>

                      <div className="my-1 border-t border-stone-100" />

                      <button
                        type="button"
                        onClick={() => {
                          setIsAddMenuDropdownOpen(false);
                          setIsAddCategoryOpen(true);
                        }}
                        className="w-full px-4 py-2.5 text-left text-xs font-bold text-stone-800 hover:bg-stone-50 flex items-center gap-2.5 transition"
                      >
                        <div className="w-7 h-7 rounded-lg bg-stone-100 text-stone-700 flex items-center justify-center shrink-0">
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                            <line x1="12" y1="11" x2="12" y2="17" />
                            <line x1="9" y1="14" x2="15" y2="14" />
                          </svg>
                        </div>
                        <div>
                          <div className="font-extrabold text-stone-900">+ Add Category</div>
                          <div className="text-[10px] text-stone-500 font-normal">New culinary menu section</div>
                        </div>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Digital Menu Master Operational Status Card */}
            <div
              className={`p-5 rounded-3xl border transition-all duration-200 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs ${
                settings?.is_ordering_enabled !== false
                  ? "bg-gradient-to-r from-emerald-50/90 via-emerald-50/40 to-white border-emerald-200"
                  : "bg-gradient-to-r from-rose-50/90 via-amber-50/40 to-white border-rose-200"
              }`}
            >
              <div className="flex items-start sm:items-center gap-3.5">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border ${
                    settings?.is_ordering_enabled !== false
                      ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                      : "bg-rose-100 text-rose-800 border-rose-300 animate-pulse"
                  }`}
                >
                  {settings?.is_ordering_enabled !== false ? (
                    <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                      <polyline points="22 4 12 14.01 9 11.01" />
                    </svg>
                  ) : (
                    <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="10" y1="15" x2="10" y2="9" />
                      <line x1="14" y1="15" x2="14" y2="9" />
                    </svg>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-display font-black text-stone-900 text-base sm:text-lg">
                      Digital QR Menu is {settings?.is_ordering_enabled !== false ? "ACTIVE & LIVE" : "DEACTIVATED"}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider border ${
                        settings?.is_ordering_enabled !== false
                          ? "bg-emerald-100 text-emerald-900 border-emerald-300"
                          : "bg-rose-100 text-rose-900 border-rose-300"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          settings?.is_ordering_enabled !== false ? "bg-emerald-600 animate-ping" : "bg-rose-600"
                        }`}
                      />
                      <span>{settings?.is_ordering_enabled !== false ? "Menu Active" : "Menu Deactivated"}</span>
                    </span>
                  </div>
                  <p className="text-xs text-stone-600 mt-1">
                    {settings?.is_ordering_enabled !== false
                      ? "Guests scanning table QR codes can view the full food menu and place live orders directly to the kitchen."
                      : "QR ordering is stopped restaurant-wide. Guests see an informative notice that menu ordering is currently paused."}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0 self-start md:self-auto">
                <div className="hidden lg:flex flex-col text-right text-xs">
                  <span className="font-bold text-stone-800">
                    {menuItems.filter((i) => i.is_available).length} Active Dishes
                  </span>
                  <span className="text-[11px] text-stone-500">
                    {menuItems.filter((i) => !i.is_available).length} Deactivated
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleToggleOrdering}
                  disabled={isTogglingOrders}
                  className={`px-4 py-2.5 rounded-2xl text-xs font-black transition flex items-center gap-2 border shadow-sm cursor-pointer active:scale-95 ${
                    settings?.is_ordering_enabled !== false
                      ? "bg-rose-600 hover:bg-rose-700 text-white border-rose-700 shadow-rose-600/20"
                      : "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700 shadow-emerald-600/20"
                  }`}
                  title={settings?.is_ordering_enabled !== false ? "Click to Deactivate entire menu" : "Click to Activate entire menu"}
                >
                  {isTogglingOrders ? (
                    <span>Updating...</span>
                  ) : settings?.is_ordering_enabled !== false ? (
                    <>
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
                      </svg>
                      <span>Deactivate Menu</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <polygon points="5 3 19 12 5 21 5 3" />
                      </svg>
                      <span>Activate Menu</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Subtabs & Filters */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e8e8e8] pb-3">
              <div className="flex gap-4 text-xs font-bold">
                <button
                  onClick={() => setMenuSubTab("items")}
                  className={`pb-2 transition border-b-2 ${
                    menuSubTab === "items"
                      ? "border-[#ff7a00] text-[#ff7a00]"
                      : "border-transparent text-stone-500 hover:text-stone-800"
                  }`}
                >
                  Food Dishes ({menuItems.length})
                </button>
                <button
                  onClick={() => setMenuSubTab("categories")}
                  className={`pb-2 transition border-b-2 ${
                    menuSubTab === "categories"
                      ? "border-[#ff7a00] text-[#ff7a00]"
                      : "border-transparent text-stone-500 hover:text-stone-800"
                  }`}
                >
                  Categories ({categories.length})
                </button>
              </div>

              {menuSubTab === "items" && (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="Search dishes..."
                    value={menuSearchQuery}
                    onChange={(e) => setMenuSearchQuery(e.target.value)}
                    className="px-3 py-1.5 text-xs rounded-xl border border-stone-300 bg-white outline-none"
                  />
                  <select
                    value={menuCategoryFilter}
                    onChange={(e) => setMenuCategoryFilter(e.target.value)}
                    className="px-3 py-1.5 text-xs rounded-xl border border-stone-300 bg-white font-bold outline-none"
                  >
                    <option value="all">All Categories</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={menuStatusFilter}
                    onChange={(e) => setMenuStatusFilter(e.target.value as any)}
                    className="px-3 py-1.5 text-xs rounded-xl border border-stone-300 bg-white font-bold outline-none"
                    title="Filter by Menu Active / Deactive status"
                  >
                    <option value="all">All Status ({menuItems.length})</option>
                    <option value="active">Active Dishes ({menuItems.filter((i) => i.is_available).length})</option>
                    <option value="deactive">Deactivated Dishes ({menuItems.filter((i) => !i.is_available).length})</option>
                  </select>

                  <div className="flex items-center gap-1.5 border-l border-stone-200 pl-2">
                    <button
                      type="button"
                      onClick={() => handleBulkToggleItems(true, menuCategoryFilter !== "all" ? menuCategoryFilter : undefined)}
                      disabled={isBulkUpdatingMenu}
                      className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold rounded-xl transition flex items-center gap-1 shadow-2xs"
                      title="Activate all dishes in current selection"
                    >
                      ✓ Activate All
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBulkToggleItems(false, menuCategoryFilter !== "all" ? menuCategoryFilter : undefined)}
                      disabled={isBulkUpdatingMenu}
                      className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300 text-xs font-bold rounded-xl transition flex items-center gap-1 shadow-2xs"
                      title="Deactivate all dishes in current selection"
                    >
                      ✕ Deactivate All
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Menu Items Table - Full Width */}
            {menuSubTab === "items" && (
              <div className="bg-white rounded-3xl border border-[#e8e8e8] shadow-sm overflow-hidden w-full">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#f7f7f7] border-b border-[#e8e8e8] text-stone-600 text-xs font-bold uppercase tracking-wider">
                      <tr>
                        <th className="py-4 px-5">Dish</th>
                        <th className="py-4 px-5">Category</th>
                        <th className="py-4 px-5">Diet</th>
                        <th className="py-4 px-5">Price</th>
                        <th className="py-4 px-5">Menu Status</th>
                        <th className="py-4 px-5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 text-stone-800">
                      {(() => {
                        const filtered = menuItems.filter((item) => {
                          if (menuStatusFilter === "active" && !item.is_available) return false;
                          if (menuStatusFilter === "deactive" && item.is_available) return false;
                          if (menuCategoryFilter !== "all" && item.category_id !== menuCategoryFilter) return false;
                          if (menuDietFilter === "veg" && !item.is_vegetarian) return false;
                          if (menuDietFilter === "non-veg" && item.is_vegetarian) return false;
                          if (menuSearchQuery.trim()) {
                            const q = menuSearchQuery.toLowerCase();
                            if (!item.name.toLowerCase().includes(q) && !item.description?.toLowerCase().includes(q))
                              return false;
                          }
                          return true;
                        });
                        if (filtered.length === 0) {
                          return (
                            <tr>
                              <td colSpan={6} className="py-12 text-center text-stone-500">
                                <div className="max-w-sm mx-auto space-y-2">
                                  <div className="text-sm font-bold text-stone-800">
                                    {menuItems.length === 0
                                      ? "No food dishes registered yet"
                                      : "No dishes match current filters"}
                                  </div>
                                  <p className="text-xs text-stone-500">
                                    {menuItems.length === 0
                                      ? "Click '+ Add Food Dish' above to create your first restaurant menu item."
                                      : "Try clearing your search query or status filter to view all dishes."}
                                  </p>
                                </div>
                              </td>
                            </tr>
                          );
                        }
                        return filtered.map((item) => {
                          const cat = categories.find((c) => c.id === item.category_id);
                          return (
                            <tr key={item.id} className="hover:bg-stone-50/70 transition">
                              <td className="py-4 px-5">
                                <div className="flex items-center gap-3.5">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={item.image_url}
                                    alt={item.name}
                                    loading="lazy"
                                    className="w-12 h-12 rounded-2xl object-cover bg-stone-100 border border-stone-200"
                                  />
                                  <div>
                                    <div className="font-display font-bold text-stone-900 text-sm flex items-center gap-2">
                                      <span>{item.name}</span>
                                      {!item.is_available && (
                                        <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.2 rounded-md">
                                          Deactivated
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-xs text-stone-500 truncate max-w-sm">
                                      {item.description || "Freshly cooked to order."}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-4 px-5 text-xs font-semibold text-stone-600">
                                {cat?.name || "Uncategorized"}
                              </td>
                              <td className="py-4 px-5">
                                <span
                                  className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                                    item.is_vegetarian
                                      ? "bg-emerald-100 text-emerald-800"
                                      : "bg-rose-100 text-rose-800"
                                  }`}
                                >
                                  {item.is_vegetarian ? "VEG" : "NON-VEG"}
                                </span>
                              </td>
                              <td className="py-4 px-5 font-black text-stone-900">
                                ₹{item.price}
                              </td>
                              <td className="py-4 px-5">
                                <button
                                  type="button"
                                  onClick={() => handleToggleItemAvailability(item)}
                                  disabled={togglingItemId === item.id}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer border shadow-2xs ${
                                    item.is_available
                                      ? "bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-300"
                                      : "bg-rose-50 hover:bg-rose-100 text-rose-900 border-rose-300"
                                  }`}
                                  title={
                                    item.is_available
                                      ? "Click to DEACTIVATE this dish on menu"
                                      : "Click to ACTIVATE this dish on menu"
                                  }
                                >
                                  <span
                                    className={`w-2 h-2 rounded-full ${
                                      item.is_available ? "bg-emerald-500 animate-pulse" : "bg-rose-500"
                                    }`}
                                  />
                                  <span>{item.is_available ? "Active" : "Deactive"}</span>
                                  <span className="text-[10px] font-medium opacity-60 ml-0.5">
                                    {item.is_available ? "· Turn Off" : "· Turn On"}
                                  </span>
                                </button>
                              </td>
                              <td className="py-4 px-5 text-right space-x-3 text-xs">
                                <button
                                  onClick={() => {
                                    setEditingItem(item);
                                    setNewItemName(item.name);
                                    setNewItemCategory(item.category_id);
                                    setNewItemPrice(item.price);
                                    setNewItemDesc(item.description || "");
                                    setNewItemImage(item.image_url);
                                    setNewItemVeg(item.is_vegetarian);
                                    setNewItemAvailable(item.is_available !== false);
                                    setNewItemVariants(item.variants || []);
                                    setNewItemAddons(item.addons || []);
                                    setIsAddItemModalOpen(true);
                                  }}
                                  className="text-[#ff7a00] hover:underline font-bold"
                                >
                                  Edit
                                </button>
                                <button
                                  onClick={() => handleDeleteItem(item.id)}
                                  className="text-rose-600 hover:underline font-bold"
                                >
                                  Delete
                                </button>
                              </td>
                            </tr>
                          );
                        });
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Categories Table - Full Width Balanced Layout */}
            {menuSubTab === "categories" && (
              <div className="space-y-5 w-full">
                {/* Category Metric Overview Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full">
                  <div className="bg-white p-5 rounded-3xl border border-stone-200/80 shadow-xs flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider block">
                        Total Categories
                      </span>
                      <div className="text-2xl font-black font-mono text-stone-900 mt-1">
                        {categories.length}
                      </div>
                      <span className="text-xs text-emerald-700 font-bold mt-0.5 block">
                        {categories.filter((c) => c.is_active).length} Active on Guest Menu
                      </span>
                    </div>
                    <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-[#ff7a00] flex items-center justify-center font-bold">
                      <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M4 6h16M4 12h16M4 18h7" />
                      </svg>
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-3xl border border-stone-200/80 shadow-xs flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider block">
                        Dishes in Menu
                      </span>
                      <div className="text-2xl font-black font-mono text-stone-900 mt-1">
                        {menuItems.length}
                      </div>
                      <span className="text-xs text-stone-500 font-medium mt-0.5 block">
                        {categories.length > 0 ? `${(menuItems.length / categories.length).toFixed(1)} avg per section` : "0 items"}
                      </span>
                    </div>
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center font-bold">
                      <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="3" y="8" width="18" height="4" rx="2" />
                        <path d="M6 12v8M18 12v8" />
                      </svg>
                    </div>
                  </div>

                  <div className="bg-gradient-to-br from-[#1c1917] to-[#12100e] text-white p-5 rounded-3xl border border-[#d4af37]/35 shadow-md flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider block">
                        Add New Category
                      </span>
                      <p className="text-xs text-stone-300 mt-1 max-w-[180px]">
                        Organize your dishes into sections like Starters, Mains, Desserts.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsAddCategoryOpen(true)}
                      className="px-4 py-2.5 rounded-2xl bg-[#ff7a00] hover:bg-[#e66e00] text-white text-xs font-black shadow-lg shadow-[#ff7a00]/30 transition shrink-0 active:scale-95"
                    >
                      + Add New
                    </button>
                  </div>
                </div>

                {/* 2-Column Responsive Split on Large screens, 1-col on mobile */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full items-start">
                  {/* Left Column: Full Categories Table */}
                  <div className="lg:col-span-8 bg-white rounded-3xl border border-stone-200/80 shadow-xs overflow-hidden w-full">
                    <div className="p-4 sm:p-5 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#faf9f7]">
                      <div>
                        <h3 className="font-display font-black text-stone-900 text-base">
                          All Culinary Categories
                        </h3>
                        <p className="text-xs text-stone-500">
                          Categories determine the navigation tabs shown on the customer table QR menu.
                        </p>
                      </div>
                      <span className="text-xs font-bold text-stone-600 bg-stone-100 px-3 py-1 rounded-full border border-stone-200 self-start sm:self-auto">
                        {categories.length} Total
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-[#f7f7f7] border-b border-stone-200 text-stone-600 text-xs font-bold uppercase tracking-wider">
                          <tr>
                            <th className="py-3.5 px-5">Order</th>
                            <th className="py-3.5 px-5">Category Name</th>
                            <th className="py-3.5 px-5">Dishes Linked</th>
                            <th className="py-3.5 px-5">Status</th>
                            <th className="py-3.5 px-5 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100 text-stone-800">
                          {categories.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-12 text-center text-stone-500">
                                <div className="max-w-sm mx-auto space-y-2">
                                  <div className="text-sm font-bold text-stone-800">No categories added yet</div>
                                  <p className="text-xs text-stone-500">
                                    Click &quot;+ Add Category&quot; above to organize your dishes into culinary sections.
                                  </p>
                                </div>
                              </td>
                            </tr>
                          ) : (
                            categories.map((cat, idx) => {
                              const dishCount = menuItems.filter((i) => i.category_id === cat.id).length;
                              return (
                                <tr key={cat.id} className="hover:bg-amber-50/30 transition group">
                                  <td className="py-4 px-5">
                                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-xl bg-stone-100 border border-stone-200 text-xs font-mono font-bold text-stone-700">
                                      {cat.display_order ?? idx + 1}
                                    </span>
                                  </td>
                                  <td className="py-4 px-5">
                                    <div className="font-extrabold text-stone-900 text-sm flex items-center gap-2">
                                      <span>{cat.name}</span>
                                      {dishCount === 0 && (
                                        <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                                          Empty (0 Dishes)
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-4 px-5">
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-full bg-stone-100 text-stone-700 border border-stone-200">
                                        {dishCount} item{dishCount === 1 ? "" : "s"}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingItem(null);
                                          setNewItemName("");
                                          setNewItemCategory(cat.id);
                                          setNewItemPrice(250);
                                          setNewItemDesc("");
                                          setNewItemImage("");
                                          setNewItemVeg(true);
                                          setNewItemAvailable(true);
                                          setNewItemVariants([]);
                                          setNewItemAddons([]);
                                          setIsAddItemModalOpen(true);
                                        }}
                                        className="text-[11px] font-bold text-[#ff7a00] hover:underline"
                                      >
                                        + Add Dish
                                      </button>
                                    </div>
                                  </td>
                                  <td className="py-4 px-5">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleCategoryActive(cat)}
                                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer border shadow-2xs ${
                                        cat.is_active
                                          ? "bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100"
                                          : "bg-rose-50 text-rose-900 border-rose-300 hover:bg-rose-100"
                                      }`}
                                      title={cat.is_active ? "Click to DEACTIVATE category on menu" : "Click to ACTIVATE category on menu"}
                                    >
                                      <span className={`w-2 h-2 rounded-full ${cat.is_active ? "bg-emerald-500 animate-pulse" : "bg-rose-500"}`} />
                                      <span>{cat.is_active ? "Active" : "Deactive"}</span>
                                    </button>
                                  </td>
                                  <td className="py-4 px-5 text-right space-x-2">
                                    <button
                                      type="button"
                                      onClick={() => handleOpenEditCategory(cat)}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-bold transition shadow-2xs"
                                    >
                                      <svg className="w-3 h-3 text-stone-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                                      </svg>
                                      <span>Edit</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteCategory(cat.id)}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition"
                                    >
                                      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <polyline points="3 6 5 6 21 6" />
                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                      </svg>
                                      <span>Delete</span>
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Right Column: Culinary Helper & Quick Dish Creator */}
                  <div className="lg:col-span-4 space-y-5">
                    {/* Quick Dish Launcher Card */}
                    <div className="bg-white rounded-3xl border border-stone-200/80 shadow-xs p-6 space-y-4">
                      <div className="flex items-center gap-3 pb-3 border-b border-stone-100">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white font-black text-sm">
                          🍽️
                        </span>
                        <div>
                          <h4 className="font-display font-black text-stone-900 text-sm">
                            Create Dish for Category
                          </h4>
                          <p className="text-[11px] text-stone-500">
                            Quickly populate your menu sections
                          </p>
                        </div>
                      </div>

                      <p className="text-xs text-stone-600 leading-relaxed">
                        Categories without food items appear empty to guests. Add signature dishes with pricing and photos so customers can order directly via QR.
                      </p>

                      <div className="space-y-2 pt-2">
                        {categories.map((c) => {
                          const count = menuItems.filter((i) => i.category_id === c.id).length;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setEditingItem(null);
                                setNewItemName("");
                                setNewItemCategory(c.id);
                                setNewItemPrice(250);
                                setNewItemDesc("");
                                setNewItemImage("");
                                setNewItemVeg(true);
                                setNewItemAvailable(true);
                                setNewItemVariants([]);
                                setNewItemAddons([]);
                                setIsAddItemModalOpen(true);
                              }}
                              className="w-full flex items-center justify-between p-3 rounded-2xl border border-stone-200/80 bg-stone-50 hover:bg-white hover:border-[#ff7a00] hover:shadow-xs transition text-left cursor-pointer group"
                            >
                              <div className="min-w-0">
                                <span className="font-extrabold text-xs text-stone-900 block truncate group-hover:text-[#d97706] transition-colors">
                                  {c.name}
                                </span>
                                <span className="text-[10px] text-stone-500 font-medium">
                                  {count} item{count === 1 ? "" : "s"} currently
                                </span>
                              </div>
                              <span className="text-xs font-black text-[#ff7a00] shrink-0 group-hover:translate-x-0.5 transition-transform">
                                + Add Dish &rarr;
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsAddCategoryOpen(true)}
                        className="w-full py-2.5 rounded-2xl border-2 border-dashed border-stone-300 hover:border-amber-500 text-stone-700 hover:text-amber-700 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span>+ Add Another Category</span>
                      </button>
                    </div>

                    {/* Guest Menu Experience Preview Card */}
                    <div className="rounded-3xl border border-[#d4af37]/35 bg-gradient-to-br from-[#1c1917] to-[#12100e] text-white p-5 shadow-md">
                      <span className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-400 block">
                        Customer Mobile View
                      </span>
                      <h5 className="font-display font-black text-sm text-white mt-1">
                        How Guests Experience Your Menu
                      </h5>
                      <p className="text-xs text-stone-300 mt-1.5 leading-relaxed">
                        When guests scan the table QR, active categories appear as horizontal navigation tabs at the top. Guests can filter by Veg/Non-Veg or search dishes in real time.
                      </p>
                      <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                        <span className="text-stone-400 font-medium">Total Menu Offerings:</span>
                        <strong className="text-amber-300 font-mono font-black">{menuItems.length} Dishes</strong>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================= */}
        {/* EXPENSE DESK */}
        {/* ============================================================= */}
        {activeTab === "expenses" && <ExpensesPanel onToast={showToast} />}

        {/* ============================================================= */}
        {/* TAB 5: BILLING & PAYMENT SETTLEMENT - Full Width */}
        {/* ============================================================= */}
        {activeTab === "billing" && (
          <div className="w-full space-y-5 pt-6">
            <SectionHeader
              eyebrow="Bills & payments"
              title="Billing"
              description="Generate GST bills, record payment (cash, UPI, card) and free the table. A paid bill is locked and the table closes automatically."
              actions={
                <ExportButton
                  disabled={!filteredBillingSessions.length}
                  onClick={() =>
                    downloadCsv(
                      `zcafe-billing-${istDateKey(new Date())}.csv`,
                      ["Session", "Table", "Opened (IST)", "Closed (IST)", "Status", "Orders", "Running total", "Customer", "Phone"],
                      filteredBillingSessions.map((x) => [`TS-${x.session_number}`, x.table_number || "", formatIstDateTime(x.opened_at), x.closed_at ? formatIstDateTime(x.closed_at) : "", x.status, x.orders_count ?? 0, x.running_total ?? 0, x.customer_name || "", x.customer_phone || ""]),
                    )
                  }
                />
              }
            />

            <BillingHealthAlerts onOpenSession={(id) => { const sess = billingSource.find((x) => x.id === id) ?? sessions.find((x) => x.id === id); if (sess) openBillingModal(sess); }} />

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard tone={billingStats.unsettledCount > 0 ? "warn" : "default"} label="Open bills" value={billingStats.unsettledCount} hint={`${inr(billingStats.unsettledAmount)} not yet paid`} />
              <StatCard label="Bill generated" value={billingStats.billGeneratedCount} hint="waiting for payment" />
              <StatCard tone="good" label="Paid" value={billingStats.paidCount} hint="settled & locked" />
              <StatCard label="Closed, no bill" value={billingStats.closedCount} hint="empty / rejected-only" />
            </div>

            <FilterBar
              resultText={`${filteredBillingSessions.length} of ${billingStats.total} table sessions · ${billingRange.preset === "all" ? "latest 200 sessions" : rangeLabel(billingRange)}`}
              canClear={billingFilter !== "all" || billingSearchQuery.trim() !== "" || billingRange.preset !== "all"}
              onClear={() => { setBillingFilter("all"); setBillingSearchQuery(""); setBillingRange({ preset: "all", startDate: "", endDate: "" }); setBillingPage(1); }}
            >
              <DateRangeFilter value={billingRange} onChange={(v) => { setBillingRange(v); setBillingPage(1); }} presets={["all", "today", "yesterday", "week", "30days", "month", "custom"]} />
              <SearchInput value={billingSearchQuery} onChange={(v) => { setBillingSearchQuery(v); setBillingPage(1); }} placeholder="Table, TS-number, customer…" />
              <ChipGroup
                ariaLabel="Bill status"
                value={billingFilter}
                onChange={(v) => { setBillingFilter(v); setBillingPage(1); }}
                options={[
                  { value: "all", label: "All", count: billingStats.total },
                  { value: "unsettled", label: "Open", count: billingStats.unsettledCount, dot: "bg-amber-500" },
                  { value: "active", label: "Dining", count: billingStats.activeCount, dot: "bg-emerald-500" },
                  { value: "bill_generated", label: "Bill generated", count: billingStats.billGeneratedCount, dot: "bg-violet-500" },
                  { value: "paid", label: "Paid", count: billingStats.paidCount, dot: "bg-stone-500" },
                  { value: "closed", label: "Closed, no bill", count: billingStats.closedCount, dot: "bg-stone-300" },
                ]}
              />
            </FilterBar>

            {paginatedBillingSessions.length === 0 ? (
              <div className="bg-white rounded-3xl border border-[#e8e8e8] p-12 text-center">
                <p className="text-sm font-bold text-stone-700">No billing sessions match your filter</p>
                <p className="text-xs text-stone-500 mt-1">Try clearing the search query or switching the status filter.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-5 w-full">
                {paginatedBillingSessions.map((session) => {
                  const isPaid = session.status === "paid" || session.status === "closed" || session.status === "cancelled";
                  const statusText = session.status === "paid" ? "paid" : session.status === "closed" || session.status === "cancelled" ? "closed · no bill" : session.status.replace("_", " ");
                  return (
                    <div
                      key={session.id}
                      className="bg-white rounded-3xl border border-[#e8e8e8] p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex justify-between items-center mb-2.5">
                          <span className="font-display font-black text-stone-900 text-xl">
                            {session.table_number}
                          </span>
                          <span
                            className={`text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase ${isPaid
                                ? "bg-stone-100 text-stone-600"
                                : session.status === "bill_generated"
                                  ? "bg-purple-100 text-purple-900 border border-purple-200"
                                  : "bg-emerald-100 text-emerald-900 border border-emerald-200"
                              }`}
                          >
                            {statusText}
                          </span>
                        </div>

                        <div className="text-xs font-mono text-stone-500 mb-3">
                          TS-{session.session_number} • {formatIstDateTime(session.opened_at)}
                          {session.customer_name && <div className="font-sans font-semibold text-stone-700">{session.customer_name}</div>}
                        </div>

                        <div className="p-3.5 bg-[#f7f7f7] rounded-2xl space-y-1.5 text-xs">
                          <div className="flex justify-between text-stone-600">
                            <span>Billable Orders:</span>
                            <span className="font-bold text-stone-800">{session.orders_count ?? 0}</span>
                          </div>
                          <div className="flex justify-between text-stone-900 font-extrabold pt-1.5 border-t border-stone-200">
                            <span>Running Total:</span>
                            <span className="text-[#ff7a00] font-black text-sm">
                              ₹{(session.running_total || 0).toFixed(0)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-4 mt-3 border-t border-stone-100">
                        <button
                          onClick={() => openBillingModal(session)}
                          className={`w-full py-3 rounded-2xl font-bold text-xs transition shadow flex items-center justify-center gap-1.5 ${isPaid
                              ? "bg-[#f1f1f1] text-[#555555] hover:bg-[#e9e9e9]"
                              : "bg-[#1c1c1c] hover:bg-[#ff7a00] text-white"
                            }`}
                        >
                          <span>{session.status === "paid" ? "View paid bill (locked)" : isPaid ? "View session" : "Generate Bill & Settle"}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination Controls */}
            {billingTotalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 rounded-2xl border border-[#e8e8e8] shadow-sm">
                <span className="text-xs text-stone-500 font-medium">
                  Page {safeBillingPage} of {billingTotalPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setBillingPage((p) => Math.max(1, p - 1))}
                    disabled={safeBillingPage <= 1}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold border border-stone-200 text-stone-700 hover:bg-stone-50 disabled:opacity-40 disabled:pointer-events-none transition"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setBillingPage((p) => Math.min(billingTotalPages, p + 1))}
                    disabled={safeBillingPage >= billingTotalPages}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold border border-stone-200 text-stone-700 hover:bg-stone-50 disabled:opacity-40 disabled:pointer-events-none transition"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================= */}
        {/* TAB 6: REPORTS & ANALYTICS - Full Width */}
        {/* ============================================================= */}
        {activeTab === "reports" && <ReportsPanel tablesCount={tables.length} />}

        {activeTab === "prebookings" && <PrebookingsPanel />}

        {/* ============================================================= */}
        {/* TAB 7: CUSTOMER LOYALTY */}
        {activeTab === "customers" && (
          <div className="space-y-5 pt-6">
            <SectionHeader
              eyebrow="Phone-only loyalty"
              title="Customers"
              description="A visit is counted once, after a bill with the customer's phone number is paid."
              actions={
                <ExportButton
                  disabled={!filteredCustomers.length}
                  onClick={() => downloadCsv(`zcafe-customers-${istDateKey(new Date())}.csv`, ["Name", "Phone", "Visits", "Total spent", "Avg per visit", "Last visit (IST)", "First seen (IST)"], filteredCustomers.map((c) => [c.name || "", c.phone, c.total_visits, c.total_spent, c.total_visits ? Math.round(c.total_spent / c.total_visits) : 0, c.last_visit_at ? formatIstDateTime(c.last_visit_at) : "", formatIstDateTime(c.created_at)]))}
                />
              }
            />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard label="Customers" value={filteredCustomers.length.toLocaleString("en-IN")} hint={`of ${customers.length} known`} />
              <StatCard label="Visits" value={filteredCustomers.reduce((sum, c) => sum + c.total_visits, 0).toLocaleString("en-IN")} hint="paid visits" />
              <StatCard tone="dark" label="Spent" value={inr(filteredCustomers.reduce((sum, c) => sum + c.total_spent, 0))} hint="by these customers" />
              <StatCard label="Repeat customers" value={`${filteredCustomers.length ? Math.round((filteredCustomers.filter((c) => c.total_visits >= 2).length / filteredCustomers.length) * 100) : 0}%`} hint="2 or more visits" />
            </div>
            <FilterBar
              resultText={`${filteredCustomers.length} of ${customers.length} customers${customerRange.preset !== "all" ? ` · last visit in ${rangeLabel(customerRange)}` : ""}`}
              canClear={customerSearch.trim() !== "" || customerSegment !== "all" || customerRange.preset !== "all" || customerSort !== "recent"}
              onClear={() => { setCustomerSearch(""); setCustomerSegment("all"); setCustomerRange({ preset: "all", startDate: "", endDate: "" }); setCustomerSort("recent"); }}
            >
              <DateRangeFilter value={customerRange} onChange={setCustomerRange} presets={["all", "today", "week", "30days", "month", "last_month", "custom"]} />
              <div className="flex w-full flex-wrap items-center gap-2.5">
                <SearchInput value={customerSearch} onChange={setCustomerSearch} placeholder="Name or phone…" />
                <SelectFilter label="Sort" value={customerSort} onChange={setCustomerSort} options={[{ value: "recent", label: "Last visit (newest)" }, { value: "spent", label: "Highest spend" }, { value: "visits", label: "Most visits" }, { value: "name", label: "Name A–Z" }]} />
                <ChipGroup ariaLabel="Customer type" value={customerSegment} onChange={setCustomerSegment} options={[{ value: "all", label: "All" }, { value: "new", label: "1 visit" }, { value: "repeat", label: "2–4 visits" }, { value: "loyal", label: "5+ visits (loyal)" }, { value: "none", label: "No paid visit yet" }]} />
              </div>
            </FilterBar>
            <div className="adm-card overflow-hidden">
              {filteredCustomers.length === 0 ? (
                <EmptyState title="No customers match" text="Phone numbers appear here after a paid bill. Try clearing the filters." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="adm-table">
                    <thead>
                      <tr><th>Customer</th><th className="num">Visits</th><th className="num">Spent</th><th className="num">Avg / visit</th><th>Last visit</th><th /></tr>
                    </thead>
                    <tbody>
                      {customersPaged.rows.map((customer) => (
                        <tr key={customer.id}>
                          <td>
                            <div className="font-black text-stone-900">{customer.name || "Guest customer"}</div>
                            <div className="font-mono text-xs text-stone-500">{customer.phone}</div>
                          </td>
                          <td className="num">
                            <span className="font-black text-[#ff7a00]">{customer.total_visits}</span>
                            {customer.total_visits >= 5 && <span className="ml-1.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-black text-amber-900">LOYAL</span>}
                          </td>
                          <td className="num font-bold">{inr(customer.total_spent)}</td>
                          <td className="num text-stone-600">{inr(customer.total_visits ? customer.total_spent / customer.total_visits : 0)}</td>
                          <td className="text-xs text-stone-600">{customer.last_visit_at ? formatIstDateTime(customer.last_visit_at) : "No visit yet"}</td>
                          <td className="text-right"><button onClick={() => handleCustomerName(customer)} className="adm-btn-light">Edit name</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <Pagination page={customersPaged.page} pageCount={customersPaged.pageCount} onPage={customersPaged.setPage} total={filteredCustomers.length} pageSize={25} />
          </div>
        )}

        {/* ============================================================= */}
        {/* TAB 8: COUPONS & REWARDS (ENTERPRISE HIGH-CONTROL ENGINE)     */}
        {/* ============================================================= */}
        {activeTab === "coupons" && (
          <div className="space-y-6 pt-6">
            {/* Header & Description */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[.2em] text-[#ff7a00]">
                  Guest Retention &amp; Promo Engine
                </p>
                <h2 className="mt-1 text-2xl font-display font-black text-stone-900">
                  Coupons, Vouchers &amp; Rewards
                </h2>
                <p className="mt-1 text-sm text-stone-500">
                  Create custom promo codes, targeted VIP discounts, minimum bill rules, and redemption caps.
                </p>
              </div>

              {/* Quick Template Presets */}
              <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-auto">
                <span className="text-[10px] font-black text-stone-400 uppercase tracking-wider mr-1">Presets:</span>
                <button
                  type="button"
                  onClick={() => setCouponForm({
                    code: "WELCOME10",
                    title: "First Dining Experience Reward",
                    discount_type: "percentage",
                    discount_value: "10",
                    minimum_order_value: "299",
                    max_discount_amount: "100",
                    max_uses: "100",
                    customer_phone: "",
                    expires_at: "",
                  })}
                  className="px-2.5 py-1 rounded-xl bg-stone-100 hover:bg-[#ff7a00]/10 hover:text-[#ff7a00] text-stone-700 text-xs font-bold transition border border-stone-200"
                >
                  10% Welcome
                </button>
                <button
                  type="button"
                  onClick={() => setCouponForm({
                    code: "WEEKEND100",
                    title: "Weekend Dine-In Feast",
                    discount_type: "fixed",
                    discount_value: "100",
                    minimum_order_value: "599",
                    max_discount_amount: "",
                    max_uses: "50",
                    customer_phone: "",
                    expires_at: "",
                  })}
                  className="px-2.5 py-1 rounded-xl bg-stone-100 hover:bg-[#ff7a00]/10 hover:text-[#ff7a00] text-stone-700 text-xs font-bold transition border border-stone-200"
                >
                  Flat ₹100
                </button>
                <button
                  type="button"
                  onClick={() => setCouponForm({
                    code: "VIP250",
                    title: "Exclusive Patron Special",
                    discount_type: "fixed",
                    discount_value: "250",
                    minimum_order_value: "999",
                    max_discount_amount: "",
                    max_uses: "20",
                    customer_phone: "",
                    expires_at: "",
                  })}
                  className="px-2.5 py-1 rounded-xl bg-stone-100 hover:bg-[#ff7a00]/10 hover:text-[#ff7a00] text-stone-700 text-xs font-bold transition border border-stone-200"
                >
                  VIP ₹250
                </button>
              </div>
            </div>

            {/* KPI Metric Summary Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-xs">
                <span className="text-xs font-bold text-stone-500 uppercase tracking-wider block">Total Campaigns</span>
                <strong className="mt-1 block text-3xl font-black text-stone-900">{coupons.length}</strong>
                <span className="text-[11px] text-stone-400 mt-0.5 block">Configured promotional offers</span>
              </div>
              <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-xs">
                <span className="text-xs font-bold text-stone-500 uppercase tracking-wider block">Active &amp; Live</span>
                <strong className="mt-1 block text-3xl font-black text-emerald-600">
                  {couponStatusCounts.active}
                </strong>
                <span className="text-[11px] text-emerald-700 mt-0.5 block">Currently redeemable by guests</span>
              </div>
              <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-xs">
                <span className="text-xs font-bold text-stone-500 uppercase tracking-wider block">Total Redemptions</span>
                <strong className="mt-1 block text-3xl font-black text-[#ff7a00]">
                  {coupons.reduce((sum, c) => sum + (c.used_count || 0), 0)}
                </strong>
                <span className="text-[11px] text-stone-400 mt-0.5 block">Orders used with promo vouchers</span>
              </div>
              <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-xs">
                <span className="text-xs font-bold text-stone-500 uppercase tracking-wider block">VIP Targeted</span>
                <strong className="mt-1 block text-3xl font-black text-blue-600">
                  {coupons.filter((c) => !!c.customer_phone).length}
                </strong>
                <span className="text-[11px] text-stone-400 mt-0.5 block">Exclusive private phone rewards</span>
              </div>
            </div>

            {/* Comprehensive High-Control Coupon Creation Form */}
            <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between pb-4 border-b border-stone-100 mb-5">
                <div>
                  <h3 className="text-base font-black text-stone-900">Create New Promo Campaign</h3>
                  <p className="text-xs text-stone-500 mt-0.5">Customize promo codes, discount mechanics, bill restrictions, and duration.</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const rnd = "PROMO" + Math.floor(1000 + Math.random() * 9000);
                    setCouponForm({ ...couponForm, code: rnd });
                  }}
                  className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold transition flex items-center gap-1.5"
                >
                  <svg className="w-3.5 h-3.5 text-stone-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
                  </svg>
                  <span>Auto-Gen Code</span>
                </button>
              </div>

              <form onSubmit={handleCreateCoupon} className="space-y-4">
                {/* Row 1: Code, Title, Type, Value */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-black text-stone-800 uppercase tracking-wider">
                      Promo Code <span className="text-rose-500">*</span>
                    </label>
                    <input
                      required
                      value={couponForm.code}
                      onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "") })}
                      placeholder="e.g. WEEKEND20"
                      className="mt-1.5 w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm font-mono font-black uppercase text-stone-900 outline-none focus:border-[#ff7a00] focus:bg-white"
                    />
                    <span className="text-[10px] text-stone-400 mt-1 block">Letters &amp; numbers without spaces</span>
                  </div>

                  <div>
                    <label className="block text-xs font-black text-stone-800 uppercase tracking-wider">
                      Campaign Title <span className="text-rose-500">*</span>
                    </label>
                    <input
                      required
                      value={couponForm.title}
                      onChange={(e) => setCouponForm({ ...couponForm, title: e.target.value })}
                      placeholder="e.g. Weekend Feast 20% Off"
                      className="mt-1.5 w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm font-bold text-stone-900 outline-none focus:border-[#ff7a00] focus:bg-white"
                    />
                    <span className="text-[10px] text-stone-400 mt-1 block">Displayed on customer invoice</span>
                  </div>

                  <div>
                    <label className="block text-xs font-black text-stone-800 uppercase tracking-wider">
                      Discount Type <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={couponForm.discount_type}
                      onChange={(e) => setCouponForm({ ...couponForm, discount_type: e.target.value as "percentage" | "fixed" })}
                      className="mt-1.5 w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm font-bold text-stone-900 outline-none focus:border-[#ff7a00] focus:bg-white"
                    >
                      <option value="percentage">Percentage Off (%)</option>
                      <option value="fixed">Flat Amount Off (₹)</option>
                    </select>
                    <span className="text-[10px] text-stone-400 mt-1 block">Calculated at checkout</span>
                  </div>

                  <div>
                    <label className="block text-xs font-black text-stone-800 uppercase tracking-wider">
                      Discount Value <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        required
                        type="number"
                        min="1"
                        max={couponForm.discount_type === "percentage" ? "100" : "10000"}
                        value={couponForm.discount_value}
                        onChange={(e) => setCouponForm({ ...couponForm, discount_value: e.target.value })}
                        className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 pr-8 text-sm font-black text-stone-900 outline-none focus:border-[#ff7a00] focus:bg-white"
                      />
                      <span className="absolute right-3 top-2.5 text-xs font-black text-stone-400">
                        {couponForm.discount_type === "percentage" ? "%" : "₹"}
                      </span>
                    </div>
                    <span className="text-[10px] text-stone-400 mt-1 block">
                      {couponForm.discount_type === "percentage" ? "e.g. 15 for 15% discount" : "e.g. 100 for ₹100 flat"}
                    </span>
                  </div>
                </div>

                {/* Row 2: Min Bill, Max Cap, Max Uses, Expiry, Phone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-2">
                  <div>
                    <label className="block text-xs font-black text-stone-800 uppercase tracking-wider">
                      Min Order Bill (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={couponForm.minimum_order_value}
                      onChange={(e) => setCouponForm({ ...couponForm, minimum_order_value: e.target.value })}
                      placeholder="e.g. 499 (0 = any)"
                      className="mt-1.5 w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm font-bold text-stone-900 outline-none focus:border-[#ff7a00] focus:bg-white"
                    />
                    <span className="text-[10px] text-stone-400 mt-1 block">Min subtotal to unlock coupon</span>
                  </div>

                  <div>
                    <label className="block text-xs font-black text-stone-800 uppercase tracking-wider">
                      Max Discount Cap (₹)
                    </label>
                    <input
                      type="number"
                      min="1"
                      disabled={couponForm.discount_type === "fixed"}
                      value={couponForm.max_discount_amount}
                      onChange={(e) => setCouponForm({ ...couponForm, max_discount_amount: e.target.value })}
                      placeholder={couponForm.discount_type === "fixed" ? "N/A (Fixed)" : "e.g. 150"}
                      className={`mt-1.5 w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm font-bold text-stone-900 outline-none focus:border-[#ff7a00] focus:bg-white ${couponForm.discount_type === "fixed" ? "opacity-50 cursor-not-allowed" : ""}`}
                    />
                    <span className="text-[10px] text-stone-400 mt-1 block">Max savings ceiling for % offers</span>
                  </div>

                  <div>
                    <label className="block text-xs font-black text-stone-800 uppercase tracking-wider">
                      Max Redemptions
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={couponForm.max_uses}
                      onChange={(e) => setCouponForm({ ...couponForm, max_uses: e.target.value })}
                      placeholder="Unlimited (Leave blank)"
                      className="mt-1.5 w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm font-bold text-stone-900 outline-none focus:border-[#ff7a00] focus:bg-white"
                    />
                    <span className="text-[10px] text-stone-400 mt-1 block">Total times code can be used</span>
                  </div>

                  <div>
                    <label className="block text-xs font-black text-stone-800 uppercase tracking-wider">
                      Expiry Date
                    </label>
                    <input
                      type="date"
                      value={couponForm.expires_at}
                      onChange={(e) => setCouponForm({ ...couponForm, expires_at: e.target.value })}
                      className="mt-1.5 w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm font-bold text-stone-900 outline-none focus:border-[#ff7a00] focus:bg-white"
                    />
                    <span className="text-[10px] text-stone-400 mt-1 block">Optional campaign deadline</span>
                  </div>

                  <div>
                    <label className="block text-xs font-black text-stone-800 uppercase tracking-wider">
                      Target VIP Phone
                    </label>
                    <input
                      value={couponForm.customer_phone}
                      onChange={(e) => setCouponForm({ ...couponForm, customer_phone: e.target.value })}
                      placeholder="Leave blank for all"
                      className="mt-1.5 w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm font-mono text-stone-900 outline-none focus:border-[#ff7a00] focus:bg-white"
                    />
                    <span className="text-[10px] text-stone-400 mt-1 block">Restricts code to 1 customer</span>
                  </div>
                </div>

                {/* Submit & Reset Bar */}
                <div className="pt-3 border-t border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-stone-500 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span>Coupons apply automatically during bill checkout or table payment.</span>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setCouponForm({
                        code: "",
                        title: "",
                        discount_type: "percentage",
                        discount_value: "10",
                        minimum_order_value: "",
                        max_discount_amount: "",
                        max_uses: "",
                        customer_phone: "",
                        expires_at: "",
                      })}
                      className="px-4 py-2.5 rounded-xl border border-stone-300 hover:bg-stone-100 text-stone-700 text-xs font-bold transition"
                    >
                      Clear
                    </button>
                    <button
                      type="submit"
                      className="rounded-xl bg-[#ff7a00] px-6 py-2.5 text-sm font-black text-white shadow-lg shadow-[#ff7a00]/25 hover:bg-[#e96f00] transition flex items-center gap-2 cursor-pointer"
                    >
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                      </svg>
                      <span>Create Campaign</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>

            {/* Search & Filter Bar */}
            <FilterBar
              resultText={`${couponFiltered.length} of ${coupons.length} coupons`}
              canClear={couponSearch.trim() !== "" || couponStatusFilter !== "all" || couponTypeFilter !== "all"}
              onClear={() => { setCouponSearch(""); setCouponStatusFilter("all"); setCouponTypeFilter("all"); }}
            >
              <SearchInput value={couponSearch} onChange={setCouponSearch} placeholder="Code, title or phone…" />
              <SelectFilter label="Type" value={couponTypeFilter} onChange={setCouponTypeFilter} options={[{ value: "all", label: "All types" }, { value: "percentage", label: "% off" }, { value: "fixed", label: "₹ flat off" }, { value: "personal", label: "Personal (one customer)" }, { value: "public", label: "Public" }]} />
              <ChipGroup
                ariaLabel="Coupon status"
                value={couponStatusFilter}
                onChange={setCouponStatusFilter}
                options={[
                  { value: "all", label: "All", count: coupons.length },
                  { value: "active", label: "Live", count: couponStatusCounts.active, dot: "bg-emerald-500" },
                  { value: "disabled", label: "Paused", count: couponStatusCounts.disabled, dot: "bg-stone-500" },
                  { value: "expired", label: "Expired", count: couponStatusCounts.expired, dot: "bg-rose-500" },
                  { value: "used", label: "Used up", count: couponStatusCounts.used, dot: "bg-amber-500" },
                ]}
              />
            </FilterBar>

            {/* Vouchers & Coupons Perforated Card Grid */}
            {(() => {
              const filteredCoupons = couponFiltered;

              if (filteredCoupons.length === 0) {
                return (
                  <div className="rounded-3xl border-2 border-dashed border-stone-300 bg-white p-12 text-center text-sm text-stone-500">
                    <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-3">
                      <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                        <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                        <line x1="7" y1="7" x2="7.01" y2="7" />
                      </svg>
                    </div>
                    <strong className="block text-base font-black text-stone-800">No promo campaigns found</strong>
                    <p className="mt-1 text-xs text-stone-400">
                      {couponSearch || couponStatusFilter !== "all"
                        ? "Try adjusting your search query or filter"
                        : "Use the creation form above to launch your first promotional discount voucher."}
                    </p>
                  </div>
                );
              }

              return (
                <div className="grid gap-4 md:grid-cols-2">
                  {filteredCoupons.map((coupon) => {
                    const isPercentage = coupon.discount_type === "percentage";
                    const isPaused = coupon.status === "disabled";
                    const hasLimit = typeof coupon.max_uses === "number" && coupon.max_uses > 0;
                    const progressPct = hasLimit ? Math.min(100, Math.round(((coupon.used_count || 0) / coupon.max_uses!) * 100)) : 0;
                    const isCopied = copiedCouponCode === coupon.code;

                    return (
                      <div
                        key={coupon.id}
                        className={`relative overflow-hidden rounded-3xl border-2 transition-all p-5 shadow-sm flex flex-col justify-between gap-4 ${
                          isPaused
                            ? "bg-stone-50/70 border-stone-200 opacity-75"
                            : "bg-white border-[#e8ded3] hover:border-[#ff7a00]/50 hover:shadow-md"
                        }`}
                      >
                        {/* Decorative Voucher Ticket Notches */}
                        <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#f8f7f5] border-r-2 border-stone-200 pointer-events-none" />
                        <div className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#f8f7f5] border-l-2 border-stone-200 pointer-events-none" />

                        {/* Top Header: Code, Copy Button, Status Badge */}
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-sm font-black px-3 py-1 rounded-xl bg-amber-100 text-amber-950 border border-amber-300 shadow-2xs tracking-wider">
                                {coupon.code}
                              </span>
                              <button
                                type="button"
                                onClick={() => copyCouponCode(coupon.code)}
                                className={`text-[11px] font-bold px-2 py-1 rounded-lg border transition cursor-pointer flex items-center gap-1 ${
                                  isCopied
                                    ? "bg-emerald-600 text-white border-emerald-600"
                                    : "bg-stone-100 hover:bg-stone-200 text-stone-700 border-stone-200"
                                }`}
                                title="Copy promo code"
                              >
                                {isCopied ? (
                                  <>
                                    <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
                                      <polyline points="20 6 9 17 4 12" />
                                    </svg>
                                    <span>Copied!</span>
                                  </>
                                ) : (
                                  <>
                                    <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                                    </svg>
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                            </div>

                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                              isPaused
                                ? "bg-stone-100 border-stone-300 text-stone-500"
                                : "bg-emerald-50 border-emerald-300 text-emerald-800"
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${isPaused ? "bg-stone-400" : "bg-emerald-500 animate-pulse"}`} />
                              <span>{isPaused ? "Paused" : "Active"}</span>
                            </span>
                          </div>

                          {/* Discount Value Display & Title */}
                          <div className="mt-3 flex items-baseline justify-between gap-2">
                            <h4 className="font-black text-base text-stone-900 leading-snug">
                              {coupon.title}
                            </h4>
                            <span className="font-display font-black text-xl text-[#ff7a00] shrink-0">
                              {isPercentage ? `${coupon.discount_value}% OFF` : `₹${coupon.discount_value} OFF`}
                            </span>
                          </div>

                          {/* Specifications Breakdown Chips */}
                          <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                            {coupon.minimum_order_value > 0 ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 border border-stone-200 text-stone-700 font-bold">
                                <span>Min Bill:</span>
                                <strong className="text-stone-900 font-black">₹{coupon.minimum_order_value}</strong>
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-lg bg-stone-100 border border-stone-200 text-stone-500 font-bold">
                                No Min Bill
                              </span>
                            )}

                            {isPercentage && coupon.max_discount_amount && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 border border-stone-200 text-stone-700 font-bold">
                                <span>Max Cap:</span>
                                <strong className="text-stone-900 font-black">₹{coupon.max_discount_amount}</strong>
                              </span>
                            )}

                            {coupon.expires_at && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-bold">
                                <span>Expires:</span>
                                <strong className="font-black">{new Date(coupon.expires_at).toLocaleDateString()}</strong>
                              </span>
                            )}

                            {coupon.customer_phone ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 font-bold">
                                <span>VIP Phone:</span>
                                <strong className="font-mono">{coupon.customer_phone}</strong>
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-lg bg-stone-100 border border-stone-200 text-stone-600 font-bold">
                                Everyone (Public)
                              </span>
                            )}
                          </div>

                          {/* Redemption Tracker Progress Bar */}
                          <div className="mt-3.5 pt-3 border-t border-dashed border-stone-200">
                            <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                              <span className="text-stone-500">Usage Analytics:</span>
                              <span className="font-mono text-stone-800">
                                <strong className="text-stone-950 font-black">{coupon.used_count || 0}</strong>
                                {hasLimit ? ` / ${coupon.max_uses} redemptions` : " used (Unlimited)"}
                              </span>
                            </div>
                            {hasLimit && (
                              <div className="w-full h-1.5 rounded-full bg-stone-100 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    progressPct >= 90 ? "bg-rose-500" : progressPct >= 50 ? "bg-amber-500" : "bg-[#ff7a00]"
                                  }`}
                                  style={{ width: `${progressPct}%` }}
                                />
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Action Buttons: Pause/Resume + Delete */}
                        <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => handleDeleteCoupon(coupon.id)}
                            className="px-3 py-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 hover:border-rose-300 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                            title="Delete campaign"
                          >
                            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </svg>
                            <span>Delete</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleCouponStatus(coupon)}
                            disabled={coupon.status === "used"}
                            className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer border shadow-2xs ${
                              isPaused
                                ? "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600"
                                : "bg-stone-100 hover:bg-stone-200 text-stone-800 border-stone-300"
                            }`}
                          >
                            {isPaused ? "Resume Coupon" : "Pause Coupon"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        )}

        {/* ============================================================= */}
        {/* TAB 8.5: REVIEWS & FEEDBACK (Feature 2) */}
        {/* ============================================================= */}
        {activeTab === "reviews" && (() => {
          const q = reviewSearch.trim().toLowerCase();
          const bounds = rangeBounds(reviewRange);
          const shown = reviews
            .filter((r) => (reviewRating === "all" ? true : reviewRating === "low" ? r.rating <= 3 : r.rating === Number(reviewRating)))
            .filter((r) => reviewTable === "all" || r.table_number === reviewTable)
            .filter((r) => !reviewOnlyComments || Boolean(r.comment?.trim()))
            .filter((r) => !bounds.start || isInRange(r.created_at, bounds))
            .filter((r) => !q || [r.comment, r.customer_name, r.table_number, ...(r.tags || [])].filter(Boolean).join(" ").toLowerCase().includes(q))
            .sort((a, b) => (reviewSort === "lowest" ? a.rating - b.rating || b.created_at.localeCompare(a.created_at) : reviewSort === "highest" ? b.rating - a.rating || b.created_at.localeCompare(a.created_at) : b.created_at.localeCompare(a.created_at)));
          const avg = shown.length ? shown.reduce((sum, r) => sum + r.rating, 0) / shown.length : 0;
          const dist = [5, 4, 3, 2, 1].map((star) => ({ star, count: shown.filter((r) => r.rating === star).length }));
          const tagCounts = Object.entries(shown.reduce<Record<string, number>>((acc, r) => { (r.tags || []).forEach((t) => { acc[t] = (acc[t] || 0) + 1; }); return acc; }, {})).sort((x, y) => y[1] - x[1]);
          const tableOptions = [...new Set(reviews.map((r) => r.table_number).filter(Boolean))].sort((x, y) => x.localeCompare(y, undefined, { numeric: true }));
          const pageCount = Math.max(1, Math.ceil(shown.length / 20));
          const page = Math.min(reviewPage, pageCount);
          return (
            <div className="w-full space-y-5 pt-6">
              <SectionHeader
                eyebrow="Guest feedback"
                title="Reviews & ratings"
                description="Ratings guests leave from their table QR menu after the meal."
                actions={<ExportButton disabled={!shown.length} onClick={() => downloadCsv(`zcafe-reviews-${istDateKey(new Date())}.csv`, ["Date (IST)", "Table", "Guest", "Rating", "Tags", "Comment"], shown.map((r) => [formatIstDateTime(r.created_at), r.table_number, r.customer_name || "", r.rating, (r.tags || []).join("; "), r.comment || ""]))} />}
              />
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard tone="dark" label="Average rating" value={shown.length ? `${avg.toFixed(1)} ★` : "–"} hint={`${shown.length} reviews in view`} />
                <StatCard tone={dist.slice(2).reduce((s2, d) => s2 + d.count, 0) > 0 ? "danger" : "default"} label="Low ratings (1–3★)" value={dist.slice(2).reduce((s2, d) => s2 + d.count, 0)} hint="need follow-up" />
                <StatCard label="With a comment" value={shown.filter((r) => r.comment?.trim()).length} hint="written feedback" />
                <StatCard label="All-time average" value={reviewStats?.total_reviews ? `${reviewStats.average_rating.toFixed(1)} ★` : "–"} hint={`${reviewStats?.total_reviews ?? 0} reviews total`} />
              </div>
              <FilterBar
                resultText={`${shown.length} of ${reviews.length} latest reviews`}
                canClear={reviewRating !== "all" || reviewTable !== "all" || reviewOnlyComments || reviewSearch !== "" || reviewRange.preset !== "all" || reviewSort !== "newest"}
                onClear={() => { setReviewRating("all"); setReviewTable("all"); setReviewOnlyComments(false); setReviewSearch(""); setReviewRange({ preset: "all", startDate: "", endDate: "" }); setReviewSort("newest"); setReviewPage(1); }}
              >
                <DateRangeFilter value={reviewRange} onChange={(v) => { setReviewRange(v); setReviewPage(1); }} presets={["all", "today", "week", "30days", "month", "custom"]} />
                <div className="flex w-full flex-wrap items-center gap-2.5">
                  <SearchInput value={reviewSearch} onChange={(v) => { setReviewSearch(v); setReviewPage(1); }} placeholder="Search comment, guest, tag…" />
                  <SelectFilter label="Table" value={reviewTable} onChange={(v) => { setReviewTable(v); setReviewPage(1); }} options={[{ value: "all", label: "All tables" }, ...tableOptions.map((t) => ({ value: t, label: t }))]} />
                  <SelectFilter label="Sort" value={reviewSort} onChange={setReviewSort} options={[{ value: "newest", label: "Newest" }, { value: "lowest", label: "Lowest rating" }, { value: "highest", label: "Highest rating" }]} />
                  <label className="flex items-center gap-2 text-xs font-bold text-stone-600"><input type="checkbox" checked={reviewOnlyComments} onChange={(e) => { setReviewOnlyComments(e.target.checked); setReviewPage(1); }} className="h-4 w-4 accent-[#ff7a00]" />Only with comment</label>
                </div>
                <ChipGroup ariaLabel="Rating" value={reviewRating} onChange={(v) => { setReviewRating(v); setReviewPage(1); }} options={[{ value: "all", label: "All ratings" }, { value: "5", label: "5★" }, { value: "4", label: "4★" }, { value: "3", label: "3★" }, { value: "2", label: "2★" }, { value: "1", label: "1★" }, { value: "low", label: "Low (1–3★)", dot: "bg-rose-500" }]} />
              </FilterBar>
              <div className="grid gap-5 lg:grid-cols-3">
                <section className="adm-card p-5">
                  <h3 className="font-display text-base font-black text-stone-900">Rating split</h3>
                  <div className="mt-3 space-y-2 text-xs">
                    {dist.map((d) => (
                      <div key={d.star} className="flex items-center gap-2">
                        <span className="w-6 font-bold text-stone-600">{d.star}★</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full bg-amber-400" style={{ width: `${shown.length ? (d.count / shown.length) * 100 : 0}%` }} /></div>
                        <span className="w-8 text-right font-mono text-[11px] text-stone-500">{d.count}</span>
                      </div>
                    ))}
                  </div>
                  <h3 className="mt-6 font-display text-base font-black text-stone-900">What guests mention</h3>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {tagCounts.length === 0 ? <p className="text-xs text-stone-400">No tags in this view.</p> : tagCounts.map(([tag, count]) => (
                      <span key={tag} className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-[#fff8f0] px-2.5 py-1 text-xs font-bold text-amber-900">{tag}<span className="rounded-full bg-amber-200/80 px-1.5 text-[10px] font-black">{count}</span></span>
                    ))}
                  </div>
                </section>
                <section className="adm-card p-5 lg:col-span-2">
                  {shown.length === 0 ? (
                    <EmptyState title="No reviews match these filters" />
                  ) : (
                    <ul className="divide-y divide-stone-100">
                      {shown.slice((page - 1) * 20, page * 20).map((rev) => (
                        <li key={rev.id} className="py-4 first:pt-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span className="rounded-xl bg-stone-900 px-2.5 py-1 font-display text-xs font-black text-white">{rev.table_number || "Table"}</span>
                              <span className="text-sm font-bold text-stone-900">{rev.customer_name || "Guest"}</span>
                              {rev.customer_phone && <span className="font-mono text-xs text-stone-400">{rev.customer_phone}</span>}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`font-mono text-sm ${rev.rating <= 3 ? "text-rose-500" : "text-amber-500"}`}>{"★".repeat(rev.rating)}<span className="text-stone-300">{"★".repeat(Math.max(0, 5 - rev.rating))}</span></span>
                              <span className="text-[11px] text-stone-400">{formatIstDateTime(rev.created_at)}</span>
                            </div>
                          </div>
                          {rev.tags?.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{rev.tags.map((tag, i) => <span key={i} className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">{tag}</span>)}</div>}
                          {rev.comment && <p className="mt-2 rounded-2xl border border-stone-200/60 bg-stone-50 p-3 text-xs italic leading-relaxed text-stone-700">&ldquo;{rev.comment}&rdquo;</p>}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-3"><Pagination page={page} pageCount={pageCount} onPage={setReviewPage} total={shown.length} pageSize={20} /></div>
                </section>
              </div>
            </div>
          );
        })()}

        {/* ============================================================= */}
        {/* TAB 9: RESTAURANT SETTINGS - Full Width Form */}
        {/* ============================================================= */}
        {activeTab === "settings" && (
          <div className="space-y-6 pt-6 w-full">
            <div>
              <h2 className="text-xl font-display font-black text-stone-900">
                Restaurant Profile &amp; Billing Settings
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Configure your restaurant branding, tax percentage, GSTIN, and receipt footer message.
              </p>
            </div>

            <form
              onSubmit={handleSaveSettings}
              className="bg-white rounded-3xl p-6 sm:p-8 border border-[#e8e8e8] shadow-sm space-y-5 text-xs w-full"
            >
              {/* Hotel / Restaurant Operational Timings & Order Control */}
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 pb-3">
                  <div>
                    <h3 className="font-bold text-sm text-emerald-950 flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                      Hotel / Restaurant Timings &amp; QR Ordering Access
                    </h3>
                    <p className="text-[11px] text-emerald-800/80 mt-0.5">
                      Configure operational hours. After these hours or when paused, customers scanning QR codes will be blocked from ordering.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 cursor-pointer bg-white px-3 py-1.5 rounded-xl border border-emerald-200 shadow-sm">
                    <input
                      type="checkbox"
                      checked={settingsForm.is_ordering_enabled !== false}
                      onChange={(e) => setSettingsForm({ ...settingsForm, is_ordering_enabled: e.target.checked })}
                      className="rounded text-[#ff7a00] focus:ring-[#ff7a00] h-4 w-4"
                    />
                    <span className="text-xs font-bold text-stone-800">
                      {settingsForm.is_ordering_enabled !== false ? "Live Ordering Active" : "Ordering Paused"}
                    </span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                  <div>
                    <label className="font-bold text-stone-700 block mb-1">
                      Daily Opening Time (24h)
                    </label>
                    <input
                      type="time"
                      value={settingsForm.opening_time || "11:00"}
                      onChange={(e) => setSettingsForm({ ...settingsForm, opening_time: e.target.value })}
                      className="w-full p-2.5 border border-stone-300 rounded-xl bg-white focus:border-[#ff7a00] outline-none font-mono text-xs"
                    />
                    <span className="text-[10px] text-stone-500 mt-0.5 block">e.g. 11:00 AM</span>
                  </div>

                  <div>
                    <label className="font-bold text-stone-700 block mb-1">
                      Daily Closing Time (24h)
                    </label>
                    <input
                      type="time"
                      value={settingsForm.closing_time || "23:30"}
                      onChange={(e) => setSettingsForm({ ...settingsForm, closing_time: e.target.value })}
                      className="w-full p-2.5 border border-stone-300 rounded-xl bg-white focus:border-[#ff7a00] outline-none font-mono text-xs"
                    />
                    <span className="text-[10px] text-stone-500 mt-0.5 block">e.g. 11:30 PM</span>
                  </div>

                  <div>
                    <label className="font-bold text-stone-700 block mb-1">
                      Display Timings Label
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 11:00 AM – 11:30 PM"
                      value={settingsForm.opening_hours || ""}
                      onChange={(e) => setSettingsForm({ ...settingsForm, opening_hours: e.target.value })}
                      className="w-full p-2.5 border border-stone-300 rounded-xl bg-white focus:border-[#ff7a00] outline-none text-xs"
                    />
                    <span className="text-[10px] text-stone-500 mt-0.5 block">Displayed on website &amp; menu</span>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-stone-700 block mb-1">
                    Closed / After-Hours Notice to Diners
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. The kitchen is closed. QR ordering opens tomorrow at 11:00 AM."
                    value={settingsForm.closed_message || ""}
                    onChange={(e) => setSettingsForm({ ...settingsForm, closed_message: e.target.value })}
                    className="w-full p-2.5 border border-stone-300 rounded-xl bg-white focus:border-[#ff7a00] outline-none text-xs"
                  />
                  <span className="text-[10px] text-stone-500 mt-0.5 block">
                    Message shown to diners if they scan table QR outside operational hours.
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                <div>
                  <label className="font-bold text-stone-700 block mb-1.5">
                    Restaurant Name
                  </label>
                  <input
                    type="text"
                    value={settingsForm.name || ""}
                    onChange={(e) => setSettingsForm({ ...settingsForm, name: e.target.value })}
                    className="w-full p-3 border border-stone-300 rounded-2xl bg-stone-50 focus:border-[#ff7a00] outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="font-bold text-stone-700 block mb-1.5">
                    Tagline
                  </label>
                  <input
                    type="text"
                    value={settingsForm.tagline || ""}
                    onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
                    className="w-full p-3 border border-stone-300 rounded-2xl bg-stone-50 focus:border-[#ff7a00] outline-none"
                  />
                </div>

                <div>
                  <label className="font-bold text-stone-700 block mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    value={settingsForm.phone || ""}
                    onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })}
                    className="w-full p-3 border border-stone-300 rounded-2xl bg-stone-50 focus:border-[#ff7a00] outline-none"
                  />
                </div>

                <div>
                  <label className="font-bold text-stone-700 block mb-1.5">
                    Support &amp; Inquiries Email
                  </label>
                  <input
                    type="email"
                    value={settingsForm.email || "contact@zcaferestro.in"}
                    onChange={(e) => setSettingsForm({ ...settingsForm, email: e.target.value })}
                    className="w-full p-3 border border-stone-300 rounded-2xl bg-stone-50 focus:border-[#ff7a00] outline-none"
                    placeholder="contact@zcaferestro.in"
                  />
                </div>

                <div>
                  <label className="font-bold text-stone-700 block mb-1.5">
                    GSTIN / Tax ID Number
                  </label>
                  <input
                    type="text"
                    value={settingsForm.gst_number || ""}
                    onChange={(e) => setSettingsForm({ ...settingsForm, gst_number: e.target.value })}
                    className="w-full p-3 border border-stone-300 rounded-2xl bg-stone-50 focus:border-[#ff7a00] outline-none"
                  />
                </div>

                <div>
                  <label className="font-bold text-stone-700 block mb-1.5">
                    Tax Percentage (%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={settingsForm.tax_percentage ?? 5.0}
                    onChange={(e) => setSettingsForm({ ...settingsForm, tax_percentage: Number(e.target.value) })}
                    className="w-full p-3 border border-stone-300 rounded-2xl bg-stone-50 focus:border-[#ff7a00] outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="font-bold text-stone-700 block mb-1.5">
                    Currency Symbol
                  </label>
                  <input
                    type="text"
                    value={settingsForm.currency || "₹"}
                    onChange={(e) => setSettingsForm({ ...settingsForm, currency: e.target.value })}
                    className="w-full p-3 border border-stone-300 rounded-2xl bg-stone-50 focus:border-[#ff7a00] outline-none"
                  />
                </div>

                <div>
                  <label className="font-bold text-stone-700 block mb-1.5">
                    UPI VPA / ID (For Dynamic QR &amp; Split Bill)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. zcafe@okhdfcbank"
                    value={settingsForm.upi_id || ""}
                    onChange={(e) => setSettingsForm({ ...settingsForm, upi_id: e.target.value })}
                    className="w-full p-3 border border-stone-300 rounded-2xl bg-stone-50 focus:border-[#ff7a00] outline-none font-mono"
                  />
                  <span className="text-[10px] text-stone-500 mt-0.5 block">
                    Enables dynamic QR codes with exact order amount on customer phones and split bills.
                  </span>
                </div>

                <div>
                  <label className="font-bold text-stone-700 block mb-1.5">
                    Kitchen Rush Hour Workload Mode
                  </label>
                  <select
                    value={settingsForm.kitchen_rush_mode || "normal"}
                    onChange={(e) => setSettingsForm({ ...settingsForm, kitchen_rush_mode: e.target.value as any })}
                    className="w-full p-3 border border-stone-300 rounded-2xl bg-stone-50 focus:border-[#ff7a00] outline-none"
                  >
                    <option value="normal">Normal (Standard 15–20 min)</option>
                    <option value="busy">Busy (+15 min rush banner)</option>
                    <option value="rush">Rush Hour (+30 min high rush alert)</option>
                  </select>
                  <span className="text-[10px] text-stone-500 mt-0.5 block">
                    Displays kitchen traffic status badges to diners scanning table QRs.
                  </span>
                </div>
              </div>

              <div>
                <label className="font-bold text-stone-700 block mb-1.5">
                  Full Restaurant Address
                </label>
                <textarea
                  rows={2}
                  value={settingsForm.address || ""}
                  onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
                  className="w-full p-3 border border-stone-300 rounded-2xl bg-stone-50 focus:border-[#ff7a00] outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-stone-700 block mb-1.5">
                  Invoice Footer Message
                </label>
                <input
                  type="text"
                  value={settingsForm.invoice_footer || ""}
                  onChange={(e) => setSettingsForm({ ...settingsForm, invoice_footer: e.target.value })}
                  className="w-full p-3 border border-stone-300 rounded-2xl bg-stone-50 focus:border-[#ff7a00] outline-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="px-7 py-3.5 bg-[#ff7a00] hover:bg-[#e96f00] text-white font-black rounded-2xl shadow-lg transition"
                >
                  Save Restaurant Settings
                </button>
              </div>
            </form>
          </div>
        )}
      </main>

      {/* ------------------------------------------------------------- */}
      {/* MODAL: QR CODE DISPLAY & PRINT STANDEE */}
      {/* ------------------------------------------------------------- */}
      {/* ------------------------------------------------------------- */}
      {/* MODAL: QR CODE DISPLAY & PRINT STANDEE */}
      {/* ------------------------------------------------------------- */}
      {selectedTableForQR && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md animate-in fade-in">
          <div data-active-dialog="true" role="dialog" aria-modal="true" aria-labelledby="qr-dialog-title" tabIndex={-1} className="w-full max-w-lg overflow-hidden rounded-3xl border border-white/20 bg-white text-center shadow-2xl shadow-black/30">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-[#e8e8e8] bg-gradient-to-br from-[#fff3e8] via-white to-[#fff8f1] px-6 pb-5 pt-6 text-left sm:px-7">
              <div className="text-left">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-800 shadow-sm">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Live Permanent QR
                  </span>
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-amber-800">
                    {selectedTableForQR.seating_capacity} Seats
                  </span>
                </div>
                <h3 id="qr-dialog-title" className="mt-2 font-display text-2xl font-black tracking-tight text-stone-900">
                  {selectedTableForQR.table_number} Standee
                </h3>
                <p className="mt-1 text-xs text-stone-500">Scan to open the live menu and order from this table.</p>
              </div>
              <button
                onClick={() => setSelectedTableForQR(null)}
                aria-label="Close"
                className="icon-button shrink-0 text-stone-600 shadow-sm"
              >
                ✕
              </button>
            </div>

            {/* QR Code Presentation */}
            <div className="mx-6 mt-5 flex flex-col items-center rounded-3xl border border-[#e8e8e8] bg-[#fbfbfb] px-5 py-6 sm:mx-7">
              <QRCodeSVG
                value={
                  typeof window !== "undefined"
                    ? `${window.location.origin}/t/${selectedTableForQR.qr_token}`
                    : `https://restaurant.com/t/${selectedTableForQR.qr_token}`
                }
                tableNumber={selectedTableForQR.table_number}
                restaurantName={settings?.name || "ZCafe & Restro"}
                size={220}
              />
            </div>

            {/* Token & URL Info */}
            <div className="space-y-3 px-6 text-left sm:px-7">
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-stone-50 p-3">
                <div className="min-w-0"><span className="mb-1 block text-[10px] font-black uppercase tracking-wider text-stone-400">Live menu URL</span><div className="truncate font-mono text-[11px] text-stone-600">
                  {typeof window !== "undefined"
                    ? `${window.location.origin}/t/${selectedTableForQR.qr_token}`
                    : `/t/${selectedTableForQR.qr_token}`}
                </div></div>
                <button
                  type="button"
                  onClick={() => handleCopyTableLink(selectedTableForQR.qr_token, selectedTableForQR.id)}
                  className="px-2.5 py-1 bg-white hover:bg-stone-100 text-stone-700 rounded-lg border border-stone-200 font-bold text-[10px] shrink-0 transition"
                >
                  {copiedTableId === selectedTableForQR.id ? "Copied!" : "Copy URL"}
                </button>
              </div>

              <div className="flex items-start gap-2.5 rounded-2xl border border-[#ffd7b0] bg-[#fff3e8] p-3 text-[11px] text-[#ff7a00]">
                <div className="w-4 h-4 rounded-full bg-[#ff7a00] text-white flex items-center justify-center shrink-0 text-[10px] font-bold mt-0.5">
                  ✓
                </div>
                <div className="leading-relaxed">
                  Print standee on A5 or 4x6 acrylic tent card. Guests scan with iPhone or Android camera to immediately view menu and place order.
                </div>
              </div>
            </div>

            {/* Modal Bottom Actions */}
            <div className="p-6 pt-2 sm:px-7 sm:pb-7 flex flex-col gap-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    window.print();
                  }}
                  className="primary-button flex-1 py-3 text-xs flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                  </svg>
                  <span>Print Table Standee</span>
                </button>
                <Link
                  href={`/t/${selectedTableForQR.qr_token}`}
                  target="_blank"
                  className="secondary-button px-4 text-xs flex items-center gap-1.5"
                >
                  <span>Preview</span>
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                    <polyline points="15 3 21 3 21 9" />
                    <line x1="10" y1="14" x2="21" y2="3" />
                  </svg>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: BATCH PRINT ALL TABLE QR STANDEES */}
      {/* ------------------------------------------------------------- */}
      {isPrintingAllStandees && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
          <div data-active-dialog="true" role="dialog" aria-modal="true" tabIndex={-1} className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-3xl bg-white shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-stone-200 p-5 sm:px-6">
              <div>
                <h3 className="font-display text-lg font-black text-stone-900">
                  Print All Restaurant Table QR Standees ({tables.length} Tables)
                </h3>
                <p className="text-xs text-stone-500">
                  Ready-to-print luxury table tent cards formatted for standard acrylic stands.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="primary-button px-4 py-2 text-xs flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                  </svg>
                  <span>Print All Standees</span>
                </button>
                <button
                  onClick={() => setIsPrintingAllStandees(false)}
                  className="icon-button"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Standees Grid */}
            <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-6 bg-stone-50">
              {tables.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-col items-center rounded-3xl border-2 border-stone-300 bg-white p-6 shadow-sm text-center relative overflow-hidden"
                >
                  <div className="text-[10px] uppercase font-bold tracking-widest text-[#ff7a00]">
                    {settings?.name || "ZCafe & Restro"}
                  </div>
                  <h4 className="font-display text-2xl font-black text-stone-900 mt-1">
                    {t.table_number}
                  </h4>
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider mt-0.5">
                    {t.seating_capacity} Seats
                  </span>

                  <div className="my-4 p-3 bg-white border border-stone-200 rounded-2xl shadow-xs">
                    <QRCodeSVG
                      value={
                        typeof window !== "undefined"
                          ? `${window.location.origin}/t/${t.qr_token}`
                          : `https://restaurant.com/t/${t.qr_token}`
                      }
                      tableNumber={t.table_number}
                      restaurantName={settings?.name || "ZCafe & Restro"}
                      size={180}
                    />
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs font-black text-stone-800">
                      Scan with any Phone Camera to Order &amp; Pay
                    </p>
                    <p className="text-[11px] text-stone-500">
                      No app download required • Browse full digital menu
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: ADD NEW TABLE */}
      {/* ------------------------------------------------------------- */}
      {isAddTableOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div data-active-dialog="true" role="dialog" aria-modal="true" aria-labelledby="add-table-dialog-title" tabIndex={-1} className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-2xl sm:p-7">
            <div className="flex justify-between items-center pb-3 border-b border-stone-200">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center border border-emerald-200">
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="8" width="18" height="4" rx="2" />
                    <path d="M6 12v8M18 12v8M10 8V5M14 8V5" />
                  </svg>
                </div>
                <h3 id="add-table-dialog-title" className="font-display font-extrabold text-stone-900 text-base">
                  Create Restaurant Table
                </h3>
              </div>
            </div>

            <form onSubmit={handleCreateTable} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-stone-700 block mb-1.5">
                  Table Name or Number
                </label>
                <input
                  type="text"
                  placeholder="e.g. Table 13 or Garden 01"
                  value={newTableNumber}
                  onChange={(e) => setNewTableNumber(e.target.value)}
                  className="w-full p-3 border border-stone-300 rounded-2xl bg-stone-50 focus:bg-white focus:border-[#ff7a00] outline-none transition font-medium"
                  required
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="font-bold text-stone-700">
                    Seating Capacity (Guests)
                  </label>
                  <span className="font-mono text-xs font-bold text-[#ff7a00]">
                    {newTableCapacity} Guests
                  </span>
                </div>

                {/* Preset Chips */}
                <div className="grid grid-cols-4 gap-2 mb-2.5">
                  {[2, 4, 6, 8].map((seats) => (
                    <button
                      key={seats}
                      type="button"
                      onClick={() => setNewTableCapacity(seats)}
                      className={`py-2 px-1 text-center rounded-xl text-xs font-bold transition border ${newTableCapacity === seats
                          ? "bg-[#ff7a00] text-white border-[#ff7a00] shadow-sm"
                          : "bg-stone-50 hover:bg-stone-100 text-stone-700 border-stone-200"
                        }`}
                    >
                      {seats} Seats
                    </button>
                  ))}
                </div>

                <input
                  type="number"
                  min="1"
                  max="50"
                  value={newTableCapacity}
                  onChange={(e) => setNewTableCapacity(Number(e.target.value))}
                  className="w-full p-2.5 border border-stone-300 rounded-xl bg-stone-50 outline-none font-mono text-xs"
                  placeholder="Or enter custom capacity..."
                  required
                />
              </div>

              <div className="p-3 bg-[#fff3e8] rounded-2xl border border-[#ffd7b0] text-[#ff7a00] text-[11px] leading-relaxed flex items-start gap-2">
                <svg className="w-4 h-4 shrink-0 text-[#ff7a00] mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span>
                  A permanent unique QR token will be generated immediately. Guests can scan to open live order tickets.
                </span>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddTableOpen(false)}
                  className="secondary-button px-4 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button px-6 text-xs"
                >
                  Create Table
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: ADD / EDIT MENU ITEM */}
      {/* ------------------------------------------------------------- */}
      {isAddItemModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
          <div
            data-active-dialog="true"
            role="dialog"
            aria-modal="true"
            aria-labelledby="item-admin-dialog-title"
            tabIndex={-1}
            className="max-h-[92vh] w-full max-w-xl space-y-5 overflow-y-auto rounded-[28px] bg-white p-5 sm:p-7 shadow-2xl border border-stone-100"
          >
            {/* Modal Header */}
            <div className="flex justify-between items-start pb-3.5 border-b border-stone-100">
              <div>
                <h3 id="item-admin-dialog-title" className="font-display font-black text-stone-900 text-lg sm:text-xl">
                  {editingItem ? "Edit Menu Dish" : "Add New Dish"}
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Configure dish details, category, pricing, and guest modifiers
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddItemModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-100 text-stone-400 hover:bg-stone-200 hover:text-stone-700 transition"
                aria-label="Close dialog"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSaveMenuItem} className="space-y-4 text-xs">
              {/* Dish Name & Category Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="font-bold text-stone-700 block mb-1.5">
                    Dish Name <span className="text-[#ff7a00]">*</span>
                  </label>
                  <input
                    type="text"
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    placeholder="e.g. Artisanal Truffle Pizza"
                    className="w-full px-3.5 py-2.5 border border-stone-200 rounded-xl bg-stone-50/60 focus:bg-white focus:border-[#ff7a00] focus:ring-2 focus:ring-[#ff7a00]/20 transition outline-none text-xs font-medium"
                    required
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="font-bold text-stone-700">
                      Category <span className="text-[#ff7a00]">*</span>
                    </label>
                    {!isInlineCategoryOpen ? (
                      <button
                        type="button"
                        onClick={() => setIsInlineCategoryOpen(true)}
                        className="text-[11px] font-bold text-[#ff7a00] hover:text-[#e96f00] transition flex items-center gap-1 cursor-pointer"
                        title="Create new category without leaving this modal"
                      >
                        + New Category
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setIsInlineCategoryOpen(false);
                          setInlineCategoryName("");
                        }}
                        className="text-[11px] font-semibold text-stone-400 hover:text-stone-600 cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>

                  {isInlineCategoryOpen ? (
                    <div className="flex items-center gap-2 p-1.5 bg-orange-50/80 rounded-xl border border-amber-300">
                      <input
                        type="text"
                        value={inlineCategoryName}
                        onChange={(e) => setInlineCategoryName(e.target.value)}
                        placeholder="New category name"
                        className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-white border border-stone-200 rounded-lg outline-none focus:border-[#ff7a00] focus:ring-1 focus:ring-[#ff7a00]/30"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleQuickCreateCategory();
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={handleQuickCreateCategory}
                        disabled={isCreatingInlineCategory || !inlineCategoryName.trim()}
                        className="px-3 py-1.5 bg-[#ff7a00] hover:bg-[#e96f00] text-white text-xs font-bold rounded-lg transition disabled:opacity-50 cursor-pointer shrink-0 shadow-xs"
                      >
                        {isCreatingInlineCategory ? "Adding..." : "Add"}
                      </button>
                    </div>
                  ) : (
                    <select
                      value={newItemCategory}
                      onChange={(e) => {
                        if (e.target.value === "__create_new__") {
                          setIsInlineCategoryOpen(true);
                        } else {
                          setNewItemCategory(e.target.value);
                        }
                      }}
                      className="w-full px-3.5 py-2.5 border border-stone-200 rounded-xl bg-stone-50/60 focus:bg-white focus:border-[#ff7a00] focus:ring-2 focus:ring-[#ff7a00]/20 transition outline-none text-xs font-medium cursor-pointer"
                      required
                    >
                      <option value="">Select Category</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                      <option value="__create_new__" className="font-bold text-[#ff7a00]">
                        + Create New Category...
                      </option>
                    </select>
                  )}
                </div>
              </div>

              {/* Price & Diet Type Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="font-bold text-stone-700 block mb-1.5">
                    Price (INR) <span className="text-[#ff7a00]">*</span>
                  </label>
                  <div className="relative flex items-center">
                    <span className="absolute left-3.5 text-stone-400 font-bold select-none text-sm">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="0"
                      value={newItemPrice}
                      onChange={(e) => setNewItemPrice(Number(e.target.value))}
                      placeholder="250"
                      className="w-full pl-8 pr-3.5 py-2.5 border border-stone-200 rounded-xl bg-stone-50/60 font-mono text-xs font-bold text-stone-900 focus:bg-white focus:border-[#ff7a00] focus:ring-2 focus:ring-[#ff7a00]/20 transition outline-none"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-stone-700 block mb-1.5">
                    Diet Classification <span className="text-[#ff7a00]">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setNewItemVeg(true)}
                      className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                        newItemVeg
                          ? "border-emerald-500 bg-emerald-50 text-emerald-800 shadow-xs ring-1 ring-emerald-500/30"
                          : "border-stone-200 bg-stone-50/60 text-stone-600 hover:bg-stone-100"
                      }`}
                    >
                      <span className="flex h-3.5 w-3.5 items-center justify-center rounded-sm border border-emerald-600 p-0.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                      </span>
                      <span>Vegetarian</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setNewItemVeg(false)}
                      className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                        !newItemVeg
                          ? "border-rose-500 bg-rose-50 text-rose-800 shadow-xs ring-1 ring-rose-500/30"
                          : "border-stone-200 bg-stone-50/60 text-stone-600 hover:bg-stone-100"
                      }`}
                    >
                      <span className="flex h-3.5 w-3.5 items-center justify-center rounded-sm border border-rose-600 p-0.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
                      </span>
                      <span>Non-Veg</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Menu Status (Active or Deactive) */}
              <div className="rounded-2xl border border-stone-200/80 bg-stone-50/70 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-stone-800 text-xs flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${newItemAvailable ? "bg-emerald-500 animate-pulse" : "bg-rose-500"}`} />
                    <span>Dish Menu Status</span>
                  </label>
                  <span className={`text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    newItemAvailable ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                  }`}>
                    {newItemAvailable ? "Active on Menu" : "Deactivated"}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setNewItemAvailable(true)}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                      newItemAvailable
                        ? "border-emerald-500 bg-emerald-50 text-emerald-900 shadow-xs ring-1 ring-emerald-500/30"
                        : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span>Active (In Stock)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNewItemAvailable(false)}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                      !newItemAvailable
                        ? "border-rose-500 bg-rose-50 text-rose-900 shadow-xs ring-1 ring-rose-500/30"
                        : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-rose-500" />
                    <span>Deactive (Sold Out)</span>
                  </button>
                </div>
                <p className="text-[10px] text-stone-500">
                  {newItemAvailable
                    ? "✓ Active: Guests can view, customize, and order this dish directly from table QR codes."
                    : "✕ Deactivated: Hidden from the guest digital menu so customers cannot place orders for it."}
                </p>
              </div>

              {/* Description */}
              <div>
                <label className="font-bold text-stone-700 block mb-1.5">
                  Culinary Description
                </label>
                <textarea
                  rows={2}
                  value={newItemDesc}
                  onChange={(e) => setNewItemDesc(e.target.value)}
                  placeholder="Fresh farm ingredients, authentic spice blend, slow wood-fired crust..."
                  className="w-full px-3.5 py-2.5 border border-stone-200 rounded-xl bg-stone-50/60 focus:bg-white focus:border-[#ff7a00] focus:ring-2 focus:ring-[#ff7a00]/20 transition outline-none text-xs"
                />
              </div>

              {/* Dish Image Upload & URL */}
              <div>
                <label className="font-bold text-stone-700 block mb-1.5">Dish Image</label>
                {newItemImage ? (
                  <div className="relative rounded-2xl overflow-hidden border border-stone-200 bg-stone-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={newItemImage}
                      alt="Dish preview"
                      className="h-32 w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex items-end justify-between p-3">
                      <span className="text-[11px] font-medium text-white/90 truncate max-w-[70%]">
                        {isUploadingImage ? "Compressing & uploading to Supabase..." : "Image loaded"}
                      </span>
                      <div className="flex gap-2">
                        <label className="px-2.5 py-1 bg-white/90 hover:bg-white text-stone-900 rounded-lg text-[11px] font-bold cursor-pointer transition shadow-xs">
                          Change
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={(e) => handleImageUpload(e.target.files?.[0])}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setNewItemImage("")}
                          className="px-2.5 py-1 bg-rose-600/90 hover:bg-rose-600 text-white rounded-lg text-[11px] font-bold transition shadow-xs"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-stone-200 hover:border-[#ff7a00] rounded-2xl bg-stone-50/50 hover:bg-orange-50/30 transition cursor-pointer group">
                    <svg className="w-8 h-8 text-stone-400 group-hover:text-[#ff7a00] transition mb-1.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="3" width="18" height="18" rx="2" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <polyline points="21 15 16 10 5 21" />
                    </svg>
                    <span className="font-bold text-stone-700 text-xs group-hover:text-[#ff7a00] transition">
                      Click to upload photo or drag &amp; drop
                    </span>
                    <span className="text-[10px] text-stone-400 mt-0.5">
                      JPG, PNG, or WebP up to 5 MB
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => handleImageUpload(e.target.files?.[0])}
                      className="hidden"
                    />
                  </label>
                )}

                <div className="mt-2 flex items-center gap-2">
                  <span className="text-[10px] text-stone-400 uppercase font-bold tracking-wider shrink-0">
                    Or URL:
                  </span>
                  <input
                    type="url"
                    value={newItemImage}
                    onChange={(e) => setNewItemImage(e.target.value)}
                    placeholder="https://images.unsplash.com/..."
                    className="flex-1 px-3 py-1.5 border border-stone-200 rounded-xl bg-stone-50/50 text-[11px] outline-none focus:bg-white focus:border-[#ff7a00] transition font-mono"
                  />
                </div>
              </div>

              {/* Portion Variants (Optional) */}
              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="font-bold text-indigo-950 block text-xs">
                      Portion Variants (Optional)
                    </label>
                    <span className="text-[10px] text-indigo-600 block">
                      e.g. Regular / Large, Half / Full plates
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setNewItemVariants([
                        ...newItemVariants,
                        {
                          id: `var_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                          name: "",
                          price: newItemPrice,
                        },
                      ])
                    }
                    className="rounded-xl bg-indigo-600 hover:bg-indigo-700 px-3 py-1.5 text-[11px] font-bold text-white shadow-xs transition"
                  >
                    + Add Variant
                  </button>
                </div>

                {newItemVariants.map((v, vIdx) => (
                  <div key={vIdx} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Variant name (e.g. Half Portion)"
                      value={v.name}
                      onChange={(e) => {
                        const copy = [...newItemVariants];
                        copy[vIdx].name = e.target.value;
                        setNewItemVariants(copy);
                      }}
                      className="flex-1 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
                    />
                    <div className="relative flex items-center w-28">
                      <span className="absolute left-2.5 text-stone-400 font-bold text-xs select-none">
                        ₹
                      </span>
                      <input
                        type="number"
                        min="0"
                        placeholder="Price"
                        value={v.price}
                        onChange={(e) => {
                          const copy = [...newItemVariants];
                          copy[vIdx].price = Number(e.target.value);
                          setNewItemVariants(copy);
                        }}
                        className="w-full pl-6 pr-2.5 py-1.5 rounded-xl border border-stone-200 bg-white font-mono text-xs font-bold outline-none focus:border-indigo-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setNewItemVariants(newItemVariants.filter((_, i) => i !== vIdx))}
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 transition"
                      aria-label="Remove variant"
                    >
                      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>

              {/* Customizer Add-ons (Optional) */}
              <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="font-bold text-amber-950 block text-xs">
                      Customizer Add-ons (Optional)
                    </label>
                    <span className="text-[10px] text-amber-800 block">
                      e.g. Extra Mozzarella, Truffle Dip, Sautéed Mushrooms
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setNewItemAddons([
                        ...newItemAddons,
                        {
                          id: `add_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                          name: "",
                          price: 40,
                        },
                      ])
                    }
                    className="rounded-xl bg-[#ff7a00] hover:bg-[#e96f00] px-3 py-1.5 text-[11px] font-bold text-white shadow-xs transition"
                  >
                    + Add Add-on
                  </button>
                </div>

                {newItemAddons.map((a, aIdx) => (
                  <div key={aIdx} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Add-on name (e.g. Extra Mozzarella)"
                      value={a.name}
                      onChange={(e) => {
                        const copy = [...newItemAddons];
                        copy[aIdx].name = e.target.value;
                        setNewItemAddons(copy);
                      }}
                      className="flex-1 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#ff7a00]"
                    />
                    <div className="relative flex items-center w-28">
                      <span className="absolute left-2.5 text-stone-400 font-bold text-xs select-none">
                        ₹
                      </span>
                      <input
                        type="number"
                        min="0"
                        placeholder="Price"
                        value={a.price}
                        onChange={(e) => {
                          const copy = [...newItemAddons];
                          copy[aIdx].price = Number(e.target.value);
                          setNewItemAddons(copy);
                        }}
                        className="w-full pl-6 pr-2.5 py-1.5 rounded-xl border border-stone-200 bg-white font-mono text-xs font-bold outline-none focus:border-[#ff7a00]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setNewItemAddons(newItemAddons.filter((_, i) => i !== aIdx))}
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 transition"
                      aria-label="Remove add-on"
                    >
                      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsAddItemModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 font-bold text-xs transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploadingImage}
                  className="px-6 py-2.5 rounded-xl bg-[#ff7a00] hover:bg-[#e96f00] text-white font-bold text-xs shadow-md shadow-[#ff7a00]/25 active:scale-95 transition disabled:opacity-50"
                >
                  {isUploadingImage ? "Uploading Photo..." : "Save Dish"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: ADD CATEGORY */}
      {/* ------------------------------------------------------------- */}
      {isAddCategoryOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div data-active-dialog="true" role="dialog" aria-modal="true" aria-labelledby="category-dialog-title" tabIndex={-1} className="w-full max-w-sm space-y-4 rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex justify-between items-center pb-2 border-b border-stone-200">
              <h3 id="category-dialog-title" className="font-display font-extrabold text-stone-900 text-base">
                New Category
              </h3>
            </div>

            <form onSubmit={handleSaveCategory} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-stone-700 block mb-1">
                  Category Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Starters, Main Course, Drinks"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="w-full p-3 border border-stone-300 rounded-xl bg-stone-50 outline-none"
                  required
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddCategoryOpen(false)}
                  className="secondary-button px-4 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button px-5 text-xs"
                >
                  Save Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: EDIT CATEGORY */}
      {/* ------------------------------------------------------------- */}
      {editingCategory && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div data-active-dialog="true" role="dialog" aria-modal="true" aria-labelledby="edit-category-dialog-title" tabIndex={-1} className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl space-y-4 animate-hero-rise border border-stone-100">
            <div className="flex justify-between items-center pb-2 border-b border-stone-100">
              <h3 id="edit-category-dialog-title" className="font-display font-extrabold text-base text-stone-900">
                Edit Category · {editingCategory.name}
              </h3>
              <button
                onClick={() => setEditingCategory(null)}
                aria-label="Close"
                className="icon-button text-stone-500 hover:text-stone-900"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateCategory} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-stone-700 block mb-1">
                  Category Name
                </label>
                <input
                  type="text"
                  required
                  value={editCategoryName}
                  onChange={(e) => setEditCategoryName(e.target.value)}
                  placeholder="e.g. Starters, Main Course, Shakes..."
                  className="w-full p-3 border border-stone-300 rounded-2xl bg-stone-50 focus:border-[#ff7a00] outline-none font-semibold text-stone-900"
                />
              </div>

              <div>
                <label className="font-bold text-stone-700 block mb-1">
                  Display Sequence Order
                </label>
                <input
                  type="number"
                  min={1}
                  value={editCategoryOrder}
                  onChange={(e) => setEditCategoryOrder(parseInt(e.target.value) || 1)}
                  className="w-full p-3 border border-stone-300 rounded-2xl bg-stone-50 focus:border-[#ff7a00] outline-none font-mono"
                />
                <span className="text-[10px] text-stone-400 mt-1 block">
                  Lower numbers appear earlier in customer digital menus.
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="secondary-button"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div data-active-dialog="true" role="dialog" aria-modal="true" aria-labelledby="order-editor-title" tabIndex={-1} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="border-b border-stone-200 pb-3">
              <p className="text-xs font-bold uppercase tracking-wide text-[#ff7a00]">Order #{editingOrder.order_number}</p>
              <h3 id="order-editor-title" className="mt-1 text-xl font-black text-stone-900">Edit order items</h3>
              <p className="mt-1 text-xs text-stone-500">Change quantities, remove extras, or add an available menu item before bill generation.</p>
            </div>
            <div className="mt-4 space-y-2">
              {orderItemDraft.map((item, index) => (
                <div key={`${item.menu_item_id}-${index}`} className="flex items-center gap-2 rounded-2xl border border-stone-200 p-3">
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-stone-900">{item.item_name}</p><p className="text-xs text-stone-500">₹{item.unit_price} each</p></div>
                  <button type="button" aria-label={`Decrease ${item.item_name} quantity`} onClick={() => setOrderItemDraft((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, quantity: Math.max(1, line.quantity - 1) } : line))} className="h-9 w-9 rounded-lg border border-stone-300 font-black hover:bg-stone-100">−</button>
                  <span className="w-6 text-center text-sm font-black">{item.quantity}</span>
                  <button type="button" aria-label={`Increase ${item.item_name} quantity`} onClick={() => setOrderItemDraft((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, quantity: Math.min(99, line.quantity + 1) } : line))} className="h-9 w-9 rounded-lg border border-stone-300 font-black hover:bg-stone-100">+</button>
                  <button type="button" aria-label={`Remove ${item.item_name}`} onClick={() => setOrderItemDraft((current) => current.filter((_, lineIndex) => lineIndex !== index))} className="min-h-9 rounded-lg px-2 text-xs font-bold text-rose-700 hover:bg-rose-50">Remove</button>
                </div>
              ))}
              {orderItemDraft.length === 0 && <p className="rounded-xl bg-rose-50 p-3 text-xs text-rose-800">Add at least one item before saving this order.</p>}
            </div>
            <label htmlFor="add-order-menu-item" className="mt-4 block text-xs font-bold text-stone-700">Add menu item</label>
            <select id="add-order-menu-item" defaultValue="" onChange={(event) => { const menuItem = menuItems.find((item) => item.id === event.target.value); if (!menuItem) return; setOrderItemDraft((current) => { const match = current.findIndex((line) => line.menu_item_id === menuItem.id); if (match >= 0) return current.map((line, index) => index === match ? { ...line, quantity: Math.min(99, line.quantity + 1) } : line); return [...current, { id: `draft-${menuItem.id}`, order_id: editingOrder.id, menu_item_id: menuItem.id, item_name: menuItem.name, unit_price: menuItem.price, quantity: 1, line_total: menuItem.price }]; }); event.currentTarget.value = ""; }} className="mt-1 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm">
              <option value="">Select an available item</option>
              {menuItems.filter((item) => item.is_available).map((item) => <option key={item.id} value={item.id}>{item.name} — ₹{item.price}</option>)}
            </select>
            <div className="mt-5 flex items-center justify-between gap-3 border-t border-stone-200 pt-4">
              <button type="button" onClick={() => setEditingOrder(null)} disabled={isSavingOrderItems} className="min-h-11 rounded-xl px-4 text-sm font-bold text-stone-700 hover:bg-stone-100">Cancel</button>
              <button type="button" onClick={saveOrderItems} disabled={isSavingOrderItems || orderItemDraft.length === 0} className="min-h-11 rounded-xl bg-[#ff7a00] px-4 text-sm font-black text-white hover:bg-[#e96f00] disabled:cursor-not-allowed disabled:opacity-50">{isSavingOrderItems ? "Saving..." : "Save order changes"}</button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: BILLING & PRINTABLE INVOICE */}
      {/* ------------------------------------------------------------- */}
      {selectedSessionForBill && (
        <div className="invoice-modal-backdrop fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div data-active-dialog="true" role="dialog" aria-modal="true" aria-labelledby="billing-dialog-title" tabIndex={-1} className="invoice-modal-card max-h-[92vh] w-full max-w-xl space-y-5 overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex justify-between items-center pb-3 border-b border-stone-200">
              <div>
                <span className="text-xs font-bold text-[#ff7a00] uppercase">
                  Final Dining Settlement
                </span>
                <h3 id="billing-dialog-title" className="text-xl font-display font-black text-stone-900">
                  {selectedSessionForBill.table_number} Bill &amp; Payment
                </h3>
              </div>
              <button
                onClick={() => setSelectedSessionForBill(null)}
                aria-label="Close"
                className="icon-button shrink-0 text-stone-600"
              >
                ✕
              </button>
            </div>

            {/* Invoice Printable Sheet */}
            <div className="bg-[#fcfbf9] p-5 rounded-2xl border border-stone-200 text-xs text-stone-800 space-y-4 print:p-0 print:border-none">
              {/* Restaurant Header */}
              <div className="text-center pb-3 border-b border-dashed border-stone-300">
                <h4 className="font-display font-black text-base text-stone-900">
                  {settings?.name || "Z CAFE & RESTRO"}
                </h4>
                <div className="text-[11px] text-stone-500 mt-0.5">
                  {settings?.address || "First Floor, Z CAFE & RESTRO, Beur Jail Road, Anisabad, Patna, Bihar 800002"}
                </div>
                <div className="text-[11px] text-stone-500">
                  Phone: {settings?.phone || "+91 88093 61802"} • Email: {settings?.email || "contact@zcaferestro.in"} • GSTIN: {settings?.gst_number || "10KZPPK2402C1ZU"}
                </div>
              </div>

              {/* Table & Session Metadata */}
              <div className="flex justify-between text-[11px] text-stone-600">
                <div>
                  <strong>{selectedSessionForBill.table_number}</strong> (TS-{selectedSessionForBill.session_number})
                </div>
                <div>
                  Date: {new Date().toLocaleDateString()} {new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>

              {/* Itemized Order Summary */}
              {!isBillPaidSuccess && sessionDetail?.orders?.some((order) => order.status !== "rejected" && order.status !== "completed") && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <p className="font-bold">Check items before generating the bill</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {sessionDetail.orders.filter((order) => order.status !== "rejected" && order.status !== "completed").map((order) => (
                      <button key={order.id} type="button" onClick={() => openOrderEditor(order)} className="rounded-xl border border-amber-300 bg-white px-3 py-2 font-bold hover:bg-amber-100">
                        Edit order #{order.order_number}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {isSessionDetailLoading && (
                <p className="rounded-2xl border border-stone-200 bg-stone-50 p-3 text-xs font-bold text-stone-600">Loading dining-session orders…</p>
              )}
              {sessionDetailError && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                  <p className="font-bold">{sessionDetailError}</p>
                  <button type="button" onClick={() => void openBillingModal(selectedSessionForBill)} className="mt-2 font-bold underline">Retry</button>
                </div>
              )}
              {!isSessionDetailLoading && !sessionDetailError && sessionDetail && !hasBillableOrders && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                  <p className="font-bold">No billable orders in this session.</p>
                  <p className="mt-1">All orders were rejected, or no order was created. No payment can be recorded.</p>
                </div>
              )}
              <div className="divide-y divide-stone-200/70 border-y border-stone-200 py-1">
                <div className="grid grid-cols-12 font-bold py-1 text-stone-600">
                  <div className="col-span-6">Item</div>
                  <div className="col-span-2 text-center">Qty</div>
                  <div className="col-span-2 text-right">Rate</div>
                  <div className="col-span-2 text-right">Total</div>
                </div>

                {sessionDetail?.orders
                  ?.filter((o) => o.status !== "rejected")
                  .flatMap((o) => o.items || [])
                  .map((it, idx) => (
                    <div key={idx} className="grid grid-cols-12 py-1 text-stone-700">
                      <div className="col-span-6 font-medium">{it.item_name}</div>
                      <div className="col-span-2 text-center">{it.quantity}</div>
                      <div className="col-span-2 text-right">₹{it.unit_price}</div>
                      <div className="col-span-2 text-right font-semibold">₹{it.line_total}</div>
                    </div>
                  ))}
              </div>

              {/* Calculations */}
              {(() => {
                const billOrders = sessionDetail?.orders?.filter((o) => o.status !== "rejected") || [];
                const computedSubtotal = billOrders.length > 0
                  ? billOrders.reduce((sum, o) => sum + (o.subtotal || 0), 0)
                  : (sessionDetail?.session?.running_total ?? selectedSessionForBill.running_total ?? 0);
                const taxRate = settings?.tax_percentage ?? 5;
                const computedTax = (computedSubtotal * taxRate) / 100;
                const computedGrandTotal = Math.max(0, computedSubtotal + computedTax - billDiscount);

                return (
                  <div className="space-y-1.5 pt-1 text-xs text-stone-700">
                    <div className="flex justify-between">
                      <span>Subtotal:</span>
                      <span className="font-bold">₹{computedSubtotal.toFixed(0)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Tax ({taxRate}%):</span>
                      <span>
                        ₹{computedTax.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Discount:</span>
                      <input
                        type="number"
                        min="0"
                        value={billDiscount}
                        onChange={(e) => setBillDiscount(Number(e.target.value))}
                        className="w-20 p-1 border border-stone-300 rounded text-right bg-white font-mono"
                        placeholder="0"
                      />
                    </div>
                    <div className="flex justify-between text-base font-black text-stone-900 pt-2 border-t border-dashed border-stone-300">
                      <span>Grand Total:</span>
                      <span className="text-[#ff7a00]">
                        ₹{computedGrandTotal.toFixed(2)}
                      </span>
                    </div>
                  </div>
                );
              })()}

              <div className="text-center text-[10px] text-stone-500 pt-2 border-t border-dashed border-stone-300">
                {settings?.invoice_footer || "Thank you for dining at Z CAFE & RESTRO!"}
              </div>
            </div>

            {/* Payment Method Selector & Actions */}
            <div className="space-y-3 pt-2">
              <label className="text-xs font-bold text-stone-700 block">
                Payment Collection Method
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedPaymentMethod("cash")}
                  className={`py-2.5 rounded-xl text-xs font-bold transition border ${selectedPaymentMethod === "cash"
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-stone-50 text-stone-700 border-stone-300 hover:bg-stone-100"
                    }`}
                >
                  Cash
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPaymentMethod("upi")}
                  className={`py-2.5 rounded-xl text-xs font-bold transition border ${selectedPaymentMethod === "upi"
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-stone-50 text-stone-700 border-stone-300 hover:bg-stone-100"
                    }`}
                >
                  UPI / QR
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPaymentMethod("card")}
                  className={`py-2.5 rounded-xl text-xs font-bold transition border ${selectedPaymentMethod === "card"
                      ? "bg-amber-600 text-white border-amber-600"
                      : "bg-stone-50 text-stone-700 border-stone-300 hover:bg-stone-100"
                    }`}
                >
                  Card POS
                </button>
              </div>

              {/* Dynamic UPI & Split Bill Helper (Feature 4) */}
              {(() => {
                const billOrders = sessionDetail?.orders?.filter((o) => o.status !== "rejected") || [];
                const computedSubtotal = billOrders.length > 0
                  ? billOrders.reduce((sum, o) => sum + (o.subtotal || 0), 0)
                  : (sessionDetail?.session?.running_total ?? selectedSessionForBill.running_total ?? 0);
                const taxRate = settings?.tax_percentage ?? 5;
                const computedTax = (computedSubtotal * taxRate) / 100;
                const finalTotal = Math.max(0, computedSubtotal + computedTax - billDiscount);
                const splitAmount = Math.ceil(finalTotal / splitWays);

                return (
                  <div className="space-y-3">
                    {/* Split Bill Tool */}
                    <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-indigo-950 text-xs flex items-center gap-1.5">
                          <span>Split Bill Calculator</span>
                        </span>
                        <div className="flex items-center gap-1">
                          {[2, 3, 4, 5].map((w) => (
                            <button
                              key={w}
                              type="button"
                              onClick={() => setSplitWays(w)}
                              className={`px-2 py-0.5 rounded-lg text-[11px] font-bold transition ${splitWays === w ? "bg-indigo-600 text-white shadow-xs" : "bg-white text-indigo-800 border border-indigo-200"
                                }`}
                            >
                              {w} Ways
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-xs pt-1 border-t border-indigo-200/60">
                        <span className="text-indigo-800">
                          Equally split between <strong>{splitWays} diners</strong>:
                        </span>
                        <span className="font-mono font-black text-indigo-950 text-sm">
                          ₹{splitAmount.toLocaleString("en-IN")} / person
                        </span>
                      </div>
                    </div>

                  </div>
                );
              })()}

              {isBillPaidSuccess ? (
                <div className="space-y-3 pt-3 border-t border-stone-200 animate-in fade-in">
                  <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-extrabold text-emerald-950 text-sm flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span>Payment Completed &amp; Table Freed</span>
                      </div>
                      <div className="text-emerald-800 mt-1 text-[11px]">
                        Invoice #{generatedInvoice?.invoice_number} • Paid via {selectedPaymentMethod.toUpperCase()}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => generatedInvoice && printInvoiceReceipt(generatedInvoice, sessionDetail?.orders)}
                        className="px-3.5 py-2 bg-[#ff7a00] hover:bg-[#e96f00] text-white font-bold rounded-xl shadow-xs transition flex items-center gap-1.5 text-xs cursor-pointer"
                      >
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="6 9 6 2 18 2 18 9" />
                          <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                          <rect x="6" y="14" width="12" height="8" />
                        </svg>
                        <span>Print Receipt</span>
                      </button>
                      {(generatedInvoice?.public_token || generatedInvoice?.pdf_url) && (
                        <a
                          href={
                            generatedInvoice.public_token
                              ? `/api/invoice/${generatedInvoice.public_token}/pdf`
                              : generatedInvoice.pdf_url
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow-xs transition text-xs"
                        >
                          View / PDF
                        </a>
                      )}
                    </div>
                  </div>
                  {generatedInvoice?.public_token && (
                    <div className="flex flex-col gap-2.5 rounded-2xl border border-stone-200 bg-stone-50 p-3 text-xs sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-stone-700 font-medium">Z CAFE &amp; RESTRO customer bill &amp; PDF ready to share.</p>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={`/invoice/${generatedInvoice.public_token}`}
                          target="_blank"
                          rel="noreferrer"
                          className="min-h-10 rounded-xl border border-stone-300 bg-white px-3 py-2 font-bold text-stone-800 hover:bg-stone-100 flex items-center justify-center"
                        >
                          Open bill link
                        </a>
                        <a
                          href={`/api/invoice/${generatedInvoice.public_token}/pdf?download=1`}
                          className="min-h-10 rounded-xl border border-stone-300 bg-white px-3 py-2 font-bold text-stone-800 hover:bg-stone-100 flex items-center justify-center"
                        >
                          Download PDF
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyCustomerBillLink(generatedInvoice)}
                          className="min-h-10 rounded-xl border border-stone-300 bg-white px-3 py-2 font-bold text-stone-800 hover:bg-stone-100 cursor-pointer"
                        >
                          Copy link
                        </button>
                        <button
                          type="button"
                          onClick={() => openWhatsAppBillShare(generatedInvoice)}
                          className="min-h-10 rounded-xl bg-emerald-600 px-3 py-2 font-bold text-white hover:bg-emerald-700 cursor-pointer"
                        >
                          Share WhatsApp
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShareCustomerBill(generatedInvoice)}
                          className="min-h-10 rounded-xl bg-stone-900 px-3 py-2 font-bold text-white hover:bg-black cursor-pointer"
                        >
                          Share PDF
                        </button>
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSessionForBill(null);
                      setSessionDetail(null);
                      setIsBillPaidSuccess(false);
                    }}
                    className="w-full py-3 bg-stone-900 hover:bg-black text-white font-bold rounded-2xl text-xs transition shadow-md"
                  >
                    Done / Close Modal
                  </button>
                </div>
              ) : (
                <div className="space-y-3 pt-2">
                  {isSessionDetailLoading || sessionDetailError ? null : !hasBillableOrders && canCloseUnbillableSession ? (
                    <button
                      type="button"
                      onClick={handleCloseUnbillableSession}
                      disabled={isProcessingPayment}
                      className="w-full rounded-2xl bg-stone-900 py-3 text-xs font-bold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isProcessingPayment ? "Closing Session…" : "Close Session Without Payment"}
                    </button>
                  ) : !hasBillableOrders ? (
                    <p className="rounded-2xl border border-stone-200 bg-stone-50 p-3 text-xs text-stone-700">
                      This session is already closed or paid. Refresh the page before taking another action.
                    </p>
                  ) : (
                    <>
                  {generatedInvoice && (
                    <div className="p-3 bg-amber-50 border border-amber-300 rounded-2xl flex items-center justify-between text-xs">
                      <div>
                        <div className="font-bold text-amber-950">
                          Invoice #{generatedInvoice.invoice_number} (Draft Slip)
                        </div>
                        <div className="text-amber-800 text-[11px]">
                          Bill calculated. Ready to settle payment and free table.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => printInvoiceReceipt(generatedInvoice, sessionDetail?.orders)}
                        className="px-3 py-1.5 bg-[#ff7a00] hover:bg-[#e96f00] text-white rounded-xl font-bold shadow-xs transition flex items-center gap-1.5"
                      >
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="6 9 6 2 18 2 18 9" />
                          <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                          <rect x="6" y="14" width="12" height="8" />
                        </svg>
                        <span>Print Slip</span>
                      </button>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleGenerateBill}
                      className="py-3 px-4 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-2xl text-xs transition border border-stone-200 flex items-center justify-center gap-1.5"
                      title="Print bill slip for customer before payment"
                    >
                      <svg className="w-3.5 h-3.5 text-stone-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="6 9 6 2 18 2 18 9" />
                        <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                        <rect x="6" y="14" width="12" height="8" />
                      </svg>
                      <span>Print Bill Slip</span>
                    </button>

                    <button
                      type="button"
                      disabled={isProcessingPayment}
                      onClick={handleMarkAsPaid}
                      className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-2xl text-xs transition shadow-md hover:shadow-lg flex items-center justify-center gap-2 active:scale-98"
                    >
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      <span>
                        {isProcessingPayment ? "Recording Payment..." : "Mark as Paid, Generate Bill & Print"}
                      </span>
                    </button>
                  </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
