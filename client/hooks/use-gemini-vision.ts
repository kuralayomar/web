import { useState, useCallback, useRef } from "react";
import { GoogleGenerativeAI } from "@google/generative-ai";

export interface GeminiDetection {
    label: string;
    description: string;
    confidence: "high" | "medium" | "low";
    isWarning: boolean;
    emoji: string;
    tips?: string;
}

const SYSTEM_PROMPT = `You are an AI vision assistant embedded in a real-time camera app. 
Analyze the image and identify the MOST PROMINENT object or scene.

IMPORTANT: If the image is a 2x2 grid of 4 frames, this means it was extracted from a SHORT VIDEO. 
In this case, describe what is HAPPENING in the video sequence (action, motion, events across frames).
Use the label to describe the action or scene, not just a single object.

Respond ONLY with a valid JSON object in this exact format (no markdown, no extra text):
{
  "label": "short scene/action name",
  "description": "1-2 sentence description of what you see happening",
  "confidence": "high",
  "isWarning": false,
  "emoji": "📦",
  "tips": "optional short practical tip"
}

Rules:
- Describe ANY object or action — not limited to any list
- Keep label short (1-3 words max)
- isWarning = true only for knives, scissors, weapons, fire, electricity hazards
- confidence is "high", "medium", or "low"`;

// --- GEMINI SETUP ---
let genAIInstances: GoogleGenerativeAI[] = [];

function getGenAI(keyIndex: number = 0): GoogleGenerativeAI | null {
    if (genAIInstances.length === 0) {
        // Strip quotes if any
        let keysEnv = process.env.NEXT_PUBLIC_GEMINI_API_KEY || "";
        keysEnv = keysEnv.replace(/^"|"$/g, '');
        const apiKeys = keysEnv.split(",").map(k => k.trim()).filter(k => k);
        if (apiKeys.length > 0) {
             genAIInstances = apiKeys.map(key => new GoogleGenerativeAI(key));
        }
    }
    if (genAIInstances.length === 0) return null;
    return genAIInstances[keyIndex % genAIInstances.length];
}

const GEMINI_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-flash-latest"];

