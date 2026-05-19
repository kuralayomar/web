import { useState, useCallback, useRef, useEffect } from "react";
import Tesseract from "tesseract.js";

export interface OcrWord {
    text: string;
    bbox: { x0: number; y0: number; x1: number; y1: number };
    confidence: number;
}

/**
 * Pre-process the camera frame for better OCR accuracy:
 * 1. Upscale small images (Tesseract works best at 300+ DPI equivalent)
 * 2. Convert to grayscale
 * 3. Apply adaptive thresholding (binarization)
 * 4. Increase contrast & sharpen
 */
function preprocessForOCR(sourceCanvas: HTMLCanvasElement): HTMLCanvasElement {
    const out = document.createElement("canvas");
    const ctx = out.getContext("2d")!;

    // Step 1: Upscale — Tesseract is most accurate when text is ~30-40px tall
    const SCALE = sourceCanvas.width < 800 ? 2 : (sourceCanvas.width < 1200 ? 1.5 : 1);
    out.width = Math.round(sourceCanvas.width * SCALE);
    out.height = Math.round(sourceCanvas.height * SCALE);

    // Draw upscaled source
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(sourceCanvas, 0, 0, out.width, out.height);

    // Step 2: Grayscale + High-contrast binarization  
    const imageData = ctx.getImageData(0, 0, out.width, out.height);
    const data = imageData.data;

    // First pass: compute mean brightness for adaptive threshold
    let totalBrightness = 0;
    for (let i = 0; i < data.length; i += 4) {
        const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        totalBrightness += gray;
    }
    const meanBrightness = totalBrightness / (data.length / 4);

    // Adaptive threshold: slightly below mean works well
    const threshold = meanBrightness * 0.65;

    for (let i = 0; i < data.length; i += 4) {
        // Weighted grayscale (ITU-R BT.601)
        const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];

        // Sharpen contrast: map to pure black or white
        const val = gray < threshold ? 0 : 255;

        data[i] = val;
        data[i + 1] = val;
        data[i + 2] = val;
        // Keep alpha
    }

    ctx.putImageData(imageData, 0, 0);
    return out;
}

export function useOCR() {
    const [ocrResult, setOcrResult] = useState<string | null>(null);
    const [ocrWords, setOcrWords] = useState<OcrWord[]>([]);
    const [isOcrLoading, setIsOcrLoading] = useState(false);
    const [ocrError, setOcrError] = useState<string | null>(null);
    const [ocrProgress, setOcrProgress] = useState<number>(0);
    const [isWorkerReady, setIsWorkerReady] = useState(false);

    const workerRef = useRef<Tesseract.Worker | null>(null);
    const isProcessing = useRef(false);
    const lastCallTime = useRef<number>(0);

    // Initialize Tesseract Worker once
    useEffect(() => {
        const initWorker = async () => {
            try {
                // Initialize with Kazakh, Russian, and English
                const worker = await Tesseract.createWorker('kaz+rus+eng', 1, {
                    logger: (m: any) => {
                        if (m.status === 'recognizing text') {
                            setOcrProgress(m.progress);
                        }
                    }
                });

                // Set Tesseract parameters for better accuracy
                await worker.setParameters({
                    tessedit_pageseg_mode: Tesseract.PSM.AUTO, // auto page segmentation
                });

                workerRef.current = worker;
                setIsWorkerReady(true);
            } catch (err) {
                console.error("Failed to initialize OCR:", err);
                setOcrError("Failed to load OCR Engine.");
            }
        };
        initWorker();

        return () => {
            if (workerRef.current) {
                workerRef.current.terminate();
            }
        };
    }, []);

    const performOCR = useCallback(async (canvas: HTMLCanvasElement, force: boolean = false) => {
        const now = Date.now();
        // Prevent running too frequently (every 1.5s instead of 2s for better responsiveness)
        if (isProcessing.current || !workerRef.current) return;
        if (!force && now - lastCallTime.current < 1500) return;

        isProcessing.current = true;
        lastCallTime.current = now;
        setIsOcrLoading(true);
        setOcrProgress(0);
        setOcrError(null);

        try {
            // Pre-process: upscale, grayscale, binarize for crisp text
            const processedCanvas = preprocessForOCR(canvas);

            const { data } = await workerRef.current.recognize(processedCanvas);

            // Filter out low-confidence words (noise)
            const MIN_CONFIDENCE = 40;
            const words: OcrWord[] = ((data as any).words || [])
                .filter((w: any) => w.confidence > MIN_CONFIDENCE && w.text.trim().length > 0)
                .map((w: any) => ({
                    text: w.text,
                    bbox: {
                        // Scale bbox coordinates back to original canvas size
                        x0: Math.round(w.bbox.x0 / (processedCanvas.width / canvas.width)),
                        y0: Math.round(w.bbox.y0 / (processedCanvas.height / canvas.height)),
                        x1: Math.round(w.bbox.x1 / (processedCanvas.width / canvas.width)),
                        y1: Math.round(w.bbox.y1 / (processedCanvas.height / canvas.height)),
                    },
                    confidence: w.confidence,
                }));

            const fullText = words.map(w => w.text).join(" ").trim();
            setOcrResult(fullText || null);
            setOcrWords(words);
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : String(err);
            console.error("[OCR] Error:", message);
            setOcrError(message);
        } finally {
            setIsOcrLoading(false);
            isProcessing.current = false;
        }
    }, []);

    const clearOcr = useCallback(() => {
        setOcrResult(null);
        setOcrWords([]);
        setOcrError(null);
    }, []);

    return { ocrResult, ocrWords, isOcrLoading, ocrError, ocrProgress, performOCR, clearOcr, isWorkerReady };
}
