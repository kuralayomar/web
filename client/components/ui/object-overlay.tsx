"use client";

import { useEffect, useRef } from "react";
import { DetectedObject } from "@/lib/onnx";

interface ObjectOverlayProps {
    objects: DetectedObject[];
    videoWidth: number;   // actual video stream width in pixels
    videoHeight: number;  // actual video stream height in pixels
}

// Vivid color palette per label (deterministic hash)
function getColorForLabel(label: string): string {
    const colors = [
        "#f87171", "#fbbf24", "#34d399", "#60a5fa",
        "#818cf8", "#a78bfa", "#f472b6", "#38bdf8",
        "#fb923c", "#a3e635"
    ];
    let hash = 0;
    for (let i = 0; i < label.length; i++) {
        hash = label.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
}

export function ObjectOverlay({ objects, videoWidth, videoHeight }: ObjectOverlayProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || !videoWidth || !videoHeight) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        // Canvas internal resolution matches video
        canvas.width  = videoWidth;
        canvas.height = videoHeight;

        ctx.clearRect(0, 0, videoWidth, videoHeight);

        objects.forEach((obj) => {
            const [x, y, w, h] = obj.box;
            const color = getColorForLabel(obj.label);
            const cornerLen = Math.min(w, h) * 0.22;
            const radius = 6;

            // --- Glow shadow ---
            ctx.save();
            ctx.shadowColor = color;
            ctx.shadowBlur = 18;

            // Corner bracket style bounding box
            ctx.strokeStyle = color;
            ctx.lineWidth = 3;
            ctx.lineCap = "round";

            const drawCorner = (cx: number, cy: number, dx: number, dy: number) => {
                ctx.beginPath();
                ctx.moveTo(cx + dx * cornerLen, cy);
                ctx.lineTo(cx, cy);
                ctx.lineTo(cx, cy + dy * cornerLen);
                ctx.stroke();
            };

            drawCorner(x,     y,     1,  1);  // top-left
            drawCorner(x + w, y,    -1,  1);  // top-right
            drawCorner(x,     y + h, 1, -1);  // bottom-left
            drawCorner(x + w, y + h,-1, -1);  // bottom-right

            ctx.restore();

            // --- Label background (glassmorphism style) ---
            const text = `${obj.label}  ${Math.round(obj.confidence * 100)}%`;
            ctx.font = "bold 13px 'Inter', system-ui, sans-serif";
            const textW = ctx.measureText(text).width;
            const padH = 5, padV = 4;
            const labelX = x;
            const labelY = y - 26;
            const labelW = textW + padH * 2 + 2;
            const labelH = 22;

            // Background pill
            ctx.save();
            ctx.globalAlpha = 0.88;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.roundRect(labelX, Math.max(0, labelY), labelW, labelH, radius);
            ctx.fill();
            ctx.restore();

            // Label text
            ctx.save();
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 13px 'Inter', system-ui, sans-serif";
            ctx.fillText(text, labelX + padH + 1, Math.max(labelH - padV, labelY + labelH - padV));
            ctx.restore();
        });
    }, [objects, videoWidth, videoHeight]);

    if (!videoWidth || !videoHeight) return null;

    return (
        <canvas
            ref={canvasRef}
            className="absolute top-0 left-0 w-full h-full pointer-events-none"
            style={{ imageRendering: "pixelated" }}
        />
    );
}
