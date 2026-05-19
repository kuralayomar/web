"use client";

import { useEffect, useRef } from "react";
import { useCamera } from "@/hooks/useCamera";
import { cn } from "@/lib/utils";
import { AlertCircle } from "lucide-react";

interface CameraViewProps {
    onFrame?: (canvas: HTMLCanvasElement) => void;
    className?: string;
}

export function CameraView({ onFrame, className }: CameraViewProps) {
    const { videoRef, startCamera, error } = useCamera({ onFrame });

    useEffect(() => {
        startCamera();
    }, [startCamera]);

    return (
        <div className={cn("relative w-full h-full overflow-hidden bg-black rounded-3xl", className)}>
            {error && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-50 text-white">
                    <div className="flex flex-col items-center gap-2">
                        <AlertCircle className="w-10 h-10 text-destructive" />
                        <p>{error}</p>
                    </div>
                </div>
            )}

            <video
                ref={videoRef}
                muted
                playsInline
                className="w-full h-full object-cover rounded-3xl"
            />

            {/* Overlay Canvas for Bounding Boxes would go here */}
        </div>
    );
}
