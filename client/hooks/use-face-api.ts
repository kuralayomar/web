import { useState, useCallback, useRef, useEffect } from "react";
import * as faceapi from "face-api.js";

// We use a reliable CDN/github repo for face-api models to avoid bloating the git repo
const MODEL_URL = "https://raw.githubusercontent.com/vladmandic/face-api/master/model/";

export interface DetectedFace {
    x: number;
    y: number;
    width: number;
    height: number;
    age: number;
    gender: "male" | "female";
    genderProbability: number;
    expression: string;
    expressionProbability: number;
}

export function useFaceApi() {
    const [faces, setFaces] = useState<DetectedFace[]>([]);
    const [isFaceLoading, setIsFaceLoading] = useState(false);
    const [faceError, setFaceError] = useState<string | null>(null);
    const [isModelsLoaded, setIsModelsLoaded] = useState(false);

    const isProcessing = useRef(false);

    useEffect(() => {
        let mounted = true;
        const loadModels = async () => {
            try {
                await Promise.all([
                    faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
                    faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL),
                    faceapi.nets.ageGenderNet.loadFromUri(MODEL_URL)
                ]);
                if (mounted) setIsModelsLoaded(true);
            } catch (err) {
                console.error("Face-API Loader Error:", err);
                if (mounted) setFaceError("Адамдық нейрожеліні жүктеу қатесі.");
            }
        };
        loadModels();
        return () => { mounted = false; };
    }, []);

    const performFaceDetection = useCallback(async (canvasElement: HTMLCanvasElement) => {
        if (isProcessing.current || !isModelsLoaded) return;
        
        isProcessing.current = true;
        setIsFaceLoading(true);
        setFaceError(null);

        try {
            const detections = await faceapi.detectAllFaces(
                canvasElement, 
                new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 })
            ).withFaceExpressions().withAgeAndGender();

            const parsedFaces: DetectedFace[] = detections.map(det => {
                // Get the dominant expression safely
                const expressions = det.expressions;
                const expressionKeys = Object.keys(expressions).filter(k => typeof (expressions as any)[k] === 'number');
                const bestExpression = expressionKeys.reduce((a, b) => 
                    (expressions as any)[a] > (expressions as any)[b] ? a : b
                );

                return {
                    x: det.detection.box.x,
                    y: det.detection.box.y,
                    width: det.detection.box.width,
                    height: det.detection.box.height,
                    age: Math.round(det.age),
                    gender: det.gender === "male" ? "male" : "female",
                    genderProbability: det.genderProbability,
                    expression: bestExpression,
                    expressionProbability: Number((expressions as any)[bestExpression])
                };
            });

            setFaces(parsedFaces);
        } catch (err: unknown) {
            console.error("[Face-API] Error:", err);
            setFaceError(String(err));
        } finally {
            setIsFaceLoading(false);
            isProcessing.current = false;
        }
    }, [isModelsLoaded]);

    const clearFaces = useCallback(() => {
        setFaces([]);
        setFaceError(null);
    }, []);

    return { faces, isFaceLoading, faceError, isModelsLoaded, performFaceDetection, clearFaces };
}
