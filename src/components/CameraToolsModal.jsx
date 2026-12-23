import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, Video, QrCode, X, RotateCcw, Square, Circle, Send, Copy, ExternalLink, AlertCircle, FlipHorizontal, CheckCircle2, Upload } from 'lucide-react'
import './CameraToolsModal.css'
import jsQRModule from '../vendor/jsQR.js'

// The bundled jsQR file exposes a webpack CommonJS namespace whose callable
// decoder is nested under `default`; unwrap it for Vite/ESM consistently.
const jsQR = typeof jsQRModule === 'function' ? jsQRModule : jsQRModule?.default

const DRAFT_DB_NAME = 'ontors-camera-drafts'
const DRAFT_STORE_NAME = 'media'

function saveCameraDraft(blob, kind) {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('এই ব্রাউজারে temporary media storage support নেই।'))
      return
    }
    const request = indexedDB.open(DRAFT_DB_NAME, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(DRAFT_STORE_NAME)) {
        db.createObjectStore(DRAFT_STORE_NAME, { keyPath: 'id' })
      }
    }
    request.onerror = () => reject(request.error || new Error('Temporary storage খোলা যায়নি।'))
    request.onsuccess = () => {
      const db = request.result
      const id = globalThis.crypto?.randomUUID?.() || `camera-${Date.now()}-${Math.random().toString(36).slice(2)}`
      const transaction = db.transaction(DRAFT_STORE_NAME, 'readwrite')
      transaction.objectStore(DRAFT_STORE_NAME).put({ id, blob, kind, createdAt: Date.now(), type: blob.type })
      transaction.oncomplete = () => { db.close(); resolve(id) }
      transaction.onerror = () => { const error = transaction.error; db.close(); reject(error || new Error('Temporary media save করা যায়নি।')) }
      transaction.onabort = () => { const error = transaction.error; db.close(); reject(error || new Error('Temporary media save বাতিল হয়েছে।')) }
    }
  })
}

function deleteCameraDraft(id) {
  if (!id) return Promise.resolve()
  if (!('indexedDB' in window)) return Promise.reject(new Error('Temporary media storage পাওয়া যাচ্ছে না।'))
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DRAFT_DB_NAME, 1)
    request.onerror = () => reject(request.error || new Error('Temporary media delete করা যায়নি।'))
    request.onsuccess = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(DRAFT_STORE_NAME)) { db.close(); resolve(); return }
      const transaction = db.transaction(DRAFT_STORE_NAME, 'readwrite')
      transaction.objectStore(DRAFT_STORE_NAME).delete(id)
      transaction.oncomplete = () => { db.close(); resolve() }
      transaction.onerror = () => { const error = transaction.error; db.close(); reject(error || new Error('Temporary media delete করা যায়নি।')) }
      transaction.onabort = () => { const error = transaction.error; db.close(); reject(error || new Error('Temporary media delete বাতিল হয়েছে।')) }
    }
  })
}

