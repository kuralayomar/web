"use client";

import { useHistoryStore } from "../../store/historyStore";
import { BarChart, AlertTriangle, CheckCircle2, ScanLine, Activity, Upload, Film, Radio } from "lucide-react";

export default function StatsPage() {
  const getUserRecords = useHistoryStore(state => state.getUserRecords);
  const records = getUserRecords();

  const total = records.length;
  const warnings = records.filter(r => r.result.isWarning || (r.result as any).advice_type === 'warning_card').length;
  const highConf = records.filter(r => r.result.confidence === 'high' || (typeof r.result.confidence === 'number' && r.result.confidence >= 0.8)).length;
  const mediumConf = records.filter(r => r.result.confidence === 'medium' || (typeof r.result.confidence === 'number' && r.result.confidence >= 0.5 && r.result.confidence < 0.8)).length;
  const lowConf = total - highConf - mediumConf;

  // Source type breakdown
  const fromImage = records.filter(r => r.sourceType === "image").length;
  const fromVideo = records.filter(r => r.sourceType === "video").length;
  const fromLive = records.filter(r => !r.sourceType || r.sourceType === "live").length;

  const getPercentage = (val: number) => total > 0 ? Math.round((val / total) * 100) : 0;

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto w-full pt-16 md:pt-8 min-h-screen">
      <div className="mb-8">
        <h1 className="text-3xl font-black text-white">Статистика</h1>
        <p className="text-[#8e8e93] mt-1 text-sm">Сіздің сканерлеу аналитикаңыз</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8 w-full">
        {/* Main Stats Card */}
        <div className="bg-[#1c1c1e] border border-[#38383a] p-6 rounded-3xl w-full">
          <div className="w-12 h-12 bg-[#00d4ff]/10 border border-[#00d4ff]/20 rounded-full flex items-center justify-center mb-6">
            <BarChart size={24} className="text-[#00d4ff]" />
          </div>
          <h2 className="text-sm font-bold text-[#8e8e93] uppercase tracking-widest mb-2">Жалпы нысан</h2>
          <div className="flex items-end gap-3 w-full">
            <span className="text-6xl font-black text-white leading-none">{total}</span>
            <span className="text-[#00d4ff] font-medium mb-1 shrink-0">объект табылды</span>
          </div>
        </div>

        {/* Warning Stats */}
        <div className="bg-[#1c1c1e] border border-[#38383a] p-6 rounded-3xl w-full">
          <div className="w-12 h-12 bg-red-500/10 border border-red-500/20 rounded-full flex items-center justify-center mb-6">
            <AlertTriangle size={24} className="text-red-500" />
          </div>
          <h2 className="text-sm font-bold text-[#8e8e93] uppercase tracking-widest mb-2">Қауіпті нысандар</h2>
          <div className="flex flex-col gap-2 w-full">
            <div className="flex items-end gap-3 w-full">
              <span className="text-6xl font-black text-white leading-none">{warnings}</span>
              <span className="text-red-500 font-medium mb-1 shrink-0">ескерту бар</span>
            </div>
            {total > 0 && (
              <div className="w-full bg-[#2c2c2e] h-2 rounded-full overflow-hidden mt-2">
                <div 
                  className="bg-red-500 h-full rounded-full" 
                  style={{ width: `${getPercentage(warnings)}%` }} 
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="bg-[#1c1c1e] border border-[#38383a] rounded-3xl p-6 md:p-8 w-full">
        <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
          <Activity size={24} className="text-[#00d4ff]" />
          Дәлдік көрсеткіштері
        </h2>

        <div className="space-y-6 w-full">
          {/* High */}
          <div className="w-full">
            <div className="flex justify-between text-sm mb-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-green-500" />
                <span className="text-white font-semibold flex-1">Жоғары сенімділік (нақты)</span>
              </div>
              <span className="text-white font-bold shrink-0">{highConf}</span>
            </div>
            <div className="w-full bg-[#2c2c2e] h-3 rounded-full overflow-hidden">
              <div 
                className="bg-green-500 h-full rounded-full transition-all duration-1000" 
                style={{ width: `${getPercentage(highConf)}%` }} 
              />
            </div>
          </div>

          {/* Medium */}
          <div className="w-full">
            <div className="flex justify-between text-sm mb-2">
              <div className="flex items-center gap-2">
                <ScanLine size={16} className="text-yellow-500" />
                <span className="text-white font-semibold flex-1">Орташа сенімділік</span>
              </div>
              <span className="text-white font-bold shrink-0">{mediumConf}</span>
            </div>
            <div className="w-full bg-[#2c2c2e] h-3 rounded-full overflow-hidden">
              <div 
                className="bg-yellow-500 h-full rounded-full transition-all duration-1000" 
                style={{ width: `${getPercentage(mediumConf)}%` }} 
              />
            </div>
          </div>

          {/* Low */}
          <div className="w-full">
            <div className="flex justify-between text-sm mb-2">
              <div className="flex items-center gap-2">
                <AlertTriangle size={16} className="text-slate-500" />
                <span className="text-white font-semibold flex-1">Төмен сенімділік (болжам)</span>
              </div>
              <span className="text-white font-bold shrink-0">{lowConf}</span>
            </div>
            <div className="w-full bg-[#2c2c2e] h-3 rounded-full overflow-hidden">
              <div 
                className="bg-slate-500 h-full rounded-full transition-all duration-1000" 
                style={{ width: `${getPercentage(lowConf)}%` }} 
              />
            </div>
          </div>
        </div>
      </div>

      {/* Source Type Breakdown */}
      <div className="bg-[#1c1c1e] border border-[#38383a] rounded-3xl p-6 md:p-8 w-full mt-6">
        <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
          <Radio size={24} className="text-violet-400" />
          Деректер көзі бойынша сканерлеу
        </h2>
        <div className="space-y-5 w-full">

          {/* Image */}
          <div className="w-full">
            <div className="flex justify-between text-sm mb-2">
              <div className="flex items-center gap-2">
                <Upload size={16} className="text-blue-400" />
                <span className="text-white font-semibold">Жүктелген сурет</span>
              </div>
              <span className="text-blue-400 font-bold">{fromImage}</span>
            </div>
            <div className="w-full bg-[#2c2c2e] h-3 rounded-full overflow-hidden">
              <div className="bg-blue-500 h-full rounded-full transition-all duration-1000" style={{ width: `${getPercentage(fromImage)}%` }} />
            </div>
          </div>

          {/* Video */}
          <div className="w-full">
            <div className="flex justify-between text-sm mb-2">
              <div className="flex items-center gap-2">
                <Film size={16} className="text-violet-400" />
                <span className="text-white font-semibold">Жүктелген видео</span>
              </div>
              <span className="text-violet-400 font-bold">{fromVideo}</span>
            </div>
            <div className="w-full bg-[#2c2c2e] h-3 rounded-full overflow-hidden">
              <div className="bg-violet-500 h-full rounded-full transition-all duration-1000" style={{ width: `${getPercentage(fromVideo)}%` }} />
            </div>
          </div>

          {/* Live */}
          <div className="w-full">
            <div className="flex justify-between text-sm mb-2">
              <div className="flex items-center gap-2">
                <Radio size={16} className="text-emerald-400" />
                <span className="text-white font-semibold">Лайв камера</span>
              </div>
              <span className="text-emerald-400 font-bold">{fromLive}</span>
            </div>
            <div className="w-full bg-[#2c2c2e] h-3 rounded-full overflow-hidden">
              <div className="bg-emerald-500 h-full rounded-full transition-all duration-1000" style={{ width: `${getPercentage(fromLive)}%` }} />
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
