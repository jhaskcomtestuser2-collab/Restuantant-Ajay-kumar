"use client";

import React, { useEffect, useState, useCallback, useRef, useMemo } from "react";
import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";
import { Order, OrderStatus, MenuItem, OrderItem } from "@/lib/types";

function getKitchenItemName(item: OrderItem) {
  if (!item.selected_variant) return item.item_name;
  const variantSuffix = ` (${item.selected_variant.name})`;
  return item.item_name.endsWith(variantSuffix)
    ? item.item_name.slice(0, -variantSuffix.length)
    : item.item_name;
}

export default function KitchenDisplaySystem() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "new" | "preparing" | "ready">("all");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [currentTime, setCurrentTime] = useState<string>("");
  const [isVerifyingAuth, setIsVerifyingAuth] = useState(true);
  const [isChefDarkMode, setIsChefDarkMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Rush Mode state
  const [rushMode, setRushMode] = useState<"normal" | "busy" | "rush">("normal");
  const [isUpdatingRush, setIsUpdatingRush] = useState(false);

  // Menu item availability state
  const [showStockModal, setShowStockModal] = useState(false);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [stockSearch, setStockSearch] = useState("");
  const [stockCategory, setStockCategory] = useState("all");
  const [togglingItemId, setTogglingItemId] = useState<string | null>(null);

  // Audio Context & Order Count Refs to eliminate re-render thrashing
  const audioContextRef = useRef<AudioContext | null>(null);
  const lastOrderCountRef = useRef<number>(0);
  const isFetchingRef = useRef<boolean>(false);

  // 1. Session check on mount
  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error("Session expired");
        if (active) setIsVerifyingAuth(false);
      })
      .catch(() => {
        window.location.href = "/auth?redirect=/kitchen";
      });
    return () => { active = false; };
  }, []);

  // 2. High-precision live clock
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  // 3. Culinary Chime Audio
  const playChime = useCallback(() => {
    if (!soundEnabled) return;
    try {
      if (typeof window !== "undefined") {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = audioContextRef.current || new AudioCtx();
        audioContextRef.current = ctx;

        if (ctx.state === "suspended") {
          ctx.resume();
        }

        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);

        osc1.type = "sine";
        osc2.type = "sine";
        osc1.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
        osc2.frequency.setValueAtTime(880, ctx.currentTime + 0.12); // A5

        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);

        osc1.start(ctx.currentTime);
        osc2.start(ctx.currentTime + 0.12);
        osc1.stop(ctx.currentTime + 0.6);
        osc2.stop(ctx.currentTime + 0.6);
      }
    } catch {
      // Audio autoplay restrictions
    }
  }, [soundEnabled]);

  // 4. Fast, Lightweight Kitchen Order Fetcher (No dependency churn)
  const fetchKitchenOrders = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      const res = await fetch("/api/orders?status=active_kitchen", { cache: "no-store" });
      if (!res.ok) throw new Error("Kitchen orders stream unavailable.");
      const data = await res.json();
      const newOrders: Order[] = data.orders || [];

      // Audio alert if new orders arrived
      if (lastOrderCountRef.current > 0 && newOrders.length > lastOrderCountRef.current) {
        playChime();
      }
      lastOrderCountRef.current = newOrders.length;
      setOrders(newOrders);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kitchen orders stream unavailable.");
    } finally {
      isFetchingRef.current = false;
      setLoading(false);
    }
  }, [playChime]);

  // 5. Fetch Settings & Menu Items once
  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data.settings?.kitchen_rush_mode) {
          setRushMode(data.settings.kitchen_rush_mode);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const fetchMenuItems = useCallback(async () => {
    try {
      const res = await fetch("/api/menu?all=true", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const catList: { id: string; name: string }[] = data.categories || [];
        const catMap = new Map(catList.map((c) => [c.id, c.name]));
        const itemsWithCategories: MenuItem[] = (data.items || []).map((it: MenuItem) => ({
          ...it,
          category_name: it.category_name || catMap.get(it.category_id) || "Dishes",
        }));
        setMenuItems(itemsWithCategories);
      }
    } catch {
      // ignore
    }
  }, []);

  // 6. Fast polling loop (2000ms for near real-time order notifications)
  useEffect(() => {
    if (isVerifyingAuth) return;
    fetchKitchenOrders();
    fetchSettings();
    fetchMenuItems();

    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchKitchenOrders();
    }, 12000);
    return () => clearInterval(interval);
  }, [isVerifyingAuth, fetchKitchenOrders, fetchSettings, fetchMenuItems]);

  // 7. Optimistic Status Updates for 0ms Perceived Latency
  const updateStatus = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingOrderId(orderId);
    // Instant optimistic UI update
    setOrders((prev) =>
      nextStatus === "completed" || nextStatus === "rejected"
        ? prev.filter((o) => o.id !== orderId)
        : prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
    );

    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error("Could not update order status.");
      // Background re-sync
      fetchKitchenOrders();
    } catch (e) {
      console.error("Error updating order status", e);
      setError(e instanceof Error ? e.message : "Could not update order status.");
      fetchKitchenOrders();
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // 8. Update Rush Hour Mode
  const updateRushMode = async (mode: "normal" | "busy" | "rush") => {
    setIsUpdatingRush(true);
    setRushMode(mode);
    try {
      await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kitchen_rush_mode: mode }),
      });
    } catch (e) {
      console.error("Failed to update rush mode", e);
    } finally {
      setIsUpdatingRush(false);
    }
  };

  // 9. Menu item availability toggle
  const toggleStock = async (item: MenuItem) => {
    setTogglingItemId(item.id);
    const newStatus = !item.is_available;
    // Optimistic toggle
    setMenuItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, is_available: newStatus } : i))
    );
    try {
      await fetch(`/api/menu/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_available: newStatus }),
      });
    } catch (e) {
      console.error("Failed to toggle stock", e);
      fetchMenuItems();
    } finally {
      setTogglingItemId(null);
    }
  };

  // 10. Toggle Fullscreen Mode
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  // 11. Memoized Calculations & Filtered Data
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (filter === "new") return o.status === "accepted" || o.status === "sent_to_kitchen";
      if (filter === "preparing") return o.status === "preparing";
      if (filter === "ready") return o.status === "ready";
      return true;
    });
  }, [orders, filter]);

  const newOrdersCount = useMemo(() => orders.filter((o) => o.status === "accepted" || o.status === "sent_to_kitchen").length, [orders]);
  const prepOrdersCount = useMemo(() => orders.filter((o) => o.status === "preparing").length, [orders]);
  const readyOrdersCount = useMemo(() => orders.filter((o) => o.status === "ready").length, [orders]);
  const outOfStockCount = useMemo(() => menuItems.filter((i) => !i.is_available).length, [menuItems]);

  const getElapsedMinutes = (created_at: string) => {
    return Math.floor((Date.now() - new Date(created_at).getTime()) / 60000);
  };

  const getElapsedTimeBadge = (created_at: string) => {
    const diffMin = getElapsedMinutes(created_at);
    const emeraldColor = isChefDarkMode
      ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/40"
      : "bg-emerald-500/10 text-emerald-700 border-emerald-400/40";
    const amberColor = isChefDarkMode
      ? "bg-amber-500/15 text-amber-300 border-amber-400/50"
      : "bg-amber-500/15 text-amber-800 border-amber-400/50";
    const roseColor = isChefDarkMode
      ? "bg-rose-500/20 text-rose-300 border-rose-400/60 animate-pulse font-black"
      : "bg-rose-500/15 text-rose-800 border-rose-400/60 animate-pulse font-black";
    if (diffMin <= 0) return { label: "Just now", color: emeraldColor };
    if (diffMin < 10) return { label: `${diffMin}m ago`, color: emeraldColor };
    if (diffMin < 20) return { label: `${diffMin}m ago`, color: amberColor };
    return { label: `${diffMin}m ago (Delayed)`, color: roseColor };
  };

  const categories = useMemo(() => {
    return Array.from(new Set(menuItems.map((i) => i.category_name).filter((name): name is string => Boolean(name))));
  }, [menuItems]);

  const filteredMenuItems = useMemo(() => {
    return menuItems.filter((item) => {
      const matchesSearch =
        item.name.toLowerCase().includes(stockSearch.toLowerCase()) ||
        (item.category_name || "").toLowerCase().includes(stockSearch.toLowerCase());
      const matchesCat = stockCategory === "all" || item.category_name === stockCategory;
      return matchesSearch && matchesCat;
    });
  }, [menuItems, stockSearch, stockCategory]);

  if (isVerifyingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#111111] text-white" role="status" aria-live="polite">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-3 border-[#ff7a00] border-t-transparent" />
          <p className="text-xs font-bold uppercase tracking-widest text-stone-400">Verifying Kitchen Staff Access…</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen min-w-0 overflow-x-clip flex flex-col font-sans select-none transition-colors duration-200 ${
      isChefDarkMode ? "bg-[#121212] text-stone-100" : "bg-[#f8f7f5] text-stone-900"
    }`}>
      {/* ============================================================= */}
      {/* TOP KITCHEN COMMAND BAR */}
      {/* ============================================================= */}
      <header className={`sticky top-0 z-30 border-b px-3 sm:px-6 py-3 transition-colors backdrop-blur-md ${
        isChefDarkMode
          ? "bg-[#181818]/95 border-[#282828] shadow-md shadow-black/40"
          : "bg-white/95 border-[#e8ded3] shadow-xs"
      }`}>
        <div className="flex min-w-0 flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          {/* Brand Logo & Station Title */}
          <div className="flex min-w-0 items-center gap-3.5">
            <BrandLogo
              name="Z CAFE & RESTRO"
              subtitle="KDS EXPEDITER"
              inverse={isChefDarkMode}
              size="md"
              href="/kitchen"
              className="min-w-0 max-w-[13rem] sm:max-w-none"
            />
            <div className="hidden sm:block border-l border-stone-300/60 dark:border-stone-700/60 pl-3.5">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-base sm:text-lg font-black tracking-tight uppercase">
                  Kitchen Display System
                </h1>
                <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-ping" title="Live Real-Time WebSocket Listener" />
              </div>
              <p className="flex items-center gap-2 text-xs text-stone-500 mt-0.5">
                <span className="font-medium">Live Expediter &amp; Station Queue</span>
                <span className="text-stone-400">•</span>
                <span className="font-mono font-bold text-[#ff7a00]">{currentTime}</span>
              </p>
            </div>
          </div>

          {/* Rush Hour Mode Selector */}
          <div className={`no-scrollbar flex w-full items-center gap-1.5 overflow-x-auto rounded-2xl border p-1 text-xs lg:w-auto ${
            isChefDarkMode ? "bg-[#222222] border-[#333333]" : "bg-stone-100 border-stone-200"
          }`}>
            <span className="shrink-0 px-2 font-bold text-stone-400 text-[10px] uppercase tracking-wider">Rush:</span>
            <button
              type="button"
              onClick={() => updateRushMode("normal")}
              disabled={isUpdatingRush}
              className={`min-h-10 shrink-0 rounded-xl px-2.5 text-xs font-bold transition cursor-pointer ${
                rushMode === "normal"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-stone-500 hover:text-stone-900"
              }`}
            >
              Normal
            </button>
            <button
              type="button"
              onClick={() => updateRushMode("busy")}
              disabled={isUpdatingRush}
              className={`min-h-10 shrink-0 rounded-xl px-2.5 text-xs font-bold transition cursor-pointer ${
                rushMode === "busy"
                  ? "bg-amber-500 text-stone-950 font-black shadow-xs"
                  : "text-stone-500 hover:text-stone-900"
              }`}
            >
              Busy (+15m)
            </button>
            <button
              type="button"
              onClick={() => updateRushMode("rush")}
              disabled={isUpdatingRush}
              className={`min-h-10 shrink-0 rounded-xl px-2.5 text-xs font-bold transition cursor-pointer ${
                rushMode === "rush"
                  ? "bg-rose-600 text-white shadow-xs animate-pulse font-black"
                  : "text-stone-500 hover:text-stone-900"
              }`}
            >
              Rush (+30m)
            </button>
          </div>

          {/* Status Filter Segmented Controls */}
          <div className={`no-scrollbar flex w-full items-center gap-1 overflow-x-auto rounded-2xl border p-1 text-xs lg:w-auto ${
            isChefDarkMode ? "bg-[#222222] border-[#333333]" : "bg-stone-100 border-stone-200"
          }`} role="group" aria-label="Kitchen ticket filters">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`flex min-h-10 shrink-0 items-center gap-1.5 px-3 rounded-xl font-bold transition cursor-pointer ${
                filter === "all"
                  ? "bg-[#ff7a00] text-white shadow-xs"
                  : "text-stone-500 hover:text-stone-900"
              }`}
            >
              <span>All Tickets</span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-md bg-black/10">
                {orders.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setFilter("new")}
              className={`flex min-h-10 shrink-0 items-center gap-1.5 px-3 rounded-xl font-bold transition cursor-pointer ${
                filter === "new"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-blue-600 hover:text-blue-700"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
              <span>New</span>
              {newOrdersCount > 0 && (
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-md bg-white/20 animate-pulse">
                  {newOrdersCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setFilter("preparing")}
              className={`flex min-h-10 shrink-0 items-center gap-1.5 px-3 rounded-xl font-bold transition cursor-pointer ${
                filter === "preparing"
                  ? "bg-amber-500 text-stone-950 font-black shadow-xs"
                  : "text-amber-600 hover:text-amber-700"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              <span>Cooking</span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-md bg-black/10">
                {prepOrdersCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setFilter("ready")}
              className={`flex min-h-10 shrink-0 items-center gap-1.5 px-3 rounded-xl font-bold transition cursor-pointer ${
                filter === "ready"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-emerald-600 hover:text-emerald-700"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>Ready</span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-md bg-black/10">
                {readyOrdersCount}
              </span>
            </button>
          </div>

          {/* Quick Operations Controls */}
          <div className="flex w-full items-center gap-2 flex-wrap text-xs lg:w-auto [&_button]:min-h-11 [&_a]:min-h-11">
            {/* Item availability button */}
            <button
              type="button"
              onClick={() => setShowStockModal(true)}
              className={`px-3 py-2 rounded-xl font-bold transition flex items-center gap-1.5 border cursor-pointer ${
                outOfStockCount > 0
                  ? "bg-rose-500/20 text-rose-500 border-rose-400/40"
                  : isChefDarkMode
                  ? "bg-[#222] text-stone-300 border-[#333] hover:bg-[#2a2a2a]"
                  : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
              }`}
              title="Manage out-of-stock items"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <circle cx="12" cy="12" r="10" />
                <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
              </svg>
              <span>Stock</span>
              {outOfStockCount > 0 && (
                <span className="bg-rose-600 text-white text-[10px] font-mono px-1.5 py-0.2 rounded-md font-bold">
                  {outOfStockCount}
                </span>
              )}
            </button>

            {/* Audio Chime Toggle */}
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`px-3 py-2 rounded-xl font-bold transition flex items-center gap-1.5 border cursor-pointer ${
                soundEnabled
                  ? "bg-emerald-500/15 text-emerald-600 border-emerald-400/40"
                  : "bg-stone-200 text-stone-500 border-stone-300"
              }`}
              title="Toggle sound chime on incoming orders"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              <span>{soundEnabled ? "Chime" : "Mute"}</span>
            </button>

            {/* Chef Dark / Light Toggle */}
            <button
              type="button"
              onClick={() => setIsChefDarkMode(!isChefDarkMode)}
              className={`p-2 rounded-xl border transition cursor-pointer ${
                isChefDarkMode ? "bg-[#222] border-[#333] text-amber-300" : "bg-white border-stone-200 text-stone-600"
              }`}
              title={isChefDarkMode ? "Switch to Light Mode" : "Switch to Chef Dark Mode"}
            >
              {isChefDarkMode ? (
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <circle cx="12" cy="12" r="5" />
                  <line x1="12" y1="1" x2="12" y2="3" />
                  <line x1="12" y1="21" x2="12" y2="23" />
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                  <line x1="1" y1="12" x2="3" y2="12" />
                  <line x1="21" y1="12" x2="23" y2="12" />
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                  <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                </svg>
              ) : (
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
            </button>

            {/* Fullscreen Toggle */}
            <button
              type="button"
              onClick={toggleFullscreen}
              className={`p-2 rounded-xl border transition cursor-pointer ${
                isChefDarkMode ? "bg-[#222] border-[#333] text-stone-300" : "bg-white border-stone-200 text-stone-600"
              }`}
              title="Toggle Fullscreen Tablet Mode"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                {isFullscreen ? (
                  <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
                ) : (
                  <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
                )}
              </svg>
            </button>

            {/* Link to Admin */}
            <Link
              href="/admin"
              className="px-3.5 py-2 rounded-xl font-bold text-white bg-[#ff7a00] hover:bg-[#e96f00] transition flex items-center gap-1 shadow-sm"
            >
              <span>Manager</span>
              <span className="font-mono text-xs">↗</span>
            </Link>
          </div>
        </div>
      </header>

      {/* ============================================================= */}
      {/* MAIN KITCHEN STATIONS & ORDERS DISPLAY */}
      {/* ============================================================= */}
      <main className="min-w-0 flex-1 p-3 sm:p-6 overflow-y-auto">
        {error && (
          <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-rose-400/40 bg-rose-500/15 text-rose-300 text-xs font-bold">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={fetchKitchenOrders}
              className="px-3 py-1 rounded-xl bg-rose-600 text-white font-bold hover:bg-rose-700 transition"
            >
              Reconnect
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-32 text-stone-400" role="status">
            <div className="h-12 w-12 rounded-full border-4 border-[#ff7a00] border-t-transparent animate-spin mb-4" />
            <p className="text-xs font-bold tracking-widest uppercase">Synchronizing Kitchen Stream…</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          /* Kitchen queue empty state */
          <div className="max-w-2xl mx-auto py-12 px-4">
            <div
              className={`rounded-3xl border-2 px-6 py-12 text-center shadow-xl transition-all sm:px-12 sm:py-16 ${
                isChefDarkMode
                  ? "border-[#333333] bg-[#1c1c1c]"
                  : "border-stone-200 bg-white"
              }`}
              role="status"
              aria-live="polite"
            >
              <div className="mx-auto max-w-md space-y-6">
                <div
                  className="w-20 h-20 mx-auto rounded-3xl border-2 flex items-center justify-center shadow-lg"
                  style={{
                    backgroundColor: isChefDarkMode ? "rgba(16, 185, 129, 0.15)" : "#ecfdf5",
                    borderColor: isChefDarkMode ? "#10b981" : "#059669",
                    color: isChefDarkMode ? "#34d399" : "#047857",
                  }}
                >
                  <svg aria-hidden="true" className="w-10 h-10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>

                <h2 className={`text-3xl font-display font-black tracking-tight uppercase sm:text-4xl ${
                  isChefDarkMode ? "text-white" : "text-stone-950"
                }`}>
                  All Clear in the Kitchen
                </h2>
              </div>
            </div>
          </div>
        ) : (
          /* ============================================================= */
          /* ACTIVE TICKETS GRID WITH OPTIMISTIC STATUS ADVANCES           */
          /* ============================================================= */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredOrders.map((order) => {
              const isPreparing = order.status === "preparing";
              const isReady = order.status === "ready";
              const isNew = order.status === "accepted" || order.status === "sent_to_kitchen";
              const timeBadge = getElapsedTimeBadge(order.created_at);
              const elapsedMin = getElapsedMinutes(order.created_at);
              const isUrgent = elapsedMin >= 20;
              const statusLabel = isNew ? "New ticket" : isPreparing ? (isUrgent ? "Delayed" : "Cooking") : "Ready";

              return (
                <article
                  key={order.id}
                  className={`flex h-full flex-col overflow-hidden rounded-[26px] border border-t-4 shadow-lg transition-all hover:-translate-y-0.5 ${
                    isChefDarkMode ? "bg-[#1c1c1c]" : "bg-white"
                  } ${
                    isNew
                      ? isChefDarkMode
                        ? "border-blue-500/40 border-t-blue-400 shadow-blue-950/30"
                        : "border-blue-200 border-t-blue-500 shadow-blue-500/10"
                      : isPreparing
                      ? isUrgent
                        ? "border-rose-400 border-t-rose-600 shadow-rose-500/20 animate-pulse"
                        : "border-amber-300 border-t-amber-500 shadow-amber-500/15"
                      : "border-emerald-300 border-t-emerald-500 shadow-emerald-500/10"
                  }`}
                >
                  {/* Ticket Header */}
                  <div
                    className={`flex items-center justify-between gap-3 border-b px-4 py-3.5 ${
                      isNew
                        ? isChefDarkMode
                          ? "border-blue-500/20 bg-blue-500/10"
                          : "border-blue-100 bg-gradient-to-r from-blue-50 to-white"
                        : isPreparing
                        ? isUrgent
                          ? "border-rose-500/20 bg-rose-500/10"
                          : "border-amber-500/20 bg-amber-500/10"
                        : "border-emerald-500/20 bg-emerald-500/10"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className={`mb-0.5 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.14em] ${
                        isNew
                          ? isChefDarkMode ? "text-blue-300" : "text-blue-700"
                          : isPreparing
                            ? isUrgent
                              ? isChefDarkMode ? "text-rose-300" : "text-rose-700"
                              : isChefDarkMode ? "text-amber-300" : "text-amber-700"
                            : isChefDarkMode ? "text-emerald-300" : "text-emerald-700"
                      }`}>
                        <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
                        {statusLabel}
                      </div>
                      <div className="flex min-w-0 items-baseline gap-2">
                        <span className={`truncate font-display text-xl font-black tracking-tight ${
                          isChefDarkMode ? "text-white" : "text-stone-950"
                        }`}>
                          {order.table_number || "Table"}
                        </span>
                        <span className={`truncate font-mono text-[11px] font-bold ${
                          isChefDarkMode ? "text-stone-400" : "text-stone-500"
                        }`}>
                          #ORD-{order.order_number}
                        </span>
                      </div>
                    </div>

                    <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ${timeBadge.color}`}>
                      {timeBadge.label}
                    </span>
                  </div>

                  {/* Food Items Ticket List */}
                  <div className="flex-1 space-y-3 p-4">
                    <div className="space-y-3">
                      {order.items?.map((item) => (
                        <div
                          key={item.id}
                          className={`flex items-start gap-3 border-b pb-3 last:border-b-0 ${
                            isChefDarkMode ? "border-white/10" : "border-stone-200"
                          }`}
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#ff7a00]/30 bg-[#fff3e8] font-mono text-sm font-black text-[#c75e00]">
                            {item.quantity}×
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-base font-black leading-snug ${
                                isChefDarkMode ? "text-white" : "text-stone-950"
                              }`}>
                                {getKitchenItemName(item)}
                              </span>
                              {item.selected_variant && (
                                <span className={`inline-block rounded-md border border-blue-400/40 px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                  isChefDarkMode ? "bg-blue-500/10 text-blue-300" : "bg-blue-50 text-blue-800"
                                }`}>
                                  {item.selected_variant.name}
                                </span>
                              )}
                            </div>

                            {/* Add-ons Itemization */}
                            {item.selected_addons && item.selected_addons.length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {item.selected_addons.map((addon, aIdx) => (
                                  <span
                                    key={aIdx}
                                    className={`inline-flex items-center rounded-md border border-amber-400/40 px-1.5 py-0.5 text-[10px] font-bold ${
                                      isChefDarkMode ? "bg-amber-500/10 text-amber-300" : "bg-amber-50 text-amber-900"
                                    }`}
                                  >
                                    +{addon.name}
                                  </span>
                                ))}
                              </div>
                            )}

                            {item.special_instructions && (
                              <div className={`mt-1.5 inline-flex items-center gap-1.5 rounded-md border border-amber-400 px-2 py-0.5 text-[11px] font-bold ${
                                isChefDarkMode ? "bg-amber-500/15 text-amber-300" : "bg-amber-100 text-amber-950"
                              }`}>
                                <svg className={`h-3.5 w-3.5 shrink-0 ${isChefDarkMode ? "text-amber-400" : "text-amber-600"}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                </svg>
                                <span>{item.special_instructions}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {order.notes && (
                      <div className={`flex items-start gap-2 rounded-xl border border-amber-400 p-2.5 text-xs font-semibold ${
                        isChefDarkMode ? "bg-amber-500/10 text-amber-200" : "bg-amber-100 text-amber-950"
                      }`}>
                        <svg className={`mt-0.5 h-4 w-4 shrink-0 ${isChefDarkMode ? "text-amber-400" : "text-amber-700"}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                        <div>
                          <strong className={`block font-black ${isChefDarkMode ? "text-amber-300" : "text-amber-950"}`}>Chef Note:</strong>
                          <span>{order.notes}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Instant Status Transition Action Button */}
                  <div className={`mt-auto border-t p-3 transition-colors ${
                    isChefDarkMode ? "bg-[#181818] border-[#2a2a2a]" : "bg-stone-50 border-stone-100"
                  }`}>
                    {isNew && (
                      <button
                        type="button"
                        onClick={() => updateStatus(order.id, "preparing")}
                        disabled={updatingOrderId === order.id}
                        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-black uppercase tracking-wider text-white shadow-sm transition hover:bg-blue-700 active:scale-[0.99] disabled:opacity-60"
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z" />
                        </svg>
                        <span>{updatingOrderId === order.id ? "Updating…" : "Start Cooking →"}</span>
                      </button>
                    )}

                    {isPreparing && (
                      <button
                        type="button"
                        onClick={() => updateStatus(order.id, "ready")}
                        disabled={updatingOrderId === order.id}
                        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-black uppercase tracking-wider text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-60"
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                        <span>{updatingOrderId === order.id ? "Updating…" : "Mark Ready for Pickup →"}</span>
                      </button>
                    )}

                    {isReady && (
                      <button
                        type="button"
                        onClick={() => updateStatus(order.id, "completed")}
                        disabled={updatingOrderId === order.id}
                        className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border px-4 text-xs font-black uppercase tracking-wider shadow-xs transition active:scale-[0.99] disabled:opacity-60 ${
                          isChefDarkMode
                            ? "bg-[#252525] hover:bg-[#303030] text-emerald-400 border-emerald-500/30"
                            : "bg-white hover:bg-stone-50 text-emerald-700 border-emerald-300"
                        }`}
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>{updatingOrderId === order.id ? "Updating…" : "Served / Hand Over ✓"}</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* ============================================================= */}
      {/* ITEM AVAILABILITY MODAL                                       */}
      {/* ============================================================= */}
      {showStockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
          <div role="dialog" aria-modal="true" aria-labelledby="stock-dialog-title" className={`relative flex max-h-[88vh] w-full max-w-2xl flex-col rounded-3xl border shadow-2xl overflow-hidden ${
            isChefDarkMode ? "bg-[#181818] border-[#333] text-white" : "bg-white border-stone-200 text-stone-900"
          }`}>
            {/* Header */}
            <div className={`flex items-center justify-between border-b p-5 ${
              isChefDarkMode ? "border-[#282828] bg-[#1d1d1d]" : "border-stone-100 bg-stone-50/70"
            }`}>
              <div>
                <h3 id="stock-dialog-title" className="font-display text-lg font-black">
                  Item Availability
                </h3>
                <p className={`mt-0.5 text-xs ${isChefDarkMode ? "text-stone-400" : "text-stone-500"}`}>
                  Instantly toggle items out-of-stock. Customers scanning table QR codes will see &quot;Sold Out&quot; immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowStockModal(false)}
                aria-label="Close item availability"
                className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                  isChefDarkMode
                    ? "bg-stone-700 text-stone-300 hover:bg-stone-600"
                    : "bg-stone-200/60 text-stone-700 hover:bg-stone-300"
                }`}
              >
                ✕
              </button>
            </div>

            {/* Filter & Search Bar */}
            <div className={`flex flex-col sm:flex-row sm:items-center gap-3 border-b p-4 ${
              isChefDarkMode ? "border-[#282828] bg-[#161616]" : "border-stone-100 bg-stone-50"
            }`}>
              <input
                type="text"
                placeholder="Search food dish name..."
                value={stockSearch}
                onChange={(e) => setStockSearch(e.target.value)}
                className={`flex-1 rounded-2xl border px-3.5 py-2 text-xs font-medium focus:outline-none focus:border-[#ff7a00] ${
                  isChefDarkMode ? "bg-[#222] border-[#333] text-white" : "bg-white border-stone-200 text-stone-900"
                }`}
              />
              <div className="flex gap-1.5 overflow-x-auto text-xs">
                <button
                  type="button"
                  onClick={() => setStockCategory("all")}
                  className={`rounded-xl px-3 py-1.5 font-bold transition cursor-pointer ${
                    stockCategory === "all"
                      ? "bg-[#ff7a00] text-white"
                      : isChefDarkMode ? "bg-[#222] text-stone-400" : "bg-white text-stone-600 border border-stone-200"
                  }`}
                >
                  All ({menuItems.length})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setStockCategory(cat!)}
                    className={`shrink-0 rounded-xl px-3 py-1.5 font-bold transition cursor-pointer ${
                      stockCategory === cat
                        ? "bg-[#ff7a00] text-white"
                        : isChefDarkMode ? "bg-[#222] text-stone-400" : "bg-white text-stone-600 border border-stone-200"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Dishes List */}
            <div className={`flex-1 divide-y overflow-y-auto p-4 ${
              isChefDarkMode ? "divide-white/10" : "divide-stone-200/50"
            }`}>
              {filteredMenuItems.length === 0 ? (
                <p className="py-12 text-center text-xs text-stone-400 font-medium">No dishes match this search filter.</p>
              ) : (
                filteredMenuItems.map((item) => {
                  const isAvailable = item.is_available;
                  const isBusy = togglingItemId === item.id;
                  return (
                    <div key={item.id} className="flex items-center justify-between py-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`inline-block h-2 w-2 rounded-full ${isAvailable ? "bg-emerald-500" : "bg-rose-500"}`} />
                          <span className={`text-sm font-black ${
                            isChefDarkMode ? "text-white" : "text-stone-950"
                          } ${isAvailable ? "" : "line-through opacity-50"}`}>
                            {item.name}
                          </span>
                        </div>
                        <span className={`mt-0.5 block font-mono text-[11px] font-bold ${
                          isChefDarkMode ? "text-stone-300" : "text-stone-700"
                        }`}>
                          {item.category_name} • ₹{item.price}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleStock(item)}
                        disabled={isBusy}
                        className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition cursor-pointer shadow-xs disabled:opacity-50 ${
                          isAvailable
                            ? "bg-emerald-500/15 border border-emerald-400/50 text-emerald-600 hover:bg-rose-500/20 hover:text-rose-600 hover:border-rose-400/50"
                            : "bg-rose-600 text-white hover:bg-emerald-600"
                        }`}
                      >
                        {isBusy ? (
                          <span>Updating…</span>
                        ) : isAvailable ? (
                          <>
                            <span className="h-2 w-2 rounded-full bg-emerald-500" />
                            <span>In stock · Mark sold out</span>
                          </>
                        ) : (
                          <>
                            <span className="h-2 w-2 rounded-full bg-white" />
                            <span>Sold out · Restore</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className={`border-t p-4 text-xs ${
              isChefDarkMode ? "border-[#282828] bg-[#1d1d1d] text-stone-400" : "border-stone-100 bg-stone-50 text-stone-600"
            }`}>
              <span>
                <strong className="text-[#ff7a00] font-bold">{outOfStockCount}</strong> dishes currently sold out
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
