"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { CameraView } from "@/components/ui/camera-view";
import { ObjectOverlay } from "@/components/ui/object-overlay";
import { FaceOverlay } from "@/components/ui/face-overlay";
import { OcrOverlay } from "@/components/ui/ocr-overlay";
import type { DetectedObject, ModelMode } from "@/lib/onnx";
import { MODEL_CONFIGS } from "@/lib/onnx";
import { useGeminiVision } from "@/hooks/use-gemini-vision";
import { useOCR } from "@/hooks/use-ocr";
import { useFaceApi } from "@/hooks/use-face-api";
import { useDepth } from "@/hooks/use-depth";
import { Loader2, ShieldAlert, CheckCircle2, X, Clock,
    Zap, Globe, Sparkles, ChevronUp, ChevronDown, Type, Smile, Ruler, Film
} from "lucide-react";
import { useHistoryStore } from "../store/historyStore";

// All AI modes run concurrently (no mode switching needed)

// Temporal smoothing config
const FRAME_BUFFER_SIZE = 3;
const MIN_DETECTION_COUNT = 2;

type Lang = "kk" | "ru" | "en";

interface HistoryItem {
    label: string;
    emoji: string;
    description: string;
    timestamp: Date;
    isWarning: boolean;
}

function temporalSmooth(buffer: DetectedObject[][]): DetectedObject[] {
    if (buffer.length === 0) return [];
    const labelCounts = new Map<string, { count: number; best: DetectedObject }>();
    for (const frame of buffer) {
        const seen = new Set<string>();
        for (const det of frame) {
            if (seen.has(det.label)) continue;
            seen.add(det.label);
            const ex = labelCounts.get(det.label);
            if (ex) {
                ex.count++;
                if (det.confidence > ex.best.confidence) ex.best = det;
            } else {
                labelCounts.set(det.label, { count: 1, best: det });
            }
        }
    }
    return Array.from(labelCounts.values())
        .filter(v => v.count >= MIN_DETECTION_COUNT)
        .map(v => v.best);
}

const LANG_LABELS: Record<Lang, string> = { kk: "ҚАЗ", ru: "РУС", en: "ENG" };

interface SmartCameraProps {
    onClose?: () => void;
    /** Pre-selected file from the scan page (image or video). If provided, camera is hidden. */
    initialFile?: File | null;
}

