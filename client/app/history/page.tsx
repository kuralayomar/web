"use client";

import { useState } from "react";
import { Clock, ShieldAlert, CheckCircle2, X, Trash2, Upload, Film, Radio } from "lucide-react";
import { useHistoryStore, ScanRecord } from "../../store/historyStore";

export default function HistoryPage() {
  const getUserRecords = useHistoryStore(state => state.getUserRecords);
  const clearHistory = useHistoryStore(state => state.clearHistory);
  const records = getUserRecords();
  
  const [selectedRecord, setSelectedRecord] = useState<ScanRecord | null>(null);

  // Source type badge helper
  const SourceBadge = ({ type }: { type?: ScanRecord["sourceType"] }) => {
    if (type === "image") return (
      <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/15 text-blue-400 border border-blue-500/20">
        <Upload size={9} /> Сурет
      </span>
    );
    if (type === "video") return (
      <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-violet-500/15 text-violet-400 border border-violet-500/20">
        <Film size={9} /> Видео
      </span>
    );
    // default = live
    return (
      <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
        <Radio size={9} /> Лайв
      </span>
    );
  };

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto w-full pt-16 md:pt-8 min-h-screen">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-black text-white shrink-0">Сканерлеу тарихы</h1>
          <p className="text-[#8e8e93] mt-1 text-sm">Барлық сақталған нәтижелер тізімі</p>
        </div>
        
        {records.length > 0 && (
          <button 
            onClick={() => {
              if (window.confirm("Тарихты толықтай өшіргіңіз келе ме?")) {
                clearHistory();
              }
            }}
            className="flex items-center gap-2 px-4 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl transition-colors shrink-0"
          >
            <Trash2 size={18} />
            <span className="hidden sm:inline font-semibold">Тазалау</span>
          </button>
        )}
      </div>

      {records.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 bg-[#1c1c1e] rounded-3xl border border-[#38383a]">
          <div className="w-20 h-20 bg-[#2c2c2e] rounded-full flex items-center justify-center mb-4">
            <Clock size={32} className="text-[#8e8e93]" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Тарих бос</h2>
          <p className="text-[#8e8e93] text-center max-w-sm">
            Сіз әлі ешқандай суретті сканерлемедіңіз. Алғашқы сканерлеуді жасау үшін "Камераны" қолданыңыз.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {records.map(record => (
            <button 
              key={record.id}
              onClick={() => setSelectedRecord(record)}
              className="bg-[#1c1c1e] border border-[#38383a] p-4 rounded-2xl flex flex-col hover:border-[#00d4ff] hover:bg-[#2c2c2e] transition-all text-left w-full disabled:opacity-50"
            >
              <div className="flex items-start justify-between w-full mb-3">
                <div className="w-16 h-16 rounded-xl bg-black overflow-hidden shrink-0">
                  {record.imageUri ? (
                    <img src={record.imageUri} alt="Object" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-[#2c2c2e] flex items-center justify-center">
                      <span className="text-2xl">{record.result.emoji || '📦'}</span>
                    </div>
                  )}
                </div>
                <div className="p-1.5 rounded-full bg-[#2c2c2e]">
                  {record.result.isWarning ? (
                    <ShieldAlert size={20} className="text-red-500" />
                  ) : (
                    <CheckCircle2 size={20} className="text-green-500" />
                  )}
                </div>
              </div>
              
              <div className="flex-1 w-full flex flex-col justify-end">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xl">{record.result.emoji || '📦'}</span>
                  <h3 className="font-bold text-white truncate w-full">{record.result.label}</h3>
                </div>
                <div className="flex items-center justify-between mt-1">
                  <p className="text-[#8e8e93] text-xs">
                    {new Date(record.scannedAt).toLocaleDateString('kk-KZ', {
                      year: 'numeric', month: 'short', day: 'numeric',
                      hour: '2-digit', minute: '2-digit'
                    })}
                  </p>
                  <SourceBadge type={record.sourceType} />
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Modal View for detail */}
      {selectedRecord && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#1c1c1e] w-full max-w-lg rounded-3xl border border-[#38383a] overflow-hidden flex flex-col max-h-[90vh]">
            <div className="relative w-full h-64 bg-black shrink-0">
              {selectedRecord.imageUri ? (
                <img src={selectedRecord.imageUri} alt="Full view" className="w-full h-full object-contain" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-6xl">
                  {selectedRecord.result.emoji || '📦'}
                </div>
              )}
              <button 
                onClick={() => setSelectedRecord(null)}
                className="absolute top-4 right-4 p-2 bg-black/50 hover:bg-black border border-white/10 rounded-full text-white/70 hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto w-full">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="text-4xl leading-none">{selectedRecord.result.emoji || '📦'}</span>
                    <h2 className="text-2xl font-black text-white">{selectedRecord.result.label}</h2>
                  </div>
                  <p className="text-[#8e8e93] text-xs mt-2">
                    Сканерленді: {new Date(selectedRecord.scannedAt).toLocaleString('kk-KZ')}
                  </p>
                  <div className="mt-2">
                    <SourceBadge type={selectedRecord.sourceType} />
                  </div>
                </div>
                {selectedRecord.result.isWarning ? (
                  <div className="bg-red-500/10 text-red-500 border border-red-500/30 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest flex items-center gap-1.5">
                    <ShieldAlert size={14} /> Қауіп
                  </div>
                ) : (
                  <div className="bg-green-500/10 text-green-500 border border-green-500/30 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest flex items-center gap-1.5">
                    <CheckCircle2 size={14} /> Қауіпсіз
                  </div>
                )}
              </div>
              
              <div className="space-y-4">
                <div className="bg-[#2c2c2e] p-4 rounded-2xl w-full">
                  <h3 className="text-sm font-bold text-white mb-2 opacity-60">Сипаттама</h3>
                  <p className="text-white text-sm leading-relaxed">
                    {selectedRecord.result.description || (selectedRecord.result as any).advice_message || 'Ескі жазба, сипаттама берілмеген.'}
                  </p>
                </div>

                <div className="flex items-center justify-between bg-[#2c2c2e] p-4 rounded-2xl w-full">
                  <h3 className="text-sm font-bold text-white opacity-60">Дәлдік сенімділігі</h3>
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    selectedRecord.result.confidence === 'high' ? 'bg-green-500/20 text-green-400' :
                    selectedRecord.result.confidence === 'medium' ? 'bg-yellow-500/20 text-yellow-400' :
                    'bg-slate-500/20 text-slate-400'
                  }`}>
                    {selectedRecord.result.confidence === 'high' ? 'Жоғары 90%+' :
                     selectedRecord.result.confidence === 'medium' ? 'Орташа 60-90%' : 'Төмен <50%'}
                  </span>
                </div>

                {selectedRecord.result.tips && (
                  <div className="bg-[#00d4ff]/10 border border-[#00d4ff]/20 p-4 rounded-2xl w-full">
                    <h3 className="text-sm font-bold text-[#00d4ff] mb-2">Пайдалы кеңес</h3>
                    <p className="text-[#00d4ff] text-sm leading-relaxed opacity-90">
                      💡 {selectedRecord.result.tips}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
