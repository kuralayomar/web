"use client";

import { useState } from "react";
import Link from "next/link";
import { Camera, Mail, Lock, AlertCircle, Eye, EyeOff } from "lucide-react";
import { useAuthStore } from "../../store/useAuthStore";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const login = useAuthStore((state) => state.login);
  const forgotPassword = useAuthStore((state) => state.forgotPassword);
  const [isForgotMode, setIsForgotMode] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!email) {
      setError("Email өрісін толтырыңыз");
      return;
    }

    if (isForgotMode) {
      setLoading(true);
      try {
        const res = await forgotPassword(email);
        setSuccessMsg("Құпиясөзді қалпына келтіру сілтемесі поштаңызға жіберілді. (Тест: консольді қараңыз)");
        if (res.dev_token) {
          console.log("DEV RESET TOKEN:", res.dev_token);
        }
      } catch (err: any) {
        setError(err.message || "Қате кетті");
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!password) {
      setError("Құпиясөзді толтырыңыз");
      return;
    }

    setLoading(true);
    try {
      await login(email, password);
      // Let layout or higher level component handle redirect if needed, 
      // or window.location.href = '/'
      window.location.href = '/scan';
    } catch (err: any) {
      setError(err.message || "Қате кетті");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen w-full items-center justify-center bg-[#000000] p-4">
      <div className="w-full max-w-md bg-[#1c1c1e] p-8 rounded-3xl border border-[#38383a] shadow-2xl">
        <div className="flex flex-col items-center mb-8">
          <div className="w-20 h-20 rounded-full bg-[#00d4ff]/10 border border-[#00d4ff]/30 flex items-center justify-center mb-4">
            <Camera size={40} className="text-[#00d4ff]" />
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight">Vision <span className="text-[#00d4ff]">AI</span></h1>
          <p className="text-[#8e8e93] text-sm mt-2 text-center">Жүйеге кіру үшін деректеріңізді енгізіңіз</p>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center gap-3">
            <AlertCircle size={20} className="text-red-500 shrink-0" />
            <p className="text-red-500 text-sm font-medium">{error}</p>
          </div>
        )}

        {successMsg && (
          <div className="mb-6 p-4 rounded-xl bg-green-500/10 border border-green-500/20 flex items-center gap-3">
            <AlertCircle size={20} className="text-green-500 shrink-0" />
            <p className="text-green-500 text-sm font-medium">{successMsg}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-[#8e8e93] ml-1">Email</label>
            <div className="relative">
              <Mail size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8e8e93]" />
              <input
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(""); setSuccessMsg(""); }}
                className="w-full h-14 bg-[#2c2c2e] border border-[#38383a] rounded-xl pl-12 pr-4 text-white placeholder-[#8e8e93] focus:outline-none focus:border-[#00d4ff] transition-colors"
                placeholder="admin@vision.com"
              />
            </div>
          </div>

          {!isForgotMode && (
            <div className="space-y-1.5">
              <div className="flex justify-between items-center ml-1 mr-1">
                <label className="text-sm font-semibold text-[#8e8e93]">Құпиясөз</label>
                <button type="button" onClick={() => setIsForgotMode(true)} className="text-xs text-[#00d4ff] hover:underline">
                  Ұмыттыңыз ба?
                </button>
              </div>
              <div className="relative">
                <Lock size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8e8e93]" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(""); }}
                  className="w-full h-14 bg-[#2c2c2e] border border-[#38383a] rounded-xl pl-12 pr-12 text-white placeholder-[#8e8e93] focus:outline-none focus:border-[#00d4ff] transition-colors"
                  placeholder="••••••••"
                />
                <button 
                  type="button" 
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 p-1"
                >
                  {showPassword ? <EyeOff size={20} className="text-[#8e8e93]" /> : <Eye size={20} className="text-[#8e8e93]" />}
                </button>
              </div>
            </div>
          )}

          <button 
            type="submit" 
            disabled={loading}
            className="w-full h-14 bg-[#00d4ff] hover:bg-[#00b0d4] text-black font-bold text-lg rounded-xl transition-colors disabled:opacity-50 mt-4"
          >
            {loading ? "Күте тұрыңыз..." : (isForgotMode ? "Сілтеме жіберу" : "Кіру")}
          </button>
          
          {isForgotMode && (
            <button 
              type="button" 
              onClick={() => { setIsForgotMode(false); setError(""); setSuccessMsg(""); }}
              className="w-full h-14 bg-transparent hover:bg-white/5 border border-white/20 text-white font-bold text-lg rounded-xl transition-colors mt-2"
            >
              Кері қайту
            </button>
          )}
        </form>

        <div className="mt-8 pt-6 border-t border-[#38383a] text-center">
          <p className="text-[#8e8e93] text-sm">
            Аккаунтыңыз жоқ па?{" "}
            <Link href="/register" className="text-[#00d4ff] font-bold hover:underline">
              Тіркелу
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