export function SmartCamera({ onClose, initialFile }: SmartCameraProps) {
    const [modelReady, setModelReady] = useState(false);
    const [modelError, setModelError] = useState<string | null>(null);
    const [detections, setDetections] = useState<DetectedObject[]>([]);
    const [videoDims, setVideoDims] = useState({ w: 0, h: 0 });
    const [history, setHistory] = useState<HistoryItem[]>([]);
    const [fps, setFps] = useState(0);
    const [lang, setLang] = useState<Lang>("ru");
    const [depthEnabled, setDepthEnabled] = useState(false);
    
    // Mobile history panel state
    const [historyOpen, setHistoryOpen] = useState(false);
    const [uploadedImageSrc, setUploadedImageSrc] = useState<string | null>(null);
    const [uploadedVideoSrc, setUploadedVideoSrc] = useState<string | null>(null);
    const [isExtractingFrames, setIsExtractingFrames] = useState(false);
    // Track whether the current scan is from image, video, or live camera
    const currentSourceType = useRef<"image" | "video" | "live">("live");
    // YOLO model mode
    const [yoloMode, setYoloMode] = useState<ModelMode>("coco");

    const isProcessing = useRef(false);
    const frameBuffer = useRef<DetectedObject[][]>([]);
    const fpsCount = useRef(0);
    const workerRef = useRef<Worker | null>(null);
    const initialFileDone = useRef(false);

    const {
        detection: geminiDetection,
        lastImage,
        isLoading: geminiLoading,
        error: geminiError,
        analyzeFrame,
        clearDetection
    } = useGeminiVision(lang);

    const {
        ocrResult,
        ocrWords,
        isOcrLoading,
        ocrError,
        ocrProgress,
        performOCR,
        isWorkerReady: isOcrReady,
    } = useOCR();

    const {
        faces,
        isFaceLoading,
        isModelsLoaded: isFaceReady,
        performFaceDetection
    } = useFaceApi();

    const {
        estimatedDistance,
        isDepthLoading,
        isModelReady: isDepthReady,
        performDepthEstimation
    } = useDepth();

    const addHistoryRecord = useHistoryStore(state => state.addRecord);

    // Load YOLO via Web Worker
    useEffect(() => {
        const worker = new Worker('/yolo-worker.js');
        workerRef.current = worker;

        worker.onmessage = (e) => {
            const { type, detections: dets, error } = e.data;
            if (type === "MODEL_READY") {
                setModelReady(true);
            } else if (type === "INFERENCE_RESULT") {
                frameBuffer.current.push(dets);
                if (frameBuffer.current.length > FRAME_BUFFER_SIZE) frameBuffer.current.shift();
                setDetections(temporalSmooth(frameBuffer.current));
                isProcessing.current = false;
            } else if (type === "ERROR") {
                setModelError(String(error));
                isProcessing.current = false;
            }
        };

        worker.postMessage({ type: "LOAD_MODEL", mode: "coco" });
        return () => worker.terminate();
    }, []);

    // Switch YOLO model
    const switchYoloModel = (mode: ModelMode) => {
        setYoloMode(mode);
        setDetections([]);
        frameBuffer.current = [];
        workerRef.current?.postMessage({ type: "SWITCH_MODEL", mode });
    };

    // FPS counter
    useEffect(() => {
        const iv = setInterval(() => { setFps(fpsCount.current); fpsCount.current = 0; }, 1000);
        return () => clearInterval(iv);
    }, []);

    // Add Gemini results to history and global store
    useEffect(() => {
        if (!geminiDetection) return;
        setHistory(prev => {
            const already = prev.find(h => h.label === geminiDetection.label &&
                Date.now() - h.timestamp.getTime() < 5000);
            if (already) return prev;
            
            // Save to Zustand persist store
            if (lastImage) {
                addHistoryRecord(geminiDetection, lastImage, currentSourceType.current);
            }

            const newItem: HistoryItem = {
                label: geminiDetection.label,
                emoji: geminiDetection.emoji,
                description: geminiDetection.description,
                timestamp: new Date(),
                isWarning: geminiDetection.isWarning,
            };
            // Auto-open history panel on mobile when new item arrives
            setHistoryOpen(true);
            return [newItem, ...prev].slice(0, 15);
        });
    }, [geminiDetection, lastImage, addHistoryRecord]);

    const handleFrame = useCallback(async (canvas: HTMLCanvasElement) => {
        if (canvas.width !== videoDims.w || canvas.height !== videoDims.h) {
            setVideoDims({ w: canvas.width, h: canvas.height });
        }
        fpsCount.current++;

        // YOLO inference via Web Worker
        if (!isProcessing.current && modelReady && workerRef.current) {
            isProcessing.current = true;
            try {
                const ctx = document.createElement("canvas").getContext("2d")!;
                ctx.canvas.width = 640;
                ctx.canvas.height = 640;
                const srcW = canvas.width;
                const srcH = canvas.height;
                const scale = Math.min(640 / srcW, 640 / srcH);
                const newW = Math.round(srcW * scale);
                const newH = Math.round(srcH * scale);
                const padX = Math.round((640 - newW) / 2);
                const padY = Math.round((640 - newH) / 2);
                ctx.fillStyle = "rgb(114, 114, 114)";
                ctx.fillRect(0, 0, 640, 640);
                ctx.drawImage(canvas, padX, padY, newW, newH);
                const imageData = ctx.getImageData(0, 0, 640, 640);
                const data = imageData.data;
                const float32Data = new Float32Array(3 * 640 * 640);
                for (let i = 0; i < 640 * 640; i++) {
                    float32Data[i] = data[i * 4] / 255.0;
                    float32Data[640 * 640 + i] = data[i * 4 + 1] / 255.0;
                    float32Data[2 * 640 * 640 + i] = data[i * 4 + 2] / 255.0;
                }
                workerRef.current.postMessage({
                    type: "RUN_INFERENCE",
                    payload: { tensorData: float32Data, width: srcW, height: srcH, scale, padX, padY }
                }, [float32Data.buffer]);
            } catch (e) {
                console.error("YOLO extraction error:", e);
                isProcessing.current = false;
            }
        }

        analyzeFrame(canvas);
        performOCR(canvas);
        performFaceDetection(canvas);
        
        if (depthEnabled) {
            performDepthEstimation(canvas);
        }
    }, [modelReady, videoDims.w, videoDims.h, analyzeFrame, performOCR, performFaceDetection, performDepthEstimation, depthEnabled]);

    // Extract 4 frames from a video as a 2x2 grid canvas
    const extractVideoFrames = useCallback((videoUrl: string): Promise<HTMLCanvasElement> => {
        return new Promise((resolve, reject) => {
            const video = document.createElement("video");
            video.crossOrigin = "anonymous";
            video.preload = "metadata";
            video.muted = true;
            video.src = videoUrl;

            video.onloadedmetadata = () => {
                // Limit to first 10 seconds
                const duration = Math.min(video.duration, 10);
                // Pick 4 timestamps spread across the video
                const timestamps = [0.1, duration * 0.33, duration * 0.66, duration * 0.95].map(t => Math.min(t, duration - 0.1));
                const FRAME_W = 512;
                const FRAME_H = 288;
                const frames: HTMLCanvasElement[] = [];

                const captureFrame = (index: number) => {
                    if (index >= timestamps.length) {
                        // Build 2x2 grid
                        const grid = document.createElement("canvas");
                        grid.width = FRAME_W * 2;
                        grid.height = FRAME_H * 2;
                        const ctx = grid.getContext("2d")!;
                        ctx.fillStyle = "#111";
                        ctx.fillRect(0, 0, grid.width, grid.height);
                        frames.forEach((f, i) => {
                            const col = i % 2;
                            const row = Math.floor(i / 2);
                            ctx.drawImage(f, col * FRAME_W, row * FRAME_H, FRAME_W, FRAME_H);
                        });
                        resolve(grid);
                        return;
                    }
                    video.currentTime = timestamps[index];
                };

                video.onseeked = () => {
                    const fc = document.createElement("canvas");
                    fc.width = FRAME_W;
                    fc.height = FRAME_H;
                    const ctx = fc.getContext("2d")!;
                    ctx.drawImage(video, 0, 0, FRAME_W, FRAME_H);
                    frames.push(fc);
                    captureFrame(frames.length);
                };

                video.onerror = reject;
                captureFrame(0);
            };
            video.onerror = reject;
        });
    }, []);

    const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        clearDetection();
        setDetections([]);
        setUploadedImageSrc(null);
        setUploadedVideoSrc(null);

        const url = URL.createObjectURL(file);

        if (file.type.startsWith("video/")) {
            // VIDEO: show player and extract frames for AI
            setUploadedVideoSrc(url);
            setIsExtractingFrames(true);
            extractVideoFrames(url)
                .then((gridCanvas) => {
                    analyzeFrame(gridCanvas, true);
                    performOCR(gridCanvas);
                })
                .catch((err) => console.error("Frame extraction failed:", err))
                .finally(() => setIsExtractingFrames(false));
        } else {
            // IMAGE: existing flow
            setUploadedImageSrc(url);
        }
    }, [clearDetection, extractVideoFrames, analyzeFrame, performOCR]);

    // ── Process initialFile passed from the scan page ──
    useEffect(() => {
        if (!initialFile || initialFileDone.current) return;
        initialFileDone.current = true;

        clearDetection();
        setDetections([]);
        const url = URL.createObjectURL(initialFile);

        if (initialFile.type.startsWith("video/")) {
            currentSourceType.current = "video";
            setUploadedVideoSrc(url);
            setIsExtractingFrames(true);
            extractVideoFrames(url)
                .then((gridCanvas) => {
                    analyzeFrame(gridCanvas, true);
                    performOCR(gridCanvas);
                })
                .catch((err) => console.error("Frame extraction failed:", err))
                .finally(() => setIsExtractingFrames(false));
        } else {
            currentSourceType.current = "image";
            setUploadedImageSrc(url);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialFile]);

    // ── Process uploaded IMAGE once its src changes ──
    useEffect(() => {
        if (!uploadedImageSrc) return;
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement("canvas");
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext("2d");
            if (ctx) {
                ctx.drawImage(img, 0, 0);
                // Force Gemini analysis immediately (bypass debounce)
                analyzeFrame(canvas, true);
                performOCR(canvas);
                performFaceDetection(canvas);
            }
        };
        img.src = uploadedImageSrc;
    }, [uploadedImageSrc, analyzeFrame, performOCR, performFaceDetection]);

    const cycleLang = () => setLang(l => l === "ru" ? "kk" : l === "kk" ? "en" : "ru");

    return (
        <div className="relative w-full h-full bg-black flex flex-col md:flex-row overflow-hidden">

            {/* ─── Loading overlay ─── */}
            {!modelReady && !modelError && (
                <div className="absolute inset-0 flex items-center justify-center z-50 bg-black/90 backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-4 text-white">
                        <div className="relative">
                            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-blue-500/30 animate-ping absolute inset-0" />
                            <Loader2 className="w-14 h-14 sm:w-16 sm:h-16 animate-spin text-blue-400 relative z-10" />
                        </div>
                        <p className="text-lg sm:text-xl font-semibold">AI модель жүктелуде...</p>
                        <p className="text-xs sm:text-sm text-white/50">YOLOv8n + Gemini 2.0 Flash</p>
                    </div>
                </div>
            )}

            {/* ─── YOLO error toast ─── */}
            {modelError && (
                <div className="absolute top-16 sm:top-4 left-1/2 -translate-x-1/2 z-50 bg-red-950/90 border border-red-500/50 rounded-xl px-4 py-2.5 shadow-2xl backdrop-blur-md max-w-[90vw]">
                    <p className="text-red-400 text-xs font-bold flex items-center gap-2">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        YOLO қатесі: {modelError}
                    </p>
                </div>
            )}

            {/* ─── Gemini error toast ─── */}
            {geminiError && (
                <div className="absolute top-28 sm:top-20 left-1/2 -translate-x-1/2 z-50 bg-red-950/90 border border-red-500/50 rounded-xl px-4 py-2.5 shadow-2xl backdrop-blur-md max-w-[90vw]">
                    <p className="text-red-400 text-xs font-bold flex items-center gap-2">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        Gemini қатесі: {geminiError}
                    </p>
                </div>
            )}

            {/* ─── Camera area (main) ─── */}
            <div className="relative flex-1 overflow-hidden min-h-0">
                {uploadedVideoSrc ? (
                    <div className="w-full h-full bg-black flex items-center justify-center relative">
                        <video
                            src={uploadedVideoSrc}
                            className="max-w-full max-h-full object-contain"
                            autoPlay
                            loop
                            muted
                            playsInline
                        />
                        {isExtractingFrames && (
                            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 backdrop-blur-sm z-10">
                                <Loader2 className="w-10 h-10 animate-spin text-violet-400 mb-3" />
                                <p className="text-white/80 text-sm font-semibold">Видеодан кадрлар алынуда...</p>
                                <p className="text-white/40 text-xs mt-1">AI талдауға дайындалуда</p>
                            </div>
                        )}
                    </div>
                ) : !uploadedImageSrc ? (
                    <CameraView onFrame={handleFrame} className="w-full h-full" />
                ) : (
                    <div className="w-full h-full bg-black flex items-center justify-center">
                        <img src={uploadedImageSrc} className="max-w-full max-h-full object-contain" alt="Uploaded Preview" />
                    </div>
                )}

                {/* All-in-One Overlays */}
                <ObjectOverlay
                    objects={detections}
                    videoWidth={videoDims.w}
                    videoHeight={videoDims.h}
                />

                <FaceOverlay
                    faces={faces}
                    videoWidth={videoDims.w}
                    videoHeight={videoDims.h}
                />

                <OcrOverlay
                    words={ocrWords}
                    videoWidth={videoDims.w}
                    videoHeight={videoDims.h}
                />

                {/* ── Top bar ── */}
                <div className="absolute top-0 left-0 right-0 p-2 sm:p-4 flex items-center justify-between z-40 pointer-events-none">
                    {/* Left badges - All run concurrently */}
                    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                        {/* YOLO badge + model switcher */}
                        <div className="flex items-center gap-1">
                            <div className={`flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-3 sm:py-1.5 rounded-full text-[10px] sm:text-xs font-medium backdrop-blur-md border ${
                                modelReady
                                    ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                                    : "bg-amber-500/20 border-amber-500/40 text-amber-300"
                            }`}>
                                <div className={`w-1.5 h-1.5 rounded-full ${modelReady ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
                                {MODEL_CONFIGS[yoloMode].emoji} {MODEL_CONFIGS[yoloMode].name}
                            </div>
                            {/* Model toggle buttons */}
                            <div className="flex rounded-full overflow-hidden border border-white/10 pointer-events-auto">
                                {(Object.keys(MODEL_CONFIGS) as ModelMode[]).map(mode => (
                                    <button
                                        key={mode}
                                        onClick={() => switchYoloModel(mode)}
                                        className={`px-2 py-1 text-[10px] font-bold transition-all ${
                                            yoloMode === mode
                                                ? "bg-white/20 text-white"
                                                : "bg-black/30 text-white/50 hover:text-white/80"
                                        }`}
                                        title={MODEL_CONFIGS[mode].name}
                                    >
                                        {MODEL_CONFIGS[mode].emoji}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Gemini */}
                        <div className={`flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-3 sm:py-1.5 rounded-full text-[10px] sm:text-xs font-medium backdrop-blur-md border ${
                            geminiError 
                                ? "bg-red-500/20 border-red-500/40 text-red-300"
                                : geminiLoading
                                ? "bg-violet-500/20 border-violet-500/40 text-violet-300"
                                : "bg-blue-500/20 border-blue-500/40 text-blue-300"
                        }`}>
                            <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                            <span className="hidden sm:inline">
                                {geminiError ? "Gemini қатесі" : geminiLoading ? "Gemini талдайды..." : "Gemini дайын"}
                            </span>
                            <span className="sm:hidden">
                                {geminiError ? "Қате" : geminiLoading ? "..." : "Gemini"}
                            </span>
                        </div>
                        
                        {/* OCR */}
                        <div className={`flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-3 sm:py-1.5 rounded-full text-[10px] sm:text-xs font-medium backdrop-blur-md border ${
                            isOcrReady
                                ? "bg-amber-500/20 border-amber-500/40 text-amber-300"
                                : "bg-red-500/20 border-red-500/40 text-red-300"
                        }`}>
                            <Type className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                            <span className="hidden sm:inline">{isOcrReady ? "Tesseract OCR" : "Жүктелуде..."}</span>
                            {isOcrLoading && <span className="text-[10px]">({Math.round(ocrProgress * 100)}%)</span>}
                        </div>

                        {/* Face */}
                        <div className={`flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-3 sm:py-1.5 rounded-full text-[10px] sm:text-xs font-medium backdrop-blur-md border ${
                            isFaceReady
                                ? "bg-pink-500/20 border-pink-500/40 text-pink-300"
                                : "bg-red-500/20 border-red-500/40 text-red-300"
                        }`}>
                            <Smile className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                            <span className="hidden sm:inline">{isFaceReady ? "Face-API Дайын" : "Жүктелуде..."}</span>
                        </div>

                        {/* Depth (Only if enabled) */}
                        {depthEnabled && (
                            <div className={`flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-3 sm:py-1.5 rounded-full text-[10px] sm:text-xs font-medium backdrop-blur-md border ${
                                isDepthReady
                                    ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                                    : "bg-slate-500/20 border-slate-500/40 text-slate-300"
                            }`}>
                                <Ruler className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                {isDepthReady ? "MiDaS Depth" : "Depth..."} 
                            </div>
                        )}

                        {/* FPS */}
                        <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs bg-black/40 border border-white/10 text-white/50 backdrop-blur-md">
                            <Zap className="w-3 h-3" />
                            {fps} fps
                        </div>
                    </div>

                    {/* Right controls */}
                    <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto relative">
                        {/* Depth Toggle */}
                        <button
                            onClick={() => setDepthEnabled(!depthEnabled)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] sm:text-xs font-bold transition-all backdrop-blur-md border ${
                                depthEnabled 
                                    ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                                    : "bg-white/5 text-white/50 border-white/10 hover:bg-white/10 hover:text-white"
                            }`}
                        >
                            <Ruler className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Қашықтық</span>
                        </button>

                        {/* Lang toggle */}
                        <button
                            onClick={cycleLang}
                            className="flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-3 sm:py-1.5 rounded-full text-[10px] sm:text-xs font-bold bg-black/50 border border-white/20 text-white/70 hover:text-white backdrop-blur-md transition-all touch-manipulation"
                        >
                            <Globe className="w-3 h-3" />
                            {LANG_LABELS[lang]}
                        </button>



                        {/* Close */}
                        {onClose && (
                            <button
                                onClick={onClose}
                                className="p-1.5 sm:p-2 rounded-full bg-black/50 border border-white/10 text-white/60 hover:text-white hover:bg-black/70 transition-all backdrop-blur-md touch-manipulation"
                            >
                                <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                            </button>
                        )}
                    </div>
                </div>

                {/* ── Gemini Detection Card ── */}
                {geminiDetection && (
                    <div className="absolute top-14 sm:top-16 left-2 right-2 sm:left-4 sm:right-4 z-30 animate-slideUp">
                        <div className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl backdrop-blur-xl border shadow-2xl ${
                            geminiDetection.isWarning
                                ? "bg-red-950/90 border-red-500/50 shadow-red-500/20"
                                : "bg-black/80 border-white/10 shadow-black/50"
                        }`}>
                            <div className="flex items-start gap-2 sm:gap-3">
                                {/* Emoji */}
                                <div className="text-2xl sm:text-3xl shrink-0 leading-none mt-0.5">
                                    {geminiDetection.emoji}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-1.5 sm:gap-2 mb-1">
                                        {geminiDetection.isWarning
                                            ? <ShieldAlert className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-400 shrink-0" />
                                            : <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400 shrink-0" />
                                        }
                                        <h3 className="text-white font-bold text-sm sm:text-base capitalize truncate">
                                            {geminiDetection.label}
                                        </h3>
                                        <span className={`text-[10px] sm:text-xs px-1.5 py-0.5 rounded-full shrink-0 ${
                                            geminiDetection.confidence === "high"
                                                ? "bg-emerald-500/20 text-emerald-300"
                                                : geminiDetection.confidence === "medium"
                                                ? "bg-amber-500/20 text-amber-300"
                                                : "bg-white/10 text-white/50"
                                        }`}>
                                            {geminiDetection.confidence === "high" ? "нақты" :
                                             geminiDetection.confidence === "medium" ? "мүмкін" : "болжам"}
                                        </span>
                                    </div>
                                    <p className="text-white/75 text-xs sm:text-sm leading-relaxed line-clamp-2 sm:line-clamp-none">
                                        {geminiDetection.description}
                                    </p>
                                    {geminiDetection.tips && (
                                        <p className="text-white/45 text-xs mt-1 italic line-clamp-1 sm:line-clamp-none">
                                            💡 {geminiDetection.tips}
                                        </p>
                                    )}
                                </div>
                            </div>
                            <div className="mt-2 pt-2 border-t border-white/10 flex items-center gap-1.5">
                                <Sparkles className="w-3 h-3 text-violet-400" />
                                <span className="text-violet-400/70 text-xs">Gemini 2.0 Flash Vision</span>
                            </div>
                        </div>
                    </div>
                )}

                {/* Gemini loading indicator */}
                {geminiLoading && !geminiDetection && (
                    <div className="absolute top-14 sm:top-16 right-2 sm:right-4 z-30 flex items-center gap-2 bg-violet-900/50 border border-violet-500/30 px-2.5 py-1.5 rounded-full text-violet-300 text-xs backdrop-blur-md">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span className="hidden sm:inline">Gemini талдайды...</span>
                    </div>
                )}

                {/* YOLO count */}
                {detections.length > 0 && (
                    <div className="absolute bottom-12 sm:bottom-16 left-2 sm:left-4 z-30 px-2.5 py-1.5 rounded-full bg-black/50 border border-white/10 backdrop-blur-md text-white/60 text-xs">
                        YOLO: {detections.length} зат
                    </div>
                )}

                {/* ── OCR Detection Card ── */}
                {ocrResult && !isOcrLoading && (
                    <div className="absolute bottom-16 sm:bottom-20 left-2 right-2 sm:left-4 sm:right-4 z-30 animate-slideUp">
                        <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl backdrop-blur-xl border shadow-2xl bg-black/80 border-white/10 shadow-black/50 overflow-y-auto max-h-48">
                            <div className="flex items-center gap-2 mb-2">
                                <Type className="w-4 h-4 text-emerald-400 shrink-0" />
                                <h3 className="text-white font-bold text-sm sm:text-base capitalize">
                                    Анықталған мәтін
                                </h3>
                            </div>
                            <p className="text-amber-300/90 text-sm leading-relaxed whitespace-pre-wrap font-mono">
                                {ocrResult}
                            </p>
                            <div className="mt-3 pt-2 border-t border-white/10 flex items-center gap-1.5">
                                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                                <span className="text-emerald-400/70 text-xs">Tesseract.js қазақша оқу</span>
                            </div>
                        </div>
                    </div>
                )}

                {/* ── Depth Estimate UI ── */}
                {depthEnabled && (
                    <>
                        {/* Inline keyframes for scan line */}
                        <style>{`
                            @keyframes scan-y {
                                0% { transform: translateY(0); opacity: 0; }
                                5% { opacity: 1; }
                                95% { opacity: 1; }
                                100% { transform: translateY(100vh); opacity: 0; }
                            }
                            .animate-scan-y {
                                animation: scan-y 2.5s ease-in-out infinite;
                            }
                        `}</style>

                        {/* LiDAR Scanner Effect Overlay */}
                        <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden">
                            {/* Scanning horizontal line */}
                            <div className="w-full h-[2px] bg-emerald-500 shadow-[0_0_20px_5px_rgba(16,185,129,0.6)] animate-scan-y" />
                            {/* Grid overlay */}
                            <div className="absolute inset-0 bg-[linear-gradient(rgba(16,185,129,0.1)_1px,transparent_1px),linear-gradient(90deg,rgba(16,185,129,0.1)_1px,transparent_1px)] bg-[size:40px_40px] opacity-30" />
                        </div>

                        {/* Center Reticle & Distance label */}
                        {estimatedDistance && !isDepthLoading && (
                            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 animate-pulse pointer-events-none flex flex-col items-center mt-8">
                                <div className="w-40 h-40 border-[3px] border-emerald-500/40 rounded-full flex items-center justify-center relative backdrop-blur-sm">
                                    {/* Crosshair */}
                                    <div className="absolute w-full h-[1px] bg-emerald-500/60" />
                                    <div className="absolute h-full w-[1px] bg-emerald-500/60" />
                                    <div className="w-2.5 h-2.5 bg-emerald-400 rounded-full shadow-[0_0_15px_3px_rgba(16,185,129,1)] z-10" />
                                </div>
                                <div className="mt-8 bg-black/90 backdrop-blur-xl border border-emerald-500/50 px-8 py-4 rounded-2xl shadow-[0_15px_40px_rgba(16,185,129,0.25)] text-center ring-1 ring-emerald-500/20">
                                    <span className="text-emerald-400/80 text-[11px] font-bold uppercase tracking-[0.25em] block mb-1.5 flex items-center justify-center gap-2">
                                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                        Қашықтық (LiDAR)
                                    </span>
                                    <span className="text-white font-black text-5xl font-mono tracking-tight drop-shadow-[0_0_15px_rgba(16,185,129,0.3)]">
                                        {estimatedDistance} <span className="text-emerald-500 text-2xl font-bold ml-1">m</span>
                                    </span>
                                </div>
                            </div>
                        )}
                    </>
                )}

                {/* Bottom controls */}
                <div className={`absolute bottom-6 sm:bottom-8 left-0 w-full flex flex-col items-center gap-3 z-40 transition-opacity ${historyOpen ? "opacity-0 sm:opacity-100" : "opacity-100"}`}>

                    {/* Back to scan page button (only when media is loaded) */}
                    {(uploadedImageSrc || uploadedVideoSrc) && (
                        <button
                            onClick={onClose}
                            className="flex items-center gap-2 bg-black/70 hover:bg-black/90 border border-white/20 text-white px-5 py-2.5 rounded-full font-bold shadow-lg backdrop-blur-md transition-all active:scale-95"
                        >
                            <X className="w-4 h-4" />
                            <span>Артқа қайту</span>
                        </button>
                    )}

                    {!uploadedImageSrc && !uploadedVideoSrc && (
                        <div className="bg-black/50 backdrop-blur-md text-white/50 px-4 py-1.5 rounded-full border border-white/10 text-xs pointer-events-none">
                            Камераны кез-келген затқа бағыттаңыз
                        </div>
                    )}
                </div>
            </div>

            {/* ─── HISTORY — desktop sidebar (md+) ─── */}
            {history.length > 0 && (
                <div className="hidden md:flex w-56 lg:w-64 h-full bg-black/80 backdrop-blur-xl border-l border-white/10 flex-col overflow-hidden shrink-0">
                    <div className="px-4 py-3 border-b border-white/10 flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-violet-400" />
                        <span className="text-white/50 text-xs font-medium uppercase tracking-widest">Тарих</span>
                        <span className="ml-auto text-white/25 text-xs">{history.length}</span>
                    </div>
                    <div className="flex-1 overflow-y-auto scrollbar-none p-2 flex flex-col gap-1.5">
                        {history.map((item, i) => (
                            <div
                                key={i}
                                className={`px-3 py-2.5 rounded-xl border text-left ${
                                    item.isWarning
                                        ? "bg-red-950/40 border-red-500/20"
                                        : "bg-white/5 border-white/5"
                                }`}
                            >
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="text-lg leading-none">{item.emoji}</span>
                                    <span className="text-white text-xs font-semibold truncate capitalize flex-1">
                                        {item.label}
                                    </span>
                                </div>
                                <p className="text-white/40 text-xs leading-relaxed line-clamp-2">
                                    {item.description}
                                </p>
                                <p className="text-white/20 text-xs mt-1">
                                    {item.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* ─── HISTORY — mobile bottom sheet ─── */}
            {history.length > 0 && (
                <div className={`md:hidden absolute bottom-0 left-0 right-0 z-40 transition-all duration-300 ease-in-out ${historyOpen ? "translate-y-0" : "translate-y-[calc(100%-3rem)]"}`}>
                    {/* Pull tab / header */}
                    <button
                        onClick={() => setHistoryOpen(o => !o)}
                        className="w-full flex items-center justify-between px-4 py-3 bg-black/90 backdrop-blur-xl border-t border-white/10 touch-manipulation"
                    >
                        <div className="flex items-center gap-2">
                            <Clock className="w-3.5 h-3.5 text-violet-400" />
                            <span className="text-white/60 text-xs font-medium uppercase tracking-widest">Тарих</span>
                            <span className="text-white/30 text-xs">{history.length}</span>
                        </div>
                        <div className="flex items-center gap-1 text-white/40">
                            {historyOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                        </div>
                    </button>

                    {/* Scrollable list */}
                    <div className="bg-black/95 backdrop-blur-xl border-t border-white/5 h-56 overflow-y-auto scrollbar-none p-2 flex flex-col gap-1.5">
                        {history.map((item, i) => (
                            <div
                                key={i}
                                className={`px-3 py-2 rounded-xl border ${
                                    item.isWarning
                                        ? "bg-red-950/40 border-red-500/20"
                                        : "bg-white/5 border-white/5"
                                }`}
                            >
                                <div className="flex items-center gap-2">
                                    <span className="text-base leading-none">{item.emoji}</span>
                                    <span className="text-white text-xs font-semibold truncate capitalize flex-1">
                                        {item.label}
                                    </span>
                                    <span className="text-white/20 text-xs shrink-0">
                                        {item.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                    </span>
                                </div>
                                <p className="text-white/40 text-xs leading-relaxed mt-1 line-clamp-1">
                                    {item.description}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
