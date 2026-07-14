"use client"

import { useState, useRef, useEffect, useCallback } from "react"

export interface KycTicketInfo {
  id: string
  status: string
  urgencyLevel: string
  triggerReason: string
  createdAt: string
}

export interface KycResult {
  autoRestored: boolean
  recoveryToken: string | null
  ticket?: KycTicketInfo | null
  redirect?: string
}

interface Props {
  onComplete: (result: KycResult) => void
}

export default function SelfServiceKYC({ onComplete }: Props) {
  const [step, setStep] = useState<"intro" | "selfie" | "id" | "processing" | "done">("intro")
  const [selfiePhoto, setSelfiePhoto] = useState<string | null>(null)
  const [idPhoto, setIdPhoto] = useState<string | null>(null)
  const [modelsLoaded, setModelsLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  useEffect(() => {
    loadModels()
    return () => {
      streamRef.current?.getTracks().forEach(t => t.stop())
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

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true })
      streamRef.current = stream
      if (videoRef.current) videoRef.current.srcObject = stream
    } catch {
      setError("Camera access denied. Please allow camera access.")
    }
  }

  const captureSelfie = () => {
    if (!videoRef.current || !canvasRef.current) return
    const canvas = canvasRef.current
    canvas.width = videoRef.current.videoWidth
    canvas.height = videoRef.current.videoHeight
    canvas.getContext("2d")?.drawImage(videoRef.current, 0, 0)
    setSelfiePhoto(canvas.toDataURL("image/jpeg"))
    streamRef.current?.getTracks().forEach(t => t.stop())
    setStep("id")
  }

  const handleIdUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      setIdPhoto(reader.result as string)
      setStep("processing")
    }
    reader.readAsDataURL(file)
  }

  const runFaceMatch = useCallback(async () => {
    if (!selfiePhoto || !idPhoto) return
    setError(null)

    try {
      const faceapi = await import("face-api.js")
      const options = new faceapi.SsdMobilenetv1Options({ minConfidence: 0.3 })

      const [img1, img2] = await Promise.all([
        faceapi.fetchImage(selfiePhoto),
        faceapi.fetchImage(idPhoto),
      ])

      const [d1, d2] = await Promise.all([
        faceapi.detectSingleFace(img1, options).withFaceLandmarks().withFaceDescriptor(),
        faceapi.detectSingleFace(img2, options).withFaceLandmarks().withFaceDescriptor(),
      ])

      if (!d1) { setError("No face detected in your selfie. Please try again."); setStep("selfie"); return }
      if (!d2) { setError("No face detected in the ID photo. Please upload a clearer photo."); setStep("id"); return }

      const distance = faceapi.euclideanDistance(d1.descriptor, d2.descriptor)
      const confidence = Math.max(0, Math.round((1 - distance / 0.6) * 100))

      // Send to backend
      const res = await fetch("/api/kyc/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selfiePhoto, idPhoto, faceMatchScore: confidence }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(`Verificarea a eșuat (${res.status}): ${data.detail || data.error || "eroare server"}`)
        setStep("selfie")
        return
      }

      onComplete({
        autoRestored: !!data.autoRestored,
        recoveryToken: data.recoveryToken ?? null,
        ticket: data.ticket ?? null,
        redirect: data.redirect,
      })
    } catch (err) {
      console.error(err)
      setError("Face recognition failed. Please try again.")
      setStep("selfie")
    }
  }, [selfiePhoto, idPhoto, onComplete])

  useEffect(() => {
    if (step === "processing" && selfiePhoto && idPhoto) {
      runFaceMatch()
    }
  }, [step, selfiePhoto, idPhoto, runFaceMatch])

  return (
    <div className="bg-white border border-blue-800 rounded-2xl p-6 space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900">🤖 AI Identity Verification</h3>
        <p className="text-gray-600 text-sm">Powered by face-api.js — runs locally in your browser</p>
      </div>

      {!modelsLoaded && (
        <div className="flex items-center gap-3 text-blue-600">
          <div className="w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm">Loading AI models...</span>
        </div>
      )}

      {error && (
        <div className="bg-red-500/10 border border-red-500/50 text-red-600 p-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {/* Step 1: Intro */}
      {step === "intro" && modelsLoaded && (
        <div className="space-y-4">
          <div className="space-y-2 text-sm text-gray-700">
            <p>You will need to:</p>
            <p>📸 <strong>Step 1:</strong> Take a live selfie</p>
            <p>🪪 <strong>Step 2:</strong> Upload your ID/Passport photo</p>
            <p>🤖 <strong>Step 3:</strong> AI compares both photos instantly</p>
          </div>
          <button
            onClick={() => { setStep("selfie"); setTimeout(startCamera, 100) }}
            className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition"
          >
            Start Verification
          </button>
        </div>
      )}

      {/* Step 2: Selfie */}
      {step === "selfie" && (
        <div className="space-y-3">
          <p className="text-gray-700 text-sm font-medium">📸 Step 1: Take a live selfie</p>
          <p className="text-gray-600 text-xs">Look straight at the camera, good lighting, no glasses</p>
          <div className="bg-black rounded-xl overflow-hidden">
            <video ref={videoRef} autoPlay muted className="w-full rounded-xl" />
            <canvas ref={canvasRef} className="hidden" />
          </div>
          <div className="flex gap-3">
            <button onClick={startCamera} className="flex-1 py-2 bg-gray-200 hover:bg-gray-300 text-gray-900 rounded-lg text-sm transition">
              Start Camera
            </button>
            <button onClick={captureSelfie} className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm transition">
              📸 Capture Selfie
            </button>
          </div>
        </div>
      )}

      {/* Step 3: ID Upload */}
      {step === "id" && (
        <div className="space-y-3">
          {selfiePhoto && (
            <div className="flex items-center gap-2 text-green-600 text-sm">
              <span>✓</span> Selfie captured
            </div>
          )}
          <p className="text-gray-700 text-sm font-medium">🪪 Step 2: Upload your ID/Passport photo</p>
          <p className="text-gray-600 text-xs">Make sure your face is clearly visible</p>
          <label className="block w-full border-2 border-dashed border-gray-300 hover:border-blue-500 rounded-xl p-8 text-center cursor-pointer transition">
            <span className="text-4xl">🪪</span>
            <p className="text-gray-600 text-sm mt-2">Click to upload ID photo</p>
            <input type="file" accept="image/*" onChange={handleIdUpload} className="hidden" />
          </label>
        </div>
      )}

      {/* Step 4: Processing */}
      {step === "processing" && (
        <div className="flex flex-col items-center gap-4 py-8">
          <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-900 font-semibold">Analyzing your identity...</p>
          <p className="text-gray-600 text-sm text-center">
            Extracting 128 facial landmarks and calculating biometric similarity
          </p>
        </div>
      )}
    </div>
  )
}
