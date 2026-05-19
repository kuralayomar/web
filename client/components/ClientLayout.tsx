"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuthStore } from "../store/useAuthStore";
import Navbar from "./Navbar";

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const [mounted, setMounted] = useState(false);

  const fetchUser = useAuthStore((state) => state.fetchUser);

  useEffect(() => {
    setMounted(true);
    fetchUser(); // Validates token on load and syncs offline records if any
  }, []);

  useEffect(() => {
    if (mounted) {
      const isAuthPage = pathname === "/login" || pathname === "/register" || pathname === "/forgot-password";
      
      if (!isAuthenticated && !isAuthPage) {
        router.push("/login");
      } else if (isAuthenticated && isAuthPage) {
        router.push("/");
      }
    }
  }, [isAuthenticated, pathname, mounted, router]);

  if (!mounted) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#000000]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#00d4ff]"></div>
      </div>
    );
  }

  const isAuthPage = pathname === "/login" || pathname === "/register" || pathname === "/forgot-password";

  return (
    <div className="min-h-screen bg-[#000000] text-white flex">
      {!isAuthPage && <Navbar />}
      <main className={`flex-1 ${!isAuthPage ? "md:ml-64 pb-16 md:pb-0" : ""}`}>
        {children}
      </main>
    </div>
  );
}
