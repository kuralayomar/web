"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, ScanLine, Clock, BarChart2, User as UserIcon } from "lucide-react";
import { useAuthStore } from "../store/useAuthStore";

export default function Navbar() {
  const pathname = usePathname();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  if (!isAuthenticated) return null;

  const navItems = [
    { name: "Home", href: "/", icon: Home },
    { name: "Scan", href: "/scan", icon: ScanLine },
    { name: "History", href: "/history", icon: Clock },
    { name: "Stats", href: "/stats", icon: BarChart2 },
    { name: "Profile", href: "/profile", icon: UserIcon },
  ];

  return (
    <>
      {/* Bottom navbar for mobile screens */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-[#1c1c1e] border-t border-[#38383a] z-50 flex justify-around items-center h-16 pb-safe">
        {navItems.map((item) => {
          const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
          const Icon = item.icon;
          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${
                isActive ? "text-[#00d4ff]" : "text-[#8e8e93]"
              }`}
            >
              <Icon size={24} color={isActive ? "#00d4ff" : "#8e8e93"} />
              <span className="text-[10px] font-medium">{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Sidebar for desktop screens */}
      <nav className="hidden md:flex flex-col w-64 h-screen fixed left-0 top-0 bg-[#1c1c1e] border-r border-[#38383a] z-50 p-6">
        <div className="mb-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#00d4ff]/10 border border-[#00d4ff]/30 flex items-center justify-center">
            <ScanLine size={20} color="#00d4ff" />
          </div>
          <h1 className="text-xl font-black text-white tracking-tight">
            Vision <span className="text-[#00d4ff]">AI</span>
          </h1>
        </div>
        
        <div className="flex flex-col space-y-2 flex-1">
          {navItems.map((item) => {
            const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
            const Icon = item.icon;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center gap-4 px-4 py-3 rounded-xl transition-all ${
                  isActive 
                    ? "bg-[#00d4ff]/10 text-[#00d4ff]" 
                    : "text-[#8e8e93] hover:bg-[#2c2c2e] hover:text-white"
                }`}
              >
                <Icon size={22} color={isActive ? "#00d4ff" : "#8e8e93"} />
                <span className="font-semibold">{item.name}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
