"use client";

import { useState, useRef } from "react";
import { Camera, Zap, Eye, Sparkles, Upload, Film, Radio } from "lucide-react";
import { SmartCamera } from "@/components/smart-camera";

type ScanMode = "idle" | "upload" | "live";

export default function ScanPage() {
    const [mode, setMode] = useState<ScanMode>("idle");
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [pendingFile, setPendingFile] = useState<File | null>(null);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setPendingFile(file);
        setMode("upload");
        // Reset so the same file can be re-selected
        e.target.value = "";
    };

    if (mode === "live" || mode === "upload") {
        return (
            <div className="w-full flex-1 h-[100dvh] bg-black overflow-hidden relative">
                <SmartCamera
                    onClose={() => { setMode("idle"); setPendingFile(null); }}
                    initialFile={pendingFile}
                />
            </div>
        );
    }

    return (
        <main className="relative flex min-h-[100dvh] flex-col items-center justify-center bg-[#030712] text-white overflow-hidden px-4">
            {/* Animated background blobs */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-1/4 left-1/4 w-48 h-48 sm:w-96 sm:h-96 bg-blue-600/20 rounded-full blur-3xl animate-float" />
                <div className="absolute bottom-1/4 right-1/4 w-40 h-40 sm:w-80 sm:h-80 bg-emerald-500/15 rounded-full blur-3xl animate-float-delay" />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 sm:w-64 sm:h-64 bg-violet-600/10 rounded-full blur-3xl animate-pulse" />
                {/* Grid overlay */}
                <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(to_right,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:48px_48px] sm:bg-[size:72px_72px]" />
            </div>

            <div className="relative z-10 flex flex-col items-center gap-6 sm:gap-8 max-w-2xl w-full text-center">
                {/* Live badge */}
                <div className="flex items-center gap-2 px-4 py-2 rounded-full border border-white/10 bg-white/5 backdrop-blur-sm text-xs sm:text-sm text-white/60">
                    <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    Real-time AI Object Detection
                </div>

                {/* Title */}
                <div className="flex flex-col items-center gap-2 sm:gap-3">
                    <h1 className="text-5xl sm:text-6xl md:text-7xl font-black tracking-tight leading-none">
                        <span className="bg-clip-text text-transparent bg-gradient-to-br from-white via-blue-200 to-blue-400">
                            Vision
                        </span>
                        <span className="bg-clip-text text-transparent bg-gradient-to-br from-emerald-300 to-emerald-500">
                            {" "}AI
                        </span>
                    </h1>
                    <p className="text-white/50 text-sm sm:text-lg max-w-sm sm:max-w-md leading-relaxed">
                        Сурет немесе видео жүктеп не камераңды іске қос — ЖИ бірден танып, сипаттап береді.
                    </p>
                </div>

                {/* Feature pills */}
                <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
                    {[
                        { icon: Zap, label: "Нақты уақыт", color: "text-yellow-400" },
                        { icon: Eye, label: "Кез-келген зат", color: "text-blue-400" },
                        { icon: Sparkles, label: "Multi-AI Fallback", color: "text-violet-400" },
                    ].map(({ icon: Icon, label, color }) => (
                        <div
                            key={label}
                            className="flex items-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full bg-white/5 border border-white/10 text-xs sm:text-sm text-white/70"
                        >
                            <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${color}`} />
                            {label}
                        </div>
                    ))}
                </div>

                {/* ─── TWO CTA BUTTONS ─── */}
                <div className="flex flex-col sm:flex-row items-center gap-4 w-full max-w-md mt-2">

                    {/* Upload button */}
                    <button
                        id="btn-upload-media"
                        onClick={() => fileInputRef.current?.click()}
                        className="group relative w-full sm:flex-1 px-6 py-4 rounded-2xl font-bold text-base text-white overflow-hidden transition-all duration-300 hover:scale-105 active:scale-95 touch-manipulation"
                    >
                        <div className="absolute inset-0 bg-gradient-to-br from-blue-600 to-violet-600 transition-all duration-300 group-hover:from-blue-500 group-hover:to-violet-500" />
                        <div className="absolute inset-0 opacity-0 group-hover:opacity-30 transition-opacity duration-300 blur-xl bg-gradient-to-br from-blue-500 to-violet-500 scale-150" />
                        <span className="relative flex flex-col items-center gap-2">
                            <span className="flex items-center gap-2 text-lg">
                                <Upload className="w-5 h-5" />
                                <Film className="w-5 h-5" />
                            </span>
                            <span>Сурет / Видео жүктеу</span>
                            <span className="text-white/60 text-xs font-normal">AI сипаттайды</span>
                        </span>
                    </button>

                    {/* Live camera button */}
                    <button
                        id="btn-live-camera"
                        onClick={() => setMode("live")}
                        className="group relative w-full sm:flex-1 px-6 py-4 rounded-2xl font-bold text-base text-white overflow-hidden transition-all duration-300 hover:scale-105 active:scale-95 touch-manipulation"
                    >
                        <div className="absolute inset-0 bg-gradient-to-br from-emerald-600 to-teal-500 transition-all duration-300 group-hover:from-emerald-500 group-hover:to-teal-400" />
                        <div className="absolute inset-0 opacity-0 group-hover:opacity-30 transition-opacity duration-300 blur-xl bg-gradient-to-br from-emerald-500 to-teal-400 scale-150" />
                        <div className="absolute inset-0 rounded-2xl border-2 border-emerald-400/30 animate-ping opacity-20" />
                        <span className="relative flex flex-col items-center gap-2">
                            <Radio className="w-6 h-6 animate-pulse" />
                            <span>Лайв режим</span>
                            <span className="text-white/60 text-xs font-normal">Камера нақты уақытта</span>
                        </span>
                    </button>
                </div>

                {/* Hidden file input — accepts images AND videos */}
                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,video/mp4,video/webm,video/quicktime,video/x-matroska"
                    className="hidden"
                    onChange={handleFileSelect}
                />

                {/* Footer note */}
                <p className="text-white/25 text-xs">
                    YOLOv8n · Gemini 2.0 Flash · OpenRouter · Браузерде жұмыс істейді
                </p>
            </div>
        </main>
    );
}
