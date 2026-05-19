import { useRef, useState, useEffect, useCallback } from "react";

interface UseCameraProps {
    onFrame?: (canvas: HTMLCanvasElement) => void;
}

export function useCamera({ onFrame }: UseCameraProps = {}) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [stream, setStream] = useState<MediaStream | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isActive, setIsActive] = useState(false);

    const startCamera = useCallback(async () => {
        try {
            const mediaStream = await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: "environment",
                    width: { ideal: 640 },
                    height: { ideal: 640 },
                },
                audio: false,
            });
            setStream(mediaStream);
            if (videoRef.current) {
                videoRef.current.srcObject = mediaStream;
                // Wait for metadata to load to get dimensions
                videoRef.current.onloadedmetadata = () => {
                    setIsActive(true);
                    videoRef.current?.play();
                };
            }
        } catch (err) {
            console.error("Error accessing camera:", err);
            setError("Could not access camera. Please allow permissions.");
        }
    }, []);

    const stopCamera = useCallback(() => {
        if (stream) {
            stream.getTracks().forEach((track) => track.stop());
            setStream(null);
            setIsActive(false);
        }
    }, [stream]);

    // Frame processing loop
    useEffect(() => {
        let animationFrameId: number;

        const loop = () => {
            if (!isActive || !videoRef.current) return;

            // Lazy init canvas
            if (!canvasRef.current) {
                canvasRef.current = document.createElement("canvas");
            }

            const video = videoRef.current;
            const canvas = canvasRef.current;

            if (video.videoWidth === 0 || video.videoHeight === 0) {
                animationFrameId = requestAnimationFrame(loop);
                return;
            }

            // Sync canvas size
            if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
            }

            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            if (ctx) {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                // Invoke callback with clean frame
                onFrame?.(canvas);
            }

            // We MUST call the next frame inside the loop to keep it running
            animationFrameId = requestAnimationFrame(loop);
        };

        if (isActive) {
            loop();
        }

        return () => {
            cancelAnimationFrame(animationFrameId);
        };
    }, [isActive, onFrame]);

    return { videoRef, startCamera, stopCamera, error, isActive };
}
