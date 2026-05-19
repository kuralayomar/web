"use-client";

import type { OcrWord } from "@/hooks/use-ocr";

interface OcrOverlayProps {
    words: OcrWord[];
    videoWidth: number;
    videoHeight: number;
}

export function OcrOverlay({ words, videoWidth, videoHeight }: OcrOverlayProps) {
    if (videoWidth === 0 || videoHeight === 0 || words.length === 0) return null;

    return (
        <div className="absolute inset-0 pointer-events-none z-20">
            {words.map((w, i) => {
                // Tesseract bbox is in pixels relative to the canvas size
                const left = (w.bbox.x0 / videoWidth) * 100;
                const top = (w.bbox.y0 / videoHeight) * 100;
                const width = ((w.bbox.x1 - w.bbox.x0) / videoWidth) * 100;
                const height = ((w.bbox.y1 - w.bbox.y0) / videoHeight) * 100;

                return (
                    <div
                        key={i}
                        className="absolute border-2 border-amber-500 rounded-sm shadow-[0_0_15px_rgba(245,158,11,0.5)] transition-all duration-75 flex flex-col justify-end items-center"
                        style={{
                            left: `${left}%`,
                            top: `${top}%`,
                            width: `${width}%`,
                            height: `${height}%`,
                        }}
                    >
                        <div className="absolute -top-6 bg-amber-500 text-black text-[10px] sm:text-xs font-bold px-1.5 py-0.5 rounded shadow whitespace-nowrap">
                            {w.text}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
