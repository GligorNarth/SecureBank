"use client"

import { useState, useRef, useEffect, useCallback } from "react"

interface Props {
  userId: string
  userName: string
  onVerified: (confidence: number) => void
}

export default function FaceKYC({ userId, userName, onVerified }: Props) {
  const [step, setStep] = useState<"upload" | "camera" | "processing" | "result">("upload")
  const [idPhoto, setIdPhoto] = useState<string | null>(null)
  const [livePhoto, setLivePhoto] = useState<string | null>(null)
  const [result, setResult] = useState<{ confidence: number; passed: boolean } | null>(null)
  const [loading, setLoading] = useState(false)
  const [modelsLoaded, setModelsLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  useEffect(() => {
    loadModels()
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop())
      }
    }
  }, [])

 const loadModels = async () => {
  try {
    const faceapi = await import("face-api.js")
    await Promise.all([
      faceapi.nets.ssdMobilenetv1.loadFromUri("/models"),
      faceapi.nets.faceLandmark68Net.loadFromUri("/models"),
      faceapi.nets.faceRecognitionNet.loadFromUri("/models"),
    ])
    setModelsLoaded(true)
  } catch (err) {
    setError("Failed to load face recognition models")
    console.error(err)
  }
}

  const handleIdPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      setIdPhoto(reader.result as string)
      setStep("camera")
    }
    reader.readAsDataURL(file)
  }

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }
    } catch {
      setError("Camera access denied. Please allow camera access.")
    }
  }

  const captureFrame = () => {
    if (!videoRef.current || !canvasRef.current) return
    const canvas = canvasRef.current
    canvas.width = videoRef.current.videoWidth
    canvas.height = videoRef.current.videoHeight
    canvas.getContext("2d")?.drawImage(videoRef.current, 0, 0)
    const dataUrl = canvas.toDataURL("image/jpeg")
    setLivePhoto(dataUrl)
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
    }
    setStep("processing")
    performFaceMatch(dataUrl)
  }

  const performFaceMatch = useCallback(async (liveFrame: string) => {
    if (!idPhoto) return
    setLoading(true)
    setError(null)

    try {
      const faceapi = await import("face-api.js")

      // Load both images
      const img1 = await faceapi.fetchImage(idPhoto)
      const img2 = await faceapi.fetchImage(liveFrame)

    const options = new faceapi.SsdMobilenetv1Options({ 
        minConfidence: 0.3 
           })

      // Detect faces and get descriptors
      const [detection1, detection2] = await Promise.all([
        faceapi.detectSingleFace(img1, options).withFaceLandmarks().withFaceDescriptor(),
        faceapi.detectSingleFace(img2, options).withFaceLandmarks().withFaceDescriptor(),
      ])

      if (!detection1) {
        setError("No face detected in the ID photo. Please upload a clearer photo.")
        setStep("upload")
        setLoading(false)
        return
      }

      if (!detection2) {
        setError("No face detected in the live capture. Please try again.")
        setStep("camera")
        setLoading(false)
        return
      }

      // Calculate Euclidean distance (lower = more similar)
      const distance = faceapi.euclideanDistance(
        detection1.descriptor,
        detection2.descriptor
      )

      // Convert distance to confidence percentage
      // distance 0 = 100% match, distance 0.6+ = no match
      const confidence = Math.max(0, Math.round((1 - distance / 0.6) * 100))
      const passed = confidence >= 70

      setResult({ confidence, passed })
      setStep("result")
      setLivePhoto(liveFrame)

      // Call backend to update KYC record
      const res = await fetch("/api/admin/kyc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          action: "verify",
          liveFrameBase64: liveFrame,
          idPhotoBase64: idPhoto,
          faceMatchScore: confidence,
          passed,
        }),
      })

      if (res.ok) {
        onVerified(confidence)
      }
    } catch (err) {
      console.error("Face match error:", err)
      setError("Face recognition failed. Please try again.")
      setStep("camera")
    }

    setLoading(false)
  }, [idPhoto, userId, onVerified])

  return (
    <div className="bg-white border border-blue-800 rounded-2xl p-6 space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900">🎥 AI Face Recognition KYC</h3>
        <p className="text-gray-600 text-sm">Verifying identity for: <strong className="text-gray-900">{userName}</strong></p>
        <p className="text-gray-500 text-xs mt-1">
          Powered by face-api.js — runs entirely in browser, no data sent to external servers
        </p>
      </div>

      {!modelsLoaded && !error && (
        <div className="flex items-center gap-3 text-blue-600">
          <div className="w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm">Loading face recognition models...</span>
        </div>
      )}

      {error && (
        <div className="bg-red-500/10 border border-red-500/50 text-red-600 p-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {/* Step 1: Upload ID Photo */}
      {step === "upload" && modelsLoaded && (
        <div className="space-y-3">
          <p className="text-gray-700 text-sm">Step 1: Upload the user&apos;s ID/Passport photo</p>
          <label className="block w-full border-2 border-dashed border-gray-300 hover:border-blue-500 rounded-xl p-8 text-center cursor-pointer transition">
            <span className="text-4xl">🪪</span>
            <p className="text-gray-600 text-sm mt-2">Click to upload ID photo</p>
            <input type="file" accept="image/*" onChange={handleIdPhotoUpload} className="hidden" />
          </label>
        </div>
      )}

      {/* Step 2: Camera Capture */}
      {step === "camera" && (
        <div className="space-y-3">
          {idPhoto && (
            <div className="flex items-center gap-2 text-green-600 text-sm">
              <span>✓</span> ID photo uploaded
            </div>
          )}
          <p className="text-gray-700 text-sm">Step 2: Capture live video frame</p>
          <div className="relative bg-black rounded-xl overflow-hidden">
            <video
              ref={videoRef}
              autoPlay
              muted
              className="w-full rounded-xl"
              onLoadedMetadata={startCamera}
            />
            <canvas ref={canvasRef} className="hidden" />
          </div>
          <div className="flex gap-3">
            <button
              onClick={startCamera}
              className="flex-1 px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-900 rounded-lg text-sm transition"
            >
              Start Camera
            </button>
            <button
              onClick={captureFrame}
              className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm transition"
            >
              📸 Capture & Analyze
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Processing */}
      {step === "processing" && (
        <div className="flex flex-col items-center gap-4 py-6">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-900 font-medium">Analyzing facial biometrics...</p>
          <p className="text-gray-600 text-sm text-center">
            Extracting 128 facial landmarks and calculating Euclidean distance
          </p>
        </div>
      )}

      {/* Step 4: Result */}
      {step === "result" && result && (
        <div className="space-y-4">
          <div className={`p-4 rounded-xl border ${
            result.passed
              ? "bg-green-500/10 border-green-500/50"
              : "bg-red-500/10 border-red-500/50"
          }`}>
            <div className="flex items-center justify-between mb-3">
              <span className={`text-lg font-bold ${result.passed ? "text-green-600" : "text-red-600"}`}>
                {result.passed ? "✅ IDENTITY VERIFIED" : "❌ VERIFICATION FAILED"}
              </span>
              <span className={`text-2xl font-bold ${result.passed ? "text-green-600" : "text-red-600"}`}>
                {result.confidence}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className={`h-3 rounded-full transition-all ${result.passed ? "bg-green-500" : "bg-red-500"}`}
                style={{ width: `${result.confidence}%` }}
              />
            </div>
            <p className="text-gray-600 text-xs mt-2">
              Threshold: 70% · Score: {result.confidence}% · {result.passed ? "Account can be restored" : "Manual review required"}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {idPhoto && (
              <div>
                <p className="text-gray-600 text-xs mb-1">ID Photo</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={idPhoto} alt="ID" className="w-full rounded-lg" />
              </div>
            )}
            {livePhoto && (
              <div>
                <p className="text-gray-600 text-xs mb-1">Live Capture</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={livePhoto} alt="Live" className="w-full rounded-lg" />
              </div>
            )}
          </div>

          <button
            onClick={() => { setStep("upload"); setResult(null); setIdPhoto(null); setLivePhoto(null) }}
            className="w-full px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-900 rounded-lg text-sm transition"
          >
            Try Again
          </button>
        </div>
      )}
    </div>
  )
}
