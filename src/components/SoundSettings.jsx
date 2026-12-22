import { useEffect, useState } from 'react'
import { MessageCircle, Users, Volume2, VolumeX, Play, X, ShieldCheck } from 'lucide-react'
import { api } from '../lib/api'

const DEFAULTS = { enabled: true, sound: true, privateMessageSound: true, groupMessageSound: true, privateSoundStyle: 'chime', groupSoundStyle: 'sparkle' }
const SOUND_OPTIONS = [
  { value: 'chime', label: 'Crystal bell' },
  { value: 'pop', label: 'Bubble pop' },
  { value: 'soft', label: 'Soft piano' },
  { value: 'sparkle', label: 'Magic sparkle' },
]

function previewSound(style) {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return
    const context = new AudioContextClass()
    const master = context.createGain()
    const compressor = context.createDynamicsCompressor()
    master.gain.value = 0.72
    compressor.threshold.value = -22
    compressor.knee.value = 18
    compressor.ratio.value = 3
    compressor.attack.value = 0.008
    compressor.release.value = 0.22
    master.connect(compressor); compressor.connect(context.destination)
    const patterns = {
      chime: [{ f: 783.99, t: 0, d: 0.52, type: 'sine' }, { f: 1174.66, t: 0.035, d: 0.44, type: 'sine' }, { f: 1567.98, t: 0.055, d: 0.32, type: 'triangle', level: 0.22 }],
      pop: [{ f: 587.33, t: 0, d: 0.16, type: 'sine' }, { f: 880, t: 0.045, d: 0.22, type: 'sine' }, { f: 1174.66, t: 0.08, d: 0.18, type: 'sine', level: 0.18 }],
      soft: [{ f: 523.25, t: 0, d: 0.38, type: 'sine' }, { f: 659.25, t: 0.11, d: 0.42, type: 'sine' }, { f: 783.99, t: 0.22, d: 0.48, type: 'sine', level: 0.32 }],
      sparkle: [{ f: 783.99, t: 0, d: 0.34, type: 'sine' }, { f: 987.77, t: 0.09, d: 0.38, type: 'sine' }, { f: 1174.66, t: 0.18, d: 0.42, type: 'sine' }, { f: 1567.98, t: 0.28, d: 0.55, type: 'sine', level: 0.3 }],
    }
    const now = context.currentTime
    ;(patterns[style] || patterns.chime).forEach(note => {
      const oscillator = context.createOscillator()
      const envelope = context.createGain()
      oscillator.type = note.type
      oscillator.frequency.setValueAtTime(note.f, now + note.t)
      envelope.gain.setValueAtTime(0.0001, now + note.t)
      envelope.gain.exponentialRampToValueAtTime(0.105 * (note.level || 1), now + note.t + 0.018)
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + note.t + note.d)
      oscillator.connect(envelope); envelope.connect(master)
      oscillator.start(now + note.t); oscillator.stop(now + note.t + note.d + 0.025)
    })
    context.resume().catch(() => {})
    window.setTimeout(() => context.close().catch(() => {}), 1600)
  } catch {}
}
export default function SoundSettings({ onClose }) {
  const [preferences, setPreferences] = useState(DEFAULTS)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('Loading your sound preferences…')

  useEffect(() => {
    let active = true
    api.notificationPreferences().then(({ preferences: saved }) => {
      if (active) {
        const loaded = { ...DEFAULTS, ...saved }
        setPreferences(loaded)
        localStorage.setItem('ontors-notification-preferences', JSON.stringify(loaded))
        localStorage.setItem('ontors-message-sound-settings', JSON.stringify({
          privateEnabled: loaded.privateMessageSound, groupEnabled: loaded.groupMessageSound,
          privateStyle: loaded.privateSoundStyle, groupStyle: loaded.groupSoundStyle,
        }))
      }
    }).catch(() => {
      try {
        const saved = JSON.parse(localStorage.getItem('ontors-notification-preferences') || '{}')
        if (active) setPreferences({ ...DEFAULTS, ...saved })
      } catch {}
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const update = async (patch) => {
    const next = { ...preferences, ...patch }
    setPreferences(next)
    localStorage.setItem('ontors-notification-preferences', JSON.stringify(next))
    localStorage.setItem('ontors-message-sound-settings', JSON.stringify({
      privateEnabled: next.privateMessageSound, groupEnabled: next.groupMessageSound,
      privateStyle: next.privateSoundStyle, groupStyle: next.groupSoundStyle,
    }))
    window.dispatchEvent(new CustomEvent('ontors-notification-preferences-changed', { detail: next }))
    setSaving(true); setStatus('Saving…')
    try {
      await api.saveNotificationPreferences(next)
      setStatus('Sound preferences synced to your account')
    } catch (error) {
      setStatus('Saved on this device · account sync unavailable')
    } finally { setSaving(false) }
  }

  const row = (kind) => {
    const group = kind === 'group'
    const enabledKey = group ? 'groupMessageSound' : 'privateMessageSound'
    const styleKey = group ? 'groupSoundStyle' : 'privateSoundStyle'
    const Icon = group ? Users : MessageCircle
    const title = group ? 'Group messages' : 'Private messages'
    const detail = group ? 'Play a sound when a new group message arrives.' : 'Play a sound when a new private message arrives.'
    return <section className="sound-setting-section" key={kind}>
      <div className="sound-setting-top">
        <span className="sound-setting-type-icon"><Icon size={18}/></span>
        <div className="sound-setting-copy"><strong>{title}</strong><span>{detail}</span></div>
        <button type="button" role="switch" aria-checked={Boolean(preferences[enabledKey])} aria-label={title + ' sound'} className={`sound-settings-switch ${preferences[enabledKey] ? 'is-on' : ''}`} disabled={loading || saving || preferences.sound === false || preferences.enabled === false} onClick={() => update({ [enabledKey]: !preferences[enabledKey] })}><i/></button>
      </div>
      <div className="sound-setting-controls">
        <select aria-label={title + ' sound type'} value={preferences[styleKey] || (group ? 'sparkle' : 'chime')} disabled={loading || saving || !preferences[enabledKey] || preferences.sound === false || preferences.enabled === false} onChange={event => update({ [styleKey]: event.target.value })}>
          {SOUND_OPTIONS.map(option => <option value={option.value} key={option.value}>{option.label}</option>)}
        </select>
        <button type="button" className="sound-preview-button" disabled={loading || !preferences[enabledKey] || preferences.sound === false || preferences.enabled === false} onClick={() => previewSound(preferences[styleKey] || (group ? 'sparkle' : 'chime'))}><Play size={13}/> Preview</button>
      </div>
    </section>
  }

  return <div className="overlay sound-settings-overlay" onClick={onClose}>
    <section className="modal sound-settings-card" role="dialog" aria-modal="true" aria-labelledby="sound-settings-title" onClick={event => event.stopPropagation()}>
      <div className="modal-heading">
        <div><span className="eyebrow">PERSONALIZE YOUR EXPERIENCE</span><h2 id="sound-settings-title">Sound Settings</h2><p>Choose a sound for each conversation type.</p></div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close sound settings"><X/></button>
      </div>
      <div className="sound-settings-intro"><span className="sound-settings-intro-icon">{preferences.sound === false || preferences.enabled === false ? <VolumeX/> : <Volume2/>}</span><div><strong>Message notification sounds</strong><p>Control private and group message sounds independently.</p></div></div>
      {row('private')}
      {row('group')}
      <div className="sound-settings-status" role="status">{loading ? 'Loading your sound preferences…' : saving ? 'Saving changes…' : status}</div>
      <div className="sound-settings-note"><ShieldCheck size={14} style={{verticalAlign:'-3px',marginRight:6}}/>Call ringtone is separate and remains unchanged. When the app is in the background, your device/browser controls the notification sound.</div>
      <footer className="sound-settings-footer"><button type="button" onClick={onClose}>Done</button></footer>
    </section>
  </div>
}
