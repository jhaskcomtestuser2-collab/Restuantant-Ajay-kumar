"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { MenuItem, MenuCategory, RestaurantTable, Order, MenuItemVariant, MenuItemAddon, ServiceRequest } from "@/lib/types";
import CouponTickets, { type CouponOffer } from "./CouponTickets";
import BrandLogo from "@/components/BrandLogo";
import QRCodeSVG from "@/components/QRCodeSVG";
import { getDishImageUrl } from "@/lib/dish-image";

interface CustomerCartLine {
  id: string;
  item: MenuItem;
  quantity: number;
  special_instructions: string;
  selected_variant?: MenuItemVariant;
  selected_addons?: MenuItemAddon[];
}

interface AppliedCoupon {
  code: string;
  title: string;
  discount: number;
}

function createCartLineId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function DishPhoto({
  src,
  alt,
  width,
  height,
  className,
  loading = "lazy",
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  className: string;
  loading?: "eager" | "lazy";
}) {
  const [hasFailed, setHasFailed] = useState(!src.trim());

  if (hasFailed) {
    return (
      <div role="img" aria-label={`${alt} image unavailable`} className={`${className} flex items-center justify-center bg-linear-to-br from-amber-50 to-orange-100 p-3 text-center text-[10px] font-bold leading-tight text-amber-800`}>
        Photo coming soon
      </div>
    );
  }

  return (
    <Image
      src={getDishImageUrl(src, width, height)}
      alt={alt}
      className={className}
      loading={loading}
      width={width}
      height={height}
      onError={() => setHasFailed(true)}
    />
  );
}

