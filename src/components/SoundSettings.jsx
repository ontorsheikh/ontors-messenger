import { useEffect, useState } from 'react'
import { MessageCircle, Users, Volume2, VolumeX, Play, X, ShieldCheck } from 'lucide-react'
import { api } from '../lib/api'

const DEFAULTS = { enabled: true, sound: true, privateMessageSound: true, groupMessageSound: true, privateSoundStyle: 'chime', groupSoundStyle: 'sparkle' }
const SOUND_OPTIONS = [
  { value: 'chime', label: 'Crystal chime' },
  { value: 'pop', label: 'Soft pop' },
  { value: 'soft', label: 'Gentle tone' },
  { value: 'sparkle', label: 'Sparkle melody' },
]

function previewSound(style) {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return
    const context = new AudioContextClass()
    const notes = ({ chime: [659.25, 987.77], pop: [740, 554.37], soft: [523.25, 659.25], sparkle: [783.99, 1046.5, 1318.51] })[style] || [659.25, 987.77]
    notes.forEach((frequency, index) => {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      const start = context.currentTime + index * 0.105
      oscillator.type = style === 'pop' ? 'sine' : 'triangle'
      oscillator.frequency.setValueAtTime(frequency, start)
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.045, start + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.19)
      oscillator.connect(gain); gain.connect(context.destination)
      oscillator.start(start); oscillator.stop(start + 0.21)
    })
    window.setTimeout(() => context.close().catch(() => {}), 900)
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
