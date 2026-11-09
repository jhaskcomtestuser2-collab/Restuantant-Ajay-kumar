"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import BrandLogo from "@/components/BrandLogo";
import Link from "next/link";

const authImage =
  "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1400&q=86";

const typingPhrases = [
  "Keep every table moving smoothly.",
  "Stream orders direct to kitchen.",
  "Real-time table tracking & bills.",
  "Zero wait times. Pure efficiency.",
];

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [masterPin, setMasterPin] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showMasterPin, setShowMasterPin] = useState(false);
  const [agreedToPolicy, setAgreedToPolicy] = useState(false);
  const [showPolicyModal, setShowPolicyModal] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  // Typewriter Animation States
  const [displayText, setDisplayText] = useState("");
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("mode") !== "signup")
      return;
    const timeoutId = window.setTimeout(() => setMode("signup"), 0);
    return () => window.clearTimeout(timeoutId);
  }, []);

  // Smooth Typewriter Hook
  useEffect(() => {
    const motionPref = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motionPref.matches) {
      setDisplayText(typingPhrases[0]);
      return;
    }

    const currentPhrase = typingPhrases[phraseIndex];
    const speed = isDeleting ? 28 : 55;

    const timer = window.setTimeout(() => {
      if (!isDeleting) {
        if (displayText.length < currentPhrase.length) {
          setDisplayText(currentPhrase.slice(0, displayText.length + 1));
        } else {
          window.setTimeout(() => setIsDeleting(true), 2400);
        }
      } else {
        if (displayText.length > 0) {
          setDisplayText(currentPhrase.slice(0, displayText.length - 1));
        } else {
          setIsDeleting(false);
          setPhraseIndex((prev) => (prev + 1) % typingPhrases.length);
        }
      }
    }, speed);

    return () => window.clearTimeout(timer);
  }, [displayText, isDeleting, phraseIndex]);

  function selectMode(nextMode: "login" | "signup" | "forgot") {
    setMode(nextMode);
    setError("");
    setNotice("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (mode === "forgot") {
      if (!email.includes("@")) return setError("Enter a valid email address.");
      if (!masterPin.trim())
        return setError("Enter the Master Owner PIN / Security Key.");
      if (password.length < 8)
        return setError("Use a password with at least 8 characters.");
      if (password !== confirmPassword)
        return setError("Passwords do not match.");

      setBusy(true);
      try {
        const response = await fetch("/api/auth/reset-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            master_pin: masterPin.trim(),
            new_password: password,
          }),
        });
        const data = await response.json();
        if (!response.ok) {
          setError(data.error || "Password reset failed.");
          return;
        }
        setNotice(
          data.message || "Password updated successfully. You can now sign in.",
        );
        setMode("login");
        setPassword("");
        setConfirmPassword("");
        setMasterPin("");
      } catch (authError) {
        setError(
          authError instanceof Error
            ? authError.message
            : "Password reset failed.",
        );
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === "signup" && name.trim().length < 2)
      return setError("Enter your full name.");
    if (!email.includes("@")) return setError("Enter a valid email address.");
    if (password.length < 8)
      return setError("Use a password with at least 8 characters.");
    if (mode === "signup" && !agreedToPolicy) {
      return setError(
        "Please check the box to agree to the Privacy Policy & Terms of Service.",
      );
    }

    setBusy(true);
    try {
      const response = await fetch(
        `/api/auth/${mode === "login" ? "login" : "signup"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            mode === "login"
              ? { email, password }
              : { email, password, full_name: name, master_pin: masterPin },
          ),
        },
      );
      const data = await response.json();
      if (!response.ok) {
        localStorage.removeItem("zcafe_access_token");
        document.cookie =
          "restaurant_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
        setError(data.error || "Authentication failed.");
        return;
      }
      if (mode === "signup" && data.requires_email_confirmation) {
        setMode("login");
        setPassword("");
        setNotice(
          data.message || "Account created. Confirm your email, then sign in.",
        );
        return;
      }
      if (!data.access_token) {
        setError(
          "Authentication succeeded, but no session was returned. Please try signing in again.",
        );
        return;
      }
      localStorage.removeItem("zcafe_access_token");
      const redirectUrl =
        new URLSearchParams(window.location.search).get("redirect") || "/admin";
      router.push(redirectUrl);
    } catch (authError) {
      setError(
        authError instanceof Error
          ? authError.message
          : "Authentication failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page relative flex min-h-screen min-w-0 items-center justify-center overflow-x-clip px-3 py-3 sm:px-6 sm:py-12">
      {/* Background Ambient Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 top-10 h-96 w-96 rounded-full bg-[#ff7a00]/15 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-32 bottom-10 h-96 w-96 rounded-full bg-[#ffb067]/15 blur-[120px]"
      />

      {/* Main Auth Container with Open-Fully Animation */}
      <div className="auth-panel hero-enter mx-auto grid w-full max-w-6xl overflow-hidden rounded-3xl border border-white/80 bg-white shadow-[0_32px_90px_rgba(45,35,27,.16)] sm:rounded-[36px] lg:grid-cols-[.96fr_1.04fr]">
        {/* Left Column: Visual Panel + Live Typing Animation */}
        <section className="relative hidden min-h-[740px] overflow-hidden bg-[#1c1c1c] p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
          <div
            aria-hidden="true"
            className="auth-image absolute inset-0 scale-[1.03] bg-cover bg-center opacity-65 transition-transform duration-1000"
            style={{ backgroundImage: `url(${authImage})` }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-black/40 via-[#1c120b]/55 to-[#16120f]/95"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-24 -left-20 h-80 w-80 rounded-full bg-[#ff7a00]/25 blur-3xl"
          />

          {/* Top Logo */}
          <div className="relative z-10 flex items-center justify-between">
            <BrandLogo inverse subtitle="STAFF OPERATIONS" size="lg" />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-bold text-white/80 backdrop-blur hover:bg-white/20 hover:text-white transition-all"
            >
              <span>← Guest Home</span>
            </Link>
          </div>

          {/* Typing Headline & Capabilities */}
          <div className="relative z-10 max-w-md">
            <div className="inline-flex items-center gap-2 rounded-full border border-orange-200/25 bg-orange-300/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[.2em] text-orange-200 backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-[#ff7a00] animate-ping" />
              <span>One Connected Workspace</span>
            </div>

            {/* Kinetic Typewriter Headline */}
            <h1 className="home-display mt-5 min-h-[3.3em] text-4xl leading-[1.02] tracking-[-0.04em] text-white sm:text-5xl xl:text-6xl">
              <span>{displayText}</span>
              <span
                className="inline-block w-1 h-8 sm:h-10 ml-1 bg-[#ff7a00] animate-pulse align-middle"
                aria-hidden="true"
              />
            </h1>

            <p className="mt-4 max-w-sm text-sm leading-7 text-white/75 xl:text-base">
              Menus, table QR codes, kitchen tickets, billing, and live reports
              stay together in one calm workspace.
            </p>

            <ul
              className="mt-8 grid grid-cols-3 gap-3 text-xs"
              aria-label="Workspace capabilities"
            >
              {[
                {
                  title: "Tables",
                  desc: "Live sessions",
                  icon: (
                    <svg
                      className="h-4 w-4 text-[#ffb067]"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect width="18" height="18" x="3" y="3" rx="2" />
                      <path d="M3 9h18M9 21V9" />
                    </svg>
                  ),
                },
                {
                  title: "Kitchen",
                  desc: "Order flow",
                  icon: (
                    <svg
                      className="h-4 w-4 text-[#ffb067]"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M4 14h16v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
                      <path d="M6 14V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v9" />
                      <line x1="9" x2="15" y1="9" y2="9" />
                    </svg>
                  ),
                },
                {
                  title: "Billing",
                  desc: "Clear checkout",
                  icon: (
                    <svg
                      className="h-4 w-4 text-[#ffb067]"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect width="20" height="14" x="2" y="5" rx="2" />
                      <line x1="2" x2="22" y1="10" y2="10" />
                      <path d="M6 15h4" />
                    </svg>
                  ),
                },
              ].map((item) => (
                <li
                  key={item.title}
                  className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-md transition-transform duration-300 hover:scale-105"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10">
                    {item.icon}
                  </span>
                  <strong className="block mt-2 text-sm text-white font-bold">
                    {item.title}
                  </strong>
                  <span className="mt-0.5 block text-[11px] leading-4 text-white/60">
                    {item.desc}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Right Column: Form with 1-Tick Policy & Animated Button */}
        <section className="flex min-w-0 bg-[#fffdfb] p-5 sm:p-10 lg:p-12 xl:p-14">
          <div className="mx-auto flex w-full max-w-lg flex-col justify-center">
            <div className="mb-6 flex items-center justify-between lg:hidden">
              <BrandLogo subtitle="STAFF OPERATIONS" size="md" />
              <Link href="/" className="text-xs font-bold text-[#ff7a00]">
                ← Home
              </Link>
            </div>

            <div className="hidden lg:flex items-center justify-between mb-6">
              <BrandLogo subtitle="STAFF OPERATIONS" size="md" />
              <Link
                href="/"
                className="text-xs font-bold text-[#d97706] hover:text-[#b45309] transition-colors"
              >
                ← Return to Café Home
              </Link>
            </div>

            {/* Mode Switcher */}
            <div
              className="inline-flex rounded-full border border-[#e8e8e8] bg-[#f4f2ef] p-1.5"
              role="group"
              aria-label="Account action"
            >
              <button
                type="button"
                aria-pressed={mode === "login"}
                onClick={() => selectMode("login")}
                className={`auth-mode-button min-h-10 rounded-full px-5 text-xs font-extrabold ${mode === "login" ? "is-active" : ""}`}
              >
                Sign in
              </button>
            </div>

            {/* Header copy */}
            <div key={mode} className="auth-copy-enter mt-8">
              <p className="eyebrow">
                {mode === "login"
                  ? "Welcome back"
                  : mode === "signup"
                    ? "Get started"
                    : "Owner PIN Recovery"}
              </p>
              <h2 className="home-display mt-2.5 text-3xl leading-[1.05] tracking-[-0.04em] text-[#242424] sm:text-4xl">
                {mode === "login"
                  ? "Sign in to your workspace."
                  : mode === "signup"
                    ? "Create a staff account."
                    : "Reset workspace password."}
              </h2>
              <p className="mt-3 text-sm leading-6 text-[#707070]">
                {mode === "login"
                  ? "Use your restaurant workspace credentials to continue."
                  : mode === "signup"
                    ? "Set up secure access for your restaurant team."
                    : "Enter your staff email and Master Owner PIN to reset or authorize your password without email."}
              </p>
            </div>

            <form onSubmit={submit} className="mt-8 space-y-4" aria-busy={busy}>
              {mode === "signup" && (
                <label className="auth-field-enter block text-sm font-extrabold text-[#242424]">
                  Full name
                  <div className="relative mt-2">
                    <input
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      className="workspace-input w-full pl-11 pr-4 py-3.5 font-normal text-sm"
                      placeholder="Aarav Mehta"
                      autoComplete="name"
                      required
                    />
                    <svg
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  </div>
                </label>
              )}

              <label className="block text-sm font-extrabold text-[#242424]">
                Email address
                <div className="relative mt-2">
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="workspace-input w-full pl-11 pr-4 py-3.5 font-normal text-sm"
                    placeholder="staff@zcaferestro.in"
                    autoComplete="email"
                    required
                  />
                  <svg
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <rect width="20" height="16" x="2" y="4" rx="2" />
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                  </svg>
                </div>
              </label>

              {(mode === "forgot" || mode === "signup") && (
                <label className="auth-field-enter block text-sm font-extrabold text-[#242424]">
                  Master Owner PIN / Security Key
                  <div className="relative mt-2">
                    <input
                      type={showMasterPin ? "text" : "password"}
                      value={masterPin}
                      onChange={(e) => setMasterPin(e.target.value)}
                      className="workspace-input w-full pl-11 pr-11 py-3.5 font-normal text-sm font-mono tracking-wider"
                      placeholder="Enter Master Owner PIN"
                      required={mode === "forgot"}
                    />
                    <svg
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#ff7a00]"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                    <button
                      type="button"
                      onClick={() => setShowMasterPin(!showMasterPin)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                      aria-label={showMasterPin ? "Hide PIN" : "Show PIN"}
                    >
                      {showMasterPin ? (
                        <svg
                          className="h-4 w-4"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                          <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                          <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                          <line x1="2" x2="22" y1="2" y2="22" />
                        </svg>
                      ) : (
                        <svg
                          className="h-4 w-4"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                  <span className="mt-1.5 block text-xs font-normal text-[#858585]">
                    {mode === "signup"
                      ? "Owner PIN required to authorize new staff registrations and secure workspace access."
                      : "Secret PIN configured by restaurant management"}
                  </span>
                </label>
              )}

              <label className="block text-sm font-extrabold text-[#242424]">
                <div className="flex items-center justify-between">
                  <span>{mode === "forgot" ? "New Password" : "Password"}</span>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => selectMode("forgot")}
                      className="text-xs font-bold text-[#ff7a00] hover:text-[#d86400] transition hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative mt-2">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="workspace-input w-full pl-11 pr-11 py-3.5 font-normal text-sm"
                    placeholder="Minimum 8 characters"
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    minLength={8}
                    required
                  />
                  <svg
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showPassword ? (
                      <svg
                        className="h-4 w-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                        <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                        <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                        <line x1="2" x2="22" y1="2" y2="22" />
                      </svg>
                    ) : (
                      <svg
                        className="h-4 w-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
                <span className="mt-1.5 block text-xs font-normal text-[#858585]">
                  Use at least 8 characters.
                </span>
              </label>

              {mode === "forgot" && (
                <label className="auth-field-enter block text-sm font-extrabold text-[#242424]">
                  Confirm New Password
                  <div className="relative mt-2">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(event) =>
                        setConfirmPassword(event.target.value)
                      }
                      className="workspace-input w-full pl-11 pr-4 py-3.5 font-normal text-sm"
                      placeholder="Re-enter new password"
                      minLength={8}
                      required
                    />
                    <svg
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  </div>
                </label>
              )}

              {/* One-Tick Privacy & Policy Checkbox for Signup */}
              {mode === "signup" && (
                <div className="flex items-start gap-3 pt-1">
                  <div className="flex h-5 items-center">
                    <input
                      id="policy-consent"
                      type="checkbox"
                      checked={agreedToPolicy}
                      onChange={(e) => setAgreedToPolicy(e.target.checked)}
                      className="h-4 w-4 rounded border-gray-300 text-[#ff7a00] focus:ring-[#ff7a00] cursor-pointer"
                      required
                    />
                  </div>
                  <label
                    htmlFor="policy-consent"
                    className="text-xs leading-5 text-[#555] select-none cursor-pointer"
                  >
                    I agree to the{" "}
                    <button
                      type="button"
                      onClick={() => setShowPolicyModal(true)}
                      className="font-bold text-[#ff7a00] underline underline-offset-2 hover:text-[#d86400]"
                    >
                      Privacy Policy & Terms of Service
                    </button>
                    <span className="text-[#ff7a00] ml-0.5">*</span>
                  </label>
                </div>
              )}

              {error && (
                <p
                  className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-800 animate-badge-glow"
                  role="alert"
                >
                  {error}
                </p>
              )}
              {notice && (
                <p
                  className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-800"
                  role="status"
                >
                  {notice}
                </p>
              )}

              {/* Animated Primary Action Button */}
              <button
                disabled={busy}
                className="group relative mt-2 flex min-h-12 w-full items-center justify-center overflow-hidden rounded-full bg-gradient-to-r from-[#ff7a00] via-[#ff6a00] to-[#ea580c] px-6 py-4 text-sm font-black text-white shadow-[0_12px_28px_rgba(255,122,0,0.3)] transition-all duration-300 hover:shadow-[0_16px_36px_rgba(255,122,0,0.42)] hover:scale-[1.015] active:scale-[0.985] disabled:opacity-55"
                type="submit"
              >
                <span className="relative z-10 flex items-center justify-center gap-2">
                  {busy ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      <span>
                        {mode === "forgot"
                          ? "Resetting password..."
                          : "Authenticating..."}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>
                        {mode === "login"
                          ? "Sign in to workspace"
                          : mode === "signup"
                            ? "Create staff account"
                            : "Reset Password & Save"}
                      </span>
                      <span
                        className="transition-transform duration-300 group-hover:translate-x-1.5"
                        aria-hidden="true"
                      >
                        →
                      </span>
                    </>
                  )}
                </span>
                {/* Hover Sheen Sweep Effect */}
                <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
              </button>

              {mode === "forgot" && (
                <button
                  type="button"
                  onClick={() => selectMode("login")}
                  className="mt-3 text-center text-xs font-bold text-stone-600 hover:text-[#ff7a00] block w-full py-1.5 transition"
                >
                  ← Return to Sign in
                </button>
              )}
            </form>

            <p className="mt-5 flex items-center justify-center gap-2 text-center text-xs leading-5 text-[#858585]">
              <span
                className="flex h-5 w-5 items-center justify-center rounded-full bg-[#fff3e8] text-[#d86400] text-[10px]"
                aria-hidden="true"
              >
                ✓
              </span>
              Access is limited to authorized restaurant staff.
            </p>
            <p className="mt-2 text-center text-[11px] text-stone-500">
              Need technical help or clearance? Contact{" "}
              <a
                href="mailto:contact@zcaferestro.in"
                className="font-bold text-[#ff7a00] hover:underline"
              >
                contact@zcaferestro.in
              </a>
            </p>
          </div>
        </section>
      </div>

      {/* Privacy Policy & Terms Modal */}
      {showPolicyModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 backdrop-blur-sm animate-hero-rise sm:p-4"
        >
          <div
            data-active-dialog="true"
            className="relative flex w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white p-5 shadow-2xl ring-1 ring-black/5 sm:p-8"
          >
            <div className="flex items-center justify-between border-b border-stone-200 pb-4">
              <h3 className="text-lg font-black text-[#242424]">
                Privacy Policy & Terms
              </h3>
              <button
                type="button"
                onClick={() => setShowPolicyModal(false)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-500 hover:bg-stone-200 hover:text-black"
                aria-label="Close dialog"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 min-h-0 flex-1 overflow-y-auto space-y-3 text-xs leading-6 text-stone-600 pr-2">
              <p>
                <strong>1. Data Protection:</strong> ZCafe & Restro is committed
                to safeguarding restaurant operational data, staff credentials,
                and guest order records in compliance with applicable privacy
                regulations.
              </p>
              <p>
                <strong>2. Authorized Access:</strong> Staff accounts are
                strictly designated for certified restaurant personnel.
                Unauthorized sharing or misuse of admin credentials is
                prohibited.
              </p>
              <p>
                <strong>3. Order & Payment Privacy:</strong> Guest table orders
                and billing records are stored securely with end-to-end audit
                logs. Payment processing adheres to standard PCI security
                protocols.
              </p>
              <p>
                <strong>4. Service Terms:</strong> The system availability and
                kitchen synchronization operate in real time under continuous
                server monitoring.
              </p>
              <p>
                <strong>5. Technical Support:</strong> Inquiries and support
                requests can be addressed directly to{" "}
                <a
                  href="mailto:contact@zcaferestro.in"
                  className="font-semibold text-[#ff7a00] underline"
                >
                  contact@zcaferestro.in
                </a>
                .
              </p>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 border-t border-stone-100 pt-4">
              <button
                type="button"
                onClick={() => {
                  setAgreedToPolicy(true);
                  setShowPolicyModal(false);
                }}
                className="primary-button text-xs font-bold px-5 py-2.5"
              >
                I Understand & Agree
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
