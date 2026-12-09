
import type { ReactNode } from "react";

import { redirect } from "next/navigation";

import {
  requireAdminPermission,
} from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Administration | IdeaBulb.AI",
  description: "Private IdeaBulb Administration Center",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {

  const authorization =
    await requireAdminPermission("dashboard.view");

  /* =================================================
     AUTHENTICATION AND ACCESS PROTECTION
     ================================================= */

  if (!authorization.authorized) {

    if (authorization.status === 401) {
      redirect("/sign-in");
    }

    const unavailable =
      authorization.status === 503;

    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F8F5ED] px-6 text-[#14213D]">

        <div className="w-full max-w-lg rounded-3xl border border-[#14213D]/10 bg-white p-10 text-center shadow-sm">

          <p className="text-xs font-bold uppercase tracking-widest text-[#8B6B11]">
            IdeaBulb Administration
          </p>

          <h1 className="mt-5 text-3xl font-black">
            {unavailable
              ? "Temporarily unavailable"
              : "Access restricted"}
          </h1>

          <p className="mt-4 leading-7 text-[#14213D]/65">
            {unavailable
              ? "Administrator authorization is currently unavailable. Please try again later."
              : "Your account does not have permission to access the IdeaBulb Administration Center."}
          </p>

          <a
            href="/"
            className="mt-8 inline-block rounded-full bg-[#14213D] px-8 py-3 font-bold text-white"
          >
            Return to IdeaBulb
          </a>

        </div>

      </main>
    );
  }

  /* =================================================
     AUTHORIZED ADMINISTRATIVE LAYOUT
     ================================================= */

  return (
    <div className="min-h-screen bg-[#F8F5ED] text-[#14213D]">
      {children}
    </div>
  );
}
