import { useEffect, useState } from 'react'
import { Bell, BellOff, MessageCircle, Users, PhoneCall, Volume2, Monitor, X, ShieldCheck, Smartphone } from 'lucide-react'
import './NotificationSettings.css'
import { api } from '../lib/api'

const STORAGE_KEY = 'ontors-notification-preferences'
const DEFAULTS = {
  enabled: true,
  privateMessages: true,
  groupMessages: true,
  calls: true,
  sound: true,
  desktop: true,
  privateMessageSound: true,
  groupMessageSound: true,
  privateSoundStyle: 'chime',
  groupSoundStyle: 'sparkle',
}

function readPreferences() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') } }
  catch { return DEFAULTS }
}

export default function NotificationSettings({ onClose }) {
  const [preferences, setPreferences] = useState(readPreferences)
  const [hydrated, setHydrated] = useState(false)
  const [syncState, setSyncState] = useState('')
  const [permission, setPermission] = useState(() => ('Notification' in window ? Notification.permission : 'unsupported'))
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    let active = true
    api.notificationPreferences()
      .then(data => { if (active && data.preferences) setPreferences({ ...DEFAULTS, ...data.preferences }) })
      .catch(() => { /* Keep device-local preferences if the account endpoint is temporarily unavailable. */ })
      .finally(() => { if (active) setHydrated(true) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences))
    window.dispatchEvent(new CustomEvent('ontors-notification-preferences-changed', { detail: preferences }))
    if (!hydrated) return
    let active = true
    setSyncState('Saving…')
    api.saveNotificationPreferences(preferences)
      .then(() => { if (active) setSyncState('Synced to your account') })
      .catch(() => { if (active) setSyncState('Saved on this device · account sync unavailable') })
    return () => { active = false }
  }, [preferences, hydrated])

  const update = (key, value) => {
    setPreferences(current => ({ ...current, [key]: value }))
    setFeedback('')
  }

  const enableDesktop = async () => {
    if (!('Notification' in window)) {
      setFeedback('This browser does not support desktop notifications.')
      return
    }
    if (!window.isSecureContext) {
      setFeedback('Browser notifications require the secure HTTPS connection.')
      return
    }
    setBusy(true)
    setFeedback('')
    try {
      let result = Notification.permission
      if (result === 'default') result = await Notification.requestPermission()
      setPermission(result)
      if (result === 'granted') {
        if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
          setFeedback('Push notifications are not supported by this browser.')
          return
        }
        const registration = await navigator.serviceWorker.register('/sw.js')
        const { publicKey } = await api.pushPublicKey()
        const applicationServerKey = Uint8Array.from(atob(publicKey.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(publicKey.length / 4) * 4, '=')), char => char.charCodeAt(0))
        let subscription = await registration.pushManager.getSubscription()
        if (!subscription) subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })
        await api.savePushSubscription(subscription.toJSON())
        update('desktop', true)
        setFeedback('Browser push notifications are enabled on this device.')
      } else {
        update('desktop', false)
        setFeedback(result === 'denied' ? 'Notifications are blocked in browser settings. Allow them for this site, then try again.' : 'Notification permission was not granted.')
      }
    } catch (error) {
      setFeedback(error?.message || 'Could not enable browser notifications.')
    } finally {
      setBusy(false)
    }
  }

  const rows = [
    { key: 'privateMessages', title: 'Private messages', detail: 'New messages from one-to-one chats', icon: MessageCircle, color: 'blue' },
    { key: 'groupMessages', title: 'Group messages', detail: 'Messages and mentions in your groups', icon: Users, color: 'violet' },
    { key: 'calls', title: 'Audio & video calls', detail: 'Incoming calls and missed call alerts', icon: PhoneCall, color: 'pink' },
    { key: 'sound', title: 'Notification sound', detail: 'Play a sound for supported alerts', icon: Volume2, color: 'amber' },
  ]

  return <div className="notification-settings-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <section className="notification-settings-modal" role="dialog" aria-modal="true" aria-labelledby="notification-settings-title">
      <header className="notification-settings-header">
        <div className="notification-settings-heading-icon"><Bell size={22}/></div>
        <div><span className="notification-settings-eyebrow">PERSONALIZE YOUR EXPERIENCE</span><h2 id="notification-settings-title">Notifications</h2><p>Choose what ONTORS Messenger can notify you about.</p></div>
        <button type="button" className="notification-settings-close" onClick={onClose} aria-label="Close notification settings"><X size={19}/></button>
      </header>

      <div className="notification-master-card">
        <div className="notification-master-icon">{preferences.enabled ? <Bell size={20}/> : <BellOff size={20}/>}</div>
        <div className="notification-setting-copy"><strong>All notifications</strong><span>Master switch for your notification preferences</span></div>
        <button type="button" role="switch" aria-checked={preferences.enabled} aria-label="All notifications" className={`notification-switch ${preferences.enabled ? 'is-on' : ''}`} onClick={() => update('enabled', !preferences.enabled)}><i/></button>
      </div>

      <div className={`notification-settings-list ${preferences.enabled ? '' : 'is-muted'}`}>
        <div className="notification-section-label">NOTIFICATION TYPES</div>
        {rows.map(({ key, title, detail, icon: Icon, color }) => <div className="notification-setting-row" key={key}>
          <span className={`notification-setting-icon ${color}`}><Icon size={17}/></span>
          <div className="notification-setting-copy"><strong>{title}</strong><span>{detail}</span></div>
          <button type="button" role="switch" aria-checked={preferences[key]} aria-label={title} disabled={!preferences.enabled} className={`notification-switch ${preferences[key] ? 'is-on' : ''}`} onClick={() => update(key, !preferences[key])}><i/></button>
        </div>)}
      </div>

      <div className="notification-browser-card">
        <div className="notification-browser-icon"><Monitor size={19}/></div>
        <div className="notification-setting-copy"><strong>Browser & desktop alerts</strong><span>{permission === 'granted' ? 'Permission granted on this device' : permission === 'denied' ? 'Blocked by browser settings' : permission === 'unsupported' ? 'Not supported by this browser' : 'Allow alerts when you are using another app'}</span></div>
        <button type="button" className={`notification-permission-button ${preferences.desktop && permission === 'granted' ? 'enabled' : ''}`} disabled={busy || !preferences.enabled || permission === 'unsupported'} onClick={async () => {
        if (preferences.desktop && permission === 'granted') {
          try {
            const registration = await navigator.serviceWorker.getRegistration('/')
            const subscription = await registration?.pushManager.getSubscription()
            if (subscription) await api.removePushSubscription(subscription.endpoint)
          } catch { /* Local preference still disables notifications on this account. */ }
          update('desktop', false)
        } else enableDesktop()
      }}>{busy ? 'On…' : preferences.desktop && permission === 'granted' ? 'On' : 'Off'}</button>
      </div>
      <div className="notification-settings-note"><ShieldCheck size={15}/><span>{syncState || "Your choices are saved on this device. Browser permission is controlled by your browser."}</span></div>
      {feedback && <div className="notification-settings-feedback" role="status">{feedback}</div>}
      <footer className="notification-settings-footer"><span><Smartphone size={14}/> ONTORS Messenger · Notification controls</span><button type="button" onClick={onClose}>Done</button></footer>
    </section>
  </div>
}
