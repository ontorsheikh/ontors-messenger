import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, Video, QrCode, X, RotateCcw, Square, Circle, Send, Copy, ExternalLink, AlertCircle } from 'lucide-react'
import './CameraToolsModal.css'

export default function CameraToolsModal({ onClose, onSend }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const recorderRef = useRef(null)
  const chunksRef = useRef([])
  const scanTimerRef = useRef(null)
  const [mode, setMode] = useState('photo')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)
  const [recording, setRecording] = useState(false)
  const [qrResult, setQrResult] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!preview && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current
      videoRef.current.play().catch(() => {})
    }
  }, [preview])

  const stopStream = useCallback(() => {
    if (scanTimerRef.current) clearTimeout(scanTimerRef.current)
    scanTimerRef.current = null
    if (recorderRef.current?.state && recorderRef.current.state !== 'inactive') recorderRef.current.stop()
    streamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current = null
  }, [])

  useEffect(() => {
    let cancelled = false
    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('এই ব্রাউজারে Camera API নেই। HTTPS সংযোগ ব্যবহার করুন।')
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: mode === 'video' })
        if (cancelled) { stream.getTracks().forEach(track => track.stop()); return }
        streamRef.current = stream
        if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play().catch(() => {}) }
      } catch (e) {
        if (!cancelled) setError(e.name === 'NotAllowedError' ? 'Camera permission দিন, তারপর আবার চেষ্টা করুন।' : e.message || 'Camera চালু করা যায়নি।')
      }
    }
    setError('')
    start()
    return () => { cancelled = true; stopStream() }
  }, [mode, stopStream])

  useEffect(() => {
    if (mode !== 'qr' || preview || qrResult || error) return
    let stopped = false
    const scan = async () => {
      if (stopped) return
      try {
        if (!('BarcodeDetector' in window)) {
          setError('এই ব্রাউজারে QR scanner support নেই। Chrome/Edge-এর সাম্প্রতিক সংস্করণ ব্যবহার করুন।')
          return
        }
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] })
        if (videoRef.current?.readyState >= 2) {
          const codes = await detector.detect(videoRef.current)
          if (codes.length && codes[0].rawValue) { setQrResult(codes[0].rawValue); return }
        }
      } catch { /* wait for the next camera frame */ }
      if (!stopped) scanTimerRef.current = setTimeout(scan, 300)
    }
    scanTimerRef.current = setTimeout(scan, 350)
    return () => { stopped = true; if (scanTimerRef.current) clearTimeout(scanTimerRef.current) }
  }, [mode, preview, qrResult, error])

  const takePhoto = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth; canvas.height = video.videoHeight
    canvas.getContext('2d').drawImage(video, 0, 0)
    canvas.toBlob(blob => { if (blob) setPreview({ url: URL.createObjectURL(blob), file: new File([blob], 'ontors-photo.jpg', { type: 'image/jpeg' }), kind: 'photo' }) }, 'image/jpeg', .92)
  }

  const startRecording = () => {
    const stream = streamRef.current
    if (!stream || !window.MediaRecorder) { setError('এই ব্রাউজারে video recording support নেই।'); return }
    try {
      const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/mp4'].find(type => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      chunksRef.current = []
      recorder.ondataavailable = event => { if (event.data?.size) chunksRef.current.push(event.data) }
      recorder.onstop = () => {
        const type = recorder.mimeType || 'video/webm'
        const blob = new Blob(chunksRef.current, { type })
        if (blob.size) setPreview({ url: URL.createObjectURL(blob), file: new File([blob], type.includes('mp4') ? 'ontors-video.mp4' : 'ontors-video.webm', { type }), kind: 'video' })
      }
      recorderRef.current = recorder
      recorder.start(250)
      setRecording(true); setError('')
    } catch { setError('ভিডিও রেকর্ডিং শুরু করা যায়নি।') }
  }

  const stopRecording = () => {
    if (recorderRef.current?.state === 'recording') { recorderRef.current.stop(); setRecording(false) }
  }

  const sendPreview = async () => {
    if (!preview?.file || busy) return
    setBusy(true)
    const file = preview.file
    const sent = await onSend(file)
    setBusy(false)
    if (sent) { stopStream(); onClose() }
    else setError('Media পাঠানো যায়নি। Chat connection ও upload status পরীক্ষা করে আবার চেষ্টা করুন।')
  }

  const resetPreview = () => { if (preview?.url) URL.revokeObjectURL(preview.url); setPreview(null); setQrResult(''); setError('') }
  const copyResult = () => navigator.clipboard?.writeText(qrResult).catch(() => {})
  const isLink = /^https?:\/\//i.test(qrResult)

  return <div className="camera-tools-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget && !recording) onClose() }}>
    <section className="camera-tools-modal" role="dialog" aria-modal="true" aria-label="Camera tools">
      <header><div><strong>Camera</strong><span>{mode === 'photo' ? 'Take a photo' : mode === 'video' ? 'Record a video' : 'Scan a QR code'}</span></div><button type="button" onClick={onClose} aria-label="Close" disabled={recording}><X/></button></header>
      <nav className="camera-tools-tabs">
        <button disabled={recording} className={mode === 'photo' ? 'active' : ''} onClick={() => { resetPreview(); setMode('photo') }}><Camera size={17}/> Photo</button>
        <button disabled={recording} className={mode === 'video' ? 'active' : ''} onClick={() => { resetPreview(); setMode('video') }}><Video size={17}/> Video</button>
        <button disabled={recording} className={mode === 'qr' ? 'active' : ''} onClick={() => { resetPreview(); setMode('qr') }}><QrCode size={17}/> Scan QR</button>
      </nav>
      <div className="camera-tools-view">
        {preview ? <video className="camera-tools-preview" src={preview.url} controls playsInline /> : <video ref={videoRef} className="camera-tools-live" autoPlay muted playsInline />}
        {mode === 'qr' && !qrResult && !error && !preview && <div className="camera-qr-frame"><i/></div>}
        {recording && <span className="camera-recording-badge"><i/> REC</span>}
      </div>
      {error && <p className="camera-tools-error"><AlertCircle size={16}/>{error}</p>}
      {qrResult && <div className="camera-qr-result"><strong>QR code detected</strong><p>{qrResult}</p><div><button type="button" onClick={copyResult}><Copy size={15}/> Copy</button>{isLink && <a href={qrResult} target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/> Open link</a>}</div></div>}
      <footer className="camera-tools-actions">
        {preview ? <><button type="button" className="camera-secondary" onClick={resetPreview}><RotateCcw size={17}/> Retake</button><button type="button" className="camera-primary" onClick={sendPreview} disabled={busy}><Send size={17}/> {busy ? 'Sending…' : 'Send'}</button></> :
          mode === 'photo' ? <button type="button" className="camera-primary camera-shutter" onClick={takePhoto} disabled={!!error}><Camera/> Capture Photo</button> :
          mode === 'video' ? <button type="button" className={recording ? 'camera-stop' : 'camera-primary'} onClick={recording ? stopRecording : startRecording} disabled={!!error}>{recording ? <><Square size={17}/> Stop Recording</> : <><Circle size={17}/> Start Recording</>}</button> :
          <button type="button" className="camera-secondary" onClick={() => { setQrResult(''); setError('') }}><QrCode size={17}/> Scan Again</button>}
      </footer>
      <p className="camera-tools-hint">{mode === 'qr' ? 'QR কোডটি ফ্রেমের মধ্যে রাখুন। লিংক খুলবে শুধু আপনার অনুমতিতে।' : 'Camera permission প্রয়োজন। ভালো ফলের জন্য পর্যাপ্ত আলো রাখুন।'}</p>
    </section>
  </div>
}
