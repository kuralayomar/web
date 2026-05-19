"use client";

import Link from "next/link";
import { Camera, Clock, AlertTriangle, CheckCircle2, ChevronRight, Activity } from "lucide-react";
import { useAuthStore } from "../store/useAuthStore";
import { useHistoryStore, ScanRecord } from "../store/historyStore";

export default function Dashboard() {
  const user = useAuthStore((state) => state.user);
  const getUserRecords = useHistoryStore((state) => state.getUserRecords);
  
  const records = getUserRecords();
  const totalScans = records.length;
  const warnings = records.filter((r: ScanRecord) => r.result.isWarning).length;
  const highConf = records.filter((r: ScanRecord) => r.result.confidence === 'high').length;

  const recentScans = records.slice(0, 3);

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto w-full pt-16 md:pt-8 min-h-screen">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-black text-white">
            Сәлем, <span className="text-[#00d4ff]">{user?.full_name || 'досым'}</span>!
          </h1>
          <p className="text-[#8e8e93] mt-1 text-sm md:text-base">
            Жүйе сканерлеуге дайын
          </p>
        </div>
        
        <Link 
          href="/scan" 
          className="flex items-center justify-center gap-2 bg-[#00d4ff] hover:bg-[#00b0d4] text-black font-bold py-3 px-6 rounded-xl transition-colors md:w-auto w-full"
        >
          <Camera size={20} />
          <span>Сканерлеу</span>
        </Link>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-[#1c1c1e] border border-[#38383a] p-5 rounded-2xl flex flex-col justify-between">
          <div className="p-2 bg-[#2c2c2e] rounded-lg w-fit mb-3">
            <Activity size={20} className="text-white" />
          </div>
          <div>
            <p className="text-[#8e8e93] text-xs font-semibold mb-1 uppercase tracking-wider">Барлығы</p>
            <p className="text-2xl font-black text-white">{totalScans}</p>
          </div>
        </div>

        <div className="bg-[#1c1c1e] border border-[#38383a] p-5 rounded-2xl flex flex-col justify-between">
          <div className="p-2 bg-[#00d4ff]/10 rounded-lg w-fit mb-3 border border-[#00d4ff]/20">
            <Camera size={20} className="text-[#00d4ff]" />
          </div>
          <div>
            <p className="text-[#8e8e93] text-xs font-semibold mb-1 uppercase tracking-wider">Бүгін</p>
            <p className="text-2xl font-black text-[#00d4ff]">{totalScans > 0 ? totalScans : 0}</p>
          </div>
        </div>

        <div className="bg-[#1c1c1e] border border-red-500/20 p-5 rounded-2xl flex flex-col justify-between">
          <div className="p-2 bg-red-500/10 rounded-lg w-fit mb-3 border border-red-500/20">
            <AlertTriangle size={20} className="text-red-500" />
          </div>
          <div>
            <p className="text-[#8e8e93] text-xs font-semibold mb-1 uppercase tracking-wider">Ескерту</p>
            <p className="text-2xl font-black text-red-500">{warnings}</p>
          </div>
        </div>

        <div className="bg-[#1c1c1e] border border-green-500/20 p-5 rounded-2xl flex flex-col justify-between">
          <div className="p-2 bg-green-500/10 rounded-lg w-fit mb-3 border border-green-500/20">
            <CheckCircle2 size={20} className="text-green-500" />
          </div>
          <div>
            <p className="text-[#8e8e93] text-xs font-semibold mb-1 uppercase tracking-wider">Сенімділік</p>
            <p className="text-2xl font-black text-green-500">
              {totalScans > 0 ? Math.round((highConf / totalScans) * 100) : 0}%
            </p>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
        <Clock size={20} className="text-[#00d4ff]" />
        Соңғы сканерлеулер
      </h2>
      
      <div className="bg-[#1c1c1e] border border-[#38383a] rounded-2xl overflow-hidden">
        {recentScans.length > 0 ? (
          <div className="divide-y divide-[#38383a]">
            {recentScans.map((record: ScanRecord) => (
              <div key={record.id} className="p-4 flex items-center gap-4 hover:bg-[#2c2c2e] transition-colors">
                <div className="w-16 h-16 rounded-xl bg-black border border-[#38383a] overflow-hidden shrink-0">
                  <img src={record.imageUri} alt="Scan thumbnail" className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xl">{record.result.emoji}</span>
                    <h3 className="font-bold text-white truncate text-base">{record.result.label}</h3>
                  </div>
                  <p className="text-[#8e8e93] text-xs truncate">
                    {new Date(record.scannedAt).toLocaleString('kk-KZ')}
                  </p>
                </div>
                {record.result.isWarning ? (
                  <AlertTriangle size={20} className="text-red-500 shrink-0" />
                ) : (
                  <CheckCircle2 size={20} className="text-green-500 shrink-0" />
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center flex flex-col items-center">
            <div className="w-16 h-16 rounded-full bg-[#2c2c2e] flex items-center justify-center mb-4">
              <Camera size={24} className="text-[#8e8e93]" />
            </div>
            <p className="text-white font-semibold mb-1">Тарих бос</p>
            <p className="text-[#8e8e93] text-sm mb-4">Әзірге ешқандай сканерлеу жасалмаған</p>
            <Link 
              href="/scan"
              className="text-[#00d4ff] text-sm font-bold border border-[#00d4ff] rounded-lg px-4 py-2 hover:bg-[#00d4ff]/10"
            >
              Бірінші суретке түсіру
            </Link>
          </div>
        )}
        
        {recentScans.length > 0 && (
          <Link 
            href="/history" 
            className="p-4 flex justify-between items-center bg-[#2c2c2e]/50 hover:bg-[#2c2c2e] transition-colors"
          >
            <span className="text-sm font-semibold text-white">Барлық тарихты көру</span>
            <ChevronRight size={18} className="text-[#8e8e93]" />
          </Link>
        )}
      </div>

    </div>
  );
}