export default function CustomerTableMenu({
  token,
}: {
  token: string;
}) {
  const [loading, setLoading] = useState(true);
  const [table, setTable] = useState<RestaurantTable | null>(null);
  const [restaurantName, setRestaurantName] = useState("Z CAFE & RESTRO");
  const [restaurantTagline, setRestaurantTagline] = useState("Good Food • Great Vibes • Together");
  const [restaurantAddress, setRestaurantAddress] = useState("Beur Jail Road, Anisabad, Patna");
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [activeOrders, setActiveOrders] = useState<Order[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(true);
  const [closedReason, setClosedReason] = useState<string | null>(null);
  const [openingHours, setOpeningHours] = useState<string | null>(null);
  const [taxPercentage, setTaxPercentage] = useState(5);

  // New Operational States (Feature 4 & 5)
  const [upiId, setUpiId] = useState("zcafe@upi");
  const [kitchenRushMode, setKitchenRushMode] = useState<"normal" | "busy" | "rush">("normal");
  const [rushPrepTimeMinutes, setRushPrepTimeMinutes] = useState(15);

  // Real-Time Table Service Call System (Feature 1)
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);

  // Filters & Search
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [isCategorySheetOpen, setIsCategorySheetOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [dietFilter, setDietFilter] = useState<"all" | "veg" | "non-veg">("all");
  const [chefSpecialOnly, setChefSpecialOnly] = useState(false);

  // Cart state
  const [cart, setCart] = useState<CustomerCartLine[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [orderNotes, setOrderNotes] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [offers, setOffers] = useState<CouponOffer[]>([]);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);

  // Item detail popup modal (Chef Customisation Sheet - Feature 3)
  const [selectedItemForModal, setSelectedItemForModal] = useState<MenuItem | null>(null);
  const [modalQuantity, setModalQuantity] = useState(1);
  const [modalInstructions, setModalInstructions] = useState("");
  const [selectedVariant, setSelectedVariant] = useState<MenuItemVariant | null>(null);
  const [selectedAddons, setSelectedAddons] = useState<MenuItemAddon[]>([]);

  // Customer Review & Rating Modal (Feature 2)
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewForm, setReviewForm] = useState<{ rating: number; tags: string[]; comment: string; name: string }>({
    rating: 5,
    tags: ["Delicious Taste"],
    comment: "",
    name: "",
  });
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  // Split Bill Calculator Modal (Feature 4)
  const [showSplitBillModal, setShowSplitBillModal] = useState(false);
  const [splitDiners, setSplitDiners] = useState(2);
  const [copiedUpi, setCopiedUpi] = useState(false);

  // Collapsed categories state for accordions
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});

  // Order Success & Live Dining Tracker State
  const [lastPlacedOrder, setLastPlacedOrder] = useState<Order | null>(null);
  const [showActiveOrdersModal, setShowActiveOrdersModal] = useState(false);
  const [assistanceToast, setAssistanceToast] = useState<{
    type: "server" | "water" | "cutlery" | "bill";
    message: string;
  } | null>(null);

  // Load customer phone from localStorage on mount (QC Bug Fix)
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedPhone = localStorage.getItem("zcafe_customer_phone");
      if (savedPhone) setCustomerPhone(savedPhone);
      const savedName = localStorage.getItem("zcafe_customer_name");
      if (savedName) setCustomerName(savedName);
    }
  }, []);

  const hasOpenDialog =
    Boolean(selectedItemForModal) ||
    isCartOpen ||
    isCategorySheetOpen ||
    showActiveOrdersModal ||
    showReviewModal ||
    showSplitBillModal;

  useEffect(() => {
    if (!hasOpenDialog) return;

    const dialog = document.querySelector<HTMLElement>('[data-active-dialog="true"]');
    if (!dialog) return;

    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    const focusableSelector =
      'summary, a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector));
    // BUG-041 Fix: Prioritize main input/action over arbitrary first element (e.g. close button)
    const preferredElement = isCartOpen ? dialog : dialog.querySelector<HTMLElement>('input:not([disabled]), textarea:not([disabled]), [data-autofocus="true"]') || focusable[0] || dialog;
    preferredElement.focus();
    document.body.style.overflow = "hidden";

    function closeDialog() {
      if (selectedItemForModal) setSelectedItemForModal(null);
      else if (isCartOpen) setIsCartOpen(false);
      else if (isCategorySheetOpen) setIsCategorySheetOpen(false);
      else if (showActiveOrdersModal) setShowActiveOrdersModal(false);
      else if (showReviewModal) setShowReviewModal(false);
      else if (showSplitBillModal) setShowSplitBillModal(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeDialog();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = Array.from(dialog?.querySelectorAll<HTMLElement>(focusableSelector) ?? [])
        .filter(element => element.getClientRects().length);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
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
  }, [hasOpenDialog, isCartOpen, isCategorySheetOpen, selectedItemForModal, showActiveOrdersModal, showReviewModal, showSplitBillModal]);

  // Quick preference presets for chef instructions
  const quickNotesPresets = [
    "Less Spicy",
    "Extra Spicy",
    "No Onion / Garlic",
    "Crispy & Well Done",
    "Less Oil",
    "Serve Hot",
  ];

  // Active service call for this table
  const activeServiceCall = useMemo(() => {
    return serviceRequests.find((r) => r.status === "pending" || r.status === "acknowledged") || null;
  }, [serviceRequests]);

  // Trigger real table service requests (Feature 1)
  const triggerTableService = async (type: "server" | "water" | "cutlery" | "bill") => {
    const tableNum = table?.table_number || "your table";
    const serviceMap = {
      server: { type: "server" as const, message: `Server alerted. A staff member is heading to ${tableNum}.` },
      water: { type: "water" as const, message: `Water requested. Fresh glasses are being brought to ${tableNum}.` },
      cutlery: { type: "cutlery" as const, message: `Cutlery & napkins requested for ${tableNum}. Coming right up.` },
      bill: { type: "bill" as const, message: `Bill requested. The manager is preparing ${tableNum}'s final check.` },
    };
    setAssistanceToast(serviceMap[type]);
    setTimeout(() => setAssistanceToast(null), 4500);

    try {
      const res = await fetch("/api/service-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          table_token: token,
          type,
          notes: `${serviceMap[type].type} requested via table QR`,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        if (d.request) {
          setServiceRequests((prev) => [d.request, ...prev.filter((r) => r.id !== d.request.id)]);
        }
      }
    } catch (e) {
      console.error("Failed to record service request", e);
    }
  };

  // Cancel pending table service call
  const handleCancelServiceRequest = async (requestId: string) => {
    try {
      await fetch(`/api/service-requests/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      });
      setServiceRequests((prev) => prev.filter((r) => r.id !== requestId));
    } catch (e) {
      console.error("Failed to cancel request", e);
    }
  };

  // Toggle Category Collapse
  const toggleCategoryCollapse = (catId: string) => {
    setCollapsedCategories((prev) => ({
      ...prev,
      [catId]: !prev[catId],
    }));
  };

  // Scroll to Category Section
  const scrollToCategory = (catId: string) => {
    setSelectedCategory(catId);
    setIsCategorySheetOpen(false);
    if (catId === "all") {
      window.scrollTo({ top: 320, behavior: "smooth" });
      return;
    }
    const elem = document.getElementById(`category-${catId}`);
    if (elem) {
      const yOffset = -140;
      // BUG-040 Fix: window.scrollY replaces deprecated window.pageYOffset
      const y = elem.getBoundingClientRect().top + window.scrollY + yOffset;
      window.scrollTo({ top: y, behavior: "smooth" });
    }
  };

  // Load table & restaurant menu
  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        setError(null);

        // Fetch table details and menu concurrently
        const [tableRes, menuRes] = await Promise.all([
          fetch(`/api/tables/by-token/${token}`),
          fetch("/api/menu", { cache: "no-store" }),
        ]);

        if (!tableRes.ok) {
          const errData = await tableRes.json();
          throw new Error(errData.error || "Failed to identify table from QR code.");
        }
        if (!menuRes.ok) {
          throw new Error("Failed to load restaurant menu.");
        }

        const [tableData, menuData] = await Promise.all([
          tableRes.json(),
          menuRes.json(),
        ]);

        setTable(tableData.table);
        setOffers(tableData.offers ?? []);
        if (tableData.settings?.name) setRestaurantName(tableData.settings.name);
        if (tableData.settings?.tagline) setRestaurantTagline(tableData.settings.tagline);
        if (tableData.settings?.address) {
          const rawAddr = tableData.settings.address;
          if (rawAddr.includes("Anisabad") || rawAddr.includes("Patna")) {
            setRestaurantAddress("Beur Jail Road, Anisabad, Patna");
          } else {
            setRestaurantAddress(rawAddr.split(",")[0] || rawAddr);
          }
        }
        if (typeof tableData.settings?.is_open === "boolean") setIsOpen(tableData.settings.is_open);
        if (tableData.settings?.closed_reason) setClosedReason(tableData.settings.closed_reason);
        if (tableData.settings?.opening_hours) setOpeningHours(tableData.settings.opening_hours);
        if (typeof tableData.settings?.tax_percentage === "number") setTaxPercentage(tableData.settings.tax_percentage);
        if (tableData.settings?.upi_id) setUpiId(tableData.settings.upi_id);
        if (tableData.settings?.kitchen_rush_mode) setKitchenRushMode(tableData.settings.kitchen_rush_mode);
        if (tableData.settings?.rush_prep_time_minutes) setRushPrepTimeMinutes(tableData.settings.rush_prep_time_minutes);
        if (tableData.activeOrders) setActiveOrders(tableData.activeOrders);
        if (tableData.serviceRequests) setServiceRequests(tableData.serviceRequests);

        setCategories(menuData.categories || []);
        setItems(menuData.items || []);
      } catch (err: unknown) {
        // BUG-055 Fix: safe error typing
        const msg = err instanceof Error ? err.message : "An unexpected error occurred.";
        setError(msg);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [token]);

  // Refresh active table orders and table service requests periodically (BUG-038 Fix)
  useEffect(() => {
    if (!token) return;
    const refresh = async () => {
      // Avoid hitting server when user has tab minimized or backgrounded
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const res = await fetch(`/api/tables/by-token/${token}`);
        if (res.ok) {
          const data = await res.json();
          if (typeof data.settings?.is_open === "boolean") {
            setIsOpen(data.settings.is_open);
            setClosedReason(data.settings.closed_reason ?? null);
            setOpeningHours(data.settings.opening_hours ?? null);
          }
          setOffers(data.offers ?? []);
          if (data.activeOrders) setActiveOrders(data.activeOrders);
          if (data.serviceRequests) setServiceRequests(data.serviceRequests);
          if (data.settings?.kitchen_rush_mode) setKitchenRushMode(data.settings.kitchen_rush_mode);
          if (data.settings?.rush_prep_time_minutes) setRushPrepTimeMinutes(data.settings.rush_prep_time_minutes);
        }
      } catch {
        // quiet polling error
      }
    };
    const interval = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [token]);

  // Helper to determine if an item is a Chef's Special (BUG-034 Fix)
  const isChefSpecial = (item: MenuItem & { is_chef_special?: boolean }) => {
    if (typeof item.is_chef_special === "boolean") return item.is_chef_special;
    const n = item.name.toLowerCase();
    return n.includes("signature") || n.includes("chef's special");
  };

  // Filter items
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (!item.is_available) return false;
      if (selectedCategory !== "all" && item.category_id !== selectedCategory) return false;
      if (dietFilter === "veg" && !item.is_vegetarian) return false;
      if (dietFilter === "non-veg" && item.is_vegetarian) return false;
      if (chefSpecialOnly && !isChefSpecial(item)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = item.name.toLowerCase().includes(q);
        const matchesDesc = item.description?.toLowerCase().includes(q);
        if (!matchesName && !matchesDesc) return false;
      }
      return true;
    });
  }, [items, selectedCategory, dietFilter, chefSpecialOnly, searchQuery]);

  // Group items by category for the accordion list
  const groupedCategorySections = useMemo(() => {
    if (selectedCategory !== "all") {
      const cat = categories.find((c) => c.id === selectedCategory);
      if (!cat) return [];
      return [
        {
          category: cat,
          items: filteredItems,
        },
      ];
    }

    return categories
      .map((cat) => {
        const catItems = filteredItems.filter((i) => i.category_id === cat.id);
        return {
          category: cat,
          items: catItems,
        };
      })
      .filter((group) => group.items.length > 0);
  }, [categories, filteredItems, selectedCategory]);

  const hasActiveMenuFilters =
    selectedCategory !== "all" ||
    dietFilter !== "all" ||
    chefSpecialOnly ||
    searchQuery.trim().length > 0;

  // Cart calculations with variants and addons (Feature 3)
  const getLineTotal = (line: CustomerCartLine) => {
    const base = line.selected_variant ? line.selected_variant.price : line.item.price;
    const addons = (line.selected_addons || []).reduce((sum, a) => sum + (Number(a.price) || 0), 0);
    return (base + addons) * line.quantity;
  };
  const cartItemCount = cart.reduce((sum, line) => sum + line.quantity, 0);
  const cartSubtotal = cart.reduce((sum, line) => sum + getLineTotal(line), 0);
  const gstAmount = Math.round(cartSubtotal * (taxPercentage / 100));
  const couponDiscount = appliedCoupon?.discount ?? 0;
  const grandTotal = Math.max(0, cartSubtotal + gstAmount - couponDiscount);

  const clearAppliedCouponForCartChange = () => {
    if (!appliedCoupon) return;
    setAppliedCoupon(null);
    setCouponError("Your cart changed. Apply the coupon again.");
  };

  const suggestedOffers = offers.filter(offer =>
    !activeOrders.some(order => order.status !== "rejected" && order.coupon_code === offer.code)
  ).sort((a, b) => {
    const eligibleA = !a.startsOn && cartSubtotal >= a.minimum;
    const eligibleB = !b.startsOn && cartSubtotal >= b.minimum;
    if (eligibleA && eligibleB) return b.discount - a.discount;
    if (eligibleA !== eligibleB) return eligibleA ? -1 : 1;
    return a.minimum - b.minimum;
  });

  const handleApplyCoupon = async (code = couponCode) => {
    if (!table || cartSubtotal <= 0 || isApplyingCoupon) return;
    setCouponError(null); // BUG-042 Fix: clear stale coupon error before regex check
    const normalizedCode = code.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{2,32}$/.test(normalizedCode)) {
      setCouponError("Enter a valid coupon code.");
      return;
    }

    try {
      setIsApplyingCoupon(true);
      const response = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          table_token: token,
          code: normalizedCode,
          subtotal: cartSubtotal,
          customer_phone: customerPhone || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to apply coupon.");
      setCouponCode(data.coupon.code);
      setAppliedCoupon({
        code: data.coupon.code,
        title: data.coupon.title,
        discount: Number(data.discount) || 0,
      });
    } catch (error) {
      setAppliedCoupon(null);
      setCouponError(error instanceof Error ? error.message : "Unable to apply coupon.");
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  // Open item modal
  const openItemModal = (item: MenuItem) => {
    const existing = cart.find((l) => l.item.id === item.id);
    setSelectedItemForModal(item);
    setModalQuantity(existing ? existing.quantity : 1);
    setModalInstructions(existing ? existing.special_instructions : "");
    if (item.variants && item.variants.length > 0) {
      setSelectedVariant(existing?.selected_variant || item.variants[0]);
    } else {
      setSelectedVariant(null);
    }
    setSelectedAddons(existing?.selected_addons || []);
  };

  // Add/Update in cart from modal
  const handleModalAddToCart = () => {
    if (!selectedItemForModal) return;
    clearAppliedCouponForCartChange();
    setCart((prev) => {
      const variantKey = selectedVariant ? selectedVariant.name : "";
      const addonsKey = (selectedAddons || []).map((a) => a.name).sort().join("|");
      const idx = prev.findIndex((l) => {
        const lVar = l.selected_variant ? l.selected_variant.name : "";
        const lAdd = (l.selected_addons || []).map((a) => a.name).sort().join("|");
        return l.item.id === selectedItemForModal.id && lVar === variantKey && lAdd === addonsKey;
      });

      if (idx !== -1) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          quantity: modalQuantity,
          special_instructions: modalInstructions.trim() || updated[idx].special_instructions,
        };
        return updated;
      } else {
        return [
          ...prev,
          {
            id: createCartLineId(),
            item: selectedItemForModal,
            quantity: modalQuantity,
            special_instructions: modalInstructions.trim(),
            selected_variant: selectedVariant || undefined,
            selected_addons: selectedAddons.length > 0 ? selectedAddons : undefined,
          },
        ];
      }
    });
    setSelectedItemForModal(null);
  };

  // Quick adjust from card stepper (BUG-033 Fix)
  const handleQuickAdd = (item: MenuItem, delta: number) => {
    const matchingLines = cart.filter((l) => l.item.id === item.id);
    if (
      (delta > 0 && item.variants && item.variants.length > 0) ||
      (delta > 0 && item.addons && item.addons.length > 0) ||
      matchingLines.length > 1
    ) {
      openItemModal(item);
      return;
    }

    clearAppliedCouponForCartChange();
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.item.id === item.id);
      if (idx !== -1) {
        const newQty = prev[idx].quantity + delta;
        if (newQty <= 0) {
          return prev.filter((_, i) => i !== idx);
        }
        const updated = [...prev];
        updated[idx] = { ...updated[idx], quantity: newQty };
        return updated;
      } else if (delta > 0) {
        return [...prev, { id: createCartLineId(), item, quantity: 1, special_instructions: "" }];
      }
      return prev;
    });
  };

  // Cart-drawer controls must act on this exact variant/add-on line, not just its base menu item.
  const updateCartLineQuantity = (lineId: string, delta: number) => {
    clearAppliedCouponForCartChange();
    setCart((prev) => {
      const lineIndex = prev.findIndex((line) => line.id === lineId);
      if (lineIndex === -1) return prev;
      const quantity = prev[lineIndex].quantity + delta;
      if (quantity <= 0) return prev.filter((line) => line.id !== lineId);
      const updated = [...prev];
      updated[lineIndex] = { ...updated[lineIndex], quantity };
      return updated;
    });
  };

  const removeCartLine = (lineId: string) => {
    clearAppliedCouponForCartChange();
    setCart((prev) => prev.filter((line) => line.id !== lineId));
  };

  // Submit Customer Review (Feature 2)
  const handleSubmitReview = async () => {
    if (!reviewForm.rating || reviewForm.rating < 1) return;
    try {
      setIsSubmittingReview(true);
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          table_token: token,
          rating: reviewForm.rating,
          tags: reviewForm.tags,
          comment: reviewForm.comment.trim(),
          customer_name: reviewForm.name.trim() || undefined,
          customer_phone: customerPhone || undefined,
        }),
      });
      if (res.ok) {
        setReviewSubmitted(true);
        setTimeout(() => {
          setShowReviewModal(false);
          setReviewSubmitted(false);
        }, 2200);
      }
    } catch (e) {
      console.error("Failed to submit review", e);
    } finally {
      setIsSubmittingReview(false);
    }
  };

  // Copy UPI ID Helper (Feature 4)
  const handleCopyUpi = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(upiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    }
  };

  // Submit order to kitchen KDS
  const handlePlaceOrder = async () => {
    if (cart.length === 0 || !table) return;
    if (!isOpen) {
      setAssistanceToast({ type: "server", message: closedReason || "Online QR ordering is currently closed by restaurant management." });
      return;
    }
    const phoneForOrder = customerPhone.trim();
    const nameForOrder = customerName.trim().replace(/\s+/g, " ");
    const cleanDigits = phoneForOrder.replace(/\D/g, "");
    if (Boolean(phoneForOrder) !== Boolean(nameForOrder) || (phoneForOrder && cleanDigits.length < 10)) {
      const input = document.getElementById(nameForOrder ? "customer-phone" : "customer-name");
      const details = input?.closest("details");
      if (details) details.open = true;
      input?.focus();
      if (!phoneForOrder || !nameForOrder) {
        setAssistanceToast({ type: "server", message: "Enter both your name and phone number, or leave both blank." });
        return;
      }
      setAssistanceToast({ type: "server", message: "Enter a valid 10-digit phone number to track your table orders." });
      return;
    }
    try {
      setIsSubmitting(true);
      // Remember an entered phone number, but do not restore one the guest cleared.
      if (typeof window !== "undefined") {
        if (phoneForOrder) localStorage.setItem("zcafe_customer_phone", phoneForOrder);
        else localStorage.removeItem("zcafe_customer_phone");
        if (nameForOrder) localStorage.setItem("zcafe_customer_name", nameForOrder);
        else localStorage.removeItem("zcafe_customer_name");
      }

      const payload = {
        table_token: token,
        customer_phone: phoneForOrder || undefined,
        customer_name: nameForOrder || undefined,
        coupon_code: appliedCoupon?.code,
        notes: orderNotes.trim() || undefined,
        items: cart.map((line) => ({
          menu_item_id: line.item.id,
          quantity: line.quantity,
          special_instructions: line.special_instructions || undefined,
          selected_variant: line.selected_variant ? { name: line.selected_variant.name, price: line.selected_variant.price } : undefined,
          selected_addons: line.selected_addons ? line.selected_addons.map((a) => ({ name: a.name, price: a.price })) : undefined,
        })),
      };

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to place order.");
      }

      const data = await res.json();
      setLastPlacedOrder(data.order);
      // Instantly update active orders state so customer sees it immediately (QC Bug Fix)
      if (data.order) {
        setActiveOrders((prev) => [data.order, ...prev.filter((o) => o.id !== data.order.id)]);
      }
      setCart([]);
      setOrderNotes("");
      setCouponCode("");
      setAppliedCoupon(null);
      setCouponError(null);
      setIsCartOpen(false);

      // Refresh active orders from server
      const updatedTableRes = await fetch(`/api/tables/by-token/${token}`);
      if (updatedTableRes.ok) {
        const updatedData = await updatedTableRes.json();
        if (updatedData.activeOrders) setActiveOrders(updatedData.activeOrders);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not place order. Please try again.";
      if (appliedCoupon && message.toLowerCase().includes("coupon")) {
        setAppliedCoupon(null);
        setCouponError(message);
      } else {
        // BUG-037 Fix: Non-blocking toast notification replaces browser alert()
        setAssistanceToast({ type: "server", message });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Professional FSSAI Veg Symbol
  const VegIcon = () => (
    <span
      className="w-4 h-4 rounded-[3px] border-[1.5px] border-[#107c41] flex items-center justify-center p-[2px] bg-white shrink-0 shadow-2xs"
      title="Pure Vegetarian"
    >
      <span className="w-2 h-2 rounded-full bg-[#107c41]" />
    </span>
  );

  // Professional FSSAI Non-Veg Symbol
  const NonVegIcon = () => (
    <span
      className="w-4 h-4 rounded-[3px] border-[1.5px] border-[#c0392b] flex items-center justify-center p-[2px] bg-white shrink-0 shadow-2xs"
      title="Non-Vegetarian"
    >
      <span className="w-0 h-0 border-l-[3.5px] border-l-transparent border-r-[3.5px] border-r-transparent border-b-[6px] border-b-[#c0392b]" />
    </span>
  );

  // Toast Icon Renderer (Professional SVGs)
  const renderToastIcon = (type: "server" | "water" | "cutlery" | "bill") => {
    switch (type) {
      case "server":
        return (
          <svg className="w-5 h-5 text-amber-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
        );
      case "water":
        return (
          <svg className="w-5 h-5 text-cyan-400 shrink-0" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
          </svg>
        );
      case "cutlery":
        return (
          <svg className="w-5 h-5 text-emerald-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v7a3 3 0 003 3v6m3-16v7a3 3 0 01-3 3m10-10v16m0-16a3 3 0 013 3v4a3 3 0 01-3 3" />
          </svg>
        );
      case "bill":
        return (
          <svg className="w-5 h-5 text-amber-300 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
          </svg>
        );
    }
  };

  // Loading Screen
  if (loading) {
    return (
      <div className="app-shell flex min-h-screen flex-col items-center justify-center p-6 text-center" role="status" aria-live="polite">
        <BrandLogo compact size="xl" className="mb-4 animate-pulse justify-center" />
        <h2 className="text-xl font-display font-black text-stone-900 tracking-wide">
          Connecting to Table...
        </h2>
        <p className="text-amber-700 font-medium text-xs mt-1">Preparing your table menu</p>
      </div>
    );
  }

  // Error Screen
  if (error || !table) {
    return (
      <div className="app-shell flex min-h-screen items-center justify-center p-4">
        <div className="surface-card w-full max-w-md p-8 text-center">
          <div className="w-16 h-16 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mx-auto mb-4 text-2xl font-bold">
            !
          </div>
          <h2 className="text-xl font-display font-black text-stone-900 mb-2">Invalid Table QR</h2>
          <p className="text-stone-600 text-sm mb-6">{error || "This QR code is either invalid or expired."}</p>
          <Link
            href="/"
            className="primary-button px-6 text-sm"
          >
            Go to Restaurant Home
          </Link>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // DINE-IN ORDER SENT CONFIRMATION SCREEN
  // -------------------------------------------------------------
  if (lastPlacedOrder) {
    return (
      <div className="app-shell flex min-h-screen items-center justify-center p-4">
        <div className="surface-card w-full max-w-md p-6 text-center animate-in fade-in zoom-in-95 duration-200 sm:p-8">
          <BrandLogo size="md" className="justify-center mb-4" />
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-3xl border border-emerald-200 bg-emerald-50 text-emerald-600 shadow-xs">
            <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>

          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-black uppercase tracking-widest text-emerald-700">
            Order Sent to Kitchen
          </span>

          <h1 className="text-2xl font-display font-black text-stone-900 mt-3 mb-1">
            Order Transmitted
          </h1>
          <p className="text-stone-500 text-xs font-mono">
            Ticket <strong className="text-stone-800">#ORD-{lastPlacedOrder.order_number}</strong> • {table.table_number}
          </p>

          <div className="bg-[#f7f7f7] border border-[#e8e8e8] rounded-2xl p-4 my-5 text-left space-y-2.5">
            <div className="flex justify-between items-center pb-2 border-b border-[#e8e8e8]">
              <span className="text-xs font-bold text-stone-600">Table Assignment</span>
              <span className="px-3 py-1 bg-[#ff7a00] text-white rounded-full text-xs font-black shadow-xs">
                {table.table_number}
              </span>
            </div>
            <p className="text-xs text-stone-600 leading-relaxed">
              Your order has been routed directly to the kitchen display. The chef is preparing your dishes fresh to order.
            </p>
            <div className="flex justify-between items-center text-xs font-bold pt-1 text-stone-800">
              <span>Order Amount:</span>
              <span className="text-base font-black text-[#ff7a00]">₹{lastPlacedOrder.subtotal.toFixed(0)}</span>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              onClick={() => setLastPlacedOrder(null)}
              className="primary-button w-full text-sm"
            >
              <span>Order More Dishes</span>
              <span>&rarr;</span>
            </button>
            <button
              onClick={() => {
                setLastPlacedOrder(null);
                setShowActiveOrdersModal(true);
              }}
              className="secondary-button w-full text-xs"
            >
              Track Live Table Orders ({activeOrders.length})
            </button>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // DEDICATED RESTAURANT DIGITAL DINE-IN MENU VIEW
  // -------------------------------------------------------------
  return (
    <div className="app-shell min-w-0 overflow-x-clip pb-36 font-sans">
      {/* Toast Alert for Table Concierge Requests */}
      {assistanceToast && (
        <div className="fixed top-4 inset-x-4 max-w-md mx-auto z-50 bg-[#202020] text-stone-100 px-4 py-3 rounded-2xl shadow-2xl border border-[#484848] text-xs font-medium flex items-center gap-3 animate-in slide-in-from-top-3">
          {renderToastIcon(assistanceToast.type)}
          <span className="flex-1 text-stone-100">{assistanceToast.message}</span>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* RESPONSIVE DINE-IN NAVIGATION                                 */}
      {/* ------------------------------------------------------------- */}
      <header className="sticky top-0 z-30 border-b border-orange-950/5 bg-[#fffaf5]/90 px-2.5 py-2 text-[#242424] backdrop-blur-xl sm:px-4">
        <div className="mx-auto max-w-4xl overflow-hidden rounded-2xl border border-[#eadfd5] bg-white/95 shadow-[0_12px_34px_rgba(54,39,27,.10)]">
          <div className="flex min-h-[68px] items-center gap-1.5 px-2.5 sm:gap-3 sm:px-4">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2.5">
              <BrandLogo
                name={restaurantName}
                subtitle={`${restaurantAddress.toUpperCase()} · DINE-IN`}
                size="md"
                href={null}
                className="min-w-0 max-w-[8.5rem] shrink sm:max-w-sm"
              />
              <span className="inline-flex min-h-9 shrink-0 items-center rounded-full border border-[#ffd7b0] bg-[#fff3e8] px-2 text-[10px] font-black uppercase tracking-wide text-[#bd5700] sm:min-h-10 sm:px-3 sm:text-xs">
                {table.table_number}
              </span>
            </div>

            <div className="hidden items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-2 text-[11px] font-bold shadow-2xs md:flex">
              {kitchenRushMode === "rush" ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-rose-500" aria-hidden="true" />
                  <span className="text-rose-700">Rush · ~{rushPrepTimeMinutes || 35} min</span>
                </>
              ) : kitchenRushMode === "busy" ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
                  <span className="text-amber-800">Busy · ~25 min</span>
                </>
              ) : (
                <>
                  <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                  <span className="text-emerald-800">Fast · ~15 min</span>
                </>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setShowReviewModal(true)}
                className="inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 text-xs font-bold text-amber-900 shadow-2xs transition hover:bg-amber-100 active:scale-[0.98] sm:px-3"
                aria-label="Rate your dining experience"
                title="Rate your dining experience"
              >
                <span className="text-base leading-none text-amber-500" aria-hidden="true">★</span>
                <span className="hidden sm:inline">Rate</span>
              </button>

              {activeOrders.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowActiveOrdersModal(true)}
                  className="primary-button min-h-11 px-2.5 text-xs sm:px-4"
                  aria-label={`View ${activeOrders.length} active ${activeOrders.length === 1 ? "order" : "orders"}`}
                >
                  <span className="h-2 w-2 rounded-full bg-emerald-300 animate-pulse" aria-hidden="true" />
                  <span className="hidden xs:inline">Orders</span>
                  <span>({activeOrders.length})</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex min-h-9 items-center justify-between gap-3 border-t border-stone-100 bg-[#fcfaf8] px-3 text-[10px] font-bold sm:px-4 md:hidden">
            <span className="uppercase tracking-[0.14em] text-stone-500">Kitchen status</span>
            {kitchenRushMode === "rush" ? (
              <span className="inline-flex items-center gap-1.5 text-rose-700"><span className="h-2 w-2 rounded-full bg-rose-500" aria-hidden="true" />Rush · ~{rushPrepTimeMinutes || 35} min</span>
            ) : kitchenRushMode === "busy" ? (
              <span className="inline-flex items-center gap-1.5 text-amber-800"><span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />Busy · ~25 min</span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-emerald-800"><span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />Fast · ~15 min</span>
            )}
          </div>
        </div>

        {/* Real-time Table Service Alert Banner */}
        {activeServiceCall && (
          <div className="mx-auto mt-2 max-w-4xl">
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3 py-2 text-xs font-medium border shadow-xs animate-in slide-in-from-top-1 sm:flex-nowrap sm:gap-3 sm:px-4 ${
                activeServiceCall.status === "acknowledged"
                  ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                  : "bg-amber-50 border-amber-300 text-amber-950 animate-pulse"
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500/20 text-xs font-bold text-amber-900">
                  {activeServiceCall.status === "acknowledged" ? "✓" : "!"}
                </span>
                <span>
                  <strong className="uppercase">{activeServiceCall.type}:</strong>{" "}
                  {activeServiceCall.status === "acknowledged"
                    ? "Staff member acknowledged and is heading to your table!"
                    : "Service request placed. An attendant has been notified."}
                </span>
              </div>
              {activeServiceCall.status === "pending" && (
                <button
                  type="button"
                  onClick={() => handleCancelServiceRequest(activeServiceCall.id)}
                  className="text-[11px] underline font-bold hover:text-red-700 shrink-0"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* ------------------------------------------------------------- */}
      {/* RESTAURANT IS CLOSED / ORDERING PAUSED TOP HERO LAYER         */}
      {/* ------------------------------------------------------------- */}
      {!isOpen && (
        <section className="mx-auto max-w-3xl px-4 pb-2 pt-4" aria-labelledby="ordering-paused-title">
          <div className="relative overflow-hidden rounded-3xl border border-rose-200 bg-[#fff8f6] p-5 shadow-[0_16px_40px_rgba(127,29,29,0.10)] sm:p-7">
            <div className="absolute inset-x-5 top-0 h-1 rounded-b-full bg-gradient-to-r from-rose-500 via-[#ff7a00] to-amber-400" />

            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex min-h-8 items-center gap-2 rounded-full border border-rose-200 bg-rose-100 px-3 text-xs font-black uppercase tracking-wider text-rose-800">
                  <span className="h-2 w-2 rounded-full bg-rose-600" aria-hidden="true" />
                  Ordering paused
                </span>
                {openingHours && (
                  <span className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-700 shadow-xs">
                    Hours: <span className="font-mono text-stone-950">{openingHours}</span>
                  </span>
                )}
              </div>

              <div>
                <h2 id="ordering-paused-title" className="font-display text-2xl font-black tracking-tight text-stone-950 sm:text-3xl">
                  Ordering is paused
                </h2>
                <p className="mt-2 max-w-xl text-sm font-medium leading-6 text-stone-600 sm:text-base">
                  {closedReason || `Online ordering for ${table?.table_number || "this table"} is unavailable right now.`}
                </p>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-white px-4 py-3 text-sm leading-5 text-stone-700">
                <svg aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[#d86400]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <circle cx="12" cy="12" r="10" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01" />
                </svg>
                <p>You can still browse the menu. This page checks for updates automatically.</p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SEARCH & DIETARY TOGGLES (VEG / NON-VEG / CHEF'S SPECIALS)     */}
      {/* ------------------------------------------------------------- */}
      {(items.length > 0 || categories.length > 0) && (
        <div className="max-w-3xl mx-auto px-4 pt-3 pb-2 space-y-2.5">
          {/* Search Field */}
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search dishes, curries, breads, beverages..."
              className="form-field w-full py-2.5 pl-10 pr-11 text-xs shadow-sm sm:text-sm"
            />
            <span className="absolute left-3.5 top-3 text-stone-400">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </span>
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-full font-bold text-stone-400 hover:bg-[#fff3e8] hover:text-[#ff7a00]"
              >
                &times;
              </button>
            )}
          </div>

          {/* Dietary Filters: All, Pure Veg, Non-Veg, Chef's Specials */}
          <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
            <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-[#e8e8e8] bg-[#f7f7f7] p-1" role="group" aria-label="Dietary filters">
              {/* All Dishes */}
              <button
                type="button"
                onClick={() => {
                  setDietFilter("all");
                  setChefSpecialOnly(false);
                }}
                aria-pressed={dietFilter === "all" && !chefSpecialOnly}
                className={`min-h-10 rounded-full px-3 text-xs font-bold transition ${
                  dietFilter === "all" && !chefSpecialOnly
                    ? "bg-[#ff7a00] text-white shadow-xs"
                    : "text-stone-600 hover:bg-white hover:text-[#ff7a00]"
                }`}
              >
                All Menu
              </button>

              {/* Pure Veg */}
              <button
                type="button"
                onClick={() => setDietFilter((prev) => (prev === "veg" ? "all" : "veg"))}
                aria-pressed={dietFilter === "veg"}
                className={`flex min-h-10 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold transition ${
                  dietFilter === "veg"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-emerald-700 hover:bg-white"
                }`}
              >
                <span className="w-3.5 h-3.5 rounded-[3px] border border-emerald-400 flex items-center justify-center p-[2px]">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                </span>
                <span>Veg</span>
              </button>

              {/* Non-Veg */}
              <button
                type="button"
                onClick={() => setDietFilter((prev) => (prev === "non-veg" ? "all" : "non-veg"))}
                aria-pressed={dietFilter === "non-veg"}
                className={`flex min-h-10 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold transition ${
                  dietFilter === "non-veg"
                    ? "bg-rose-700 text-white shadow-xs"
                    : "text-rose-700 hover:bg-white"
                }`}
              >
                <span className="w-3.5 h-3.5 rounded-[3px] border border-rose-400 flex items-center justify-center p-[2px]">
                  <span className="w-0 h-0 border-l-[3px] border-l-transparent border-r-[3px] border-r-transparent border-b-[5px] border-b-rose-400" />
                </span>
                <span>Non-Veg</span>
              </button>

              {/* Chef Specials Toggle */}
              <button
                type="button"
                onClick={() => setChefSpecialOnly((prev) => !prev)}
                aria-pressed={chefSpecialOnly}
                className={`flex min-h-10 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold transition ${
                  chefSpecialOnly
                    ? "bg-[#ff7a00] text-white shadow-xs"
                    : "text-[#b65300] hover:bg-white"
                }`}
              >
                <svg className="w-3 h-3 fill-current" viewBox="0 0 24 24">
                  <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
                </svg>
                <span>Chef Specials</span>
              </button>
            </div>

            {/* Clear filters if active */}
            {(dietFilter !== "all" || chefSpecialOnly || searchQuery) && (
              <button
                onClick={() => {
                  setDietFilter("all");
                  setChefSpecialOnly(false);
                  setSearchQuery("");
                }}
                className="ml-auto min-h-10 shrink-0 rounded-full px-3 text-xs font-bold text-[#d86400] hover:bg-[#fff3e8]"
              >
                Reset
              </button>
            )}
          </div>

        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MAIN RESTAURANT DINE-IN CONTAINER */}
      {/* ------------------------------------------------------------- */}
      <main className="max-w-3xl mx-auto px-4 pt-4">
        {/* Current table summary */}
        <div className="surface-card mb-5 p-5">
          <div className="flex justify-between items-start gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#d86400]">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Your table</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-display font-black text-stone-900 mt-1">
                {table.table_number}
              </h1>
              <p className="mt-1 text-sm leading-5 text-stone-600">
                {isOpen
                  ? "Order from your phone and pay at the table after dining."
                  : "Browse the menu now. Ordering will reopen during business hours."}
              </p>
            </div>

            <div className="text-right shrink-0">
              <span className="inline-flex min-h-8 items-center rounded-xl border border-stone-200 bg-stone-100 px-3 text-xs font-bold text-stone-800">
                {table.seating_capacity} seats
              </span>
            </div>
          </div>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* RESTAURANT MENU ITEMS BY CATEGORY */}
        {/* ------------------------------------------------------------- */}
        {groupedCategorySections.length === 0 ? (
          <div className="surface-card px-6 py-12 text-center" role="status" aria-live="polite">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#fff3e8]">
              <svg aria-hidden="true" className="h-7 w-7 text-[#d86400]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <h3 className="font-display text-xl font-black text-stone-950">
              {hasActiveMenuFilters ? "No matching dishes" : "Menu is being updated"}
            </h3>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-5 text-stone-500">
              {hasActiveMenuFilters
                ? "Try a different search or clear the selected filters."
                : "There are no dishes available right now. Please check again shortly."}
            </p>
            {hasActiveMenuFilters && (
              <button
                type="button"
                onClick={() => {
                  setDietFilter("all");
                  setChefSpecialOnly(false);
                  setSearchQuery("");
                  setSelectedCategory("all");
                }}
                className="primary-button mx-auto mt-5 px-5 text-sm"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {groupedCategorySections.map(({ category, items: catItems }) => {
              const isCollapsed = collapsedCategories[category.id];
              return (
                <section
                  key={category.id}
                  id={`category-${category.id}`}
                  className="surface-card p-4 sm:p-5"
                >
                  {/* Category Header with Item Count & Collapse */}
                  <button
                    type="button"
                    onClick={() => toggleCategoryCollapse(category.id)}
                    aria-expanded={!isCollapsed}
                    className="group flex w-full select-none items-center justify-between border-b border-[#e8e8e8] pb-3 text-left"
                  >
                    <div className="flex items-center gap-2">
                      <h2 className="text-base sm:text-lg font-display font-black text-stone-900 tracking-tight group-hover:text-[#ff7a00] transition">
                        {category.name}
                      </h2>
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#f1f1f1] text-stone-600">
                        {catItems.length}
                      </span>
                    </div>
                    <span
                      className={`text-xs text-stone-400 transition-transform duration-200 font-bold ${
                        isCollapsed ? "rotate-180" : ""
                      }`}
                    >
                      ▲
                    </span>
                  </button>

                  {/* Dishes inside this Category */}
                  {!isCollapsed && (
                    <div className="divide-y divide-[#eeeeee]">
                      {catItems.map((item) => {
                        const cartLines = cart.filter((line) => line.item.id === item.id);
                        const inCart = cartLines.length > 0;
                        const cartItemQuantity = cartLines.reduce((total, line) => total + line.quantity, 0);
                        const isSpecial = isChefSpecial(item);

                        return (
                          <div
                            key={item.id}
                            className="flex justify-between gap-3 sm:gap-4 py-5 group"
                          >
                            {/* Left: Veg/Non-veg icon, Title, Price, Description */}
                            <div className="flex-1 pr-2">
                              {/* Veg / Non-Veg Indicator + Chef Special Badge */}
                              <div className="flex items-center gap-2 mb-1.5">
                                {item.is_vegetarian ? <VegIcon /> : <NonVegIcon />}
                                {isSpecial && (
                                  <span className="text-[10px] font-black tracking-wider text-amber-900 bg-amber-50 border border-amber-300 px-2 py-0.5 rounded-md uppercase flex items-center gap-1">
                                    <svg className="w-2.5 h-2.5 fill-amber-600" viewBox="0 0 24 24">
                                      <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
                                    </svg>
                                    <span>Chef Special</span>
                                  </span>
                                )}
                              </div>

                              {/* Dish Title */}
                              <button
                                type="button"
                                onClick={() => openItemModal(item)}
                                className="text-left font-display text-sm font-bold leading-snug text-stone-900 transition hover:text-[#ff7a00] sm:text-base"
                              >
                                {item.name}
                              </button>

                              {/* Price */}
                              <div className="mt-1 text-sm font-black text-stone-900">
                                ₹{item.price}
                              </div>

                              {/* Description */}
                              <p className="text-xs text-stone-500 line-clamp-2 mt-1.5 leading-relaxed">
                                {item.description || "Prepared fresh to order with our kitchen spices and ingredients."}
                              </p>
                            </div>

                            {/* Right: Food Image + The In-House ADD Stepper Button */}
                            <div className="relative w-[124px] sm:w-[144px] shrink-0 flex flex-col items-center">
                              <button
                                type="button"
                                onClick={() => openItemModal(item)}
                                aria-label={`View ${item.name} details`}
                                className="group h-[100px] w-[124px] overflow-hidden rounded-2xl border border-stone-200/80 bg-stone-100 shadow-xs sm:h-[110px] sm:w-[144px]"
                              >
                                <DishPhoto
                                  src={item.image_url}
                                  alt={item.name}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                  loading="lazy"
                                  width={288}
                                  height={220}
                                />
                              </button>

                              {/* The Clean Dining ADD Button / Stepper */}
                              {inCart ? (
                                <div className="absolute -bottom-3 left-1/2 z-10 flex h-11 w-28 -translate-x-1/2 items-center justify-between rounded-full border border-[#ff7a00] bg-white px-1 font-black text-[#ff7a00] shadow-md">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleQuickAdd(item, -1);
                                    }}
                                    aria-label={`Remove one ${item.name}`}
                                    className="flex h-10 w-10 items-center justify-center rounded-full text-base text-[#ff7a00] hover:bg-[#fff3e8] active:scale-90"
                                  >
                                    &minus;
                                  </button>
                                  <span className="text-stone-950 font-black text-xs">
                                    {cartItemQuantity}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleQuickAdd(item, 1);
                                    }}
                                    aria-label={`Add one ${item.name}`}
                                    className="flex h-10 w-10 items-center justify-center rounded-full text-base text-[#ff7a00] hover:bg-[#fff3e8] active:scale-90"
                                  >
                                    +
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => openItemModal(item)}
                                  className="absolute -bottom-3 left-1/2 z-10 flex h-11 w-28 -translate-x-1/2 items-center justify-center gap-1 rounded-full border border-[#ff7a00]/40 bg-white text-xs font-bold uppercase tracking-wider text-[#ff7a00] shadow-sm transition-all hover:border-[#ff7a00] hover:bg-[#fff3e8] hover:shadow-md active:scale-95"
                                >
                                  <span>ADD</span>
                                  <span className="text-[11px] font-black text-amber-500">+</span>
                                </button>
                              )}

                              {/* Customise Indicator */}
                              <span className="text-[9px] font-bold text-stone-400 uppercase tracking-wider mt-3.5">
                                Customise
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}

            {/* Dining Footer */}
            <footer className="mt-14 mb-8 pt-8 border-t border-stone-200/80 text-center space-y-2.5">
              <div className="flex justify-center">
                <BrandLogo size="sm" subtitle="GOOD FOOD • GREAT VIBES • TOGETHER" />
              </div>
              <p className="text-[11px] font-semibold text-stone-500">
                Fresh Food • Made to Order • Table Service
              </p>
              <div className="flex items-center justify-center gap-2 text-[11px] text-stone-500">
                <span>Support & Assistance:</span>
                <a href="mailto:contact@zcaferestro.in" className="font-bold text-[#ff7a00] hover:underline">
                  contact@zcaferestro.in
                </a>
              </div>
            </footer>
          </div>
        )}
      </main>

      {categories.length > 0 && (
        <div className={`fixed inset-x-0 z-40 flex justify-center px-4 ${cartItemCount > 0 ? "bottom-24 sm:bottom-28" : "bottom-4"}`}>
          <button
            type="button"
            onClick={() => setIsCategorySheetOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={isCategorySheetOpen}
            className="inline-flex min-h-12 items-center gap-2 rounded-full border border-stone-200 bg-stone-950 px-5 text-sm font-black text-white shadow-xl transition hover:bg-stone-800 focus:outline-none focus:ring-4 focus:ring-orange-200"
          >
            <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" /></svg>
            Categories
          </button>
        </div>
      )}

      {isCategorySheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/60 p-0 backdrop-blur-xs animate-in fade-in duration-150" onMouseDown={() => setIsCategorySheetOpen(false)}>
          <div data-active-dialog="true" role="dialog" aria-modal="true" aria-labelledby="category-sheet-title" tabIndex={-1} className="w-full rounded-t-3xl bg-white p-5 shadow-2xl animate-in slide-in-from-bottom-6 sm:mx-auto sm:mb-4 sm:max-w-xl sm:rounded-3xl" onMouseDown={(event) => event.stopPropagation()}>
            <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-stone-200" />
            <div className="mb-4 flex items-center justify-between gap-3">
              <div><p className="text-xs font-black uppercase tracking-wider text-[#d86400]">Browse menu</p><h2 id="category-sheet-title" className="font-display text-xl font-black text-stone-950">Choose a category</h2></div>
              <button type="button" onClick={() => setIsCategorySheetOpen(false)} className="min-h-11 rounded-full px-4 text-sm font-bold text-stone-700 hover:bg-stone-100">Done</button>
            </div>
            <div className="grid max-h-[55vh] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
              <button type="button" onClick={() => scrollToCategory("all")} aria-pressed={selectedCategory === "all"} className={`min-h-12 rounded-2xl border px-3 text-left text-sm font-bold transition ${selectedCategory === "all" ? "border-[#ff7a00] bg-[#fff3e8] text-[#b65300]" : "border-stone-200 bg-white text-stone-700 hover:border-[#ff7a00]"}`}>All dishes <span className="text-xs opacity-70">({items.length})</span></button>
              {categories.map((cat) => {
                const count = items.filter((item) => item.category_id === cat.id && item.is_available).length;
                const isSelected = selectedCategory === cat.id;
                return <button key={cat.id} type="button" onClick={() => scrollToCategory(cat.id)} aria-pressed={isSelected} className={`min-h-12 rounded-2xl border px-3 py-2 text-left text-sm font-bold leading-5 transition ${isSelected ? "border-[#ff7a00] bg-[#fff3e8] text-[#b65300]" : "border-stone-200 bg-white text-stone-700 hover:border-[#ff7a00]"}`}>{cat.name} <span className="text-xs opacity-70">({count})</span></button>;
              })}
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* FLOATING BOTTOM TABLE ORDER BAR */}
      {/* ------------------------------------------------------------- */}
      {cartItemCount > 0 && (
        <div className="fixed bottom-3 inset-x-3 z-40 max-w-3xl mx-auto">
          <div className="flex animate-in items-center justify-between rounded-3xl border border-[#e8e8e8] bg-white p-3 text-[#242424] shadow-2xl slide-in-from-bottom-3 sm:p-3.5">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#d86400]">
                {table.table_number} ORDER • {cartItemCount} {cartItemCount > 1 ? "ITEMS" : "ITEM"}
              </div>
              <div className="text-base font-black text-[#242424] sm:text-lg">
                ₹{cartSubtotal.toFixed(0)} <span className="text-xs font-normal text-stone-500">+ 5% GST</span>
              </div>
            </div>

            <button
              onClick={() => setIsCartOpen(true)}
              className="primary-button px-5 text-xs uppercase tracking-wider sm:text-sm"
            >
              <span>VIEW ORDER</span>
              <span>&rarr;</span>
            </button>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* CHEF CUSTOMISATION SHEET */}
      {/* ------------------------------------------------------------- */}
      {selectedItemForModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150">
          <div data-active-dialog="true" role="dialog" aria-modal="true" aria-labelledby="item-dialog-title" tabIndex={-1} className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl animate-in slide-in-from-bottom-6 sm:rounded-3xl">
            {/* Modal Image Header */}
            <div className="relative h-48 sm:h-56 bg-stone-100 shrink-0">
              <DishPhoto
                src={selectedItemForModal.image_url}
                alt={selectedItemForModal.name}
                className="w-full h-full object-cover"
                width={768}
                height={512}
                loading="eager"
              />
              <button
                onClick={() => setSelectedItemForModal(null)}
                aria-label="Close"
                className="absolute right-3.5 top-3.5 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-black/80"
              >
                &times;
              </button>
              <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 shadow-sm">
                {selectedItemForModal.is_vegetarian ? <VegIcon /> : <NonVegIcon />}
                <span className="text-stone-800">
                  {selectedItemForModal.is_vegetarian ? "Vegetarian" : "Non-Vegetarian"}
                </span>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4">
              <div>
                <h3 id="item-dialog-title" className="font-display font-black text-xl text-stone-900">
                  {selectedItemForModal.name}
                </h3>
                <p className="text-stone-600 text-xs mt-1 leading-relaxed">
                  {selectedItemForModal.description || "Prepared fresh to order in our kitchen."}
                </p>
                <div className="mt-2 text-base font-black text-[#ff7a00]">
                  ₹{(selectedVariant ? selectedVariant.price : selectedItemForModal.price) + selectedAddons.reduce((s, a) => s + (Number(a.price) || 0), 0)} per portion
                </div>
              </div>

              {/* Portion Variants (Feature 3) */}
              {selectedItemForModal.variants && selectedItemForModal.variants.length > 0 && (
                <div className="pt-2 border-t border-[#eeeeee]">
                  <label className="text-xs font-bold text-stone-700 block mb-1.5 uppercase tracking-wide">
                    Choose Portion Size
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {selectedItemForModal.variants.map((v) => {
                      const isSel = selectedVariant?.name === v.name;
                      return (
                        <button
                          key={v.id || v.name}
                          type="button"
                          onClick={() => setSelectedVariant(v)}
                          className={`p-2.5 rounded-xl text-xs font-bold border transition flex items-center justify-between ${
                            isSel
                              ? "border-[#ff7a00] bg-[#fff5eb] text-[#ff7a00] shadow-2xs"
                              : "border-stone-200 bg-stone-50 hover:bg-white text-stone-700"
                          }`}
                        >
                          <span>{v.name}</span>
                          <span className="font-black">₹{v.price}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Add-ons / Modifiers (Feature 3) */}
              {selectedItemForModal.addons && selectedItemForModal.addons.length > 0 && (
                <div className="pt-2 border-t border-[#eeeeee]">
                  <label className="text-xs font-bold text-stone-700 block mb-1.5 uppercase tracking-wide">
                    Add Extras &amp; Modifiers
                  </label>
                  <div className="space-y-1.5">
                    {selectedItemForModal.addons.map((addon) => {
                      const isChecked = selectedAddons.some((a) => a.name === addon.name);
                      return (
                        <label
                          key={addon.id || addon.name}
                          className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition ${
                            isChecked
                              ? "border-[#ff7a00] bg-[#fff8f2] text-stone-900"
                              : "border-stone-200 bg-stone-50 hover:bg-white text-stone-700"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {
                                if (isChecked) {
                                  setSelectedAddons((prev) => prev.filter((a) => a.name !== addon.name));
                                } else {
                                  setSelectedAddons((prev) => [...prev, addon]);
                                }
                              }}
                              className="rounded border-stone-300 text-[#ff7a00] focus:ring-[#ff7a00]"
                            />
                            <span className="font-semibold">{addon.name}</span>
                          </div>
                          <span className="font-bold text-[#ff7a00]">+₹{addon.price}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quantity Stepper */}
              <div className="pt-3 border-t border-[#eeeeee] flex items-center justify-between">
                <span className="text-xs font-bold text-stone-600 uppercase tracking-wide">
                  Quantity
                </span>
                <div className="flex items-center border border-stone-300 rounded-xl overflow-hidden bg-[#f7f7f7]">
                  <button
                    type="button"
                    onClick={() => setModalQuantity((q) => Math.max(1, q - 1))}
                    className="w-9 h-9 flex items-center justify-center text-lg font-bold hover:bg-stone-200 transition text-stone-700"
                  >
                    &minus;
                  </button>
                  <span className="w-9 text-center font-black text-stone-900 text-sm">
                    {modalQuantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setModalQuantity((q) => q + 1)}
                    className="w-9 h-9 flex items-center justify-center text-lg font-bold hover:bg-stone-200 transition text-stone-700"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Chef Cooking Preferences */}
              <div>
                <label className="text-xs font-bold text-stone-600 uppercase tracking-wide block mb-1.5">
                  Chef Cooking Preferences
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {quickNotesPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        const current = modalInstructions;
                        if (!current.includes(preset)) {
                          setModalInstructions(current ? `${current}, ${preset}` : preset);
                        }
                      }}
                      className="px-2.5 py-1 rounded-xl bg-[#f1f1f1] hover:bg-[#e9e9e9] text-[11px] font-semibold text-stone-800 transition border border-[#dedede]"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Special Instructions */}
              <div className="space-y-1.5">
                <textarea
                  value={modalInstructions}
                  onChange={(e) => setModalInstructions(e.target.value)}
                  placeholder="Special instructions for kitchen (e.g. less salt, warm water)..."
                  rows={2}
                  className="w-full text-xs p-3 border border-stone-300 rounded-xl focus:outline-none focus:border-[#ff7a00] bg-stone-50 text-stone-800"
                />
              </div>

              {/* Add to Table Order CTA */}
              <button
                type="button"
                onClick={handleModalAddToCart}
                className="w-full py-3.5 bg-[#ff7a00] hover:bg-[#e96f00] text-white rounded-2xl font-bold shadow-lg shadow-[#ff7a00]/20 transition flex items-center justify-between px-5 active:scale-95 text-sm"
              >
                <span>Add to Table Order</span>
                <span>
                  ₹{(((selectedVariant ? selectedVariant.price : selectedItemForModal.price) + selectedAddons.reduce((s, a) => s + (Number(a.price) || 0), 0)) * modalQuantity).toFixed(0)}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TABLE 5 CART & KITCHEN TRANSMISSION DRAWER */}
      {/* ------------------------------------------------------------- */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end animate-in fade-in duration-200">
          <div data-active-dialog="true" role="dialog" aria-modal="true" aria-labelledby="cart-dialog-title" tabIndex={-1} className="flex h-dvh w-full max-w-md flex-col justify-between bg-white shadow-2xl animate-in slide-in-from-right duration-300">
            {/* Drawer Header */}
            <div className="px-4 py-3 shrink-0 border-b border-[#2d2824] flex items-center justify-between bg-[#141210] text-white">
              <div className="flex items-center gap-3">
                <BrandLogo compact size="sm" inverse />
                <div>
                  <span className="text-[10px] text-amber-400 font-bold uppercase tracking-wider">
                    Your order
                  </span>
                  <h3 id="cart-dialog-title" className="text-base font-display font-extrabold text-white flex items-center gap-2">
                    <span>{table.table_number}</span>
                    <span className="text-xs font-normal text-stone-400">
                      ({cartItemCount} item{cartItemCount > 1 ? "s" : ""})
                    </span>
                  </h3>
                </div>
              </div>
              <button
                onClick={() => setIsCartOpen(false)}
                aria-label="Close"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 font-bold text-stone-200 hover:bg-white/20"
              >
                &times;
              </button>
            </div>

            {/* Cart Items List */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 space-y-3 bg-[#f8f6f3]">
              {cart.map((line) => (
                <div
                  key={line.id}
                  className="bg-white border border-[#e8e8e8] rounded-2xl p-3.5 flex flex-col gap-2 shadow-xs"
                >
                  <div className="flex items-start gap-3">
                    {line.item.image_url && (
                      <DishPhoto src={line.item.image_url} alt={line.item.name} width={128} height={128} className="size-14 shrink-0 rounded-xl object-cover" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-stone-900 text-sm flex items-center gap-1.5 flex-wrap">
                        {line.item.is_vegetarian ? <VegIcon /> : <NonVegIcon />}
                        <span>{line.item.name}</span>
                        {line.selected_variant && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-extrabold text-[10px] border border-amber-300">
                            {line.selected_variant.name}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-stone-500 mt-0.5">
                        ₹{line.selected_variant ? line.selected_variant.price : line.item.price} each
                      </div>
                      {line.selected_addons && line.selected_addons.length > 0 && (
                        <div className="text-[11px] text-stone-600 mt-1 bg-stone-100 px-2 py-0.5 rounded-md">
                          + {line.selected_addons.map((a) => `${a.name} (+₹${a.price})`).join(", ")}
                        </div>
                      )}
                    </div>

                    <div className="text-right">
                      <div className="font-black text-stone-900 text-sm">
                        ₹{getLineTotal(line).toFixed(0)}
                      </div>
                    </div>
                  </div>

                  {line.special_instructions && (
                    <div className="text-xs bg-amber-50 text-amber-900 px-2.5 py-1 rounded-xl border border-amber-200/60 font-medium">
                      Note: {line.special_instructions}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-[#eeeeee]">
                    <button
                      onClick={() => removeCartLine(line.id)}
                      className="min-h-11 text-xs text-rose-700 hover:text-rose-800 font-bold"
                    >
                      Remove
                    </button>

                    {/* Stepper */}
                    <div className="flex items-center border border-stone-300 rounded-xl overflow-hidden bg-white">
                      <button
                        aria-label={`Decrease quantity of ${line.item.name}`}
                        onClick={() => updateCartLineQuantity(line.id, -1)}
                        className="size-11 font-bold hover:bg-orange-100 transition text-stone-900"
                      >
                        &minus;
                      </button>
                      <span className="px-2 text-xs font-black text-stone-900">
                        {line.quantity}
                      </span>
                      <button
                        aria-label={`Increase quantity of ${line.item.name}`}
                        onClick={() => updateCartLineQuantity(line.id, 1)}
                        className="size-11 font-bold hover:bg-orange-100 transition text-stone-900"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              <div className="divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white px-4 shadow-xs">
                <details className="group">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-stone-800">
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-4 text-orange-700">
                      <path d="M4 5h9M4 10h6M4 15h4M4 20h15M12 16l1-4 7-7 3 3-7 7z" />
                    </svg>
                    {orderNotes.trim() ? "Edit kitchen note" : "Add a kitchen note"}
                    <span aria-hidden="true" className="ml-auto text-xl font-normal group-open:rotate-45">+</span>
                  </summary>
                  <input aria-label="Instructions for waiter or chef" type="text" value={orderNotes}
                    onChange={e => setOrderNotes(e.target.value)} placeholder="E.g. Please bring warm water"
                    className="mb-3 w-full rounded-xl border border-stone-300 bg-stone-50 p-3 text-base focus:border-orange-500" />
                </details>
                <details className="group">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-stone-800">
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-4 text-orange-700">
                      <circle cx="12" cy="7" r="4" /><path d="M4 21v-2a8 6 0 0 1 16 0v2" />
                    </svg>
                    Name &amp; phone <span className="text-xs font-normal text-stone-500">{customerName && customerPhone ? "Added" : customerName || customerPhone ? "Incomplete" : "Optional"}</span>
                    <span aria-hidden="true" className="ml-auto text-xl font-normal group-open:rotate-45">+</span>
                  </summary>
                  <div className="space-y-2 pb-4">
                    <p className="text-xs text-stone-600">Enter both for order tracking and loyalty rewards.</p>
                    <input id="customer-name" aria-label="Your name" autoComplete="name" value={customerName} onChange={e => setCustomerName(e.target.value.slice(0, 80))} placeholder="Your full name" className="w-full rounded-xl border border-stone-300 bg-stone-50 p-3 text-base focus:border-orange-500" />
                    <input id="customer-phone" aria-label="Phone number" type="tel" autoComplete="tel" inputMode="numeric" value={customerPhone} onChange={e => setCustomerPhone(e.target.value.replace(/[^0-9+ ]/g, "").slice(0, 16))} placeholder="10-digit mobile number" className="w-full rounded-xl border border-stone-300 bg-stone-50 p-3 text-base focus:border-orange-500" />
                  </div>
                </details>
              </div>

              <div className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs">
                <h3 className="flex items-center gap-2 text-sm font-bold text-stone-900">
                  <svg aria-hidden="true" className="size-5 text-orange-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M3 5h18v4a3 3 0 0 0 0 6v4H3v-4a3 3 0 0 0 0-6zM9 15l6-6" />
                    <circle cx="9" cy="9" r=".6" /><circle cx="15" cy="15" r=".6" />
                  </svg>
                  Coupons &amp; offers
                </h3>
                {appliedCoupon ? (
                  <div role="status" className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-black text-emerald-900">{appliedCoupon.code} applied</p>
                      <p className="truncate text-[11px] text-emerald-700">You save ₹{couponDiscount.toLocaleString("en-IN")}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponCode("");
                        setCouponError(null);
                      }}
                      className="min-h-11 shrink-0 rounded-xl px-3 text-xs font-bold text-rose-700 hover:bg-rose-50"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <form
                    className="mt-2 flex gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      handleApplyCoupon();
                    }}
                  >
                    <input
                      id="coupon-code"
                      type="text"
                      value={couponCode}
                      onChange={(event) => {
                        setCouponCode(event.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 32));
                        setCouponError(null);
                      }}
                      placeholder="Enter coupon code"
                      autoComplete="off"
                      aria-label="Coupon code"
                      aria-describedby={couponError ? "coupon-error" : undefined}
                      className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-stone-50 px-3 text-base font-semibold placeholder:font-normal outline-none focus:border-orange-500"
                    />
                    <button
                      type="submit"
                      disabled={isApplyingCoupon || couponCode.trim().length < 2}
                      className="min-h-11 shrink-0 rounded-xl bg-stone-900 px-4 text-xs font-black text-white transition hover:bg-[#ff7a00] disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-600"
                    >
                      {isApplyingCoupon ? "Checking…" : "Apply"}
                    </button>
                  </form>
                )}
                {!appliedCoupon && suggestedOffers.length > 0 && (
                  <CouponTickets offers={suggestedOffers} subtotal={cartSubtotal} busy={isApplyingCoupon} apply={handleApplyCoupon} />
                )}
                {couponError && (
                  <p id="coupon-error" role="alert" className="mt-2 text-xs font-medium text-rose-700">
                    {couponError}
                  </p>
                )}
              </div>

              <div className="bg-white p-4 rounded-2xl border border-[#e8e8e8] space-y-2 text-xs shadow-xs">
                <div className="font-extrabold text-stone-800 uppercase tracking-wider text-[11px] pb-1 border-b border-[#e8e8e8]">
                  Bill summary
                </div>
                <div className="flex justify-between text-stone-600">
                  <span>Item Subtotal</span>
                  <span className="font-bold text-stone-900">₹{cartSubtotal.toFixed(0)}</span>
                </div>
                <div className="flex justify-between text-stone-600">
                  <span>GST ({taxPercentage}%)</span>
                  <span className="font-bold text-stone-900">₹{gstAmount}</span>
                </div>
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Coupon ({appliedCoupon?.code})</span>
                    <span className="font-bold">−₹{couponDiscount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span>
                  </div>
                )}
                <div className="flex justify-between text-stone-600">
                  <span>Dine-In Service</span>
                  <span className="font-bold text-emerald-700">Free</span>
                </div>
                <div className="pt-2 border-t border-[#e8e8e8] flex justify-between text-sm font-black text-stone-900">
                  <span>Estimated Total</span>
                  <span className="text-[#ff7a00]">₹{grandTotal.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span>
                </div>
              </div>

              <p className="px-2 text-center text-xs leading-5 text-stone-600">
                A manager confirms your order before cooking. Pay after your meal.
              </p>
            </div>

            {/* Cart Footer Send Button */}
            <div className="shrink-0 border-t border-stone-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                disabled={isSubmitting || isApplyingCoupon || cart.length === 0 || !isOpen}
                onClick={handlePlaceOrder}
                className="w-full py-4 bg-[#ff8b26] hover:bg-[#ff9d47] disabled:bg-stone-200 disabled:text-stone-600 text-stone-950 rounded-2xl font-extrabold shadow-md shadow-orange-100 transition flex items-center justify-between px-5 text-sm active:scale-95"
              >
                <span>{!isOpen ? "Ordering Closed" : isSubmitting ? "Sending…" : "Send to kitchen"}</span>
                <span>₹{grandTotal.toLocaleString("en-IN", { maximumFractionDigits: 2 })} &rarr;</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* LIVE TABLE ORDERS STATUS TRACKER MODAL */}
      {/* ------------------------------------------------------------- */}
      {showActiveOrdersModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div data-active-dialog="true" role="dialog" aria-modal="true" aria-labelledby="orders-dialog-title" tabIndex={-1} className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex justify-between items-center pb-3 border-b border-[#e8e8e8]">
              <div>
                <span className="text-xs font-bold text-[#ff7a00] uppercase tracking-wider">
                  Live Dining Tracker
                </span>
                <h3 id="orders-dialog-title" className="text-lg font-display font-black text-stone-900">
                  {table.table_number} Orders ({activeOrders.length})
                </h3>
              </div>
              <button
                onClick={() => setShowActiveOrdersModal(false)}
                aria-label="Close"
                className="icon-button shrink-0 font-bold text-stone-700"
              >
                &times;
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-4">
              {activeOrders.length === 0 ? (
                <div className="text-center py-8 text-stone-500 text-xs">
                  No active orders recorded for this session yet.
                </div>
              ) : (
                activeOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="border border-[#e8e8e8] rounded-2xl p-4 bg-[#f7f7f7] space-y-3"
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-mono font-black text-xs text-stone-800">
                        Ticket #ORD-{ord.order_number}
                      </span>
                      <span
                        className={`text-[10px] px-2.5 py-0.5 rounded-full font-black uppercase ${
                          ord.status === "placed"
                            ? "bg-amber-100 text-amber-900 border border-amber-300"
                            : ord.status === "accepted" || ord.status === "sent_to_kitchen"
                            ? "bg-blue-100 text-blue-900 border border-blue-300"
                            : ord.status === "preparing"
                            ? "bg-amber-100 text-amber-900 border border-amber-300 animate-pulse"
                            : ord.status === "ready"
                            ? "bg-emerald-100 text-emerald-900 border border-emerald-300"
                            : ord.status === "completed"
                            ? "bg-stone-200 text-stone-700"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {ord.status === "placed"
                          ? "1. Received by Manager"
                          : ord.status === "accepted"
                          ? "2. Manager Confirmed"
                          : ord.status === "preparing"
                          ? "3. Chef Cooking"
                          : ord.status === "ready"
                          ? "4. Food Ready"
                          : "Served"}
                      </span>
                    </div>

                    {/* Items breakdown with variants and add-ons */}
                    <div className="text-xs space-y-1.5 pt-1">
                      {ord.items?.map((it) => (
                        <div key={it.id} className="flex justify-between text-stone-700">
                          <span className="font-medium">
                            {it.quantity}× {it.item_name}
                            {it.selected_variant && !it.item_name.endsWith(` (${it.selected_variant.name})`)
                              ? ` (${it.selected_variant.name})`
                              : ""}
                          </span>
                          <span className="font-bold text-stone-900">₹{it.line_total}</span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-[#e8e8e8] flex justify-between text-xs font-black text-stone-900">
                      <span>Order Subtotal:</span>
                      <span className="text-[#ff7a00]">₹{ord.subtotal}</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Live Table Running Bill & Action Tools (Feature 2 & 4) */}
            {activeOrders.length > 0 && (
              <div className="pt-3 border-t border-[#e8e8e8] space-y-3">
                <div className="bg-[#f7f7f7] rounded-2xl p-3.5 border border-[#e8e8e8] flex justify-between items-center text-xs">
                  <div>
                    <span className="text-stone-500 block text-[10px] uppercase font-bold tracking-wider">Session Total</span>
                    <span className="text-base font-black text-stone-900">
                      ₹{Math.round(activeOrders.reduce((s, o) => s + (o.subtotal || 0), 0) * (1 + taxPercentage / 100))}
                    </span>
                    <span className="text-[10px] text-stone-400 ml-1.5">(incl. {taxPercentage}% GST)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowActiveOrdersModal(false);
                      setShowSplitBillModal(true);
                    }}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs shadow-xs flex items-center gap-1.5 active:scale-95 transition"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                    </svg>
                    <span>Split Bill</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowActiveOrdersModal(false);
                      setShowReviewModal(true);
                    }}
                    className="flex-1 py-2.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-2xs"
                  >
                    <span>Rate Dining Experience</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowActiveOrdersModal(false)}
                    className="flex-1 py-2.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-xs font-bold transition"
                  >
                    Order More Dishes
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SPLIT BILL CALCULATOR & DYNAMIC UPI QR MODAL (Feature 4) */}
      {/* ------------------------------------------------------------- */}
      {showSplitBillModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div data-active-dialog="true" role="dialog" aria-modal="true" aria-labelledby="split-title" tabIndex={-1} className="flex max-h-[90vh] w-full max-w-md flex-col rounded-3xl bg-white p-5 shadow-2xl">
            <div className="flex justify-between items-center pb-3 border-b border-[#e8e8e8]">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                  Smart Bill Splitter
                </span>
                <h3 id="split-title" className="text-lg font-display font-black text-stone-900 mt-1">
                  Split Table Bill
                </h3>
              </div>
              <button
                onClick={() => setShowSplitBillModal(false)}
                aria-label="Close"
                className="icon-button shrink-0 font-bold text-stone-700"
              >
                &times;
              </button>
            </div>

            <div className="py-4 space-y-4 overflow-y-auto">
              {(() => {
                const totalActiveSub = activeOrders.reduce((sum, o) => sum + (o.subtotal || 0), 0);
                const tableTotalWithTax = totalActiveSub > 0 ? Math.round(totalActiveSub * (1 + taxPercentage / 100)) : grandTotal;
                const perHead = Math.max(1, Math.round(tableTotalWithTax / Math.max(1, splitDiners)));
                const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(restaurantName)}&am=${perHead}&cu=INR&tn=Table%20${table?.table_number}%20Split%20Payment`;

                return (
                  <>
                    <div className="bg-[#f7f7f7] border border-[#e8e8e8] rounded-2xl p-4 text-center">
                      <span className="text-xs text-stone-500 font-medium">Table Total Bill</span>
                      <div className="text-2xl font-black text-stone-900 mt-0.5">₹{tableTotalWithTax}</div>
                      <span className="text-[11px] text-stone-400">Includes all served food items &amp; {taxPercentage}% GST</span>
                    </div>

                    {/* Diners Count Stepper */}
                    <div className="flex items-center justify-between p-3.5 bg-white border border-stone-200 rounded-2xl shadow-2xs">
                      <div>
                        <span className="text-xs font-bold text-stone-800 block">Number of Diners</span>
                        <span className="text-[11px] text-stone-500">Split equally among friends</span>
                      </div>
                      <div className="flex items-center border border-stone-300 rounded-xl overflow-hidden bg-[#f7f7f7]">
                        <button
                          type="button"
                          onClick={() => setSplitDiners((d) => Math.max(1, d - 1))}
                          className="w-10 h-10 flex items-center justify-center font-bold text-lg hover:bg-stone-200 transition text-stone-700"
                        >
                          &minus;
                        </button>
                        <span className="w-10 text-center font-black text-stone-900 text-sm">
                          {splitDiners}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSplitDiners((d) => Math.min(20, d + 1))}
                          className="w-10 h-10 flex items-center justify-center font-bold text-lg hover:bg-stone-200 transition text-stone-700"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* Per Person Amount Display */}
                    <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-center">
                      <span className="text-xs font-bold text-emerald-800 uppercase tracking-wide">Each Person Pays</span>
                      <div className="text-3xl font-black text-emerald-700 my-1">
                        ₹{perHead}
                      </div>
                      <p className="text-[11px] text-emerald-900/80">Equally split among {splitDiners} {splitDiners === 1 ? "person" : "diners"}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowSplitBillModal(false)}
                      className="w-full py-3.5 bg-stone-900 hover:bg-stone-800 text-white rounded-2xl font-bold text-center block text-sm transition"
                    >
                      Done
                    </button>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* CUSTOMER REVIEW & RATING MODAL (Feature 2) */}
      {/* ------------------------------------------------------------- */}
      {showReviewModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div data-active-dialog="true" role="dialog" aria-modal="true" aria-labelledby="review-title" tabIndex={-1} className="flex max-h-[90vh] w-full max-w-md flex-col rounded-3xl bg-white p-5 shadow-2xl">
            <div className="flex justify-between items-center pb-3 border-b border-[#e8e8e8]">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                  Guest Feedback
                </span>
                <h3 id="review-title" className="text-lg font-display font-black text-stone-900 mt-1">
                  Rate Your Experience
                </h3>
              </div>
              <button
                onClick={() => setShowReviewModal(false)}
                aria-label="Close"
                className="icon-button shrink-0 font-bold text-stone-700"
              >
                &times;
              </button>
            </div>

            {reviewSubmitted ? (
              <div className="py-12 text-center space-y-3">
                <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-3xl font-bold">
                  ✓
                </div>
                <h4 className="text-lg font-black text-stone-900">Thank You For Your Review!</h4>
                <p className="text-xs text-stone-500 max-w-xs mx-auto">
                  Your compliments and feedback have been shared directly with our culinary team and manager.
                </p>
              </div>
            ) : (
              <div className="py-4 space-y-4 overflow-y-auto">
                {/* Star Rating Interactive Bar */}
                <div className="text-center py-2 bg-stone-50 rounded-2xl border border-stone-200">
                  <span className="text-xs text-stone-500 block mb-1 font-medium">How was your food and service?</span>
                  <div className="flex items-center justify-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewForm((prev) => ({ ...prev, rating: star }))}
                        className="text-3xl sm:text-4xl transition transform active:scale-125 focus:outline-none"
                      >
                        <span className={star <= reviewForm.rating ? "text-amber-400" : "text-stone-300"}>
                          ★
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="text-xs font-bold text-stone-700 mt-1">
                    {reviewForm.rating === 5 && "Outstanding & Delicious!"}
                    {reviewForm.rating === 4 && "Very Good!"}
                    {reviewForm.rating === 3 && "Good Experience"}
                    {reviewForm.rating === 2 && "Could Be Better"}
                    {reviewForm.rating === 1 && "Needs Urgent Improvement"}
                  </div>
                </div>

                {/* Compliment Chips */}
                <div>
                  <label className="text-xs font-bold text-stone-700 block mb-1.5 uppercase tracking-wide">
                    What did you love most?
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      "Delicious Taste",
                      "Hot & Fresh",
                      "Fast Kitchen",
                      "Polite Staff",
                      "Great Value",
                      "Clean Ambience",
                      "Authentic Spice",
                    ].map((tag) => {
                      const isSelected = reviewForm.tags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => {
                            setReviewForm((prev) => ({
                              ...prev,
                              tags: isSelected
                                ? prev.tags.filter((t) => t !== tag)
                                : [...prev.tags, tag],
                            }));
                          }}
                          className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition ${
                            isSelected
                              ? "bg-[#ff7a00] text-white border-[#ff7a00] shadow-2xs"
                              : "bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100"
                          }`}
                        >
                          {isSelected ? "✓ " : "+ "}
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Guest Name & Notes */}
                <div className="space-y-2">
                  <div>
                    <label className="text-xs font-bold text-stone-700 block mb-1">Your Name (Optional)</label>
                    <input
                      type="text"
                      value={reviewForm.name}
                      onChange={(e) => setReviewForm((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="e.g. Rahul Sharma"
                      className="w-full text-xs p-2.5 border border-stone-300 rounded-xl bg-stone-50 focus:outline-none focus:border-[#ff7a00]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-stone-700 block mb-1">Feedback / Special Compliments</label>
                    <textarea
                      value={reviewForm.comment}
                      onChange={(e) => setReviewForm((prev) => ({ ...prev, comment: e.target.value }))}
                      placeholder="Tell us what you liked or how we can make your next visit even better..."
                      rows={3}
                      className="w-full text-xs p-2.5 border border-stone-300 rounded-xl bg-stone-50 focus:outline-none focus:border-[#ff7a00]"
                    />
                  </div>
                </div>

                {/* Submit Review CTA */}
                <button
                  type="button"
                  disabled={isSubmittingReview}
                  onClick={handleSubmitReview}
                  className="w-full py-3.5 bg-[#ff7a00] hover:bg-[#e96f00] text-white rounded-2xl font-bold shadow-lg shadow-[#ff7a00]/20 text-sm active:scale-95 transition"
                >
                  {isSubmittingReview ? "Submitting..." : "Submit Review"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
