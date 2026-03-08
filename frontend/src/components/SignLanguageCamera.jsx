import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GestureRecognizer, FilesetResolver } from '@mediapipe/tasks-vision';
// eslint-disable-next-line no-unused-vars
import { motion } from 'framer-motion';
import { X, Camera, AlertTriangle } from 'lucide-react';

export default function SignLanguageCamera({ onGestureDetect, onClose }) {
    const videoRef = useRef(null);
    const [isModelLoading, setIsModelLoading] = useState(true);
    const [error, setError] = useState('');
    const recognizerRef = useRef(null);
    const animationRef = useRef(null);
    const lastVideoTimeRef = useRef(-1);
    const streamRef = useRef(null);
    const loadedDataHandlerRef = useRef(null);
    const isLoopActiveRef = useRef(false);

    // Stabilizer
    const lastGestureRef = useRef('');
    const gestureCountRef = useRef(0);

    const shutdownCamera = useCallback(() => {
        isLoopActiveRef.current = false;

        if (animationRef.current) {
            window.cancelAnimationFrame(animationRef.current);
            animationRef.current = null;
        }

        if (videoRef.current && loadedDataHandlerRef.current) {
            videoRef.current.removeEventListener('loadeddata', loadedDataHandlerRef.current);
            loadedDataHandlerRef.current = null;
        }

        const stream = streamRef.current || videoRef.current?.srcObject;
        if (stream && typeof stream.getTracks === 'function') {
            stream.getTracks().forEach(track => track.stop());
        }
        streamRef.current = null;

        if (videoRef.current) {
            videoRef.current.pause();
            videoRef.current.srcObject = null;
        }

        if (recognizerRef.current && typeof recognizerRef.current.close === 'function') {
            recognizerRef.current.close();
        }
        recognizerRef.current = null;
    }, []);

    useEffect(() => {
        let isDisposed = false;

        const initializeMediaPipe = async () => {
            const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
            const isLocalHost = hostname === 'localhost' || hostname === '127.0.0.1';
            const isSecureMediaContext = typeof window !== 'undefined' ? (window.isSecureContext || isLocalHost) : false;

            if (!isSecureMediaContext) {
                setError('Camera requires HTTPS. Open the secure frontend URL and try again.');
                setIsModelLoading(false);
                return;
            }

            if (!navigator.mediaDevices?.getUserMedia) {
                setError('Camera API is unavailable in this browser.');
                setIsModelLoading(false);
                return;
            }

            try {
                // Determine the correct base URL for WASM files
                const vision = await FilesetResolver.forVisionTasks(
                    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
                );

                recognizerRef.current = await GestureRecognizer.createFromOptions(vision, {
                    baseOptions: {
                        modelAssetPath: "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task",
                        delegate: "GPU"
                    },
                    runningMode: 'VIDEO',
                    numHands: 2
                });

                if (isDisposed) {
                    return;
                }

                setIsModelLoading(false);
                startCamera();

            } catch (err) {
                if (isDisposed) return;
                console.error("MediaPipe initialization error:", err);
                setError("Failed to load gesture recognition model.");
                setIsModelLoading(false);
            }
        };

        const startCamera = async () => {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { width: 640, height: 480, facingMode: "user" }
                });
                if (isDisposed) {
                    stream.getTracks().forEach(track => track.stop());
                    return;
                }
                streamRef.current = stream;
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    loadedDataHandlerRef.current = predictWebcam;
                    videoRef.current.addEventListener("loadeddata", predictWebcam);
                }
            } catch (err) {
                if (isDisposed) return;
                console.error("Camera error:", err);
                if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError') {
                    setError('Camera permission denied. Enable camera access in browser site settings.');
                } else if (err?.name === 'NotFoundError') {
                    setError('No camera device detected on this system.');
                } else {
                    setError("Camera access denied or unavailable.");
                }
            }
        };

        const predictWebcam = async () => {
            if (!isLoopActiveRef.current || !videoRef.current || !recognizerRef.current) return;

            // Wait until video is ready
            if (videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
                let startTimeMs = performance.now();
                if (videoRef.current.currentTime !== lastVideoTimeRef.current) {
                    lastVideoTimeRef.current = videoRef.current.currentTime;
                    // Detect gestures
                    const results = recognizerRef.current.recognizeForVideo(videoRef.current, startTimeMs);

                    let topGesture = "None"; // Initialize topGesture

                    if (results.gestures && results.gestures.length > 0) {
                        const topCategory = results.gestures[0][0].categoryName;
                        const score = results.gestures[0][0].score;
                        if (topCategory !== "None" && score > 0.6) {
                            topGesture = topCategory;
                        }
                    }

                    // Fallback to ASL alphabet heuristics using raw 3D Hand Landmarks
                    if (topGesture === "None" && results.landmarks && results.landmarks.length > 0) {
                        const landmarks = results.landmarks[0];

                        const indexTip = landmarks[8];
                        const middleTip = landmarks[12];
                        const ringTip = landmarks[16];
                        const pinkyTip = landmarks[20];
                        const thumbTip = landmarks[4];

                        // Finger extended states (comparing tip Y to pip Y)
                        const indexUp = indexTip.y < landmarks[6].y;
                        const middleUp = middleTip.y < landmarks[10].y;
                        const ringUp = ringTip.y < landmarks[14].y;
                        const pinkyUp = pinkyTip.y < landmarks[18].y;

                        // Distances & Geometry
                        const pinch = Math.hypot(thumbTip.x - indexTip.x, thumbTip.y - indexTip.y) < 0.06;
                        const middlePinch = Math.hypot(thumbTip.x - middleTip.x, thumbTip.y - middleTip.y) < 0.08;
                        const ringPinch = Math.hypot(thumbTip.x - ringTip.x, thumbTip.y - ringTip.y) < 0.08;
                        const pinkyPinch = Math.hypot(thumbTip.x - pinkyTip.x, thumbTip.y - pinkyTip.y) < 0.08;
                        const thumbOut = Math.hypot(thumbTip.x - landmarks[17].x, thumbTip.y - landmarks[17].y) > 0.25;
                        const indexMiddleDist = Math.hypot(indexTip.x - middleTip.x, indexTip.y - middleTip.y);
                        const thumbIndexDist = Math.hypot(indexTip.x - thumbTip.x, indexTip.y - thumbTip.y);

                        // Action Gestures (using x-axis for swipes/pointing)
                        const isPointingLeft = indexTip.x < landmarks[5].x - 0.1 && indexTip.y > landmarks[5].y - 0.1 && indexTip.y < landmarks[5].y + 0.1 && !middleUp && !ringUp && !pinkyUp;
                        const isPointingRight = indexTip.x > landmarks[5].x + 0.1 && indexTip.y > landmarks[5].y - 0.1 && indexTip.y < landmarks[5].y + 0.1 && !middleUp && !ringUp && !pinkyUp;

                        const isCrossed = indexUp && middleUp && (landmarks[5].x < landmarks[9].x ? indexTip.x > middleTip.x : indexTip.x < middleTip.x);
                        const isHooked = indexTip.y > landmarks[7].y && landmarks[7].y < landmarks[5].y && !middleUp && !ringUp && !pinkyUp;

                        const isPointingSide = Math.abs(indexTip.x - landmarks[5].x) > 0.15 && Math.abs(indexTip.y - landmarks[5].y) < 0.1;
                        const isPointingDown = indexTip.y > landmarks[5].y + 0.15;
                        const isCShape = !indexUp && !middleUp && !ringUp && !pinkyUp && !thumbOut && thumbIndexDist > 0.1 && thumbIndexDist < 0.2;

                        // Number Heuristics (Unique shapes)
                        if (isPointingRight) topGesture = 'Action_Space';
                        else if (isPointingLeft) topGesture = 'Action_Backspace';
                        else if (pinkyPinch && indexUp && middleUp && ringUp) topGesture = 'Number_6';
                        else if (ringPinch && indexUp && middleUp && pinkyUp) topGesture = 'Number_7';
                        else if (middlePinch && indexUp && ringUp && pinkyUp) topGesture = 'Number_8';
                        else if (indexUp && middleUp && !ringUp && !pinkyUp && thumbOut) topGesture = 'Number_3';
                        else if (indexUp && middleUp && ringUp && pinkyUp && thumbOut && indexMiddleDist > 0.05) topGesture = 'Number_5';
                        else if (isPointingSide && !middleUp && !ringUp && !pinkyUp) topGesture = 'Letter_G';
                        else if (isPointingSide && Math.abs(middleTip.y - landmarks[10].y) < 0.1 && !ringUp && !pinkyUp) topGesture = 'Letter_H';
                        else if (isPointingDown && !middleUp && !ringUp && !pinkyUp) topGesture = 'Letter_Q';
                        else if (isPointingDown && middleTip.y > landmarks[10].y && !ringUp && !pinkyUp) topGesture = 'Letter_P';
                        else if (isCrossed && !ringUp && !pinkyUp) topGesture = 'Letter_R';
                        else if (isHooked) topGesture = 'Letter_X';
                        else if (isCShape) topGesture = 'Letter_C';
                        else if (!indexUp && !middleUp && !ringUp && !pinkyUp && thumbOut) topGesture = 'Letter_A';
                        else if (indexUp && middleUp && ringUp && pinkyUp && !thumbOut) topGesture = 'Letter_B';
                        else if (indexUp && !middleUp && !ringUp && !pinkyUp && !thumbOut) topGesture = 'Letter_D';
                        else if (!indexUp && !middleUp && !ringUp && !pinkyUp && !thumbOut && !pinch && !isCShape) topGesture = 'Letter_E';
                        else if (!indexUp && !middleUp && !ringUp && !pinkyUp && !thumbOut && pinch) topGesture = 'Letter_S';
                        else if (pinch && middleUp && ringUp && pinkyUp) topGesture = 'Letter_F';
                        else if (!indexUp && !middleUp && !ringUp && pinkyUp && !thumbOut) topGesture = 'Letter_I';
                        else if (indexUp && !middleUp && !ringUp && !pinkyUp && thumbOut) topGesture = 'Letter_L';
                        else if (pinch && !middleUp && !ringUp && !pinkyUp) topGesture = 'Letter_O';
                        else if (indexUp && middleUp && !ringUp && !pinkyUp && !thumbOut && indexMiddleDist < 0.05) topGesture = 'Letter_U';
                        else if (indexUp && middleUp && !ringUp && !pinkyUp && !thumbOut && indexMiddleDist >= 0.05) topGesture = 'Letter_V';
                        else if (indexUp && middleUp && ringUp && !pinkyUp && !thumbOut) topGesture = 'Letter_W';
                        else if (!indexUp && !middleUp && !ringUp && pinkyUp && thumbOut) topGesture = 'Letter_Y';
                    }

                    if (topGesture !== "None") {
                        if (topGesture === lastGestureRef.current) {
                            gestureCountRef.current += 1;
                            // Fire classification after being stable for 30 frames
                            if (gestureCountRef.current === 30) {
                                onGestureDetect(topGesture);
                                gestureCountRef.current = -20; // Cooldown before typing next letter
                            }
                        } else {
                            lastGestureRef.current = topGesture;
                            gestureCountRef.current = 1;
                        }
                    } else {
                        lastGestureRef.current = '';
                        gestureCountRef.current = 0;
                    }
                }
            }

            // Loop recursively via requestAnimationFrame
            if (isLoopActiveRef.current) {
                animationRef.current = window.requestAnimationFrame(predictWebcam);
            }
        };

        isLoopActiveRef.current = true;
        initializeMediaPipe();

        // Cleanup
        return () => {
            isDisposed = true;
            shutdownCamera();
        };
    }, [onGestureDetect, shutdownCamera]);

    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="w-full h-full bg-slate-900 rounded-2xl overflow-hidden relative shadow-2xl theme-border flex flex-col"
        >
            <div className="p-4 bg-gradient-to-b from-black/80 to-black/20 z-10 flex justify-between items-center absolute top-0 left-0 right-0">
                <div className="flex items-center gap-3">
                    <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shadow-[0_0_10px_rgba(239,68,68,0.7)]"></div>
                    <span className="text-white text-sm font-bold tracking-widest drop-shadow-md">ASL CAMERA ACTIVE</span>
                </div>
                <button
                    onClick={() => {
                        shutdownCamera();
                        onClose();
                    }}
                    className="p-1.5 rounded-full liquid-glass hover:liquid-glass text-white backdrop-blur transition-all"
                >
                    <X className="w-5 h-5" />
                </button>
            </div>

            {error ? (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-400 gap-3 px-6 text-center">
                    <AlertTriangle className="w-10 h-10 text-amber-500 mb-2" />
                    <p className="text-base font-medium">{error}</p>
                </div>
            ) : isModelLoading ? (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-300 gap-4">
                    <div className="w-10 h-10 rounded-full border-4 border-t-purple-500 border-slate-700 animate-spin"></div>
                    <p className="text-sm font-bold uppercase tracking-widest">Warming up AI Lens...</p>
                </div>
            ) : (
                <div className="relative flex-1 bg-black flex flex-col">
                    <video
                        ref={videoRef}
                        playsInline
                        autoPlay
                        muted
                        className="w-full h-full object-cover -scale-x-100" // Mirror local video
                    />

                    {/* Gesture overlay hint */}
                    <div className="absolute bottom-6 left-0 right-0 flex justify-center opacity-0 group-hover:opacity-100 transition-opacity px-4">
                        <div className="liquid-glass liquid-glass text-white text-xs px-4 py-2.5 rounded-xl tracking-wider font-bold theme-border shadow-xl text-center leading-relaxed">
                            <span className="opacity-80 uppercase block mb-1 text-[10px]">Supported Vocabulary</span>
                            <span className="text-purple-300">A, B, C, D, E, F, G, H, I, L, O, P, Q, R, S, U, V, W, X, Y</span><br />
                            <span className="text-emerald-400">Numbers: 3, 5, 6, 7, 8 (For 0,1,2,4,9 use O,D,V,B,F)</span><br />
                            <span className="text-blue-300">👉 Space • 👈 Backspace</span>
                        </div>
                    </div>
                </div>
            )}
        </motion.div>
    );
}
