"use client";

import { useState } from "react";
import { User, LogOut, Mail, Globe, CheckCircle2, ShieldAlert, ScanLine, Edit2 } from "lucide-react";
import { useAuthStore } from "../../store/useAuthStore";
import { useHistoryStore } from "../../store/historyStore";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function ProfilePage() {
  const router = useRouter();
  const { user, logout, updateProfile } = useAuthStore();
  const records = useHistoryStore(state => state.getUserRecords());

  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(user?.full_name || "");

  const totalScans = records.length;
  const highConf = records.filter(r => r.result.confidence === 'high').length;
  const warnings = records.filter(r => r.result.isWarning).length;

  const handleLogout = () => {
    if (window.confirm("Жүйеден шыққыңыз келе ме?")) {
      logout();
      router.push("/login");
    }
  };

  const handleSaveName = () => {
    if (editName.trim()) {
      updateProfile({ full_name: editName.trim() });
      setIsEditing(false);
    }
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        updateProfile({ avatar_url: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleLanguageUpdate = () => {
    const newLang = prompt("Тілді таңдаңыз (kk, ru, en):", user?.language || "kk");
    if (newLang && ["kk", "ru", "en"].includes(newLang)) {
      updateProfile({ language: newLang });
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-3xl mx-auto w-full pt-16 md:pt-8 min-h-screen">
      {/* Avatar & Name */}
      <div className="flex flex-col items-center mb-8">
        <div className="relative mb-4 group cursor-pointer">
          <div className="w-24 h-24 rounded-full bg-[#1c1c1e] border-2 border-[#00d4ff] flex items-center justify-center overflow-hidden">
            {user?.avatar_url ? (
              <img src={user.avatar_url} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              <User size={40} className="text-[#00d4ff]" />
            )}
          </div>
          <div className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <Edit2 size={24} className="text-white" />
          </div>
          <input 
            type="file" 
            accept="image/*" 
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            onChange={handleAvatarChange}
            title="Суретті өзгерту"
          />
        </div>

        {isEditing ? (
          <div className="flex items-center gap-2 mb-1">
            <input 
              type="text" 
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="bg-[#2c2c2e] border border-[#38383a] rounded-lg px-3 py-1 text-white text-xl font-bold w-48 focus:outline-none focus:border-[#00d4ff]"
              autoFocus
            />
            <button onClick={handleSaveName} className="text-[#00d4ff] text-sm font-bold bg-[#00d4ff]/10 px-3 py-1.5 rounded-lg border border-[#00d4ff]/30">Сақтау</button>
          </div>
        ) : (
          <div className="flex items-center gap-2 mb-1 cursor-pointer group" onClick={() => setIsEditing(true)}>
            <h1 className="text-3xl font-black text-white">{user?.full_name || 'Admin'}</h1>
            <Edit2 size={16} className="text-[#00d4ff] opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
        )}
        
        <p className="text-[#8e8e93] text-sm mb-3">{user?.email}</p>

        <div className="flex items-center gap-2 bg-[#00d4ff]/10 border border-[#00d4ff]/30 px-3 py-1.5 rounded-full">
          <span className="text-[#00d4ff] text-xs font-bold uppercase">{user?.role || 'admin'}</span>
        </div>
      </div>

      {/* Account Info */}
      <h2 className="text-sm font-bold text-[#8e8e93] uppercase tracking-widest mb-3 pl-2">Аккаунт</h2>
      <div className="bg-[#1c1c1e] border border-[#38383a] rounded-3xl overflow-hidden mb-8">
        <div className="flex items-center gap-4 p-4 hover:bg-[#2c2c2e] transition-colors cursor-default">
          <div className="w-10 h-10 rounded-xl bg-black border border-[#38383a] flex items-center justify-center shrink-0">
            <Mail size={20} className="text-[#8e8e93]" />
          </div>
          <div className="flex-1">
            <h3 className="text-white font-medium">Email</h3>
            <p className="text-[#8e8e93] text-sm">{user?.email || 'admin@vision.com'}</p>
          </div>
        </div>
        <div className="h-px bg-[#38383a] ml-16"></div>

        <button onClick={handleLanguageUpdate} className="w-full flex items-center gap-4 p-4 hover:bg-[#2c2c2e] transition-colors text-left border-none outline-none">
          <div className="w-10 h-10 rounded-xl bg-black border border-[#38383a] flex items-center justify-center shrink-0">
            <Globe size={20} className="text-[#8e8e93]" />
          </div>
          <div className="flex-1">
            <h3 className="text-white font-medium">Тіл</h3>
            <p className="text-[#8e8e93] text-sm">
              {user?.language === 'kk' ? 'Қазақша' : user?.language === 'ru' ? 'Орысша' : 'English'}
            </p>
          </div>
        </button>
        <div className="h-px bg-[#38383a] ml-16"></div>

        <Link href="/history" className="flex items-center gap-4 p-4 hover:bg-[#2c2c2e] transition-colors">
          <div className="w-10 h-10 rounded-xl bg-[#00d4ff]/10 border border-[#00d4ff]/20 flex items-center justify-center shrink-0">
            <ScanLine size={20} className="text-[#00d4ff]" />
          </div>
          <div className="flex-1">
            <h3 className="text-white font-medium">Жалпы сканерлеу</h3>
            <p className="text-[#8e8e93] text-sm">{totalScans} нысан анықталды</p>
          </div>
          <ChevronRight size={20} className="text-[#8e8e93]" />
        </Link>
        <div className="h-px bg-[#38383a] ml-16"></div>

        <Link href="/stats" className="flex items-center gap-4 p-4 hover:bg-[#2c2c2e] transition-colors">
          <div className="w-10 h-10 rounded-xl bg-green-500/10 border border-green-500/20 flex items-center justify-center shrink-0">
            <CheckCircle2 size={20} className="text-green-500" />
          </div>
          <div className="flex-1">
            <h3 className="text-white font-medium">Жоғары сенімділік</h3>
            <p className="text-[#8e8e93] text-sm">{totalScans > 0 ? Math.round((highConf / totalScans) * 100) : 0}% нәтиже дәл</p>
          </div>
          <ChevronRight size={20} className="text-[#8e8e93]" />
        </Link>
      </div>

      {/* Warnings */}
      {warnings > 0 && (
        <Link href="/stats" className="bg-red-500/10 border border-red-500/30 rounded-3xl p-4 flex items-center gap-4 hover:bg-red-500/20 transition-colors mb-8">
          <div className="w-12 h-12 rounded-full bg-red-500/20 flex items-center justify-center shrink-0">
            <ShieldAlert size={24} className="text-red-500" />
          </div>
          <div className="flex-1">
            <h3 className="text-red-500 font-bold mb-1">{warnings} қауіпті нысан анықталды</h3>
            <p className="text-red-500/70 text-sm leading-tight">Пышақ, қару немесе өрт белгілері. Басып статистиканы көру.</p>
          </div>
        </Link>
      )}

      {/* Logout */}
      <h2 className="text-sm font-bold text-[#8e8e93] uppercase tracking-widest mb-3 pl-2">Жүйе</h2>
      <div className="bg-[#1c1c1e] border border-[#38383a] rounded-3xl overflow-hidden mb-8">
        <button 
          onClick={handleLogout}
          className="w-full flex items-center gap-4 p-4 hover:bg-red-500/10 hover:text-red-500 text-[#8e8e93] transition-colors border-none outline-none text-left"
        >
          <div className="w-10 h-10 rounded-xl bg-black border border-[#38383a] flex items-center justify-center shrink-0">
            <LogOut size={20} className="text-inherit" />
          </div>
          <div className="flex-1">
            <h3 className="font-bold text-red-500">Шығу</h3>
          </div>
        </button>
      </div>

      <p className="text-center text-[#8e8e93]/50 text-xs mb-8">AI Vision Web v1.0 • Дипломдық жұмыс</p>
    </div>
  );
}

// Temporary internal component for ChevronRight to fix missing import if needed initially
const ChevronRight = ({size, className}: {size: number, className?: string}) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m9 18 6-6-6-6"/></svg>
);
