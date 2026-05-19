"use client";

import type { DetectedFace } from "@/hooks/use-face-api";

interface FaceOverlayProps {
    faces: DetectedFace[];
    videoWidth: number;
    videoHeight: number;
}

const expressionEmoji: Record<string, string> = {
    neutral: "😐",
    happy: "😄",
    sad: "😢",
    angry: "😠",
    fearful: "😨",
    disgusted: "🤢",
    surprised: "😲"
};

const expressionTrkk: Record<string, string> = {
    neutral: "Бейтарап",
    happy: "Қуанышты",
    sad: "Мұңды",
    angry: "Ашулы",
    fearful: "Қорқыныш",
    disgusted: "Жиіркену",
    surprised: "Таңғалу"
};

export function FaceOverlay({ faces, videoWidth, videoHeight }: FaceOverlayProps) {
    if (videoWidth === 0 || videoHeight === 0 || faces.length === 0) return null;

    return (
        <div className="absolute inset-0 pointer-events-none z-20">
            {faces.map((f, i) => {
                // The bounding box is based on the input stream size. We need to percentage map it
                // We use percentage so it scales whether video is contain or cover
                const left = (f.x / videoWidth) * 100;
                const top = (f.y / videoHeight) * 100;
                const width = (f.width / videoWidth) * 100;
                const height = (f.height / videoHeight) * 100;

                const emotionKaz = expressionTrkk[f.expression] || f.expression;
                const emoji = expressionEmoji[f.expression] || "😎";

                return (
                    <div
                        key={i}
                        className="absolute border-2 border-pink-500 rounded-lg shadow-[0_0_15px_rgba(236,72,153,0.5)] transition-all duration-75"
                        style={{
                            left: `${left}%`,
                            top: `${top}%`,
                            width: `${width}%`,
                            height: `${height}%`,
                        }}
                    >
                        <div className="absolute -top-7 -left-0.5 bg-pink-500 text-white text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded shadow whitespace-nowrap flex items-center gap-1.5">
                            <span className="text-sm">{emoji}</span>
                            <span>{emotionKaz}</span>
                            <span className="opacity-70 mx-1">•</span>
                            <span>{f.age} жас</span>
                            <span className="opacity-70 mx-1">•</span>
                            <span className="capitalize">{f.gender === "male" ? "Ер" : "Әйел"}</span>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