export default function CameraToolsModal({ onClose, onSend }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const rawStreamRef = useRef(null)
  const sourceVideoRef = useRef(null)
  const captureCanvasRef = useRef(null)
  const drawFrameRef = useRef(null)
  const frameTimerRef = useRef(null)
  const mirrorRef = useRef(false)
  const recorderRef = useRef(null)
  const chunksRef = useRef([])
  const scanTimerRef = useRef(null)
  const qrImageInputRef = useRef(null)
  const draftIdRef = useRef(null)
  const previewUrlRef = useRef(null)
  const discardingRef = useRef(false)
  const recordingStartedAtRef = useRef(0)
  const [recordingElapsed, setRecordingElapsed] = useState(0)
  const [mode, setMode] = useState('photo')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)
  const [recording, setRecording] = useState(false)
  const [qrResult, setQrResult] = useState('')
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [cameraReady, setCameraReady] = useState(false)
  const [cameraFix, setCameraFix] = useState(false)
  const [cameraDevices, setCameraDevices] = useState([])
  const [activeDeviceId, setActiveDeviceId] = useState('')
  const [selectedDeviceId, setSelectedDeviceId] = useState('')

  const releasePreviewUrl = useCallback(() => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    previewUrlRef.current = null
  }, [])

  useEffect(() => () => {
    const id = draftIdRef.current
    draftIdRef.current = null
    if (id) void deleteCameraDraft(id).catch(() => {})
    releasePreviewUrl()
  }, [releasePreviewUrl])

  const stopStream = useCallback(() => {
    if (scanTimerRef.current) clearTimeout(scanTimerRef.current)
    scanTimerRef.current = null
    if (frameTimerRef.current) clearInterval(frameTimerRef.current)
    frameTimerRef.current = null
    if (recorderRef.current?.state && recorderRef.current.state !== 'inactive') {
      discardingRef.current = true
      try { recorderRef.current.stop() } catch {}
    }
    streamRef.current?.getTracks().forEach(track => track.stop())
    rawStreamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current = null
    rawStreamRef.current = null
    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.srcObject = null
    }
    if (sourceVideoRef.current) {
      sourceVideoRef.current.pause()
      sourceVideoRef.current.srcObject = null
      sourceVideoRef.current = null
    }
    captureCanvasRef.current = null
    drawFrameRef.current = null
    setCameraReady(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('এই ব্রাউজারে Camera API নেই। HTTPS সংযোগ ব্যবহার করুন।')
        }
        const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')
        const videoOptions = {
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          ...(selectedDeviceId
            ? { deviceId: { exact: selectedDeviceId } }
            : isMobileDevice ? { facingMode: { ideal: 'environment' } } : {})
        }
        let rawStream
        try {
          rawStream = await navigator.mediaDevices.getUserMedia({ video: videoOptions, audio: mode === 'video' })
        } catch (cameraError) {
          // A remembered device may have been disconnected; fall back to the browser's default camera.
          if (!selectedDeviceId) throw cameraError
          setSelectedDeviceId('')
          rawStream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1920 }, height: { ideal: 1080 }, ...(isMobileDevice ? { facingMode: { ideal: 'environment' } } : {}) },
            audio: mode === 'video'
          })
        }
        if (cancelled) { rawStream.getTracks().forEach(track => track.stop()); return }
        rawStreamRef.current = rawStream
        const sourceTrack = rawStream.getVideoTracks()[0]
        if (!sourceTrack) throw new Error('Camera video track পাওয়া যায়নি।')

        const deviceId = sourceTrack.getSettings?.().deviceId || 'default'
        setActiveDeviceId(sourceTrack.getSettings?.().deviceId || '')
        try {
          const devices = await navigator.mediaDevices.enumerateDevices()
          const cameras = devices.filter(device => device.kind === 'videoinput')
          setCameraDevices(cameras)
        } catch { setCameraDevices([]) }
        let savedFix = false
        try { savedFix = localStorage.getItem('ontors-camera-mirror-correction:' + deviceId) === 'true' } catch {}
        mirrorRef.current = savedFix
        setCameraFix(savedFix)

        const sourceVideo = document.createElement('video')
        sourceVideo.muted = true
        sourceVideo.playsInline = true
        sourceVideo.autoplay = true
        sourceVideo.srcObject = new MediaStream([sourceTrack])
        sourceVideoRef.current = sourceVideo
        await new Promise((resolve, reject) => {
          if (sourceVideo.readyState >= 2 && sourceVideo.videoWidth > 0) return resolve()
          const timeout = window.setTimeout(() => reject(new Error('Camera থেকে video frame আসছে না। আবার চেষ্টা করুন।')), 10000)
          sourceVideo.addEventListener('loadeddata', () => { clearTimeout(timeout); resolve() }, { once: true })
          sourceVideo.addEventListener('error', () => { clearTimeout(timeout); reject(new Error('Camera video চালু করা যায়নি।')) }, { once: true })
        })
        await sourceVideo.play()
        if (cancelled) { rawStream.getTracks().forEach(track => track.stop()); return }

        const canvas = document.createElement('canvas')
        const width = Math.max(2, Math.min(1920, sourceVideo.videoWidth))
        const height = Math.max(2, Math.round(width * sourceVideo.videoHeight / sourceVideo.videoWidth))
        canvas.width = width
        canvas.height = height
        const context = canvas.getContext('2d', { alpha: false, desynchronized: true })
        if (!context) throw new Error('Camera frame পড়া যাচ্ছে না। আবার চেষ্টা করুন।')
        const drawFrame = () => {
          if (!sourceVideo.videoWidth || !sourceVideo.videoHeight) return
          context.save()
          if (mirrorRef.current) { context.translate(width, 0); context.scale(-1, 1) }
          try { context.drawImage(sourceVideo, 0, 0, width, height) } finally { context.restore() }
        }
        drawFrame()
        captureCanvasRef.current = canvas
        drawFrameRef.current = drawFrame

        // QR scanning can use the raw camera stream on browsers without canvas.captureStream.
        // Photo/video tools still require a processed stream for consistent mirror correction.
        if (typeof canvas.captureStream !== 'function') {
          if (mode !== 'qr') throw new Error('এই ব্রাউজারে photo/video camera processing support নেই।')
          streamRef.current = rawStream
        } else {
          const processedStream = canvas.captureStream(30)
          const processedTrack = processedStream.getVideoTracks()[0]
          if (!processedTrack) throw new Error('Processed camera video track তৈরি করা যায়নি।')
          streamRef.current = new MediaStream([processedTrack, ...rawStream.getAudioTracks()])
          frameTimerRef.current = window.setInterval(drawFrame, 1000 / 30)
        }

        if (videoRef.current) {
          videoRef.current.srcObject = streamRef.current
          await videoRef.current.play()
        }
        if (!cancelled) { setCameraReady(true); setError('') }
      } catch (e) {
        if (!cancelled) {
          stopStream()
          setError(e.name === 'NotAllowedError'
            ? 'Camera/Microphone permission দিন, তারপর আবার চেষ্টা করুন।'
            : e.message || 'Camera চালু করা যায়নি।')
        }
      }
    }
    setCameraReady(false)
    setError('')
    start()
    return () => { cancelled = true; stopStream() }
  }, [mode, selectedDeviceId, stopStream])

  useEffect(() => {
    if (mode !== 'qr' || preview || qrResult || error || !cameraReady) return
    let stopped = false
    let scanning = false
    let detector = null
    let nativeMisses = 0
    let nativeUnavailable = typeof window.BarcodeDetector !== 'function'
    const scanCanvas = document.createElement('canvas')
    const scanContext = scanCanvas.getContext('2d', { willReadFrequently: true })

    const scan = async () => {
      if (stopped || scanning) return
      scanning = true
      try {
        const video = videoRef.current
        if (video && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
          let result = ''

          // Prefer the native decoder when available, but never require it.
          if (!nativeUnavailable) {
            try {
              if (!detector) {
                const supported = await window.BarcodeDetector.getSupportedFormats?.()
                if (supported && !supported.includes('qr_code')) {
                  nativeUnavailable = true
                } else {
                  detector = new window.BarcodeDetector({ formats: ['qr_code'] })
                }
              }
              if (detector) {
                const codes = await detector.detect(video)
                result = codes?.find(code => code.rawValue)?.rawValue || ''
                nativeMisses = result ? 0 : nativeMisses + 1
                if (nativeMisses >= 3) {
                  nativeUnavailable = true
                  detector = null
                }
              }
            } catch {
              nativeUnavailable = true
              detector = null
            }
          }

          // jsQR is bundled with the app, so Safari/Firefox/older Chromium work offline too.
          if (!result && nativeUnavailable && scanContext) {
            const width = Math.min(720, video.videoWidth)
            const height = Math.max(1, Math.round(width * video.videoHeight / video.videoWidth))
            scanCanvas.width = width
            scanCanvas.height = height
            scanContext.setTransform(1, 0, 0, 1, 0, 0)
            scanContext.drawImage(video, 0, 0, width, height)
            let decoded = jsQR(
              scanContext.getImageData(0, 0, width, height).data,
              width,
              height,
              { inversionAttempts: 'attemptBoth' }
            )

            // Try a horizontally reversed frame as some front cameras report mirrored video.
            if (!decoded) {
              scanContext.setTransform(-1, 0, 0, 1, width, 0)
              scanContext.drawImage(video, 0, 0, width, height)
              decoded = jsQR(
                scanContext.getImageData(0, 0, width, height).data,
                width,
                height,
                { inversionAttempts: 'attemptBoth' }
              )
            }
            result = decoded?.data || ''
          }

          if (result) {
            setQrResult(result)
            return
          }
        }
      } catch {
        // Camera frames can be temporarily unavailable while the browser switches devices.
      } finally {
        scanning = false
        if (!stopped) scanTimerRef.current = window.setTimeout(scan, nativeUnavailable ? 250 : 350)
      }
    }

    scanTimerRef.current = window.setTimeout(scan, 200)
    return () => {
      stopped = true
      if (scanTimerRef.current) clearTimeout(scanTimerRef.current)
      scanTimerRef.current = null
    }
  }, [mode, preview, qrResult, error, cameraReady])

  useEffect(() => {
    if (!recording) return
    const updateElapsed = () => setRecordingElapsed(Math.max(0, Math.floor((Date.now() - recordingStartedAtRef.current) / 1000)))
    updateElapsed()
    const timer = window.setInterval(updateElapsed, 250)
    return () => window.clearInterval(timer)
  }, [recording])

  const formatRecordingTime = seconds => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

  const switchCamera = () => {
    if (recording || saving || busy || cameraDevices.length < 2) return
    const currentIndex = cameraDevices.findIndex(device => device.deviceId === activeDeviceId)
    const nextDevice = cameraDevices[(currentIndex + 1 + cameraDevices.length) % cameraDevices.length]
    if (nextDevice?.deviceId) setSelectedDeviceId(nextDevice.deviceId)
  }

  useEffect(() => {
    const refreshCameras = async () => {
      if (!navigator.mediaDevices?.enumerateDevices) return
      try {
        const cameras = (await navigator.mediaDevices.enumerateDevices()).filter(device => device.kind === 'videoinput')
        setCameraDevices(cameras)
      } catch {}
    }
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshCameras)
    return () => navigator.mediaDevices?.removeEventListener?.('devicechange', refreshCameras)
  }, [])

  const toggleCameraFix = () => {
    const next = !mirrorRef.current
    mirrorRef.current = next
    setCameraFix(next)
    const deviceId = rawStreamRef.current?.getVideoTracks()[0]?.getSettings?.().deviceId || 'default'
    try { localStorage.setItem('ontors-camera-mirror-correction:' + deviceId, String(next)) } catch {}
    drawFrameRef.current?.()
  }

  const storePreview = async (blob, kind) => {
    if (!blob?.size) throw new Error(kind === 'photo' ? 'ছবি Capture করা যায়নি। আবার চেষ্টা করুন।' : 'ভিডিও Record হয়নি। আবার চেষ্টা করুন।')
    setSaving(true)
    try {
      const id = await saveCameraDraft(blob, kind)
      if (discardingRef.current) { await deleteCameraDraft(id); return }
      const extension = kind === 'photo' ? 'jpg' : (blob.type.includes('mp4') ? 'mp4' : 'webm')
      const filename = kind === 'photo' ? 'ontors-photo.jpg' : `ontors-video.${extension}`
      const file = new File([blob], filename, { type: blob.type || (kind === 'photo' ? 'image/jpeg' : 'video/webm') })
      const url = URL.createObjectURL(blob)
      draftIdRef.current = id
      previewUrlRef.current = url
      setPreview({ id, url, file, kind })
      setError('')
    } finally {
      setSaving(false)
    }
  }

  const takePhoto = async () => {
    const canvas = captureCanvasRef.current
    const drawFrame = drawFrameRef.current
    if (!cameraReady || !canvas || !drawFrame || !sourceVideoRef.current?.videoWidth) {
      setError('Camera এখনো প্রস্তুত নয়। একটু অপেক্ষা করে আবার Capture করুন।')
      return
    }
    setError('')
    drawFrame()
    try {
      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(result => result ? resolve(result) : reject(new Error('ছবি তৈরি করা যায়নি। আবার Capture করুন।')), 'image/jpeg', 0.92)
      })
      await storePreview(blob, 'photo')
    } catch (e) { setError(e.message || 'ছবি Capture করা যায়নি।') }
  }

  const startRecording = () => {
    const stream = streamRef.current
    if (!cameraReady || !stream || !window.MediaRecorder) {
      setError('Camera প্রস্তুত নয় অথবা এই ব্রাউজারে video recording support নেই।')
      return
    }
    try {
      const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/mp4']
        .find(type => MediaRecorder.isTypeSupported?.(type))
      // Every recording owns its own chunk list so a late recorder event can never
      // append old video data to the next recording.
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      const recordedChunks = []
      chunksRef.current = recordedChunks
      discardingRef.current = false
      releasePreviewUrl()
      setPreview(null)
      recordingStartedAtRef.current = Date.now()
      setRecordingElapsed(0)
      recorder.ondataavailable = event => {
        if (event.data?.size) recordedChunks.push(event.data)
      }
      recorder.onerror = () => {
        setRecording(false)
        setSaving(false)
        setError('ভিডিও Record করার সময় সমস্যা হয়েছে। আবার চেষ্টা করুন।')
      }
      recorder.onstop = async () => {
        recorderRef.current = null
        setRecording(false)
        if (discardingRef.current) { recordedChunks.length = 0; return }
        const type = recorder.mimeType || recordedChunks.find(chunk => chunk.type)?.type || 'video/webm'
        const blob = new Blob(recordedChunks, { type })
        recordedChunks.length = 0
        if (!blob.size) {
          setSaving(false)
          setError('ভিডিও Record হয়নি। আবার চেষ্টা করুন।')
          return
        }
        try { await storePreview(blob, 'video') }
        catch (e) { setSaving(false); setError(e.message || 'ভিডিও temporary storage-এ রাখা যায়নি।') }
      }
      recorderRef.current = recorder
      recorder.start(500)
      setRecording(true)
      setError('')
    } catch {
      setError('ভিডিও রেকর্ডিং শুরু করা যায়নি। Camera permission ও browser support পরীক্ষা করুন।')
    }
  }

  const stopRecording = () => {
    if (recorderRef.current?.state === 'recording') {
      try { recorderRef.current.stop(); setRecording(false); setSaving(true) }
      catch { setError('ভিডিও রেকর্ডিং বন্ধ করা যায়নি।') }
    }
  }

  const discardPreview = async () => {
    // Cancel is complete only after the local IndexedDB draft is deleted.
    // Keep the preview/draft reference if deletion fails so the user can retry.
    const id = draftIdRef.current
    if (id) {
      try { await deleteCameraDraft(id) }
      catch (e) {
        setError(e.message || 'ভিডিওটি local storage থেকে delete করা যায়নি। আবার Cancel চাপুন।')
        return
      }
    }
    draftIdRef.current = null
    releasePreviewUrl()
    setPreview(null)
    setError('')
    chunksRef.current = []
  }

  const sendPreview = async () => {
    if (!preview?.file || busy || saving) return
    setBusy(true)
    const file = preview.file
    try {
      const sent = await onSend(file)
      if (sent) {
        const id = draftIdRef.current
        draftIdRef.current = null
        releasePreviewUrl()
        setPreview(null)
        if (id) { try { await deleteCameraDraft(id) } catch (e) { setError(e.message || 'Sent media draft local storage থেকে delete করা যায়নি।') } }
        stopStream()
        onClose()
      } else {
        setError('Media পাঠানো যায়নি। Chat connection ও upload status পরীক্ষা করে আবার চেষ্টা করুন।')
      }
    } catch {
      setError('Media পাঠানো যায়নি। আবার চেষ্টা করুন।')
    } finally {
      setBusy(false)
    }
  }

  const handleClose = async () => {
    if (recording || busy || saving) return
    await discardPreview()
    stopStream()
    onClose()
  }

  const handleQrImageUpload = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp']
    const extensionAllowed = /\.(png|jpe?g|webp)$/i.test(file.name || '')
    if (!allowedTypes.includes(file.type) && !(!file.type && extensionAllowed)) {
      setError('শুধু PNG, JPG, JPEG অথবা WEBP QR image upload করুন।')
      return
    }
    setBusy(true); setError(''); setQrResult('')
    let bitmap = null; let objectUrl = ''
    try {
      if (typeof createImageBitmap === 'function') bitmap = await createImageBitmap(file)
      else {
        objectUrl = URL.createObjectURL(file)
        bitmap = await new Promise((resolve, reject) => {
          const image = new Image()
          image.onload = () => resolve(image)
          image.onerror = () => reject(new Error('ছবিটি খোলা যাচ্ছে না। অন্য একটি QR image দিন।'))
          image.src = objectUrl
        })
      }
      const width = bitmap.width || bitmap.naturalWidth
      const height = bitmap.height || bitmap.naturalHeight
      if (!width || !height) throw new Error('ছবিটি পড়া যাচ্ছে না।')
      const scale = Math.min(1, 2200 / Math.max(width, height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(width * scale))
      canvas.height = Math.max(1, Math.round(height * scale))
      const context = canvas.getContext('2d', { willReadFrequently: true })
      if (!context) throw new Error('এই browser-এ image processing support নেই।')
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height)
      const decoded = jsQR(pixels.data, canvas.width, canvas.height, { inversionAttempts: 'attemptBoth' })
      if (!decoded?.data) throw new Error('এই ছবিতে QR Code পাওয়া যায়নি। পরিষ্কার ও সম্পূর্ণ QR image upload করুন।')
      setQrResult(decoded.data); setError('')
    } catch (uploadError) {
      setError(uploadError?.message || 'QR image scan করা যায়নি। আবার চেষ্টা করুন।')
    } finally {
      bitmap?.close?.()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      setBusy(false)
    }
  }
  const copyResult = () => navigator.clipboard?.writeText(qrResult).catch(() => {})
  const isLink = /^https?:\/\//i.test(qrResult)

  return <div className="camera-tools-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) handleClose() }}>
    <section className="camera-tools-modal" role="dialog" aria-modal="true" aria-label="Camera tools">
      <header><div><strong>Camera</strong><span>{mode === 'photo' ? 'Take a photo' : mode === 'video' ? 'Record a video' : 'Scan a QR code'}</span></div><button type="button" onClick={handleClose} aria-label="Close" disabled={recording || busy || saving}><X/></button></header>
      <nav className="camera-tools-tabs">
        <button type="button" disabled={recording || saving || busy} className={mode === 'photo' ? 'active' : ''} onClick={async () => { await discardPreview(); setQrResult(''); setMode('photo') }}><Camera size={17}/> Photo</button>
        <button type="button" disabled={recording || saving || busy} className={mode === 'video' ? 'active' : ''} onClick={async () => { await discardPreview(); setQrResult(''); setMode('video') }}><Video size={17}/> Video</button>
        <button type="button" disabled={recording || saving || busy} className={mode === 'qr' ? 'active' : ''} onClick={async () => { await discardPreview(); setQrResult(''); setMode('qr') }}><QrCode size={17}/> Scan QR</button>
      </nav>
      <div className={`camera-tools-view ${mode === 'qr' ? 'qr-mode' : ''}`}>
        {preview ? (preview.kind === 'photo'
          ? <img className="camera-tools-preview" src={preview.url} alt="Captured photo preview"/>
          : <video key={preview.id} className="camera-tools-preview" src={preview.url} controls autoPlay playsInline preload="auto" />)
          : <video ref={videoRef} className="camera-tools-live" autoPlay muted playsInline />}
        {mode === 'qr' && !qrResult && !error && !preview && <>
          <div className="camera-qr-shade" aria-hidden="true"/>
          <div className="camera-qr-brand"><span className="camera-qr-brand-icon"><QrCode size={19}/></span><span className="camera-qr-brand-name">ONTORS</span><span className="camera-qr-brand-subtitle">QR SCANNER</span></div>
          <div className="camera-qr-status"><span className="camera-qr-live-dot"/> LIVE SCANNER <span>•</span> AUTO DETECT</div>
          <div className="camera-qr-frame" aria-hidden="true"><i/><b/><b/><b/><b/></div>
          <div className="camera-qr-guidance"><QrCode size={17}/><span>Place the QR code inside the frame</span></div>
        </>}
        {mode === 'qr' && !!qrResult && !preview && <div className="camera-qr-success" role="status" aria-live="polite">
          <div className="camera-qr-success-icon"><CheckCircle2 size={48} strokeWidth={2.2}/></div>
          <strong>ONTORS</strong><span>SCAN SUCCESSFUL</span>
        </div>}
        {recording && <span className="camera-recording-badge"><i/> REC <strong>{formatRecordingTime(recordingElapsed)}</strong></span>}
        {!preview && !cameraReady && !error && <span className="camera-tools-loading">Camera চালু হচ্ছে…</span>}
      </div>
      {mode === "qr" && <div className="camera-qr-upload">
        <input ref={qrImageInputRef} type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" hidden onChange={handleQrImageUpload}/>
        <button type="button" onClick={() => qrImageInputRef.current?.click()} disabled={busy}>
          <Upload size={17}/>{busy ? 'Scanning image…' : 'Upload QR Image'}
        </button>
        <span>PNG · JPG · WEBP</span>
      </div>}
      {error && <p className="camera-tools-error"><AlertCircle size={16}/>{error}</p>}
      {qrResult && <div className="camera-qr-result"><strong>QR code detected</strong><p>{qrResult}</p><div><button type="button" onClick={copyResult}><Copy size={15}/> Copy</button>{isLink && <a href={qrResult} target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/> Open link</a>}</div></div>}
      {cameraDevices.length > 1 && <button type="button" className="camera-fix-toggle camera-switch-toggle" onClick={switchCamera} disabled={recording || saving || busy || !cameraReady}><RotateCcw size={16}/> Switch camera</button>}
      <button type="button" className={cameraFix ? 'camera-fix-toggle active' : 'camera-fix-toggle'} aria-pressed={cameraFix} onClick={toggleCameraFix}><FlipHorizontal size={16}/>{cameraFix ? 'Camera Fix: On' : 'Fix camera mirror'}</button>
      <footer className="camera-tools-actions">
        {preview ? <><button type="button" className="camera-secondary" onClick={discardPreview} disabled={busy || saving}><RotateCcw size={17}/> Cancel</button><button type="button" className="camera-primary" onClick={sendPreview} disabled={busy || saving}><Send size={17}/> {busy ? 'Sending…' : saving ? 'Saving…' : 'Send'}</button></> :
          mode === 'photo' ? <button type="button" className="camera-primary camera-shutter" onClick={takePhoto} disabled={!cameraReady || !!error || saving}><Camera/> {saving ? 'Saving…' : 'Capture Photo'}</button> :
          mode === 'video' ? <button type="button" className={recording ? 'camera-stop' : 'camera-primary'} onClick={recording ? stopRecording : startRecording} disabled={!cameraReady || !!error || saving}>{recording ? <><Square size={17}/> Stop Recording</> : <><Circle size={17}/> Start Recording</>}</button> :
          <button type="button" className="camera-secondary" onClick={() => { setQrResult(''); setError('') }}><QrCode size={17}/> Scan Again</button>}
      </footer>
    </section>
  </div>
}
