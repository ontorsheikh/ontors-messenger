import { useEffect, useMemo, useRef, useState } from 'react'
import { X, Minus, Plus, Check } from 'lucide-react'

export default function ProfilePhotoCropper({ file, onCancel, onSave, busy = false }) {
  const stageRef = useRef(null)
  const imageRef = useRef(null)
  const dragRef = useRef(null)
  const [src, setSrc] = useState('')
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 })
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [saving, setSaving] = useState(false)
  const stage = 280
  const baseScale = imageSize.width && imageSize.height ? Math.max(stage / imageSize.width, stage / imageSize.height) : 1
  const imageWidth = imageSize.width * baseScale * zoom
  const imageHeight = imageSize.height * baseScale * zoom
  const left = (stage - imageWidth) / 2 + offset.x
  const top = (stage - imageHeight) / 2 + offset.y

  useEffect(() => {
    const url = URL.createObjectURL(file)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const move = (event) => {
    if (!dragRef.current) return
    const maxX = Math.max(0, (imageWidth - stage) / 2)\n    const maxY = Math.max(0, (imageHeight - stage) / 2)\n    setOffset({ x: Math.max(-maxX, Math.min(maxX, dragRef.current.x + event.clientX - dragRef.current.clientX)), y: Math.max(-maxY, Math.min(maxY, dragRef.current.y + event.clientY - dragRef.current.clientY)) })
  }
  const start = (event) => {
    if (busy || saving) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { clientX: event.clientX, clientY: event.clientY, x: offset.x, y: offset.y }
  }
  const end = () => { dragRef.current = null }

  const save = async () => {
    if (!imageRef.current || saving || busy) return
    setSaving(true)
    try {
      const image = imageRef.current
      const canvas = document.createElement('canvas')
      canvas.width = 512
      canvas.height = 512
      const ctx = canvas.getContext('2d')
      const sx = Math.max(0, -left / (baseScale * zoom))
      const sy = Math.max(0, -top / (baseScale * zoom))
      const sw = stage / (baseScale * zoom)
      const sh = stage / (baseScale * zoom)
      ctx.drawImage(image, sx, sy, sw, sh, 0, 0, 512, 512)
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92))
      if (!blob) throw new Error('Could not crop this image. Please try another photo.')
      await onSave(new File([blob], 'profile-photo.jpg', { type: 'image/jpeg' }))
    } catch (error) {
      throw error
    } finally { setSaving(false) }
  }

  return <div className="overlay cropper-overlay" onClick={onCancel}>
    <section className="modal profile-cropper" role="dialog" aria-modal="true" aria-label="Crop profile photo" onClick={e => e.stopPropagation()}>
      <div className="modal-heading"><div><span className="eyebrow">PROFILE PHOTO</span><h2>Adjust your photo</h2></div><button className="icon-button" onClick={onCancel} aria-label="Close"><X/></button></div>
      <p className="cropper-hint">Drag to reposition · Pinch or use the slider to zoom</p>
      <div className="cropper-stage-wrap"><div ref={stageRef} className="cropper-stage" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
        {src && <img ref={imageRef} src={src} alt="Crop preview" draggable="false" onLoad={e => setImageSize({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })} style={{ width: imageWidth, height: imageHeight, left, top }} />}
        <span className="cropper-mask" />
      </div></div>
      <div className="cropper-zoom"><button className="icon-button" onClick={() => setZoom(z => Math.max(1, +(z - .1).toFixed(2)))} aria-label="Zoom out"><Minus size={17}/></button><input aria-label="Zoom" type="range" min="1" max="3" step=".01" value={zoom} onChange={e => setZoom(Number(e.target.value))}/><button className="icon-button" onClick={() => setZoom(z => Math.min(3, +(z + .1).toFixed(2)))} aria-label="Zoom in"><Plus size={17}/></button></div>
      <div className="cropper-actions"><button className="secondary-button" onClick={onCancel} disabled={saving || busy}>Cancel</button><button className="primary-button" onClick={save} disabled={!imageSize.width || saving || busy}><Check size={16}/>{saving || busy ? 'Saving…' : 'Save photo'}</button></div>
    </section>
  </div>
}
