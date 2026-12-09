
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";

const navigation = [
  { label: "Home", emoji: "🏠", href: "/" },
  { label: "Think", emoji: "💭", href: "/think" },
  {
    label: "Reflection Tank",
    emoji: "📝",
    href: "/reflection-tank",
  },
  { label: "Bible", emoji: "📖", href: "/bible" },
  {
    label: "Find a Connection",
    emoji: "⛪",
    href: "/find-a-connection",
  },
  {
    label: "Digital Connection",
    emoji: "🌐",
    href: "/digital-connection",
  },
];

export default function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [supabase] = useState(() => createClient());

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    let mounted = true;

    async function loadUser() {
      try {
        const { data, error } = await supabase.auth.getUser();

        if (mounted) {
          setUser(error ? null : data.user);
        }
      } catch {
        if (mounted) setUser(null);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void loadUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (mounted) {
          setUser(session?.user ?? null);
          setLoading(false);
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  async function handleSignOut() {
    setSigningOut(true);
    setAuthError("");

    try {
      const { error } = await supabase.auth.signOut();

      if (error) throw error;

      setUser(null);
      setMenuOpen(false);

      window.location.assign("/");
    } catch (error) {
      console.error("Sign out failed:", error);
      setAuthError("Unable to sign out. Please try again.");
      setSigningOut(false);
    }
  }

  function isActive(href: string) {
    if (href === "/") {
      return pathname === "/";
    }

    return (
      pathname === href ||
      pathname.startsWith(`${href}/`)
    );
  }

  return (
    <header className="w-full border-b border-[#E6E0D4] bg-[#F8F5ED]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

        {/* TOP ROW: LOGO AND ACCOUNT BUTTONS */}
        <div className="flex min-h-[76px] items-center justify-between gap-2 sm:gap-4">

          {/* LOGO */}
          <Link
            href="/"
            onClick={() => setMenuOpen(false)}
            className="flex shrink-0 items-center gap-2"
            aria-label="IdeaBulb.AI Home"
          >
            <span className="text-xl sm:text-2xl">💡</span>

            <span className="text-base font-extrabold tracking-tight text-[#14213D] sm:text-xl">
              IDEA
              <span className="text-[#DCAA25]">
                BULB
              </span>
              .AI
            </span>
          </Link>

          {/* ACCOUNT BUTTONS */}
          <div className="flex items-center gap-2 sm:gap-3">

            {loading ? (
              <span className="text-xs text-[#14213D]">
                Account...
              </span>
            ) : user ? (
              <>
                <Link
                  href="/profile"
                  className="hidden rounded-full px-3 py-2 text-sm font-semibold text-[#14213D] transition hover:bg-white sm:inline-flex"
                >
                  My Profile
                </Link>

                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="whitespace-nowrap rounded-full bg-[#DCAA25] px-3 py-2 text-xs font-bold text-[#14213D] transition hover:bg-[#E9BB43] disabled:opacity-50 sm:px-5 sm:py-2.5 sm:text-sm"
                >
                  {signingOut ? "Signing Out..." : "Sign Out"}
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/sign-in"
                  className="whitespace-nowrap rounded-full px-2 py-2 text-xs font-semibold text-[#14213D] transition hover:bg-white sm:px-3 sm:text-sm"
                >
                  Sign In
                </Link>

                <Link
                  href="/signup"
                  className="whitespace-nowrap rounded-full bg-[#DCAA25] px-3 py-2 text-xs font-bold text-[#14213D] transition hover:bg-[#E9BB43] sm:px-5 sm:py-2.5 sm:text-sm"
                >
                  Sign Up
                </Link>
              </>
            )}

            {/* MOBILE MENU BUTTON */}
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label={
                menuOpen
                  ? "Close navigation menu"
                  : "Open navigation menu"
              }
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation"
              className="rounded-lg border border-[#E6E0D4] p-2 text-[#14213D] lg:hidden"
            >
              <span className="text-xl">
                {menuOpen ? "✕" : "☰"}
              </span>
            </button>
          </div>
        </div>

        {/* AUTHENTICATION ERROR */}
        {authError && (
          <p
            role="alert"
            className="pb-3 text-right text-sm text-red-600"
          >
            {authError}
          </p>
        )}

        {/* CENTERED DESKTOP NAVIGATION */}
        <nav
          aria-label="Main navigation"
          className="hidden items-center justify-center gap-2 border-t border-[#E6E0D4] py-3 lg:flex"
        >
          {navigation.map((item) => {
            const active = isActive(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={
                  active ? "page" : undefined
                }
                className={`rounded-full px-4 py-2.5 text-sm font-semibold transition ${
                  active
                    ? "bg-[#DCAA25] text-[#14213D]"
                    : "text-[#14213D] hover:bg-white"
                }`}
              >
                <span className="mr-1.5">
                  {item.emoji}
                </span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* MOBILE NAVIGATION */}
        {menuOpen && (
          <nav
            id="mobile-navigation"
            aria-label="Mobile navigation"
            className="space-y-1 border-t border-[#E6E0D4] py-3 lg:hidden"
          >
            {navigation.map((item) => {
              const active = isActive(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  aria-current={
                    active ? "page" : undefined
                  }
                  className={`block rounded-xl px-4 py-3 text-sm font-semibold transition ${
                    active
                      ? "bg-[#DCAA25] text-[#14213D]"
                      : "text-[#14213D] hover:bg-white"
                  }`}
                >
                  <span className="mr-2">
                    {item.emoji}
                  </span>
                  {item.label}
                </Link>
              );
            })}

            {/* MOBILE PROFILE LINK */}
            {!loading && user && (
              <div className="mt-2 border-t border-[#E6E0D4] pt-2">
                <Link
                  href="/profile"
                  onClick={() => setMenuOpen(false)}
                  className="block rounded-xl px-4 py-3 text-sm font-semibold text-[#14213D] transition hover:bg-white"
                >
                  <span className="mr-2">👤</span>
                  My Profile
                </Link>
              </div>
            )}
          </nav>
        )}
      </div>
    </header>
  );
}
