import { useState, useCallback, useRef, useEffect } from "react";
import * as ort from "onnxruntime-web";

/**
 * Enhanced Depth Estimation Hook
 * 
 * Uses MiDaS Small ONNX model for monocular depth estimation.
 * If model is unavailable, falls back to multi-cue heuristic analysis:
 *   - Edge density (more detail = closer object)
 *   - Gradient magnitude (sharper = closer)
 *   - Color saturation (higher = closer)
 *   - Temporal smoothing for stable results
 */

const MIDAS_INPUT_SIZE = 256;

// Temporal smoothing buffer
const SMOOTH_BUFFER_SIZE = 5;

function clamp(val: number, min: number, max: number) {
    return Math.max(min, Math.min(max, val));
}

export function useDepth() {
    const [depthMapData, setDepthMapData] = useState<ImageData | null>(null);
    const [estimatedDistance, setEstimatedDistance] = useState<string | null>(null);
    const [isDepthLoading, setIsDepthLoading] = useState(false);
    const [isModelReady, setIsModelReady] = useState(false);
    const [depthError, setDepthError] = useState<string | null>(null);

    const sessionRef = useRef<ort.InferenceSession | null>(null);
    const isProcessing = useRef(false);
    const lastCallTime = useRef<number>(0);
    const smoothBuffer = useRef<number[]>([]);

    // Initialize MiDaS ONNX model
    useEffect(() => {
        let mounted = true;
        const initModel = async () => {
            try {
                const session = await ort.InferenceSession.create("/models/midas-small.onnx", {
                    executionProviders: ["wasm"]
                });
                if (mounted) {
                    sessionRef.current = session;
                    setIsModelReady(true);
                    console.log("[Depth] MiDaS model loaded successfully");
                }
            } catch (err) {
                console.warn("[Depth] MiDaS model not found, using advanced heuristic fallback.", err);
                if (mounted) {
                    // Still mark as ready — the fallback works without the model
                    setIsModelReady(true);
                }
            }
        };

        if (ort) initModel();
        return () => { mounted = false; };
    }, []);

    /**
     * Advanced heuristic depth estimation using multiple visual cues.
     * More accurate than simple brightness, uses edge density + gradient + saturation.
     */
    function heuristicDepthEstimate(canvas: HTMLCanvasElement): number {
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return 3.0;

        // Sample a larger center region (30% of frame)
        const regionW = Math.round(canvas.width * 0.3);
        const regionH = Math.round(canvas.height * 0.3);
        const startX = Math.round((canvas.width - regionW) / 2);
        const startY = Math.round((canvas.height - regionH) / 2);
        
        const imgData = ctx.getImageData(startX, startY, regionW, regionH);
        const data = imgData.data;
        const pixelCount = regionW * regionH;

        // === CUE 1: Average Brightness ===
        let totalBrightness = 0;

        // === CUE 2: Edge Density (Sobel-like gradient magnitude) ===
        let totalGradient = 0;
        let gradientSamples = 0;

        // === CUE 3: Color Saturation ===
        let totalSaturation = 0;

        // === CUE 4: Contrast (standard deviation of brightness) ===
        const brightnessValues: number[] = [];

        for (let y = 0; y < regionH; y++) {
            for (let x = 0; x < regionW; x++) {
                const idx = (y * regionW + x) * 4;
                const r = data[idx];
                const g = data[idx + 1];
                const b = data[idx + 2];

                // Brightness
                const gray = 0.299 * r + 0.587 * g + 0.114 * b;
                totalBrightness += gray;
                brightnessValues.push(gray);

                // Saturation (simplified HSL)
                const max = Math.max(r, g, b);
                const min = Math.min(r, g, b);
                const diff = max - min;
                const sat = max === 0 ? 0 : diff / max;
                totalSaturation += sat;

                // Gradient (horizontal + vertical Sobel on grayscale)
                if (x > 0 && y > 0 && x < regionW - 1 && y < regionH - 1) {
                    const leftIdx = (y * regionW + (x - 1)) * 4;
                    const rightIdx = (y * regionW + (x + 1)) * 4;
                    const topIdx = ((y - 1) * regionW + x) * 4;
                    const bottomIdx = ((y + 1) * regionW + x) * 4;

                    const grayLeft = 0.299 * data[leftIdx] + 0.587 * data[leftIdx + 1] + 0.114 * data[leftIdx + 2];
                    const grayRight = 0.299 * data[rightIdx] + 0.587 * data[rightIdx + 1] + 0.114 * data[rightIdx + 2];
                    const grayTop = 0.299 * data[topIdx] + 0.587 * data[topIdx + 1] + 0.114 * data[topIdx + 2];
                    const grayBottom = 0.299 * data[bottomIdx] + 0.587 * data[bottomIdx + 1] + 0.114 * data[bottomIdx + 2];

                    const gx = Math.abs(grayRight - grayLeft);
                    const gy = Math.abs(grayBottom - grayTop);
                    totalGradient += Math.sqrt(gx * gx + gy * gy);
                    gradientSamples++;
                }
            }
        }

        const avgBrightness = totalBrightness / pixelCount; // 0-255
        const avgGradient = gradientSamples > 0 ? totalGradient / gradientSamples : 0; // ~0-180
        const avgSaturation = totalSaturation / pixelCount; // 0-1

        // Contrast: standard deviation
        const meanB = avgBrightness;
        let varianceSum = 0;
        // Sample every 4th pixel for speed
        for (let i = 0; i < brightnessValues.length; i += 4) {
            const diff = brightnessValues[i] - meanB;
            varianceSum += diff * diff;
        }
        const contrast = Math.sqrt(varianceSum / (brightnessValues.length / 4)); // ~0-128

        // === Combine cues into distance estimate ===
        // Higher gradient = more detail = closer
        // Higher saturation = more vivid = closer
        // Higher contrast = more defined = closer
        // Brightness is a weak cue but still useful

        const normalizedGradient = clamp(avgGradient / 80, 0, 1);     // 0=flat, 1=very detailed
        const normalizedSaturation = clamp(avgSaturation / 0.5, 0, 1); // 0=gray, 1=vivid
        const normalizedContrast = clamp(contrast / 60, 0, 1);         // 0=flat, 1=high contrast
        const normalizedBrightness = clamp(avgBrightness / 200, 0, 1); // weak cue

        // Weighted combination: gradient and contrast are strongest cues
        const closenessScore = 
            normalizedGradient * 0.40 +
            normalizedContrast * 0.30 +
            normalizedSaturation * 0.15 +
            normalizedBrightness * 0.15;

        // Map closeness score (0-1) to distance (0.3m - 8.0m)
        // Score 1.0 = very close (0.3m), Score 0.0 = far (8.0m)
        const distance = 0.3 + (1 - closenessScore) * 7.7;

        return distance;
    }

    /**
     * MiDaS model inference for actual depth map
     */
    async function midasInference(canvas: HTMLCanvasElement): Promise<number> {
        const session = sessionRef.current;
        if (!session) return heuristicDepthEstimate(canvas);

        // Resize canvas to 256x256 for MiDaS input
        const ctx = document.createElement("canvas").getContext("2d")!;
        ctx.canvas.width = MIDAS_INPUT_SIZE;
        ctx.canvas.height = MIDAS_INPUT_SIZE;
        ctx.drawImage(canvas, 0, 0, MIDAS_INPUT_SIZE, MIDAS_INPUT_SIZE);
        const imgData = ctx.getImageData(0, 0, MIDAS_INPUT_SIZE, MIDAS_INPUT_SIZE);

        // Prepare float32 tensor [1, 3, 256, 256] normalized to [0, 1]
        const float32 = new Float32Array(3 * MIDAS_INPUT_SIZE * MIDAS_INPUT_SIZE);
        const pixels = imgData.data;
        for (let i = 0; i < MIDAS_INPUT_SIZE * MIDAS_INPUT_SIZE; i++) {
            float32[i] = pixels[i * 4] / 255.0;                                    // R
            float32[MIDAS_INPUT_SIZE * MIDAS_INPUT_SIZE + i] = pixels[i * 4 + 1] / 255.0;       // G
            float32[2 * MIDAS_INPUT_SIZE * MIDAS_INPUT_SIZE + i] = pixels[i * 4 + 2] / 255.0;   // B
        }

        const inputTensor = new ort.Tensor("float32", float32, [1, 3, MIDAS_INPUT_SIZE, MIDAS_INPUT_SIZE]);
        const feeds: Record<string, ort.Tensor> = {};
        const inputName = session.inputNames[0];
        feeds[inputName] = inputTensor;

        const results = await session.run(feeds);
        const outputName = session.outputNames[0];
        const depthData = results[outputName].data as Float32Array;

        // Extract center region depth (center 20% of the depth map)
        const mapSize = MIDAS_INPUT_SIZE;
        const centerStart = Math.floor(mapSize * 0.4);
        const centerEnd = Math.floor(mapSize * 0.6);
        let sumDepth = 0;
        let count = 0;

        for (let y = centerStart; y < centerEnd; y++) {
            for (let x = centerStart; x < centerEnd; x++) {
                sumDepth += depthData[y * mapSize + x];
                count++;
            }
        }

        const avgDepth = sumDepth / count;

        // MiDaS gives inverse relative depth — normalize
        let minD = Infinity, maxD = -Infinity;
        for (let i = 0; i < depthData.length; i++) {
            if (depthData[i] < minD) minD = depthData[i];
            if (depthData[i] > maxD) maxD = depthData[i];
        }

        const normalizedDepth = (maxD - minD) > 0 ? (avgDepth - minD) / (maxD - minD) : 0.5;

        // Map normalized depth to approximate meters (0.3m - 10m)
        // Higher MiDaS value = closer, so invert
        const distance = 0.3 + (1 - normalizedDepth) * 9.7;

        return distance;
    }

    const performDepthEstimation = useCallback(async (canvas: HTMLCanvasElement) => {
        const now = Date.now();
        // Rate limit: every 500ms for smoother updates
        if (isProcessing.current || now - lastCallTime.current < 500) return;

        isProcessing.current = true;
        lastCallTime.current = now;
        setIsDepthLoading(true);
        setDepthError(null);

        try {
            let rawDistance: number;

            if (sessionRef.current) {
                rawDistance = await midasInference(canvas);
            } else {
                rawDistance = heuristicDepthEstimate(canvas);
            }

            // Temporal smoothing: average over last N frames
            smoothBuffer.current.push(rawDistance);
            if (smoothBuffer.current.length > SMOOTH_BUFFER_SIZE) {
                smoothBuffer.current.shift();
            }

            // Weighted moving average (recent frames weighted more)
            let weightedSum = 0;
            let weightTotal = 0;
            for (let i = 0; i < smoothBuffer.current.length; i++) {
                const weight = i + 1; // later = heavier
                weightedSum += smoothBuffer.current[i] * weight;
                weightTotal += weight;
            }
            const smoothed = weightedSum / weightTotal;

            // Format with appropriate precision
            const formatted = smoothed < 1 
                ? smoothed.toFixed(2) 
                : smoothed < 5 
                ? smoothed.toFixed(1) 
                : Math.round(smoothed).toString();

            setEstimatedDistance(formatted);
        } catch (err: unknown) {
            console.error("[Depth] Error:", err);
            setDepthError(String(err));
        } finally {
            setIsDepthLoading(false);
            isProcessing.current = false;
        }
    }, []);

    const clearDepth = useCallback(() => {
        setDepthMapData(null);
        setEstimatedDistance(null);
        setDepthError(null);
        smoothBuffer.current = [];
    }, []);

    return { depthMapData, estimatedDistance, isDepthLoading, isModelReady, depthError, performDepthEstimation, clearDepth };
}
