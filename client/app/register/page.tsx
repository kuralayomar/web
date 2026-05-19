"use client";

import { useState } from "react";
import Link from "next/link";
import { UserPlus, Mail, Lock, AlertCircle, User as UserIcon } from "lucide-react";
import { useAuthStore } from "../../store/useAuthStore";

export default function Register() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  
  const register = useAuthStore((state) => state.register);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !email || !password || !confirmPassword) {
      setError("Барлық өрістерді толтырыңыз");
      return;
    }
    if (password !== confirmPassword) {
      setError("Құпиясөздер сәйкес келмейді");
      return;
    }
    if (password.length < 6) {
      setError("Құпиясөз кем дегенде 6 таңбадан тұруы керек");
      return;
    }

    setLoading(true);
    try {
      await register(email, password, fullName);
      window.location.href = '/scan';
    } catch (err: any) {
      setError(err.message || "Қате кетті");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[#000000] p-4 py-10">
      <div className="w-full max-w-md bg-[#1c1c1e] p-8 rounded-3xl border border-[#38383a] shadow-2xl">
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-full bg-[#00d4ff]/10 border border-[#00d4ff]/30 flex items-center justify-center mb-4">
            <UserPlus size={32} className="text-[#00d4ff]" />
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight">Тіркелу</h1>
          <p className="text-[#8e8e93] text-sm mt-2 text-center">AI Vision жүйесінде аккаунт құрыңыз</p>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center gap-3">
            <AlertCircle size={20} className="text-red-500 shrink-0" />
            <p className="text-red-500 text-sm font-medium">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-[#8e8e93] ml-1">Аты-жөніңіз</label>
            <div className="relative">
              <UserIcon size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8e8e93]" />
              <input
                type="text"
                value={fullName}
                onChange={(e) => { setFullName(e.target.value); setError(""); }}
                className="w-full h-14 bg-[#2c2c2e] border border-[#38383a] rounded-xl pl-12 pr-4 text-white placeholder-[#8e8e93] focus:outline-none focus:border-[#00d4ff] transition-colors"
                placeholder="Ерғали М."
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-[#8e8e93] ml-1">Email</label>
            <div className="relative">
              <Mail size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8e8e93]" />
              <input
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(""); }}
                className="w-full h-14 bg-[#2c2c2e] border border-[#38383a] rounded-xl pl-12 pr-4 text-white placeholder-[#8e8e93] focus:outline-none focus:border-[#00d4ff] transition-colors"
                placeholder="admin@vision.com"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-[#8e8e93] ml-1">Құпиясөз</label>
            <div className="relative">
              <Lock size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8e8e93]" />
              <input
                type="password"
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError(""); }}
                className="w-full h-14 bg-[#2c2c2e] border border-[#38383a] rounded-xl pl-12 pr-4 text-white placeholder-[#8e8e93] focus:outline-none focus:border-[#00d4ff] transition-colors"
                placeholder="••••••••"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-[#8e8e93] ml-1">Құпиясөзді қайталау</label>
            <div className="relative">
              <Lock size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8e8e93]" />
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => { setConfirmPassword(e.target.value); setError(""); }}
                className="w-full h-14 bg-[#2c2c2e] border border-[#38383a] rounded-xl pl-12 pr-4 text-white placeholder-[#8e8e93] focus:outline-none focus:border-[#00d4ff] transition-colors"
                placeholder="••••••••"
              />
            </div>
          </div>

          <button 
            type="submit" 
            disabled={loading}
            className="w-full h-14 bg-[#00d4ff] hover:bg-[#00b0d4] text-black font-bold text-lg rounded-xl transition-colors disabled:opacity-50 mt-6"
          >
            {loading ? "Күте тұрыңыз..." : "Тіркелу"}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-[#38383a] text-center">
          <p className="text-[#8e8e93] text-sm">
            Аккаунтыңыз бар ма?{" "}
            <Link href="/login" className="text-[#00d4ff] font-bold hover:underline">
              Кіру
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