// --- OPENROUTER SETUP ---
async function callOpenRouter(base64Image: string, systemPrompt: string): Promise<string> {
    let key = process.env.NEXT_PUBLIC_OPENROUTER_API_KEY || "";
    key = key.replace(/^"|"$/g, '');
    if (!key) throw new Error("OpenRouter key not set");

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${key}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            model: "nvidia/nemotron-nano-12b-v2-vl:free",
            messages: [
                {
                    role: "user",
                    content: [
                        { type: "text", text: systemPrompt },
                        { type: "image_url", image_url: { url: `data:image/jpeg;base64,${base64Image}` } }
                    ]
                }
            ]
        })
    });

    if (!response.ok) {
        throw new Error(`OpenRouter HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data.choices[0].message.content;
}

// --- HUGGINGFACE SETUP ---
async function callHuggingFace(base64Image: string, systemPrompt: string): Promise<string> {
    let key = process.env.NEXT_PUBLIC_HUGGINGFACE_API_KEY || "";
    key = key.replace(/^"|"$/g, '');
    if (!key) throw new Error("HuggingFace key not set");

    // HuggingFace Qwen2-VL (May be unstable on free tier, used as last resort)
    const response = await fetch("https://api-inference.huggingface.co/models/Qwen/Qwen2-VL-7B-Instruct/v1/chat/completions", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${key}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            model: "Qwen/Qwen2-VL-7B-Instruct",
            messages: [
                {
                    role: "user",
                    content: [
                        { type: "text", text: systemPrompt },
                        { type: "image_url", image_url: { url: `data:image/jpeg;base64,${base64Image}` } }
                    ]
                }
            ],
            max_tokens: 200
        })
    });

    if (!response.ok) {
         // Fallback to simpler image-to-text if conversational fails
         throw new Error(`HuggingFace HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data.choices[0].message.content;
}

// --- UTILS ---
function canvasToBase64(canvas: HTMLCanvasElement, quality = 0.7): string {
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    return dataUrl.split(",")[1];
}

function extractJSON(text: string): GeminiDetection | null {
    try {
        const match = text.match(/\{[\s\S]*\}/);
        if (match) {
            return JSON.parse(match[0]);
        }
        return JSON.parse(text);
    } catch (e) {
        return null;
    }
}

// --- MAIN HOOK ---
export function useGeminiVision(lang: "en" | "ru" | "kk" = "ru") {
    const [detection, setDetection] = useState<GeminiDetection | null>(null);
    const [lastImage, setLastImage] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    
    const lastCallTime = useRef<number>(0);
    const isRunning = useRef(false);

    // Keep track of which provider/key/model we are currently on to avoid immediate retries on permanently broken ones
    const currentGeminiKeyIndex = useRef(0);
    const currentGeminiModelIndex = useRef(0);

    const analyzeFrame = useCallback(async (canvas: HTMLCanvasElement, force: boolean = false) => {
        const now = Date.now();
        if (isRunning.current) return;
        if (!force && now - lastCallTime.current < 3000) return;

        isRunning.current = true;
        lastCallTime.current = now;
        setIsLoading(true);

        try {
            // Resize canvas to 512px for smaller payload
            const MAX_SIZE = 512;
            let sendCanvas = canvas;
            if (canvas.width > MAX_SIZE || canvas.height > MAX_SIZE) {
                const scale = Math.min(MAX_SIZE / canvas.width, MAX_SIZE / canvas.height);
                const resized = document.createElement("canvas");
                resized.width = Math.round(canvas.width * scale);
                resized.height = Math.round(canvas.height * scale);
                const ctx = resized.getContext("2d")!;
                ctx.drawImage(canvas, 0, 0, resized.width, resized.height);
                sendCanvas = resized;
            }

            const base64Image = canvasToBase64(sendCanvas);
            const langInstruction =
                lang === "kk" ? "Respond in Kazakh language (қазақша жауап бер)." :
                lang === "ru" ? "Respond in Russian language (отвечай на русском)." :
                "Respond in English.";
            const fullPrompt = SYSTEM_PROMPT + "\n\n" + langInstruction;

            let parsed: GeminiDetection | null = null;
            let lastErrorMsg = "";

            // --- STRATEGY 1: GEMINI ---
            const totalGeminiKeys = genAIInstances.length || (process.env.NEXT_PUBLIC_GEMINI_API_KEY ? process.env.NEXT_PUBLIC_GEMINI_API_KEY.split(",").length : 0);
            
            let geminiAttempts = 0;
            const maxGeminiAttempts = totalGeminiKeys * GEMINI_MODELS.length;

            while (!parsed && geminiAttempts < maxGeminiAttempts) {
                const ai = getGenAI(currentGeminiKeyIndex.current);
                if (!ai) break;

                const modelName = GEMINI_MODELS[currentGeminiModelIndex.current % GEMINI_MODELS.length];
                
                try {
                    const model = ai.getGenerativeModel({ model: modelName });
                    const result = await model.generateContent({
                        contents: [
                            { role: "user", parts: [
                                { text: fullPrompt },
                                { inlineData: { mimeType: "image/jpeg", data: base64Image } }
                            ]}
                        ],
                        generationConfig: { responseMimeType: "application/json" }
                    });
                    const text = result.response.text().trim();
                    parsed = extractJSON(text);
                    if (parsed) break;
                } catch (err: any) {
                    geminiAttempts++;
                    const msg = err.message || String(err);
                    console.warn(`[Gemini] Failed Key ${currentGeminiKeyIndex.current}, Model ${modelName}:`, msg);
                    lastErrorMsg = msg;

                    if (msg.includes("403") || msg.includes("API_KEY_INVALID") || msg.includes("denied access")) {
                        // Skip remaining models for this broken key
                        currentGeminiKeyIndex.current++;
                        currentGeminiModelIndex.current = 0;
                        geminiAttempts = currentGeminiKeyIndex.current * GEMINI_MODELS.length;
                    } else {
                        // Rate limit or other error, try next model first
                        currentGeminiModelIndex.current++;
                        if (currentGeminiModelIndex.current >= GEMINI_MODELS.length) {
                            currentGeminiModelIndex.current = 0;
                            currentGeminiKeyIndex.current++;
                        }
                    }
                }
            }

            // --- STRATEGY 2: OPENROUTER ---
            if (!parsed) {
                console.log("[Fallback] Trying OpenRouter Llama-3.2-Vision Free...");
                try {
                    const text = await callOpenRouter(base64Image, fullPrompt);
                    parsed = extractJSON(text);
                } catch (err: any) {
                    console.warn("[OpenRouter] Failed:", err.message);
                    lastErrorMsg = err.message;
                }
            }

            // --- STRATEGY 3: HUGGINGFACE ---
            if (!parsed) {
                 console.log("[Fallback] Trying HuggingFace Inference API...");
                 try {
                     const text = await callHuggingFace(base64Image, fullPrompt);
                     parsed = extractJSON(text);
                 } catch (err: any) {
                     console.warn("[HuggingFace] Failed:", err.message);
                     lastErrorMsg = err.message;
                 }
            }

            // --- FINAL RESULT ---
            if (parsed) {
                setDetection(parsed);
                setLastImage(`data:image/jpeg;base64,${base64Image}`);
                setError(null);
            } else {
                setError(`Барлық тегін провайдерлер істемей тұр. Соңғы қате: ${lastErrorMsg.substring(0, 50)}...`);
            }

        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : String(err);
            console.error("[Vision Router] Critical Error:", message);
            setError(message);
        } finally {
            setIsLoading(false);
            isRunning.current = false;
        }
    }, [lang]);

    const clearDetection = useCallback(() => {
        setDetection(null);
        setLastImage(null);
        setError(null);
    }, []);

    return { detection, lastImage, isLoading, error, analyzeFrame, clearDetection };
}
