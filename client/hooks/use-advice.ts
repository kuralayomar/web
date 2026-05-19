import { useState, useCallback, useRef } from 'react';
import { DetectedObject } from '@/lib/onnx';

export interface AdviceResult {
    title: string;
    confidence_score: number;
    description: string;
    ui_components: Array<{
        type: string;
        data: Record<string, any>;
    }>;
    verified_by_vision: boolean;
}

export function useAdvice() {
    const [advice, setAdvice] = useState<AdviceResult | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    
    // Prevent spamming the API for the same object
    const lastObjectRequested = useRef<string | null>(null);
    const lastRequestTime = useRef<number>(0);

    const getAdvice = useCallback(async (detection: DetectedObject) => {
        const now = Date.now();
        // Debounce: don't request again if it's the same label within 3 seconds
        if (
            lastObjectRequested.current === detection.label && 
            now - lastRequestTime.current < 3000
        ) {
            return;
        }

        lastObjectRequested.current = detection.label;
        lastRequestTime.current = now;
        
        setIsLoading(true);
        try {
            // Using absolute URL to bypass CORS issues if running on different ports,
            // or relative if using Next.js proxy/rewrites.
            // For MVP local dev, we go direct to FastAPI at 8000
            const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';
            
            const response = await fetch(`${apiUrl}/advice`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    request_id: crypto.randomUUID(),
                    detection: {
                        label: detection.label,
                        confidence: detection.confidence,
                        bbox: {
                            x: detection.box[0],
                            y: detection.box[1],
                            width: detection.box[2],
                            height: detection.box[3]
                        }
                    },
                    context: {
                        lang: "en",
                        domain: "general",
                        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
                    }
                })
            });

            if (!response.ok) {
                throw new Error('Network response was not ok');
            }

            const data = await response.json();
            setAdvice(data.result);
        } catch (error) {
            console.error('Failed to fetch advice:', error);
            // Don't clear old advice on transient error to prevent UI flicker
        } finally {
            setIsLoading(false);
        }
    }, []);

    const clearAdvice = useCallback(() => {
        setAdvice(null);
        lastObjectRequested.current = null;
    }, []);

    return { advice, isLoading, getAdvice, clearAdvice };
}
