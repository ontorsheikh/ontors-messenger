import { useEffect, useMemo, useRef, useState } from 'react'
import AuthScreen from './AuthScreen.jsx'
import ProfilePhotoCropper from './components/ProfilePhotoCropper.jsx'
import NotificationSettings from './components/NotificationSettings.jsx'
import SoundSettings from './components/SoundSettings.jsx'
import appLogo from './assets/ontors-messenger-logo.png'
import GuestRoom from './GuestRoom.jsx'
import CameraToolsModal from './components/CameraToolsModal.jsx'
import { api } from './lib/api.js'
import { playPremiumMessageSound } from './lib/messageSounds.js'
import {
  MessageCircle, Users, Phone, Settings, Search, Plus, MoreHorizontal, Archive, LockKeyhole, Shield, Ban, Trash2, CheckCircle2, Reply,
  Video, PhoneCall, Send, Paperclip, Smile, Mic, Image, Camera, CheckCheck, Play, Pause, Volume2,
  Check, ArrowLeft, Menu, Sun, Moon, Palette, Pin, Bell, ShieldCheck,
  LogOut, UserRound, X, Sparkles, Circle, ChevronDown, Link2, Copy, RefreshCw, Share2, Upload, Globe, Monitor, PanelsTopLeft,
  Pencil, MousePointer2, Eraser, Type, Undo2, Redo2, Paintbrush, Layers3, ALargeSmall
} from 'lucide-react'
import './App.css'

const people = [
  { id: 1, name: 'Ayesha Rahman', handle: '@ayesha.r', avatar: 'AR', color: 'coral', online: true, time: 'Now', unread: 2, preview: 'That sounds perfect! ✨', messages: [
    { from: 'them', text: 'Hey! How are you doing today?', time: '10:42 AM' },
    { from: 'me', text: 'Doing great! Just finishing a few things.', time: '10:43 AM', seen: true },
    { from: 'them', text: 'I found that design inspiration we talked about.', time: '10:45 AM' },
    { from: 'them', text: 'That sounds perfect! ✨', time: '10:46 AM' },
  ]},
  { id: 2, name: 'Tanvir Hasan', handle: '@tanvir.dev', avatar: 'TH', color: 'blue', online: true, time: '2m', unread: 0, preview: 'Sent you the project files' , messages: [
    { from: 'them', text: 'Sent you the project files. Check them when you get a chance.', time: '10:31 AM' },
    { from: 'me', text: 'Got it, thanks!', time: '10:33 AM', seen: true },
  ]},
  { id: 3, name: 'Nusrat Jahan', handle: '@nusrat.j', avatar: 'NJ', color: 'violet', online: false, time: '1h', unread: 0, preview: 'Haha, absolutely 😂', messages: [
    { from: 'me', text: 'We should catch up this weekend.', time: 'Yesterday', seen: true },
    { from: 'them', text: 'Haha, absolutely 😂', time: 'Yesterday' },
  ]},
  { id: 4, name: 'ONTORS Team', handle: '5 members', avatar: 'OT', color: 'mint', online: true, time: '3h', unread: 4, group: true, preview: 'Rafi: The new build is ready', messages: [
    { from: 'them', name: 'Rafi', text: 'The new build is ready for review.', time: '9:12 AM' },
    { from: 'me', text: 'Awesome. I will take a look.', time: '9:18 AM', seen: true },
  ]},
  { id: 5, name: 'Samiul Islam', handle: '@samiul', avatar: 'SI', color: 'amber', online: false, time: 'Yesterday', unread: 0, preview: 'Thanks for your help!' , messages: [
    { from: 'them', text: 'Thanks for your help!', time: 'Yesterday' },
  ]},
  { id: 6, name: 'Farhan Ahmed', handle: '@farhan.a', avatar: 'FA', color: 'pink', online: false, time: 'Tue', unread: 0, preview: 'See you soon 👋', messages: [
    { from: 'them', text: 'See you soon 👋', time: 'Tuesday' },
  ]},
]
const themes = [
  ['Midnight','#111827','#7c8cff'],['Ocean','#0b2033','#39b9e8'],['Aurora','#17132d','#a78bfa'],
  ['Emerald','#10251f','#43c59e'],['Sunset','#2b1a22','#ff8b72'],['Galaxy','#19152c','#c084fc'],
  ['Cyberpunk','#171426','#f472b6'],['Minimal','#f5f7fb','#5368df'],['Snow','#edf5ff','#3889d8'],
  ['Rose','#fff2f5','#db6c91'],['Lavender','#f4f0ff','#8b70d6'],['Forest','#13251d','#81b88b'],
  ['Crimson','#26151a','#ef6476'],['Glass','#172033','#78a8ff'],['AMOLED','#000000','#4e8cff'],
]


const emojiCategories = {
  'Smileys': '😀 😃 😄 😁 😆 😅 😂 🤣 🥲 ☺️ 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😗 😙 😚 😋 😛 😝 😜 🤪 🤨 🧐 🤓 😎 🥸 🤩 🥳 😏 😒 😞 😔 😟 😕 🙁 ☹️ 😣 😖 😫 😩 🥺 😢 😭 😤 😠 😡 🤬 🤯 😳 🥵 🥶 😶‍🌫️ 😱 😨 😰 😥 😓 🤗 🤔 🫣 🤭 🫢 🫡 🤫 🫠 🤥 😶 🫥 😐 😑 😬 🙄 😯 😦 😧 😮 😲 🥱 😴 🤤 😪 😵 😵‍💫 🫨 🤐 🥴 🤢 🤮 🤧 😷 🤒 🤕 🤑 🤠 😈 👿 👹 👺 💀 ☠️ 👻 👽 👾 🤖 💩',
  'People': '👋 🤚 🖐️ ✋ 🖖 🫱 🫲 🫳 🫴 🫷 🫸 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 🖕 👇 ☝️ 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 🫶 👐 🤲 🤝 🙏 ✍️ 💅 🤳 💪 🦾 🦿 🦵 🦶 👂 🦻 👃 🧠 🫀 🫁 🦷 🦴 👀 👁️ 👅 👄 🫦 👶 🧒 👦 👧 🧑 👨 👩 🧔 🧔‍♂️ 🧔‍♀️ 👱 👱‍♂️ 👱‍♀️ 👨‍🦰 👩‍🦰 👨‍🦱 👩‍🦱 👨‍🦳 👩‍🦳 👨‍🦲 👩‍🦲 🧓 👴 👵 🙍 🙎 🙅 🙆 💁 🙋 🧏 🙇 🤦 🤷 👮 🕵️ 💂 🥷 👷 🤴 👸 👳 👲 🧕 🤵 👰 🤰 🫃 🫄 🤱 👩‍🍼 👨‍🍼 🧑‍🍼 🎅 🤶 🧑‍🎄 🦸 🦹 🧙 🧚 🧛 🧜 🧝 🧞 🧟 💆 💇 🚶 🧍 🧎 🏃 💃 🕺 🕴️ 👯 🧖 🧗 🤺 🏇 ⛷️ 🏂 🏌️ 🏄 🚣 🏊 ⛹️ 🏋️ 🚴 🚵 🤸 🤼 🤽 🤾 🤹 🧘 🛀 🛌',
  'Animals': '🐵 🙈 🙉 🙊 🐒 🦍 🦧 🐶 🐕 🦮 🐕‍🦺 🐩 🐺 🦊 🦝 🐱 🐈 🐈‍⬛ 🦁 🐯 🐅 🐆 🐴 🫎 🫏 🐎 🦄 🦓 🦌 🦬 🐮 🐂 🐃 🐄 🐷 🐖 🐗 🐽 🐏 🐑 🐐 🐪 🐫 🦙 🦒 🐘 🦣 🦏 🦛 🐭 🐁 🐀 🐹 🐰 🐇 🐿️ 🦫 🦔 🦇 🐻 🐻‍❄️ 🐨 🐼 🦥 🦦 🦨 🦘 🦡 🐾 🦃 🐔 🐓 🐣 🐤 🐥 🐦 🐧 🕊️ 🦅 🦆 🦢 🦉 🦤 🪶 🦩 🦚 🦜 🪽 🐸 🐊 🐢 🦎 🐍 🐲 🐉 🦕 🦖 🐳 🐋 🐬 🦭 🐟 🐠 🐡 🦈 🐙 🐚 🪸 🪼 🦀 🦞 🦐 🦑 🦪 🐌 🦋 🐛 🐜 🐝 🪲 🐞 🦗 🪳 🕷️ 🕸️ 🦂 🦟 🪰 🪱 🦠',
  'Nature': '💐 🌸 💮 🪷 🏵️ 🌹 🥀 🌺 🌻 🌼 🌷 🪻 🌱 🪴 🌲 🌳 🌴 🌵 🌾 🌿 ☘️ 🍀 🍁 🍂 🍃 🪹 🪺 🍄 🌰 🪵 🌍 🌎 🌏 🌐 🌑 🌒 🌓 🌔 🌕 🌖 🌗 🌘 🌙 🌚 🌛 🌜 🌝 🌞 🪐 ⭐ 🌟 🌠 🌌 ☀️ 🌤️ ⛅ 🌥️ 🌦️ 🌧️ ⛈️ 🌩️ 🌨️ ❄️ ☃️ ⛄ 🌬️ 💨 🌪️ 🌫️ 🌈 ☔ 💧 💦 🌊',
  'Food': '🍏 🍎 🍐 🍊 🍋 🍋‍🟩 🍌 🍉 🍇 🍓 🫐 🍈 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🫒 🥑 🍆 🥔 🥕 🌽 🌶️ 🫑 🥒 🥬 🥦 🧄 🧅 🥜 🫘 🌰 🍞 🥐 🥖 🫓 🥨 🥯 🥞 🧇 🧀 🍖 🍗 🥩 🥓 🍔 🍟 🍕 🌭 🥪 🌮 🌯 🫔 🥙 🧆 🥚 🍳 🥘 🍲 🫕 🥣 🥗 🍿 🧈 🧂 🥫 🍱 🍘 🍙 🍚 🍛 🍜 🍝 🍠 🍢 🍣 🍤 🍥 🥮 🍡 🥟 🥠 🥡 🦪 🍦 🍧 🍨 🍩 🍪 🎂 🍰 🧁 🥧 🍫 🍬 🍭 🍮 🍯 🍼 🥛 ☕ 🫖 🍵 🍶 🍾 🍷 🍸 🍹 🍺 🍻 🥂 🥃 🫗 🥤 🧋 🧃 🧉 🧊',
  'Travel': '🚗 🚕 🚙 🚌 🚎 🏎️ 🚓 🚑 🚒 🚐 🛻 🚚 🚛 🚜 🦯 🦽 🦼 🛴 🚲 🛵 🏍️ 🛺 🚨 🚔 🚍 🚘 🚖 🚡 🚠 🚟 🚃 🚋 🚞 🚝 🚄 🚅 🚈 🚂 🚆 🚇 🚊 🚉 ✈️ 🛫 🛬 🛩️ 💺 🛰️ 🚀 🛸 🚁 🛶 ⛵ 🚤 🛥️ 🛳️ ⛴️ 🚢 ⚓ 🛟 🗺️ 🗾 🧭 🏔️ ⛰️ 🌋 🗻 🏕️ 🏖️ 🏜️ 🏝️ 🏞️ 🏟️ 🏛️ 🏗️ 🧱 🪨 🪵 🛖 🏘️ 🏚️ 🏠 🏡 🏢 🏣 🏤 🏥 🏦 🏨 🏩 🏪 🏫 🏬 🏭 🏯 🏰 💒 🗼 🗽 ⛪ 🕌 🛕 🕍 ⛩️ 🕋 ⛲ 🌁 🌃 🏙️ 🌄 🌅 🌆 🌇 🌉 🌌',
  'Activities': '⚽ 🏀 🏈 ⚾ 🥎 🎾 🏐 🏉 🥏 🪃 🏓 🏸 🥅 🏒 🏑 🥍 🏏 🏹 🥊 🥋 🥇 🥈 🥉 🏆 🏅 🎖️ 🏵️ 🎗️ 🎫 🎟️ 🎪 🤹 🎭 🩰 🎨 🎬 🎤 🎧 🎼 🎹 🥁 🪘 🪇 🎷 🎺 🪗 🎸 🪕 🎻 🪈 🎲 ♟️ 🎯 🎳 🎮 🕹️ 🎰 🧩 🪄 🪅 🪩 🧸 🪆 🪁 🏹 🧵 🪡 🧶 🪢',
  'Objects': '⌚ 📱 📲 💻 🖥️ 🖨️ ⌨️ 🖱️ 🖲️ 💽 💾 💿 📀 📼 📷 📸 📹 🎥 📽️ 🎞️ 📞 ☎️ 📟 📠 📺 📻 🎙️ 🎚️ 🎛️ 🧭 ⏱️ ⏲️ ⏰ 🕰️ ⌛ ⏳ 📡 🔋 🪫 🔌 💡 🔦 🕯️ 🪔 🧯 🛢️ 💸 💵 💴 💶 💷 🪙 💰 💳 🧾 💎 ⚖️ 🪜 🧰 🪛 🔧 🔨 ⚒️ 🛠️ ⛏️ 🪚 🔩 ⚙️ 🪤 🧱 ⛓️ 🧲 🔫 💣 🧨 🪓 🔪 🗡️ ⚔️ 🛡️ 🚬 ⚰️ 🪦 ⚱️ 🏺 🔮 📿 🧿 🪬 💈 ⚗️ 🔭 🔬 🕳️ 🩹 🩺 💊 💉 🩸 🧬 🦠 🧫 🧪 🌡️ 🧹 🪠 🧺 🧻 🚽 🚿 🛁 🧼 🪥 🪒 🧽 🪣 🧴 🛎️ 🔑 🗝️ 🚪 🪑 🛋️ 🛏️ 🛌 🧸 🖼️ 🛍️ 🛒 🎁 🎈 🎏 🎀 🪄 🪅 🪆',
  'Symbols': '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 🩷 🩵 🩶 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 ♥️ 💌 💋 💯 💢 💥 💫 💦 💨 🕳️ 💬 🗨️ 🗯️ 💭 💤 🏳️ 🏴 🏁 🚩 🏳️‍🌈 🏳️‍⚧️ ☮️ ✝️ ☪️ 🕉️ ☸️ ✡️ 🔯 🕎 ☯️ ☦️ 🛐 ⛎ ♈ ♉ ♊ ♋ ♌ ♍ ♎ ♏ ♐ ♑ ♒ ♓ 🆔 ⚛️ 🉑 ☢️ ☣️ 📴 📳 🈶 🈚 🈸 🈺 🈷️ ✴️ 🆚 💮 🉐 ㊙️ ㊗️ 🈴 🈵 🈹 🈲 🅰️ 🅱️ 🆎 🆑 🅾️ 🆘 ❌ ⭕ 🛑 ⛔ 📛 🚫 💯 💢 ♨️ 🚷 🚯 🚳 🚱 🔞 📵 🚭 ❗ ❕ ❓ ❔ ‼️ ⁉️ 🔅 🔆 🔱 ⚜️ 🔰 ♻️ ✅ 🈯 💹 ❇️ ✳️ ❎ 🌐 💠 Ⓜ️ 🌀 💤 🏧 🚾 🛗 🚻 🚹 🚺 🚼 🚮 🎦 📶 🈁 🔣 ℹ️ 🔤 🔡 🔠 🔢 🔣 🔤 ➕ ➖ ➗ ✖️ ♾️ 💲 💱 ™️ ©️ ®️ #️⃣ *️⃣ 0️⃣ 1️⃣ 2️⃣ 3️⃣ 4️⃣ 5️⃣ 6️⃣ 7️⃣ 8️⃣ 9️⃣ 🔟 🔴 🟠 🟡 🟢 🔵 🟣 🟤 ⚫ ⚪ 🟥 🟧 🟨 🟩 🟦 🟪 🟫 ⬛ ⬜ 🔶 🔷 🔸 🔹 🔺 🔻 💠 🔘 🔳 🔲',
  'Flags': '🇧🇩 🇺🇸 🇬🇧 🇨🇦 🇦🇺 🇳🇿 🇮🇳 🇵🇰 🇳🇵 🇱🇰 🇲🇻 🇸🇦 🇦🇪 🇶🇦 🇰🇼 🇴🇲 🇧🇭 🇹🇷 🇯🇵 🇰🇷 🇨🇳 🇭🇰 🇹🇭 🇸🇬 🇲🇾 🇮🇩 🇵🇭 🇻🇳 🇫🇷 🇩🇪 🇮🇹 🇪🇸 🇵🇹 🇳🇱 🇧🇪 🇨🇭 🇸🇪 🇳🇴 🇩🇰 🇫🇮 🇮🇪 🇺🇦 🇷🇺 🇧🇷 🇦🇷 🇲🇽 🇿🇦 🇪🇬 🇳🇬 🇰🇪 🇬🇭 🇲🇦 🇯🇲 🇨🇺 🇺🇳 🏴‍☠️'
}

function pickerEmojiContent(emoji) {
  const points = [...emoji].map(char => char.codePointAt(0))
  const isCountryFlag = points.length === 2 && points.every(point => point >= 0x1F1E6 && point <= 0x1F1FF)
  if (!isCountryFlag) return emoji
  const code = points.map(point => point.toString(16)).join('-')
  return <img className="emoji-choice-flag" src={`https://cdn.jsdelivr.net/gh/jdecked/twemoji@17.0.2/assets/72x72/${code}.png`} alt={emoji} draggable="false" />
}

function emojiOnlyClass(value) {
  const text = String(value || '').trim()
  if (!text || !/^[\s\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D\u{1F3FB}-\u{1F3FF}\u20E3]+$/u.test(text)) return ''
  let count = 0
  if (typeof Intl.Segmenter === 'function') {
    count = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].length
  } else {
    count = [...text].filter(char => !/[\uFE0F\u200D\u{1F3FB}-\u{1F3FF}]/u.test(char)).length
  }
  return count === 1 ? 'emoji-only emoji-count-one' : count <= 3 ? 'emoji-only emoji-count-few' : 'emoji-only emoji-count-many'
}

function messageAvatarUrl(value) {
  const stored = String(value || '').trim()
  if (!stored) return null
  if (/^https?:\/\//i.test(stored)) return stored
  if (stored.startsWith('//')) return `https:${stored}`
  return `/api/media/${encodeURIComponent(stored)}`
}

function isCallPermissionBlocked(error) {
  return error?.name === 'NotAllowedError' || error?.name === 'SecurityError' || error?.name === 'PermissionDeniedError'
}

function callMediaErrorMessage(error, action) {
  if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
    return `Allow microphone/camera permission to ${action} the call.`
  }
  if (error?.name === 'NotFoundError') {
    return 'No microphone or camera was found on this device.'
  }
  if (error?.name === 'NotReadableError') {
    return 'The microphone or camera is already in use by another application.'
  }
  if (error?.name === 'OverconstrainedError') {
    return 'The requested microphone or camera is unavailable.'
  }
  if (error?.name === 'AbortError') {
    return 'Camera or microphone access was interrupted. Please try again.'
  }
  return `Could not ${action} call: ${error?.message || 'Media access is unavailable.'}`
}

function playMessageNotificationSound(style = 'chime') {
  playPremiumMessageSound(style)
}
function Avatar({ person, size = 'normal' }) {
  const apiBase = (import.meta.env.PROD ? window.location.origin : (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8787')).replace(/\/$/, '')
  const photo = person?.avatarUrl ? (person.avatarUrl.startsWith('http') ? person.avatarUrl : apiBase + person.avatarUrl) : null
  const initials = person?.avatar || String(person?.displayName || person?.name || 'U').split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
  return <div className={`avatar ${person?.color || 'blue'} ${size}`} aria-label={person?.name || person?.displayName || 'Profile'}>
    <span className="avatar-fallback">{initials}</span>
    {photo && <img src={photo} alt={person?.name || person?.displayName || 'Profile'} loading="lazy" onError={event => event.currentTarget.remove()} />}
    {person?.showPresenceDot && <i className={person.online ? 'online' : 'offline'} />}
  </div>
}




function WhiteboardSurface({ elements = [], editable = false, onChange }) {
  const [tool,setTool]=useState('draw'),[color,setColor]=useState('#174ea6'),[textColor,setTextColor]=useState('#17324d'),[size,setSize]=useState(4),[fontSize,setFontSize]=useState(28),[text,setText]=useState(''),[boardColor,setBoardColor]=useState('glass'),[editingId,setEditingId]=useState(null);
  const [keyboardOpen,setKeyboardOpen]=useState(false),[toolsVisible,setToolsVisible]=useState(true);
  const [localElements,setLocalElements]=useState(elements),[history,setHistory]=useState([]),[future,setFuture]=useState([]);
  const drawing=useRef(null),draggingText=useRef(null),erasing=useRef(false),eraseBefore=useRef(null),lastBroadcast=useRef(0),scrollRef=useRef(null);
  const movingStroke=useRef(null);
  const [selectedStroke,setSelectedStroke]=useState(null);
  const textInputRef=useRef(null);
  useEffect(()=>{const viewport=window.visualViewport;if(!viewport)return;const sync=()=>setKeyboardOpen(window.matchMedia('(max-width: 700px)').matches&&window.innerHeight-viewport.height>120);sync();viewport.addEventListener('resize',sync);viewport.addEventListener('scroll',sync);window.addEventListener('resize',sync);return()=>{viewport.removeEventListener('resize',sync);viewport.removeEventListener('scroll',sync);window.removeEventListener('resize',sync)}},[]);
  const boards={glass:{label:'Clear glass',fill:'#eaf5f5'},mint:{label:'Mint glass',fill:'#dff5ee'},blue:{label:'Ocean glass',fill:'#dcecf9'},smoke:{label:'Smoke glass',fill:'#e7eaf0'},dark:{label:'Dark glass',fill:'#263447'}};
  useEffect(()=>{setLocalElements(elements||[]);const meta=(elements||[]).find(x=>x.type==='board');if(meta?.color&&['glass','mint','blue','smoke','dark'].includes(meta.color))setBoardColor(meta.color)},[elements]);
  const publish=next=>onChange?.(next);
  const commit=next=>{const safe=next.slice(-100);setHistory(p=>[...p.slice(-39),localElements]);setFuture([]);setLocalElements(safe);publish(safe)};
  const point=e=>{const r=e.currentTarget.getBoundingClientRect();return{x:Math.max(0,Math.min(1000,(e.clientX-r.left)/r.width*1000)),y:Math.max(0,Math.min(12000,(e.clientY-r.top)/r.height*boardHeight))}};
  const eraseAt=e=>{const p=point(e),radius=Math.max(12,size*3);setLocalElements(current=>{const next=current.filter(item=>{if(item.type!=='stroke')return true;const pts=item.points||[];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[Math.min(i+1,pts.length-1)],dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy,t=len?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/len)):0,dist=Math.hypot(p.x-(a.x+t*dx),p.y-(a.y+t*dy));if(dist<=radius+(item.width||4)*2)return false}return true});if(next.length!==current.length){publish(next);return next}return current})};
  const start=e=>{if(!editable)return;const textNode=e.target.closest?.('[data-whiteboard-text-id]');if(textNode&&(tool==='draw'||tool==='select')){const id=textNode.getAttribute('data-whiteboard-text-id');const item=localElements.find(x=>x.id===id&&x.type==='text');if(item){e.preventDefault();e.currentTarget.setPointerCapture?.(e.pointerId);draggingText.current={id,start:point(e),origin:{x:item.x,y:item.y}};return}}e.currentTarget.setPointerCapture?.(e.pointerId);if(tool==='select'){const p=point(e);let best=null,bestDistance=34;for(const item of localElements){if(item.type!=='stroke')continue;const pts=item.points||[];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[Math.min(i+1,pts.length-1)],dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy,t=len?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/len)):0,d=Math.hypot(p.x-(a.x+t*dx),p.y-(a.y+t*dy));if(d<bestDistance){bestDistance=d;best=item}}}if(best){movingStroke.current={id:best.id,start:p,origin:best.points.map(q=>({...q})),before:localElements};setSelectedStroke(best.id)}else setSelectedStroke(null);return}if(tool==='erase'){eraseBefore.current=localElements;erasing.current=true;eraseAt(e);return}if(tool!=='draw')return;drawing.current={id:crypto.randomUUID(),type:'stroke',color,width:size,points:[point(e)]};setLocalElements(p=>[...p,drawing.current])};
  const move=e=>{if(!editable)return;if(erasing.current){eraseAt(e);return}if(movingStroke.current){const m=movingStroke.current,now=point(e),dx=now.x-m.start.x,dy=now.y-m.start.y;setLocalElements(p=>p.map(x=>x.id===m.id?{...x,points:m.origin.map(q=>({x:Math.max(0,Math.min(1000,q.x+dx)),y:Math.max(0,Math.min(12000,q.y+dy))}))}:x));return}if(draggingText.current){const current=draggingText.current,now=point(e),dx=now.x-current.start.x,dy=now.y-current.start.y;setLocalElements(p=>p.map(x=>x.id===current.id?{...x,x:Math.max(40,Math.min(900,current.origin.x+dx)),y:Math.max(30,Math.min(12000,current.origin.y+dy))}:x));return}if(!drawing.current)return;drawing.current={...drawing.current,points:[...drawing.current.points.slice(-399),point(e)]};setLocalElements(p=>[...p.slice(0,-1),drawing.current]);if(Date.now()-lastBroadcast.current>55){lastBroadcast.current=Date.now();publish([...localElements.slice(0,-1),drawing.current])}};
  const finish=()=>{if(movingStroke.current){const m=movingStroke.current;movingStroke.current=null;setLocalElements(current=>{setHistory(p=>[...p.slice(-39),m.before]);setFuture([]);publish(current);return current});return}if(erasing.current){erasing.current=false;const before=eraseBefore.current;eraseBefore.current=null;setLocalElements(current=>{if(before&&current.length!==before.length){setHistory(p=>[...p.slice(-39),before]);setFuture([]);publish(current)}return current});return}if(draggingText.current){draggingText.current=null;setLocalElements(current=>{publish(current);setHistory(p=>[...p.slice(-39),localElements]);setFuture([]);return current});return}if(!drawing.current)return;const next=[...localElements.slice(0,-1),drawing.current];drawing.current=null;commit(next)};
  const addText=e=>{e.preventDefault();const value=text.trim().slice(0,300);if(!value)return;let targetId=editingId;if(editingId){commit(localElements.map(x=>x.id===editingId?{...x,text:value}:x));setEditingId(null)}else{const prev=localElements.filter(x=>x.type==='text');const y=90+prev.reduce((n,x)=>n+Math.max(36,wrapBoardText(x.text,x.width||fontSize,Math.max(40,Math.min(900,x.x))).length*(x.width||fontSize)*1.3),0);targetId=crypto.randomUUID();commit([...localElements,{id:targetId,type:'text',text:value,x:40,y,color:textColor,width:fontSize}])}setText('');setTimeout(()=>{const board=scrollRef.current,node=board?.querySelector(`[data-whiteboard-text-id="${targetId}"]`);if(board&&node){const boardRect=board.getBoundingClientRect(),nodeRect=node.getBoundingClientRect();board.scrollTo({top:Math.max(0,board.scrollTop+nodeRect.top-boardRect.top-board.clientHeight/2),behavior:'smooth'})}},100)};
  const undo=()=>{if(!history.length)return;const p=history.at(-1);setFuture(x=>[...x,localElements]);setHistory(x=>x.slice(0,-1));setLocalElements(p);publish(p)};
  const redo=()=>{if(!future.length)return;const n=future.at(-1);setHistory(x=>[...x,localElements]);setFuture(x=>x.slice(0,-1));setLocalElements(n);publish(n)};
  const removeElement=id=>commit(localElements.filter(x=>x.id!==id));
  const resizeText=(id,delta)=>commit(localElements.map(x=>x.id===id&&x.type==='text'?{...x,width:Math.max(14,Math.min(64,(x.width||28)+delta))}:x));
  const recolorText=(id,value)=>commit(localElements.map(x=>x.id===id&&x.type==='text'?{...x,color:value}:x));
  const wrapBoardText=(value,font,startX=40)=>{const fontSize=Math.max(14,Number(font)||28);const safeX=Math.max(40,Math.min(900,Number(startX)||40));const available=Math.max(24,1000-safeX-48);const maxChars=Math.max(1,Math.floor(available/(fontSize*.68)));const lines=[];let line='';for(const word of String(value||'').trim().split(/\s+/).filter(Boolean)){const chunks=[];let chunk='';for(const char of Array.from(word)){if(Array.from(chunk).length>=maxChars){chunks.push(chunk);chunk=''}chunk+=char}if(chunk)chunks.push(chunk);for(const part of chunks){if(!line){line=part;continue}if(Array.from(line+' '+part).length<=maxChars)line+=' '+part;else{lines.push(line);line=part}}}if(line)lines.push(line);return lines.length?lines:['']};
  const clearBoard=()=>{if(localElements.some(x=>x.type!=='board'))commit(localElements.filter(x=>x.type==='board'))};
  const changeBoardColor=value=>{setBoardColor(value);commit([...localElements.filter(x=>x.type!=='board'),{id:'board-meta',type:'board',color:value}])};
  const boardHeight=Math.max(600,...localElements.filter(x=>x.type!=='board').map(x=>x.type==='text'?x.y+wrapBoardText(x.text,x.width||28,Math.max(40,Math.min(900,x.x))).length*(x.width||28)*1.3:Math.max(0,...(x.points||[]).map(p=>p.y)))+100);
  const activeBoard=boards[boardColor];
  return <div className={'call-whiteboard theme-'+boardColor+(keyboardOpen&&tool==='text'?' keyboard-open':'')+(!toolsVisible?' tools-collapsed':'')}>
    <div className="call-whiteboard-top"><div><strong>{editable?'Your glass board':'Live glass board'}</strong><span className="call-whiteboard-live-dot"/></div><div className="call-whiteboard-top-actions"><span>{editable?'Only you can edit':'View only'}</span>{editable&&<button type="button" className="call-whiteboard-options-toggle" onClick={()=>setToolsVisible(v=>!v)} aria-expanded={toolsVisible}>{toolsVisible?'Hide options':'Show options'} {toolsVisible?'⌃':'⌄'}</button>}</div></div>
    {editable&&toolsVisible&&<div className="call-whiteboard-toolbar">
      <div className="call-whiteboard-tool-row">
        <button type="button" className={tool==='draw'?'active':''} onClick={()=>setTool('draw')} title="Draw" aria-label="Draw"><Pencil size={18}/></button>
        <button type="button" className={tool==='select'?'active':''} onClick={()=>setTool('select')} title="Move / select" aria-label="Move / select"><MousePointer2 size={18}/></button>
        <button type="button" className={tool==='erase'?'active':''} onClick={()=>setTool('erase')} title="Eraser" aria-label="Eraser"><Eraser size={18}/></button>
        <button type="button" className={tool==='text'?'active':''} onClick={()=>setTool('text')} title="Type text" aria-label="Type text"><Type size={18}/></button>
        <label className="call-board-color" title="Ink color"><Palette size={18}/><input aria-label="Drawing color" type="color" value={color} onChange={e=>setColor(e.target.value)}/></label>
        <label className="call-board-size" title="Brush size"><Paintbrush size={18}/><input aria-label="Brush size" type="range" min="1" max="16" value={size} onChange={e=>setSize(Number(e.target.value))}/></label>
        <button type="button" disabled={!history.length} onClick={undo} title="Undo" aria-label="Undo"><Undo2 size={18}/></button>
        <button type="button" disabled={!future.length} onClick={redo} title="Redo" aria-label="Redo"><Redo2 size={18}/></button>
      </div>
      <div className="call-whiteboard-tool-row">
        <label className="call-board-color" title="Board style"><Layers3 size={18}/><select aria-label="Board style" value={boardColor} onChange={e=>changeBoardColor(e.target.value)}>{Object.entries(boards).map(([key,b])=><option key={key} value={key}>{b.label}</option>)}</select></label>
        <label className="call-board-color" title="Text color"><Palette size={18}/><input aria-label="Text color" type="color" value={textColor} onChange={e=>setTextColor(e.target.value)}/></label>
        <label className="call-board-size" title="Text size"><ALargeSmall size={18}/><input aria-label={`Text size ${fontSize}px`} type="range" min="14" max="64" value={fontSize} onChange={e=>setFontSize(Number(e.target.value))}/></label>
        <button type="button" className="call-board-clear" disabled={!localElements.length} onClick={clearBoard} title="Clear board" aria-label="Clear board"><Trash2 size={18}/></button>
      </div>
    </div>}
    {editable&&tool==='text'&&<form className="call-whiteboard-text-form" onSubmit={addText}><input ref={textInputRef} value={text} onChange={e=>setText(e.target.value)} onFocus={()=>{if(window.matchMedia("(max-width: 700px)").matches){setKeyboardOpen(true);setToolsVisible(false);setTimeout(()=>textInputRef.current?.scrollIntoView({block:"nearest",behavior:"smooth"}),120)}}} maxLength="300" enterKeyHint="done" autoComplete="off" placeholder={editingId?'Edit your note…':'Type a note for everyone…'}/><button type="submit">{editingId?'Save changes':'＋ Add text'}</button>{editingId&&<button type="button" onClick={()=>{setEditingId(null);setText('')}}>Cancel</button>}</form>}
    <div className="call-whiteboard-canvas-scroll" ref={scrollRef}><svg viewBox={'0 0 1000 '+boardHeight} style={{height:boardHeight>600?boardHeight+'px':'100%',minHeight:0}} preserveAspectRatio="none" onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} className={editable&&tool==='erase'?'is-eraser':editable&&tool==='select'?'is-selectable':editable&&tool==='draw'?'is-drawable':''}><defs><pattern id="whiteboard-grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M 32 0 L 0 0 0 32" fill="none" stroke={boardColor==='dark'?'#ffffff12':'#5b789018'} strokeWidth="1"/></pattern></defs><rect width="1000" height={boardHeight} fill={activeBoard.fill}/><rect width="1000" height={boardHeight} fill="url(#whiteboard-grid)"/>{localElements.map(x=>x.type==='text'?<text key={x.id} data-whiteboard-text-id={x.id} style={{cursor:editable?'move':'default',touchAction:'none'}} x={Math.max(40,Math.min(900,x.x))} y={x.y} fill={x.color||'#17324d'} fontSize={x.width||28} fontWeight="600" fontFamily="Inter, Arial, sans-serif">{wrapBoardText(x.text,x.width||28,Math.max(40,Math.min(900,x.x))).map((line,index)=><tspan key={index} x={Math.max(40,Math.min(900,x.x))} textLength={Math.min(1000-Math.max(40,Math.min(900,x.x))-48,Math.max(1,Array.from(line).length*(x.width||28)*.68))} lengthAdjust="spacingAndGlyphs" dy={index===0?0:(x.width||28)*1.3}>{line}</tspan>)}</text>:x.type==='stroke'?<polyline key={x.id} points={(x.points||[]).map(p=>p.x+','+p.y).join(' ')} fill="none" stroke={x.color||'#174ea6'} strokeWidth={(x.width||4)+(selectedStroke===x.id?2:0)} strokeLinecap="round" strokeLinejoin="round"/>:null)}</svg></div>

    {!localElements.length&&!editable&&<div className="call-whiteboard-empty">Waiting for the presenter…</div>}
  </div>
}

function VoiceMessagePlayer({ src }) {
  const audioRef = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(0)
  const [rate, setRate] = useState(1)
  const format = value => `${Math.floor((value || 0) / 60).toString().padStart(2, '0')}:${Math.floor((value || 0) % 60).toString().padStart(2, '0')}`
  const toggle = async () => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) { try { await audio.play() } catch {} }
    else audio.pause()
  }
  const changeRate = () => {
    const next = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1
    setRate(next)
    if (audioRef.current) audioRef.current.playbackRate = next
  }
  return <div className="voice-message-player">
    <audio ref={audioRef} src={src} preload="metadata" onLoadedMetadata={event => setDuration(event.currentTarget.duration || 0)} onTimeUpdate={event => setCurrent(event.currentTarget.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setCurrent(0) }} />
    <button type="button" className="voice-player-toggle" onClick={toggle} aria-label={playing ? 'Pause voice message' : 'Play voice message'}>{playing ? <Pause size={16}/> : <Play size={16}/>}</button>
    <div className="voice-player-track">
      <input aria-label="Seek voice message" type="range" min="0" max={duration || 0} step="0.1" value={Math.min(current, duration || 0)} onChange={event => { const value = Number(event.target.value); if (audioRef.current) audioRef.current.currentTime = value; setCurrent(value) }} />
      <div className="voice-player-times"><span>{format(current)}</span><span>{format(duration)}</span></div>
    </div>
    <button type="button" className="voice-player-speed" onClick={changeRate} title="Playback speed">{rate}x</button>
  </div>
}

// Keep mobile video calls within a conservative decode/encode budget.
// Lower-end Android browsers can terminate the whole tab when full-HD frames
// are copied through a canvas at 30fps while WebRTC is also encoding/decoding.
function isMobileCallDevice() {
  return Boolean(
    window.matchMedia?.('(max-width: 700px), (pointer: coarse)').matches ||
    (Number(navigator.deviceMemory) > 0 && Number(navigator.deviceMemory) <= 4)
  )
}

function getCallVideoConstraints() {
  if (!isMobileCallDevice()) return true
  return {
    width: { ideal: 640, max: 960 },
    height: { ideal: 360, max: 540 },
    frameRate: { ideal: 20, max: 24 },
  }
}

// Camera frames are normalized once at the sender, before they are used by both
// the local preview and every WebRTC peer. Browser APIs do not expose a reliable
// "already mirrored" flag, so correction is an explicit per-call calibration.
async function createCallVideoPipeline(rawStream) {
  const sourceTrack = rawStream.getVideoTracks()[0]
  if (!sourceTrack) return { stream: rawStream, videoProcessor: null }
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.srcObject = new MediaStream([sourceTrack])
  await new Promise((resolve, reject) => {
    if (video.readyState >= 2) return resolve()
    const onReady = () => { cleanup(); resolve() }
    const onError = () => { cleanup(); reject(new Error('Camera video could not be initialized.')) }
    const cleanup = () => {
      video.removeEventListener('loadeddata', onReady)
      video.removeEventListener('error', onError)
    }
    video.addEventListener('loadeddata', onReady, { once: true })
    video.addEventListener('error', onError, { once: true })
  })
  await video.play()
  const canvas = document.createElement('canvas')
  const mobileProfile = isMobileCallDevice()
  const width = Math.max(2, Math.min(mobileProfile ? 960 : 1920, video.videoWidth || 1280))
  const height = Math.max(2, Math.round(width * (video.videoHeight || 720) / (video.videoWidth || 1280)))
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { alpha: false, desynchronized: true })
  if (!context || typeof canvas.captureStream !== 'function') {
    video.pause()
    video.srcObject = null
    throw new Error('This browser does not support normalized camera video. Please update your browser.')
  }
  const deviceId = sourceTrack.getSettings?.().deviceId || 'default'
  const storageKey = `ontors-camera-mirror-correction:${deviceId}`
  let savedCorrection = false
  try { savedCorrection = localStorage.getItem(storageKey) === 'true' } catch {}
  const mirrorRef = { current: savedCorrection }
  let frameTimer = null
  let stopped = false
  const drawFrame = () => {
    if (stopped) return
    context.save()
    if (mirrorRef.current) {
      context.translate(width, 0)
      context.scale(-1, 1)
    }
    try { context.drawImage(video, 0, 0, width, height) } catch {}
    context.restore()
  }
  drawFrame()
  const processedStream = canvas.captureStream(mobileProfile ? 20 : 30)
  const processedTrack = processedStream.getVideoTracks()[0]
  if (!processedTrack) {
    video.pause()
    video.srcObject = null
    throw new Error('The browser could not create a normalized camera track.')
  }
  frameTimer = window.setInterval(drawFrame, mobileProfile ? 50 : 33)
  const stream = new MediaStream([processedTrack, ...rawStream.getAudioTracks()])
  return {
    stream,
    videoProcessor: {
      mirrorRef,
      storageKey,
      cleanup: () => {
        stopped = true
        if (frameTimer !== null) window.clearInterval(frameTimer)
        processedStream.getTracks().forEach(track => track.stop())
        video.pause()
        video.srcObject = null
      },
    },
  }
}

function AuthenticatedApp() {
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [activeId, setActiveId] = useState(null)
  const [chats, setChats] = useState([])
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState('')
  const [replyingTo, setReplyingTo] = useState(null)
  const [highlightedMessageId, setHighlightedMessageId] = useState(null)
  const [theme, setTheme] = useState(() => localStorage.getItem('ontors-theme') || 'Midnight')
  const [showThemes, setShowThemes] = useState(false)
  const [showProfile, setShowProfile] = useState(false)
  const [showNotificationSettings, setShowNotificationSettings] = useState(false)
  const [showSoundSettings, setShowSoundSettings] = useState(false)
  const [supportOpen, setSupportOpen] = useState(false)
  const [profileBusy, setProfileBusy] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [profileCropFile, setProfileCropFile] = useState(null)
  const profileFileRef = useRef(null)
  const imageFileRef = useRef(null)
  const cameraCaptureRef = useRef(null)
  const composerInputRef = useRef(null)
  const videoFileRef = useRef(null)
  const voiceRecorderRef = useRef(null)
  const voiceChunksRef = useRef([])
  const voiceDiscardRef = useRef(false)
  const voiceDurationRef = useRef(0)
  const voiceStartLockRef = useRef(false)
  const voiceSendLockRef = useRef(false)
  const [recordingVoice, setRecordingVoice] = useState(false)
  const [showCameraTools, setShowCameraTools] = useState(false)
  const [voicePaused, setVoicePaused] = useState(false)
  const [voiceDuration, setVoiceDuration] = useState(0)
  const [voicePreview, setVoicePreview] = useState(null)
  const [showChatActions, setShowChatActions] = useState(false)
  const [profilePanelOpen, setProfilePanelOpen] = useState(false)
  const [chatActionBusy, setChatActionBusy] = useState(false)
  const [chatToast, setChatToast] = useState('')
  const [pendingChatAction, setPendingChatAction] = useState(null)
  const [mobileChat, setMobileChat] = useState(false)
  const [tab, setTab] = useState('chats')
  const [showEmoji, setShowEmoji] = useState(false)
  const [emojiCategory, setEmojiCategory] = useState('Smileys')
  const [emojiSearch, setEmojiSearch] = useState('')
  const [recentEmojis, setRecentEmojis] = useState(() => { try { return JSON.parse(localStorage.getItem('ontors-recent-emojis') || '[]') } catch { return [] } })
  const [favoriteEmojis, setFavoriteEmojis] = useState(() => { try { return JSON.parse(localStorage.getItem('ontors-favorite-emojis') || '[]') } catch { return [] } })
  const [clockNow, setClockNow] = useState(Date.now())
  const [chatLoading, setChatLoading] = useState(false)
  const [chatError, setChatError] = useState('')
  const [callPermissionAction, setCallPermissionAction] = useState(null)
  const [sending, setSending] = useState(false)
  const [remoteTypers, setRemoteTypers] = useState([])
  const socketRef = useRef(null)
  const localTypingTimerRef = useRef(null)
  const chatScrollRef = useRef(null)
  const [newChatOpen, setNewChatOpen] = useState(false)
  const [newChatQuery, setNewChatQuery] = useState('')
  const [newChatResults, setNewChatResults] = useState([])
  const [newChatLoading, setNewChatLoading] = useState(false)
  const [newChatMode, setNewChatMode] = useState('direct')
  const [selectedPeople, setSelectedPeople] = useState([])
  const [groupTitle, setGroupTitle] = useState('')
  const [groupMembersOpen, setGroupMembersOpen] = useState(false)
  const [groupMembers, setGroupMembers] = useState([])
  const [groupMembersLoading, setGroupMembersLoading] = useState(false)
  const [groupActionLoading, setGroupActionLoading] = useState(false)
  const [memberAddPolicy, setMemberAddPolicy] = useState("admin_approval")
  const [groupAddQuery, setGroupAddQuery] = useState("")
  const [groupAddResults, setGroupAddResults] = useState([])
  const [groupAddSelection, setGroupAddSelection] = useState([])
  const [groupAddRequests, setGroupAddRequests] = useState([])
  const [groupMemberMenuId, setGroupMemberMenuId] = useState(null)
  const [groupPhotoBusy, setGroupPhotoBusy] = useState(false)
  const [groupPhotoError, setGroupPhotoError] = useState("")
  const [groupPhotoCropFile, setGroupPhotoCropFile] = useState(null)
  const groupPhotoInputRef = useRef(null)
  const [groupPhotoDragOver, setGroupPhotoDragOver] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteType, setInviteType] = useState('private')
  const [inviteGroupId, setInviteGroupId] = useState('')
  const [inviteExpiry, setInviteExpiry] = useState(24)
  const [inviteUrl, setInviteUrl] = useState('')
  const [inviteItems, setInviteItems] = useState([])
  const [inviteLoading, setInviteLoading] = useState(false)
  const [inviteError, setInviteError] = useState('')
  const [deleteMenuId, setDeleteMenuId] = useState(null)
  const [deletingChatId, setDeletingChatId] = useState(null)
  const [deletingMessageId, setDeletingMessageId] = useState(null)
  const [editingMessageId, setEditingMessageId] = useState(null)
  const [editingMessageText, setEditingMessageText] = useState('')
  const [reactionPickerId, setReactionPickerId] = useState(null)
  const [reactionPickerExpanded, setReactionPickerExpanded] = useState(false)
  const [reactionDetails, setReactionDetails] = useState(null)
  const reactionTouchTapRef = useRef({ key: null, time: 0, suppressClick: false })
  const [reactionBurst, setReactionBurst] = useState(null)
  const [quickReactionOpen, setQuickReactionOpen] = useState(false)
  const quickReactionTimerRef = useRef(null)
  const quickReactionLongPressRef = useRef(false)
  const uploadAbortRef = useRef(new Map())
  const [callState, setCallState] = useState(null)
  const [incomingCall, setIncomingCall] = useState(null)
  const [remoteStreams, setRemoteStreams] = useState([])
  const [focusedCallParticipantId, setFocusedCallParticipantId] = useState(null)
  const [callWhiteboards, setCallWhiteboards] = useState({})
  useEffect(() => { if (!callState || callState.mode !== 'video') setFocusedCallParticipantId(null) }, [callState])
  const [callMuted, setCallMuted] = useState(false)
  const [cameraEnabled, setCameraEnabled] = useState(true)
  const [cameraMirrorCorrection, setCameraMirrorCorrection] = useState(false)
  const [remoteCameraStates, setRemoteCameraStates] = useState({})
  const callMutedRef = useRef(false)
  const cameraEnabledRef = useRef(true)
  const [screenSharing, setScreenSharing] = useState(false)
  const [screenSharePaused, setScreenSharePaused] = useState(false)
  const [screenShareStarting, setScreenShareStarting] = useState(false)
  const [screenAudioSharing, setScreenAudioSharing] = useState(false)
  const [shareTabAudio, setShareTabAudio] = useState(true)
  const [shareQuality, setShareQuality] = useState('balanced')
  const [callStatus, setCallStatus] = useState('ringing')
  const [callConnectionQuality, setCallConnectionQuality] = useState('checking')
  const [callClockNow, setCallClockNow] = useState(Date.now())
  const callToneRef = useRef({ context: null, timer: null })
  const callRingTimeoutRef = useRef(null)
  const savedCallLogsRef = useRef(new Set())
  const callRef = useRef({
    callId: null,
    mode: null,
    stream: null,
    screenStream: null,
    screenSenders: new Map(),
    screenAudioSenders: new Map(),
    peers: new Map(),
    participants: new Map(),
    pendingCandidates: new Map(),
    drainingCandidates: new Set(),
    remoteStreams: new Map(),
    recoveryTimers: new Map(),
    recoveryAttempts: new Map(),
    recoveryInFlight: new Set(),
  })
  const callPipWindowRef = useRef(null)
  useEffect(() => {
    callMutedRef.current = callMuted
    const pipButton = callPipWindowRef.current?.document?.querySelector('.mute')
    if (pipButton) pipButton.textContent = callMuted ? 'Unmute' : 'Mute'
  }, [callMuted])
  useEffect(() => {
    cameraEnabledRef.current = cameraEnabled
    const pipButton = callPipWindowRef.current?.document?.querySelector('.camera')
    if (pipButton) pipButton.textContent = cameraEnabled ? 'Camera off' : 'Camera on'
  }, [cameraEnabled])
  useEffect(() => {
    const pipWindow = callPipWindowRef.current
    if (!pipWindow || pipWindow.closed) return
    try {
      const appTheme = getComputedStyle(document.querySelector('.app-shell') || document.documentElement)
      const root = pipWindow.document.documentElement
      root.style.setProperty('--pip-bg', appTheme.getPropertyValue('--bg').trim() || '#111827')
      root.style.setProperty('--pip-panel', appTheme.getPropertyValue('--panel2').trim() || '#202b43')
      root.style.setProperty('--pip-control', appTheme.getPropertyValue('--panel').trim() || '#34415e')
      root.style.setProperty('--pip-text', appTheme.getPropertyValue('--text').trim() || '#ffffff')
      root.style.setProperty('--pip-accent', appTheme.getPropertyValue('--accent').trim() || '#8296ff')
    } catch {}
  }, [theme])
  const callIceServersRef = useRef([
    { urls: ["stun:stun.cloudflare.com:3478", "stun:stun.cloudflare.com:443"] },
    { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302", "stun:stun2.l.google.com:19302"] },
  ])
  useEffect(() => {
    if (!user) return
    const requestedConversation = new URLSearchParams(window.location.search).get('conversation')
    if (requestedConversation && chats.some(chat => chat.id === requestedConversation)) {
      setActiveId(requestedConversation)
      setMobileChat(true)
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [user, chats])
  useEffect(() => {
    const handleNotificationClick = (event) => {
      if (event.data?.type !== 'ONTORS_NOTIFICATION_CLICK' || !event.data.conversationId) return
      const conversationId = event.data.conversationId
      if (chats.some(chat => chat.id === conversationId)) {
        setActiveId(conversationId)
        setMobileChat(true)
      } else if (user) {
        api.conversations().then(({ conversations = [] }) => {
          const exists = conversations.some(chat => chat.id === conversationId)
          if (!exists) return
          setChats(current => {
            const known = new Set(current.map(chat => chat.id))
            const added = conversations.filter(item => item.id === conversationId && !known.has(item.id)).map(c => ({
              id: c.id, name: c.title || c.peer_name || 'Direct conversation',
              handle: c.peer_email || (c.is_group ? 'Group conversation' : 'Conversation'),
              avatar: (c.title || c.peer_name || 'DM').split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase(),
              avatarUrl: c.profile_photo_key || null, messages: [],
            }))
            return [...added, ...current]
          })
          setActiveId(conversationId)
          setMobileChat(true)
        }).catch(() => {})
      }
    }
    navigator.serviceWorker?.addEventListener('message', handleNotificationClick)
    return () => navigator.serviceWorker?.removeEventListener('message', handleNotificationClick)
  }, [chats, user])
  useEffect(() => { const timer = setInterval(() => setClockNow(Date.now()), 1000); return () => clearInterval(timer) }, [])
  useEffect(() => {
    let alive = true
    // Keep the branded splash visible long enough for the logo to be noticed,
    // even when the session check returns almost instantly.
    const minimumSplashTime = new Promise(resolve => setTimeout(resolve, 1600))
    api.me().then((data) => { if (alive) setUser(data.user) })
      .catch(() => { if (alive) setUser(null) })
      .finally(async () => {
        await minimumSplashTime
        if (alive) setAuthLoading(false)
      })
    return () => { alive = false }
  }, [])
  useEffect(() => {
    if (!user) return
    let alive = true
    setChatLoading(true)
    api.conversations().then(async ({ conversations = [] }) => {
      if (!alive) return
      const mapped = conversations.map(c => ({
        id: c.id,
        name: c.title || c.peer_name || 'Direct conversation',
        handle: c.peer_email || (c.is_group ? 'Group conversation' : 'Conversation'),
        avatar: (c.title || c.peer_name || 'DM').split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase(),
        avatarUrl: c.is_group ? messageAvatarUrl(c.group_avatar_url) : messageAvatarUrl(c.peer_avatar_url),
        color: ['coral','blue','violet','mint','amber','pink'][Math.abs(String(c.id).charCodeAt(0)) % 6],
        online: false, lastSeenAt: c.peer_last_seen_at || null, time: c.last_message_at ? new Date(c.last_message_at).toLocaleDateString() : 'New',
        unread: c.id === conversations[0]?.id ? 0 : Number(c.unread_count || 0), group: Boolean(c.is_group), role: c.my_role || 'member', peerId: c.peer_id, archived: Boolean(c.is_archived), restricted: Boolean(c.is_restricted), secretEnabled: Boolean(c.secret_enabled), blocked: Boolean(c.is_blocked), preview: conversationPreview(c.last_message), messages: [],
      }))
      setChats(mapped)
      setActiveId(mapped[0]?.id || null)
      if (mapped[0]) {
        const first = await api.messages(mapped[0].id)
        if (alive) {
          const loaded = (first.messages || []).map(m => ({
            id: m.id, from: m.sender_id === user.id ? 'me' : 'them', name: m.sender_id === user.id ? undefined : m.sender_name,
            avatarUrl: m.sender_id === user.id ? user.avatarUrl : messageAvatarUrl(m.sender_avatar_url), text: m.body, time: new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), seen: Boolean(m.seen_at), seenByAvatarUrl: messageAvatarUrl(m.seen_by_avatar_url), expiresAt: m.expires_at, deleted: Boolean(m.deleted_at), replyToId: m.reply_to_id || null, replyText: m.reply_body || null, replySender: m.reply_sender_name || null,
          }));
          setChats(current => current.map(c => c.id === mapped[0].id ? { ...c, messages: loaded } : c));
          loaded.filter(m => m.from === 'them' && !m.seen).forEach(m => api.markMessageSeen(mapped[0].id, m.id).then(({ expiresAt }) => {
            setChats(current => current.map(c => c.id === mapped[0].id ? { ...c, messages: c.messages.map(item => item.id === m.id ? { ...item, seen: true, expiresAt: expiresAt || item.expiresAt } : item) } : c));
          }).catch(() => {}));
        }
      }
    }).catch(error => { if (alive) setChatError(error.message) })
      .finally(() => { if (alive) setChatLoading(false) })
    return () => { alive = false }
  }, [user])
  useEffect(() => {
    if (!user?.id) return
    let stopped = false
    let socket = null
    let reconnectTimer = null
    let heartbeatTimer = null
    let attempts = 0
    const connectPresence = () => {
      if (stopped) return
      clearTimeout(reconnectTimer)
      socket = new WebSocket(api.presenceLiveUrl())
      socket.onopen = () => {
        attempts = 0
        clearInterval(heartbeatTimer)
        heartbeatTimer = window.setInterval(() => {
          if (socket?.readyState === WebSocket.OPEN) socket.send('ping')
        }, 25000)
      }
      socket.onmessage = event => {
        if (event.data === 'pong') return
        try {
          const payload = JSON.parse(event.data)
          if (payload.type === 'presence-snapshot') {
            const onlineIds = new Set(payload.users || [])
            setChats(previous => previous.map(chat => !chat.group && chat.peerId ? { ...chat, online: onlineIds.has(chat.peerId), lastSeenAt: onlineIds.has(chat.peerId) ? null : chat.lastSeenAt } : chat))
          } else if (payload.type === 'presence' && payload.userId) {
            setChats(previous => previous.map(chat => !chat.group && chat.peerId === payload.userId ? { ...chat, online: Boolean(payload.online), lastSeenAt: payload.online ? null : (payload.lastSeenAt || new Date().toISOString()) } : chat))
          }
        } catch { /* Ignore malformed global presence events. */ }
      }
      socket.onclose = () => {
        clearInterval(heartbeatTimer)
        if (stopped) return
        reconnectTimer = window.setTimeout(connectPresence, Math.min(2000 * (2 ** attempts++), 15000))
      }
      socket.onerror = () => { if (socket?.readyState < WebSocket.CLOSING) socket.close() }
    }
    connectPresence()
    return () => {
      stopped = true
      clearTimeout(reconnectTimer)
      clearInterval(heartbeatTimer)
      try { socket?.close() } catch {}
    }
  }, [user?.id])

  useEffect(() => {
    if (!newChatOpen || newChatQuery.trim().length < 2) { setNewChatResults([]); return }
    let alive = true
    setNewChatLoading(true)
    const timer = setTimeout(() => api.searchUsers(newChatQuery.trim())
      .then(({ users = [] }) => { if (alive) setNewChatResults(users) })
      .catch(error => { if (alive) setChatError(error.message) })
      .finally(() => { if (alive) setNewChatLoading(false) }), 250)
    return () => { alive = false; clearTimeout(timer) }
  }, [newChatOpen, newChatQuery])
  const active = chats.find(c => c.id === activeId) || chats[0]
  const lastActiveMessageId = active?.messages?.[active.messages.length - 1]?.id
  const lastOutgoingMessageId = [...(active?.messages || [])].reverse().find(item => item.from === 'me')?.id
  const chatScrollStateRef = useRef({ activeId: null, messageCount: 0 })
  useEffect(() => {
    const messageCount = active?.messages?.length || 0
    if (!activeId || chatLoading) return

    const previous = chatScrollStateRef.current
    const conversationChanged = previous.activeId !== activeId
    const messagesChanged = messageCount !== previous.messageCount
    const viewOpened = mobileChat
    chatScrollStateRef.current = { activeId, messageCount }

    // Always position the viewport at the newest message when a conversation
    // is opened or its history finishes loading, on both mobile and desktop.
    if (!conversationChanged && !messagesChanged && !viewOpened) return

    let secondFrame = 0
    let resizeObserver
    const timers = []
    let attempts = 0
    const scrollToLatest = () => {
      const viewport = chatScrollRef.current
      if (!viewport) return
      viewport.scrollTop = viewport.scrollHeight
      const stack = viewport.querySelector('.message-stack')
      const lastMessage = stack?.lastElementChild
      if (lastMessage) {
        const viewportRect = viewport.getBoundingClientRect()
        const messageRect = lastMessage.getBoundingClientRect()
        if (messageRect.bottom > viewportRect.bottom + 1) {
          viewport.scrollTop += messageRect.bottom - viewportRect.bottom
        }
      }
    }

    const firstFrame = requestAnimationFrame(() => {
      scrollToLatest()
      secondFrame = requestAnimationFrame(scrollToLatest)
    })

    ;[0, 80, 180, 350, 650, 1000, 1500].forEach(delay => {
      timers.push(window.setTimeout(scrollToLatest, delay))
    })

    const viewport = chatScrollRef.current
    const stack = viewport?.querySelector('.message-stack')
    if (viewport && stack && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        scrollToLatest()
        attempts += 1
        if (attempts >= 12) resizeObserver?.disconnect()
      })
      resizeObserver.observe(stack)
      timers.push(window.setTimeout(() => resizeObserver?.disconnect(), 2200))
    }

    return () => {
      cancelAnimationFrame(firstFrame)
      cancelAnimationFrame(secondFrame)
      timers.forEach(timer => window.clearTimeout(timer))
      resizeObserver?.disconnect()
    }
  }, [activeId, active?.messages?.length, lastActiveMessageId, chatLoading, mobileChat])
  useEffect(() => {
    if (!remoteTypers.length) return
    const frame = requestAnimationFrame(() => {
      const viewport = chatScrollRef.current
      if (viewport) viewport.scrollTo({ top: viewport.scrollHeight, behavior: 'smooth' })
    })
    return () => cancelAnimationFrame(frame)
  }, [remoteTypers.length, activeId])
  const filtered = useMemo(() => chats.filter(c => (tab === 'archive' ? c.archived : !c.archived) && (tab === 'restricted' ? c.restricted : !c.restricted) && (tab === 'groups' ? c.group : true) && (c.name.toLowerCase().includes(query.toLowerCase()) || c.preview.toLowerCase().includes(query.toLowerCase()))), [chats, query, tab])
  const setActive = async (id) => {
    setActiveId(id)
    setMobileChat(true)
    setChatError('')
    setChats(prev => prev.map(c => c.id === id ? { ...c, unread: 0 } : c))
    const selected = chats.find(c => c.id === id)
    if (selected?.messages?.length) return
    try {
      const { messages = [] } = await api.messages(id)
      const loaded = messages.map(m => ({
        id: m.id, from: m.sender_id === user.id ? 'me' : 'them',
        name: m.sender_id === user.id ? undefined : m.sender_name, avatarUrl: m.sender_id === user.id ? user.avatarUrl : messageAvatarUrl(m.sender_avatar_url), text: m.body,
        time: new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), seen: Boolean(m.seen_at), expiresAt: m.expires_at, deleted: Boolean(m.deleted_at), replyToId: m.reply_to_id || null, replyText: m.reply_body || null, replySender: m.reply_sender_name || null,
      }))
      setChats(prev => prev.map(c => c.id === id ? { ...c, messages: loaded } : c))
      loaded.filter(m => m.from === 'them' && !m.seen).forEach(m => api.markMessageSeen(id, m.id).then(({ expiresAt }) => {
        setChats(prev => prev.map(c => c.id === id ? { ...c, messages: c.messages.map(item => item.id === m.id ? { ...item, seen: true, expiresAt: expiresAt || item.expiresAt } : item) } : c))
      }).catch(() => {}))
    } catch (error) { setChatError(error.message) }
  }

  const startWhiteboard=()=>{const c=callRef.current;if(!c.callId||c.mode!=='video'||!user?.id)return;setCallWhiteboards(p=>({...p,[user.id]:{ownerId:user.id,ownerName:user.displayName||'Participant',elements:[]}}));sendCallEvent({type:'call-whiteboard',callId:c.callId,action:'open',elements:[]})}
  const updateWhiteboard=elements=>{const c=callRef.current;if(!c.callId||!user?.id)return;const safe=(elements||[]).slice(-100);setCallWhiteboards(p=>({...p,[user.id]:{...(p[user.id]||{}),ownerId:user.id,ownerName:user.displayName||'Participant',elements:safe}}));sendCallEvent({type:'call-whiteboard',callId:c.callId,action:'update',elements:safe})}
  const stopWhiteboard=()=>{const c=callRef.current;if(!c.callId||!user?.id)return;setCallWhiteboards(p=>{const n={...p};delete n[user.id];return n});sendCallEvent({type:'call-whiteboard',callId:c.callId,action:'close'})}
  const sendCallEvent = (payload) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify(payload))
  }
  const saveCallSummary = async (current, status) => {
    if (!current?.callId || current.direction !== 'outgoing' || savedCallLogsRef.current.has(current.callId)) return
    savedCallLogsRef.current.add(current.callId)
    const duration = current.startedAt ? Math.max(0, Math.floor((Date.now() - current.startedAt) / 1000)) : 0
    const details = { mode: current.mode, status, duration }
    const body = 'ONTORS_CALL:' + JSON.stringify(details)
    try {
      const result = await api.sendMessage(current.conversationId || active?.id, body)
      const message = result.message
      if (message) setChats(previous => previous.map(chat => {
        if (chat.id !== (current.conversationId || active?.id)) return chat
        // The same persisted message can arrive over WebSocket before the send API resolves.
        // Merge by database message ID so it is rendered exactly once.
        const exists = chat.messages.some(item => String(item.id) === String(message.id))
        if (exists) return { ...chat, preview: conversationPreview(body) }
        return { ...chat, preview: conversationPreview(body), messages: [...chat.messages, {
          id: message.id, from: 'me', text: body,
          time: new Date(message.created_at || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }] }
      }))
    } catch (error) {
      savedCallLogsRef.current.delete(current.callId)
      setChatError('Could not save call history: ' + error.message)
    }
  }
  const clearCallRingTimeout = () => {
    if (callRingTimeoutRef.current) clearTimeout(callRingTimeoutRef.current)
    callRingTimeoutRef.current = null
  }
  const stopCallTone = () => {
    const tone = callToneRef.current
    if (tone.timer) clearInterval(tone.timer)
    tone.timer = null
    if (tone.context) {
      tone.context.close().catch(() => {})
      tone.context = null
    }
  }
  const startCallTone = (incoming = false) => {
    stopCallTone()
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext
      if (!AudioContextClass) return
      const context = new AudioContextClass()
      callToneRef.current.context = context

      // Original ONTORS call signature: bright, playful pluck notes with a soft bell shimmer.
      const playPulse = () => {
        if (context.state === 'closed') return
        const now = context.currentTime
        const notes = incoming
          ? [
              { at: 0.00, hz: 659.25, length: 0.24 },
              { at: 0.19, hz: 783.99, length: 0.24 },
              { at: 0.38, hz: 987.77, length: 0.34 },
              { at: 0.83, hz: 783.99, length: 0.22 },
              { at: 1.02, hz: 880.00, length: 0.22 },
              { at: 1.21, hz: 1046.50, length: 0.38 },
            ]
          : [
              { at: 0.00, hz: 523.25, length: 0.26 },
              { at: 0.22, hz: 659.25, length: 0.26 },
              { at: 0.44, hz: 783.99, length: 0.38 },
              { at: 0.92, hz: 659.25, length: 0.26 },
              { at: 1.14, hz: 783.99, length: 0.26 },
            ]

        notes.forEach(({ at, hz, length }) => {
          const start = now + at
          const end = start + length
          const voice = context.createGain()
          const body = context.createOscillator()
          const shimmer = context.createOscillator()
          const filter = context.createBiquadFilter()

          body.type = 'triangle'
          body.frequency.setValueAtTime(hz, start)
          shimmer.type = 'sine'
          shimmer.frequency.setValueAtTime(hz * 2.01, start)
          filter.type = 'lowpass'
          filter.frequency.setValueAtTime(2600, start)
          filter.Q.value = 0.65

          voice.gain.setValueAtTime(0.0001, start)
          voice.gain.exponentialRampToValueAtTime(0.052, start + 0.012)
          voice.gain.exponentialRampToValueAtTime(0.018, start + 0.075)
          voice.gain.exponentialRampToValueAtTime(0.0001, end)

          body.connect(filter)
          shimmer.connect(filter)
          filter.connect(voice)
          voice.connect(context.destination)
          body.start(start)
          shimmer.start(start)
          body.stop(end + 0.02)
          shimmer.stop(end + 0.02)
        })
      }

      context.resume().catch(() => {})
      playPulse()
      callToneRef.current.timer = window.setInterval(playPulse, incoming ? 3100 : 3500)
    } catch { /* Audio feedback is optional; calling must still work. */ }
  }
  useEffect(() => {
    if (incomingCall && !callState) startCallTone(true)
    else if (callState && callStatus === 'ringing' && callRef.current.direction === 'outgoing') startCallTone(false)
    else stopCallTone()
    return () => stopCallTone()
  }, [incomingCall?.callId, callState?.callId, callStatus])
  useEffect(() => {
    if (!callState) return
    const timer = window.setInterval(() => setCallClockNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [callState?.callId])
  const formatCallDuration = startedAt => {
    if (!startedAt) return 'Connecting…'
    const seconds = Math.max(0, Math.floor((callClockNow - startedAt) / 1000))
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  }
  useEffect(() => {
    const pipWindow = callPipWindowRef.current
    if (!pipWindow || pipWindow.closed || !callState) return
    const statusNode = pipWindow.document.querySelector('.status')
    if (statusNode) {
      const statusLabel = callStatus === 'connected' ? 'Connected' : callStatus === 'ringing' ? 'Ringing…' : callStatus === 'connecting' || callStatus === 'answered' ? 'Connecting…' : callStatus === 'failed' ? 'Connection issue' : 'Call in progress'
      const participantCount = remoteStreams.length + 1
      const groupLabel = active?.group ? ` · ${participantCount} participants` : ''
      statusNode.textContent = `${statusLabel}${groupLabel}${callState.startedAt ? ` · ${formatCallDuration(callState.startedAt)}` : ''}`
    }
    const liveRemote = remoteStreams.find(item => item.stream?.getVideoTracks().some(track => track.readyState === 'live'))
    const liveScreen = screenSharing && callRef.current.screenStream?.getVideoTracks().some(track => track.readyState === 'live')
      ? callRef.current.screenStream
      : null
    const pipVideo = pipWindow.document.querySelector('.stage video')
    const avatar = pipWindow.document.querySelector('.stage .avatar')
    const initials = pipWindow.document.querySelector('.stage .initials')
    const nameNode = pipWindow.document.querySelector('.name')
    if (liveScreen || liveRemote) {
      const previewStream = liveScreen || liveRemote.stream
      if (nameNode) nameNode.textContent = liveScreen ? 'Your screen' : (active?.group ? (active.name || 'Group call') : (liveRemote.name || 'ONTORS Messenger call'))
      if (pipVideo && pipVideo.srcObject !== previewStream) pipVideo.srcObject = previewStream
      if (pipVideo) {
        pipVideo.hidden = false
        pipVideo.style.objectFit = liveScreen ? 'contain' : 'cover'
      }
      if (avatar) avatar.hidden = true
      if (initials) initials.hidden = true
      if (statusNode && liveScreen) { const shareMode = screenAudioSharing ? 'Tab audio shared' : 'Video only'; statusNode.textContent = `${screenSharePaused ? 'Screen sharing paused' : 'Sharing screen'} · ${shareMode}${active?.group ? ` · ${participantCount} participants` : ''}${callState.startedAt ? ` · ${formatCallDuration(callState.startedAt)}` : ''}` }
    } else {
      if (pipVideo) {
        pipVideo.srcObject = null
        pipVideo.hidden = true
        pipVideo.style.objectFit = 'cover'
      }
      if (nameNode) nameNode.textContent = active?.group ? (active.name || 'Group call') : (liveRemote?.name || callState.target?.name || callState.participants?.find(item => item.userId !== user.id)?.name || 'ONTORS Messenger call')
      if (avatar) avatar.hidden = !avatar.src
      if (initials) initials.hidden = Boolean(avatar?.src)
    }
  }, [active, callClockNow, callState, callStatus, remoteStreams, screenAudioSharing, screenSharePaused, screenSharing])
  const closeCall = (notify = true) => {
    const current = callRef.current
    if (callPipWindowRef.current && !callPipWindowRef.current.closed) callPipWindowRef.current.close()
    callPipWindowRef.current = null
    stopCallTone()
    clearCallRingTimeout()
    if (notify && current.callId) {
      // A direct call must end for both participants. Group calls only remove
      // the participant who leaves, so preserve their existing leave behavior.
      sendCallEvent(current.isGroupCall ? { type: 'call-leave', callId: current.callId, isGroupCall: true } : { type: 'call-end', callId: current.callId })
      if (current.direction === 'outgoing') void saveCallSummary(current, current.startedAt ? 'completed' : 'cancelled')
    }
    current.peers.forEach(pc => { try { pc.close() } catch {} })
    current.peers.clear()
    current.pendingCandidates.clear()
    current.drainingCandidates.clear()
    current.remoteStreams.clear()
    current.recoveryTimers.forEach(timer => clearTimeout(timer))
    current.recoveryTimers.clear()
    if (current.screenStream) current.screenStream.getTracks().forEach(track => { track.onended = null; track.stop() })
    current.videoProcessor?.cleanup?.()
    if (current.stream) current.stream.getTracks().forEach(track => track.stop())
    current.rawStream?.getVideoTracks().forEach(track => track.stop())
    setCameraMirrorCorrection(false)
    callRef.current = {
      callId: null,
      mode: null,
      stream: null,
      screenStream: null,
      screenSenders: new Map(),
      screenAudioSenders: new Map(),
      peers: new Map(),
      participants: new Map(),
      pendingCandidates: new Map(),
      drainingCandidates: new Set(),
      remoteStreams: new Map(),
      recoveryTimers: new Map(),
    recoveryAttempts: new Map(),
    recoveryInFlight: new Set(),
    }
    setCallState(null); setIncomingCall(null); setRemoteStreams([]); setCallWhiteboards({}); setRemoteCameraStates({})
    setScreenShareIntroOpen(false)
    setScreenSharePaused(false); setCallMuted(false); setCameraEnabled(true); setScreenSharing(false); setScreenShareStarting(false); setScreenAudioSharing(false); setCallStatus('ringing'); setCallConnectionQuality('checking')
  }
  const queueCallCandidate = (peerId, candidate) => {
    const candidates = callRef.current.pendingCandidates.get(peerId) || []
    candidates.push(candidate)
    callRef.current.pendingCandidates.set(peerId, candidates)
  }
  const drainCallCandidates = async (peerId, pc) => {
    const current = callRef.current
    if (current.drainingCandidates.has(peerId)) return
    current.drainingCandidates.add(peerId)
    try {
      while (current.pendingCandidates.has(peerId)) {
        const candidates = current.pendingCandidates.get(peerId) || []
        if (!candidates.length) {
          current.pendingCandidates.delete(peerId)
          break
        }
        const candidate = candidates.shift()
        await pc.addIceCandidate(candidate)
        if (!candidates.length) current.pendingCandidates.delete(peerId)
      }
    } finally {
      current.drainingCandidates.delete(peerId)
    }
  }
  const scheduleCallPeerRecovery = (peerId, pc, delay = 4000) => {
    const current = callRef.current
    if (!current.callId || current.peers.get(peerId) !== pc || pc.connectionState === 'closed') return
    clearTimeout(current.recoveryTimers.get(peerId))
    const timer = setTimeout(() => {
      current.recoveryTimers.delete(peerId)
      if (current.peers.get(peerId) === pc && ['disconnected', 'failed'].includes(pc.connectionState)) {
        void restartCallPeer(peerId, pc)
      }
    }, delay)
    current.recoveryTimers.set(peerId, timer)
  }
  const restartCallPeer = async (peerId, pc) => {
    const current = callRef.current
    if (!current.callId || current.peers.get(peerId) !== pc || pc.signalingState === 'closed') return
    if (user.id.localeCompare(peerId) >= 0 || current.recoveryInFlight.has(peerId)) return
    const attempts = current.recoveryAttempts.get(peerId) || 0
    if (attempts >= 3) {
      setCallStatus('failed')
      setChatError('Connection is still unavailable. Check both networks and try again.')
      return
    }
    if (pc.signalingState !== 'stable') {
      scheduleCallPeerRecovery(peerId, pc, 2500)
      return
    }
    current.recoveryInFlight.add(peerId)
    current.recoveryAttempts.set(peerId, attempts + 1)
    setCallStatus('connecting')
    try {
      const freshIce = await api.callIceServers().catch(() => null)
      if (current.peers.get(peerId) !== pc || !current.callId) return
      if (Array.isArray(freshIce?.iceServers) && freshIce.iceServers.length) {
        pc.setConfiguration({ ...pc.getConfiguration(), iceServers: freshIce.iceServers })
      }
      if (typeof pc.restartIce === 'function') pc.restartIce()
      const offer = await pc.createOffer({ iceRestart: true })
      await pc.setLocalDescription(offer)
      sendCallEvent({ type: 'call-signal', callId: current.callId, toUserId: peerId, signal: { description: pc.localDescription } })
      scheduleCallPeerRecovery(peerId, pc, 9000)
    } catch (error) {
      if (current.peers.get(peerId) === pc) {
        setChatError('Call recovery attempt ' + (attempts + 1) + ' failed: ' + error.message)
        scheduleCallPeerRecovery(peerId, pc, 2500 * (attempts + 1))
      }
    } finally {
      current.recoveryInFlight.delete(peerId)
    }
  }
  const createCallPeer = async (peerId, initiator) => {
    const current = callRef.current
    if (!current.stream || current.peers.has(peerId)) return
    const pc = new RTCPeerConnection({ iceServers: current.iceServers || callIceServersRef.current, iceCandidatePoolSize: 10 })
    current.peers.set(peerId, pc)
    current.stream.getTracks().forEach(track => pc.addTrack(track, current.stream))
    const activeScreenTrack = current.screenStream?.getVideoTracks()[0]
    if (activeScreenTrack) {
      const videoSender = pc.getSenders().find(sender => sender.track?.kind === 'video')
      const sender = videoSender || pc.addTrack(activeScreenTrack, current.screenStream)
      if (videoSender) await sender.replaceTrack(activeScreenTrack)
      if (callRef.current !== current || current.peers.get(peerId) !== pc || pc.signalingState === 'closed') {
        try { pc.close() } catch {}
        if (current.peers.get(peerId) === pc) current.peers.delete(peerId)
        return
      }
      current.screenSenders.set(peerId, sender)
    }
    const activeScreenAudioTrack = current.screenStream?.getAudioTracks().find(track => track.readyState === 'live')
    if (activeScreenAudioTrack) {
      current.screenAudioSenders = current.screenAudioSenders || new Map()
      current.screenAudioSenders.set(peerId, pc.addTrack(activeScreenAudioTrack, current.screenStream))
    }
    pc.onicecandidate = event => { if (event.candidate) sendCallEvent({ type: 'call-signal', callId: current.callId, toUserId: peerId, signal: { candidate: event.candidate } }) }
    pc.ontrack = event => {
      // Build one stable remote MediaStream per peer. Some browsers deliver
      // audio/video as separate track events and may omit event.streams[0];
      // relying on that array can leave the remote video tile permanently blank.
      let stream = current.remoteStreams.get(peerId)
      if (!stream) {
        stream = new MediaStream()
        current.remoteStreams.set(peerId, stream)
      }
      if (!stream.getTracks().some(track => track.id === event.track.id)) {
        stream.addTrack(event.track)
      }
      const publishRemoteStream = () => {
        if (callRef.current !== current || current.peers.get(peerId) !== pc) return
        const participant = current.participants.get(peerId)
        setRemoteStreams(prev => prev.some(item => item.userId === peerId)
          ? prev.map(item => item.userId === peerId ? {
            ...item,
            stream,
            name: participant?.name || item.name,
            avatarUrl: participant?.avatarUrl || item.avatarUrl,
          } : item)
          : [...prev, {
            userId: peerId,
            name: participant?.name || 'Participant',
            avatarUrl: participant?.avatarUrl || null,
            stream,
          }])
      }
      event.track.onunmute = publishRemoteStream
      event.track.onmute = publishRemoteStream
      event.track.onended = publishRemoteStream
      publishRemoteStream()
    }
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'closed') {
        pc.close()
        // Ignore late events from a replaced peer; never remove its successor.
        if (current.peers.get(peerId) !== pc) return
        current.peers.delete(peerId)
        current.remoteStreams.delete(peerId)
        current.screenSenders?.delete(peerId)
        current.screenAudioSenders?.delete(peerId)
        clearTimeout(current.recoveryTimers.get(peerId))
        current.recoveryTimers.delete(peerId)
        current.recoveryAttempts?.delete(peerId)
        current.recoveryInFlight?.delete(peerId)
        setRemoteStreams(prev => prev.filter(item => item.userId !== peerId))
        return
      }
      if (pc.connectionState === 'connected') {
        current.recoveryAttempts.delete(peerId)
        current.recoveryInFlight.delete(peerId)
        setCallStatus('connected')
        setCallConnectionQuality('good')
        if (!current.startedAt) current.startedAt = Date.now()
        setCallState(prev => prev?.callId === current.callId && !prev.startedAt ? { ...prev, startedAt: current.startedAt } : prev)
      } else if (pc.connectionState === 'connecting') {
        setCallStatus(current.answered ? 'answered' : 'connecting')
        setCallConnectionQuality('checking')
      } else if (pc.connectionState === 'failed') {
        setCallStatus('failed')
        setCallConnectionQuality('poor')
      }
      if (pc.connectionState === 'failed') {
        restartCallPeer(peerId, pc)
        return
      }
      if (pc.connectionState === 'disconnected') {
        setCallConnectionQuality('recovering')
        scheduleCallPeerRecovery(peerId, pc, 4000)
      } else if (pc.connectionState === 'connected') {
        clearTimeout(current.recoveryTimers.get(peerId))
        current.recoveryTimers.delete(peerId)
      }
    }
    if (initiator) {
      if (callRef.current !== current || current.peers.get(peerId) !== pc || pc.signalingState === 'closed') return
      const offer = await pc.createOffer()
      if (callRef.current !== current || current.peers.get(peerId) !== pc || pc.signalingState === 'closed') return
      await pc.setLocalDescription(offer)
      if (callRef.current !== current || current.peers.get(peerId) !== pc || pc.signalingState === 'closed') return
      sendCallEvent({ type: 'call-signal', callId: current.callId, toUserId: peerId, signal: { description: pc.localDescription } })
    }
  }
  const handleCallEvent = async payload => {
    if (!payload?.type?.startsWith('call-') || payload.fromUserId === user?.id) return
    if(payload.type==='call-whiteboard'){if(callRef.current.callId!==payload.callId||!payload.ownerId)return;setCallWhiteboards(p=>{if(payload.action==='close'){const n={...p};delete n[payload.ownerId];return n}return{...p,[payload.ownerId]:{ownerId:payload.ownerId,ownerName:payload.ownerName||'Participant',elements:Array.isArray(payload.elements)?payload.elements.slice(-100):(p[payload.ownerId]?.elements||[])}}});return}
    if (payload.type === 'call-crossed') {
      // The peer's earlier invite won the race. Stop our outgoing attempt and
      // show the original call as incoming so only one call session survives.
      if (callRef.current.callId && callRef.current.direction === 'outgoing') closeCall(false)
      stopCallTone()
      clearCallRingTimeout()
      const winningInvite = { callId: payload.callId, mode: payload.mode === 'video' ? 'video' : 'audio', callerId: payload.fromUserId, callerName: payload.displayName || 'Participant', avatarUrl: payload.avatarUrl || null }
      setIncomingCall(winningInvite)
      startCallTone(true)
      return
    }
    if (payload.type === 'call-invite') {
      if (callRef.current.callId || incomingCall) return
      setIncomingCall({ callId: payload.callId, mode: payload.mode, callerId: payload.fromUserId, callerName: payload.displayName || 'Group member', avatarUrl: payload.avatarUrl || null })
      startCallTone(true)
      return
    }
    if (payload.type === 'call-end') {
      if (callRef.current.callId === payload.callId) closeCall(false)
      if (incomingCall?.callId === payload.callId) { stopCallTone(); setIncomingCall(null) }
      return
    }
    if (payload.type === 'call-reject') {
      if (callRef.current.callId === payload.callId) {
        void saveCallSummary(callRef.current, 'declined')
        closeCall(false)
      }
      stopCallTone()
      clearCallRingTimeout()
      setChatError(payload.reason || 'The call was declined or could not be joined.')
      return
    }
    if (payload.type === 'call-camera-state' && callRef.current.callId === payload.callId) {
      setRemoteCameraStates(prev => ({ ...prev, [payload.fromUserId]: payload.enabled !== false }))
      return
    }
    if (payload.type === 'call-join') {
      if (callRef.current.callId !== payload.callId) return
      clearCallRingTimeout()
      setCallStatus('answered')
      const peerId = payload.fromUserId
      callRef.current.answered = true
      callRef.current.participants.set(peerId, { id: peerId, name: payload.displayName || 'Participant', avatarUrl: payload.avatarUrl || null })
      sendCallEvent({ type: 'call-peer', callId: payload.callId, toUserId: peerId, displayName: user.displayName, avatarUrl: user.avatarUrl || null })
      if (user.id.localeCompare(peerId) < 0) await createCallPeer(peerId, true)
      setCallState(prev => prev ? { ...prev, participants: [...callRef.current.participants.values()] } : prev)
      return
    }
    if (payload.type === 'call-peer' && payload.toUserId === user?.id) {
      if (callRef.current.callId !== payload.callId) return
      callRef.current.participants.set(payload.fromUserId, { id: payload.fromUserId, name: payload.displayName || 'Participant', avatarUrl: payload.avatarUrl || null })
      setCallState(prev => prev ? { ...prev, participants: [...callRef.current.participants.values()] } : prev)
      if (user.id.localeCompare(payload.fromUserId) < 0) await createCallPeer(payload.fromUserId, true)
      return
    }
    if (payload.type === 'call-signal' && payload.toUserId === user?.id) {
      if (callRef.current.callId !== payload.callId) return
      let pc = callRef.current.peers.get(payload.fromUserId)
      if (!pc) await createCallPeer(payload.fromUserId, false)
      pc = callRef.current.peers.get(payload.fromUserId)
      if (!pc) return
      try {
        if (payload.signal?.description) {
          if (payload.signal.description.type === 'offer' && pc.signalingState === 'have-local-offer') await pc.setLocalDescription({ type: 'rollback' })
          await pc.setRemoteDescription(payload.signal.description)
          await drainCallCandidates(payload.fromUserId, pc)
          if (payload.signal.description.type === 'offer') {
            const answer = await pc.createAnswer()
            await pc.setLocalDescription(answer)
            sendCallEvent({ type: 'call-signal', callId: payload.callId, toUserId: payload.fromUserId, signal: { description: pc.localDescription } })
          }
        } else if (payload.signal?.candidate) {
          queueCallCandidate(payload.fromUserId, payload.signal.candidate)
          if (pc.remoteDescription) await drainCallCandidates(payload.fromUserId, pc)
        }
      } catch (error) { setChatError('Call connection error: ' + error.message) }
    }
    if (payload.type === 'call-leave' && callRef.current.callId === payload.callId) {
      callRef.current.peers.get(payload.fromUserId)?.close()
      callRef.current.peers.delete(payload.fromUserId)
      callRef.current.participants.delete(payload.fromUserId)
      callRef.current.pendingCandidates.delete(payload.fromUserId)
      callRef.current.drainingCandidates.delete(payload.fromUserId)
      callRef.current.remoteStreams.delete(payload.fromUserId)
      clearTimeout(callRef.current.recoveryTimers.get(payload.fromUserId))
      callRef.current.recoveryTimers.delete(payload.fromUserId)
      setRemoteStreams(prev => prev.filter(item => item.userId !== payload.fromUserId))
      setCallState(prev => prev ? { ...prev, participants: [...callRef.current.participants.values()] } : prev)
      sendCallEvent({
        type: 'call-join',
        callId: payload.callId,
        mode: callRef.current.mode,
        isGroupCall: Boolean(callRef.current.isGroupCall),
        displayName: user.displayName,
        avatarUrl: user.avatarUrl || null,
      })
    }
  }
  const renegotiateCallPeer = async (peerId, pc) => {
    if (!pc || pc.signalingState === 'closed') return
    if (pc.signalingState !== 'stable') {
      if (!pc.__screenShareNegotiationPending) {
        pc.__screenShareNegotiationPending = true
        const retry = () => {
          if (pc.signalingState === 'closed') {
            pc.removeEventListener('signalingstatechange', retry)
            pc.__screenShareNegotiationPending = false
          } else if (pc.signalingState === 'stable') {
            pc.removeEventListener('signalingstatechange', retry)
            pc.__screenShareNegotiationPending = false
            void renegotiateCallPeer(peerId, pc)
          }
        }
        pc.addEventListener('signalingstatechange', retry)
      }
      return
    }
    try {
      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)
      sendCallEvent({ type: 'call-signal', callId: callRef.current.callId, toUserId: peerId, signal: { description: pc.localDescription } })
    } catch (error) { setChatError('Unable to update screen sharing: ' + error.message) }
  }
  const startScreenShare = async () => {
    const current = callRef.current
    if (!current.callId) return
    if (current.screenStream || screenSharing || screenShareStarting) return
    if (!window.isSecureContext) {
      setChatError('Screen sharing requires a secure HTTPS connection.')
      return
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setChatError('This browser/device does not support screen sharing. Try an updated desktop Chrome or Edge browser.')
      return
    }
    setScreenShareStarting(true)
    let share = null
    try {
      const shareProfiles = { low: { width: 960, height: 540, fps: 15 }, balanced: { width: 1920, height: 1080, fps: 24 }, high: { width: 2560, height: 1440, fps: 30 } }
      const selectedProfile = shareProfiles[shareQuality] || shareProfiles.balanced
      share = await navigator.mediaDevices.getDisplayMedia({
        video: { width: { ideal: selectedProfile.width, max: selectedProfile.width }, height: { ideal: selectedProfile.height, max: selectedProfile.height }, frameRate: { ideal: selectedProfile.fps, max: selectedProfile.fps } },
        audio: shareTabAudio,
      })
      if (callRef.current !== current || !current.callId) {
        share.getTracks().forEach(item => item.stop())
        return
      }
      const track = share.getVideoTracks()[0]
      if (!track) {
        share.getTracks().forEach(item => item.stop())
        setChatError('The selected screen or window did not provide a video track.')
        return
      }
      current.screenStream = share
      const displayAudioTrack = share.getAudioTracks().find(item => item.readyState === 'live') || null
      setScreenAudioSharing(Boolean(displayAudioTrack))
      current.screenAudioSenders = current.screenAudioSenders || new Map()
      track.onended = () => { void stopScreenShare() }
      for (const [peerId, pc] of current.peers) {
        if (pc.connectionState === 'closed') continue
        let sender = pc.getSenders().find(item => item.track?.kind === 'video')
        if (sender) await sender.replaceTrack(track)
        else sender = pc.addTrack(track, share)
        current.screenSenders.set(peerId, sender)
        if (displayAudioTrack) {
          const audioSender = pc.addTrack(displayAudioTrack, share)
          current.screenAudioSenders.set(peerId, audioSender)
        }
        await renegotiateCallPeer(peerId, pc)
        // The user may leave the call while peer negotiation is still pending.
        if (callRef.current !== current || !current.callId || current.screenStream !== share) {
          share.getTracks().forEach(item => { item.onended = null; item.stop() })
          return
        }
      }
      if (callRef.current !== current || !current.callId || current.screenStream !== share) {
        share.getTracks().forEach(item => { item.onended = null; item.stop() })
        return
      }
      setScreenSharePaused(false)
      setScreenSharing(true)
    } catch (error) {
      // Roll back any peers already switched to the display track.
      if (current.screenStream) await stopScreenShare()
      else if (share) share.getTracks().forEach(item => item.stop())
      if (error.name === 'NotAllowedError') setChatError('Screen sharing permission was denied or cancelled.')
      else if (error.name === 'AbortError') setChatError('Screen sharing was cancelled.')
      else setChatError('Screen sharing failed: ' + (error.message || 'Unknown error'))
    } finally {
      setScreenShareStarting(false)
    }
  }
  const toggleScreenSharePause = () => {
    const current = callRef.current
    const track = current.screenStream?.getVideoTracks().find(item => item.readyState === 'live')
    if (!track || !screenSharing) return
    const nextPaused = !screenSharePaused
    track.enabled = !nextPaused
    setScreenSharePaused(nextPaused)
  }
  const stopScreenShare = async () => {
    const current = callRef.current
    if (!current.screenStream || current.screenShareStopping) return
    current.screenShareStopping = true
    const share = current.screenStream
    const cameraTrack = current.stream?.getVideoTracks().find(track => track.readyState === 'live') || null
    try {
      for (const [peerId, audioSender] of current.screenAudioSenders || []) {
        const pc = current.peers.get(peerId)
        if (!pc || !audioSender || pc.signalingState === 'closed') continue
        try {
          pc.removeTrack(audioSender)
          await renegotiateCallPeer(peerId, pc)
        } catch (error) { setChatError('Unable to stop shared tab audio cleanly: ' + error.message) }
      }
      current.screenAudioSenders?.clear()
      for (const [peerId, sender] of current.screenSenders || []) {
        const pc = current.peers.get(peerId)
        if (!pc || !sender || pc.signalingState === 'closed') continue
        try {
          if (cameraTrack) await sender.replaceTrack(cameraTrack)
          else await sender.replaceTrack(null)
          await renegotiateCallPeer(peerId, pc)
        } catch (error) { setChatError('Unable to stop screen sharing cleanly: ' + error.message) }
      }
    } finally {
      share.getTracks().forEach(track => { track.onended = null; track.stop() })
      if (current.screenStream === share) current.screenStream = null
      current.screenSenders?.clear()
      current.screenAudioSenders?.clear()
      current.screenShareStopping = false
      if (callRef.current === current) {
        setScreenAudioSharing(false)
        setScreenSharePaused(false)
        setScreenSharing(false)
      }
    }
  }
  const openCallPictureInPicture = async () => {
    const remote = remoteStreams.find(item => item.stream?.getTracks().some(track => track.readyState === 'live'))
    const target = callState?.target || callState?.participants?.find(item => item.userId !== user.id) || {}
    const displayName = active?.group ? (active.name || 'Group call') : (remote?.name || target.name || 'ONTORS Messenger call')
    const avatarUrl = active?.group ? (active.avatarUrl || '') : (remote?.avatarUrl || target.avatarUrl || '')
    const initials = String(displayName).trim().split(/\\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'OM'
    try {
      // Document Picture-in-Picture gives audio-only calls a real floating card
      // with caller photo and call controls on supported desktop Chromium browsers.
      if (window.documentPictureInPicture?.requestWindow) {
        const pipWindow = await window.documentPictureInPicture.requestWindow({ width: 340, height: 440 })
        callPipWindowRef.current = pipWindow
        const doc = pipWindow.document
        doc.head.innerHTML = '<title>ONTORS Messenger Call</title><style>*{box-sizing:border-box}body{margin:0;padding:18px;background:var(--pip-bg);color:var(--pip-text);font:14px system-ui,sans-serif;display:flex;min-height:100vh;flex-direction:column;align-items:center;justify-content:center;gap:14px}.brand{font-size:11px;letter-spacing:2px;font-weight:800;color:var(--pip-accent)}.stage{width:100%;flex:1;min-height:190px;border-radius:22px;background:var(--pip-panel);display:flex;align-items:center;justify-content:center;overflow:hidden;position:relative}.stage video{width:100%;height:100%;object-fit:cover}.avatar{width:104px;height:104px;border-radius:50%;object-fit:cover;border:3px solid var(--pip-accent);box-shadow:0 8px 35px #0008}.initials{width:104px;height:104px;border-radius:50%;display:grid;place-items:center;background:var(--pip-accent);font-size:32px;font-weight:800}.name{font-size:18px;font-weight:750;text-align:center}.status{font-size:12px;color:#b7c1d8}.controls{display:flex;justify-content:center;gap:10px;flex-wrap:wrap}.controls button{border:0;border-radius:14px;padding:12px 14px;background:var(--pip-control);color:var(--pip-text);font-weight:700}.controls .end{background:#d94359}.controls button:focus-visible{outline:3px solid var(--pip-accent)}</style>'
        const appTheme = getComputedStyle(document.querySelector('.app-shell') || document.documentElement)
        doc.documentElement.style.setProperty('--pip-bg', appTheme.getPropertyValue('--bg').trim() || '#111827')
        doc.documentElement.style.setProperty('--pip-panel', appTheme.getPropertyValue('--panel2').trim() || '#202b43')
        doc.documentElement.style.setProperty('--pip-control', appTheme.getPropertyValue('--panel').trim() || '#34415e')
        doc.documentElement.style.setProperty('--pip-text', appTheme.getPropertyValue('--text').trim() || '#ffffff')
        doc.documentElement.style.setProperty('--pip-accent', appTheme.getPropertyValue('--accent').trim() || '#8296ff')
        doc.body.innerHTML = '<div class="brand">ONTORS MESSENGER</div><div class="stage"><img class="avatar" alt="Participant profile" /><div class="initials" hidden></div><video autoplay playsinline hidden></video></div><div class="name"></div><div class="status">Call in progress · Return to app anytime</div><div class="controls"><button class="mute">Mute</button><button class="camera">Camera off</button><button class="return">Return</button><button class="end">End call</button></div>'
        const avatar = doc.querySelector('.avatar')
        const initialsNode = doc.querySelector('.initials')
        const pipVideo = doc.querySelector('video')
        const activeScreenStream = screenSharing && callRef.current.screenStream?.getVideoTracks().some(track => track.readyState === 'live')
          ? callRef.current.screenStream
          : null
        const activePreviewStream = activeScreenStream || (remote?.stream?.getVideoTracks().some(track => track.readyState === 'live') ? remote.stream : null)
        const liveVideo = Boolean(activePreviewStream)
        doc.querySelector('.name').textContent = activeScreenStream ? 'Your screen' : displayName
        if (activeScreenStream) doc.querySelector('.status').textContent = 'Sharing your screen'
        if (avatarUrl) { avatar.src = messageAvatarUrl(avatarUrl) || avatarUrl; avatar.onerror = () => { avatar.hidden = true; initialsNode.hidden = false; initialsNode.textContent = initials } }
        else { avatar.hidden = true; initialsNode.hidden = false; initialsNode.textContent = initials }
        if (liveVideo) { pipVideo.hidden = false; avatar.hidden = true; initialsNode.hidden = true; pipVideo.srcObject = activePreviewStream; pipVideo.style.objectFit = activeScreenStream ? 'contain' : 'cover'; pipVideo.style.transform = 'none' }
        const muteButton = doc.querySelector('.mute')
        muteButton.textContent = callMutedRef.current ? 'Unmute' : 'Mute'
        muteButton.addEventListener('click', event => {
          const next = !callMutedRef.current
          callMutedRef.current = next
          callRef.current.stream?.getAudioTracks().forEach(track => { track.enabled = !next })
          setCallMuted(next)
          event.currentTarget.textContent = next ? 'Unmute' : 'Mute'
        })
        const cameraButton = doc.querySelector('.camera')
        if (callRef.current.mode !== 'video') cameraButton.hidden = true
        cameraButton.textContent = cameraEnabledRef.current ? 'Camera off' : 'Camera on'
        cameraButton.addEventListener('click', event => {
          const next = !cameraEnabledRef.current
          cameraEnabledRef.current = next
          callRef.current.stream?.getVideoTracks().forEach(track => { track.enabled = !next })
          sendCallEvent({ type: 'call-camera-state', callId: callRef.current.callId, enabled: next })
          setCameraEnabled(next)
          event.currentTarget.textContent = next ? 'Camera off' : 'Camera on'
        })
        doc.querySelector('.return').addEventListener('click', () => { pipWindow.close(); window.focus() })
        doc.querySelector('.end').addEventListener('click', () => { closeCall(true) })
        pipWindow.addEventListener('pagehide', () => { if (callPipWindowRef.current === pipWindow) callPipWindowRef.current = null })
        return
      }
      // Native video PiP requires an actual live video track; audio-only calls
      // cannot display the app's avatar as a native PiP surface.
      const video = document.querySelector('.call-remote-tile video, .call-self-tile video')
      const hasLiveVideo = Boolean(video?.srcObject?.getVideoTracks?.().some(track => track.readyState === 'live'))
      if (hasLiveVideo && video?.requestPictureInPicture && document.pictureInPictureEnabled) {
        await video.requestPictureInPicture()
      } else if (hasLiveVideo && video?.webkitSetPresentationMode) {
        video.webkitSetPresentationMode('picture-in-picture')
      } else if (!hasLiveVideo) {
        setChatError('This device cannot show an avatar-only floating call window. Keep ONTORS Messenger open during audio calls, or use a browser with Document Picture-in-Picture support.')
      } else {
        setChatError('Floating call preview is not supported by this browser/device. The call may continue in the background according to OS policy.')
      }
    } catch (error) { setChatError('Unable to open floating call preview: ' + error.message) }
  }
  const startConversationCall = async mode => {
    if (!active?.id || callRef.current.callId) return
    if (socketRef.current?.readyState !== WebSocket.OPEN) {
      setChatError('Connecting to the group chat. Please try the call again in a moment.')
      return
    }
    const maximum = mode === 'video' ? 8 : 12
    try {
      if (typeof RTCPeerConnection !== 'function') throw new Error('WebRTC is not supported by this browser.')
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera/microphone access requires a secure browser connection.')
      const rawStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: mode === 'video' ? getCallVideoConstraints() : false })
      let media
      try { media = mode === 'video' ? await createCallVideoPipeline(rawStream) : { stream: rawStream, videoProcessor: null } }
      catch (error) { rawStream.getTracks().forEach(track => track.stop()); throw error }
      const { stream, videoProcessor } = media
      setCameraMirrorCorrection(Boolean(videoProcessor?.mirrorRef.current))
      const iceConfig = await api.callIceServers().catch(() => ({ iceServers: callIceServersRef.current, turnAvailable: false }))
      const callId = crypto.randomUUID()
      callRef.current = {
        callId,
        mode,
        stream,
        rawStream,
        videoProcessor,
        screenStream: null,
        screenSenders: new Map(),
        iceServers: Array.isArray(iceConfig.iceServers) && iceConfig.iceServers.length ? iceConfig.iceServers : callIceServersRef.current,
        answered: false,
        direction: 'outgoing',
        isGroupCall: Boolean(active.group),
        conversationId: active.id,
        startedAt: null,
        peers: new Map(),
        participants: new Map(),
        pendingCandidates: new Map(),
        drainingCandidates: new Set(),
        remoteStreams: new Map(),
        recoveryTimers: new Map(),
    recoveryAttempts: new Map(),
    recoveryInFlight: new Set(),
      }
      setCallStatus('ringing')
      setCallConnectionQuality('checking')
      const outgoingTarget = !active.group ? { name: active.name, avatarUrl: active.avatarUrl || null } : null
      setCallState({ callId, mode, participants: [], startedAt: null, target: outgoingTarget })
      // The invite registers this socket as the call owner on the server.
      // Do not immediately send call-join: both events cross an async membership
      // check in the Durable Object and can race, making the join arrive first.
      sendCallEvent({ type: 'call-invite', callId, mode, isGroupCall: Boolean(active.group), displayName: user.displayName, avatarUrl: user.avatarUrl || null })
      setCallState({ callId, mode, participants: [], maximum, startedAt: null, target: outgoingTarget })
      startCallTone(false)
      callRingTimeoutRef.current = window.setTimeout(() => {
        if (callRef.current.callId !== callId || callRef.current.startedAt) return
        void saveCallSummary(callRef.current, 'missed')
        sendCallEvent(callRef.current.isGroupCall ? { type: 'call-leave', callId, isGroupCall: true } : { type: 'call-end', callId })
        closeCall(false)
      }, 45000)
    } catch (error) { if (isCallPermissionBlocked(error)) setCallPermissionAction('start:' + mode); else setChatError(callMediaErrorMessage(error, 'start')) }
  }
  const joinIncomingCall = async () => {
    if (!incomingCall || !active?.id) return
    const invite = incomingCall
    const maximum = invite.mode === 'video' ? 8 : 12
    try {
      if (typeof RTCPeerConnection !== 'function') throw new Error('WebRTC is not supported by this browser.')
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera/microphone access requires a secure browser connection.')
      const rawStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: invite.mode === 'video' ? getCallVideoConstraints() : false })
      let media
      try { media = invite.mode === 'video' ? await createCallVideoPipeline(rawStream) : { stream: rawStream, videoProcessor: null } }
      catch (error) { rawStream.getTracks().forEach(track => track.stop()); throw error }
      const { stream, videoProcessor } = media
      setCameraMirrorCorrection(Boolean(videoProcessor?.mirrorRef.current))
      const iceConfig = await api.callIceServers().catch(() => ({ iceServers: callIceServersRef.current, turnAvailable: false }))
      callRef.current = {
        callId: invite.callId,
        mode: invite.mode,
        stream,
        rawStream,
        videoProcessor,
        screenStream: null,
        screenSenders: new Map(),
        iceServers: Array.isArray(iceConfig.iceServers) && iceConfig.iceServers.length ? iceConfig.iceServers : callIceServersRef.current,
        answered: true,
        direction: 'incoming',
        isGroupCall: Boolean(active.group),
        conversationId: active.id,
        startedAt: null,
        peers: new Map(),
        participants: new Map([[invite.callerId || 'caller', { id: invite.callerId || 'caller', name: invite.callerName || 'Caller', avatarUrl: invite.avatarUrl || null }]]),
        pendingCandidates: new Map(),
        drainingCandidates: new Set(),
        remoteStreams: new Map(),
        recoveryTimers: new Map(),
    recoveryAttempts: new Map(),
    recoveryInFlight: new Set(),
      }
      setCallStatus('answered')
      setCallConnectionQuality('checking')
      setCallState({ callId: invite.callId, mode: invite.mode, participants: [{ id: invite.callerId || 'caller', name: invite.callerName || 'Caller', avatarUrl: invite.avatarUrl || null }], maximum, startedAt: null, target: { name: invite.callerName || 'Caller', avatarUrl: invite.avatarUrl || null } })
      setIncomingCall(null)
      clearCallRingTimeout()
      stopCallTone()
      sendCallEvent({ type: 'call-join', callId: invite.callId, mode: invite.mode, isGroupCall: Boolean(active.group), displayName: user.displayName, avatarUrl: user.avatarUrl || null })
    } catch (error) { if (isCallPermissionBlocked(error)) setCallPermissionAction('join'); else { setChatError(callMediaErrorMessage(error, 'join')); setIncomingCall(null) } }
  }

  useEffect(() => {
    if (!active?.id || !user?.id) return
    setRemoteTypers([])
    let stopped = false
    let socket
    let reconnectTimer
    const typingTimers = new Map()
    let heartbeatTimer
    let heartbeatTimeout
    let reconnectAttempt = 0
    const clearHeartbeat = () => {
      clearInterval(heartbeatTimer)
      clearTimeout(heartbeatTimeout)
    }
    const syncMessages = async () => {
      try {
        const { messages = [] } = await api.messages(active.id)
        setChats(prev => prev.map(chat => {
          if (chat.id !== active.id) return chat
          const known = new Set(chat.messages.map(item => item.id))
          const latestAvatarById = new Map(messages.map(item => [item.id, item.sender_id === user.id ? user.avatarUrl : messageAvatarUrl(item.sender_avatar_url)]))
          const latestById = new Map(messages.map(item => [item.id, item]))
          const refreshedMessages = chat.messages.map(item => { const latest = latestById.get(item.id); return latest ? { ...item, avatarUrl: latestAvatarById.get(item.id), text: latest.body, edited: Boolean(latest.edited_at), reactions: latest.reactions || [] } : item })
          const additions = messages.filter(item => !known.has(item.id)).map(item => ({
            id: item.id,
            from: item.sender_id === user.id ? 'me' : 'them',
            name: item.sender_id === user.id ? undefined : item.sender_name,
            avatarUrl: item.sender_id === user.id ? user.avatarUrl : messageAvatarUrl(item.sender_avatar_url),
            text: item.body,
            time: new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            seen: Boolean(item.seen_at),
            seenByAvatarUrl: messageAvatarUrl(item.seen_by_avatar_url),
            expiresAt: item.expires_at,
            deleted: Boolean(item.deleted_at), edited: Boolean(item.edited_at), reactions: item.reactions || [],
          }))
          return { ...chat, messages: [...refreshedMessages, ...additions] }
        }))
      } catch { /* Live delivery remains active; the next reconnect will retry. */ }
    }
    const connect = () => {
      if (stopped) return
      clearTimeout(reconnectTimer)
      const currentSocket = new WebSocket(api.liveUrl(active.id))
      socket = currentSocket
      socketRef.current = currentSocket
      currentSocket.onopen = () => {
        reconnectAttempt = 0
        syncMessages()
        if (callRef.current.callId) {
          sendCallEvent({
            type: 'call-join',
            callId: callRef.current.callId,
            mode: callRef.current.mode,
            displayName: user.displayName,
          })
        }
        clearHeartbeat()
        heartbeatTimer = setInterval(() => {
          if (currentSocket.readyState !== WebSocket.OPEN) return
          try {
            currentSocket.send("ping")
            clearTimeout(heartbeatTimeout)
            heartbeatTimeout = setTimeout(() => {
              if (currentSocket.readyState < WebSocket.CLOSING) currentSocket.close()
            }, 10000)
          } catch {
            currentSocket.close()
          }
        }, 25000)
      }
      currentSocket.onmessage = (event) => {
        if (event.data === "pong") {
          clearTimeout(heartbeatTimeout)
          return
        }
        try {
          const payload = JSON.parse(event.data)
          if (payload.type?.startsWith('call-')) { handleCallEvent(payload); return }
          if (payload.type === 'typing') {
            if (payload.userId && payload.userId !== user.id) {
              const typingUserId = payload.userId
              clearTimeout(typingTimers.get(typingUserId))
              if (payload.isTyping) {
                setRemoteTypers(previous => {
                  const withoutUser = previous.filter(person => person.userId !== typingUserId)
                  return [...withoutUser, { userId: typingUserId, displayName: payload.displayName || 'Someone', avatarUrl: messageAvatarUrl(payload.avatarUrl) }]
                })
                typingTimers.set(typingUserId, setTimeout(() => {
                  setRemoteTypers(previous => previous.filter(person => person.userId !== typingUserId))
                  typingTimers.delete(typingUserId)
                }, 4500))
              } else {
                setRemoteTypers(previous => previous.filter(person => person.userId !== typingUserId))
                typingTimers.delete(typingUserId)
              }
            }
            return
          }
          if (payload.type === 'presence') { setChats(prev => prev.map(chat => chat.id === active.id && !chat.group && chat.peerId === payload.userId ? { ...chat, online: Boolean(payload.online), lastSeenAt: payload.online ? null : (payload.lastSeenAt || new Date().toISOString()) } : chat)); return }
          if (payload.type === 'message-seen' && payload.messageId) {
            setChats(prev => prev.map(chat => chat.id === active.id ? { ...chat, messages: chat.messages.map(item => item.id === payload.messageId ? { ...item, seen: true, seenByAvatarUrl: messageAvatarUrl(payload.avatarUrl) } : item) } : chat));
            return
          }
          if (payload.type === 'message-edited' && payload.messageId) {
            setChats(prev => prev.map(chat => chat.id === active.id ? { ...chat, messages: chat.messages.map(item => item.id === payload.messageId ? { ...item, text: payload.body, edited: true } : item) } : chat)); return
          }
          if (payload.type === 'message-reactions' && payload.messageId) {
            setChats(prev => prev.map(chat => chat.id === active.id ? { ...chat, messages: chat.messages.map(item => item.id === payload.messageId ? { ...item, reactions: payload.reactions || [] } : item) } : chat)); return
          }
          if (payload.type === 'secret-expiry' && payload.messageId) {
            setChats(prev => prev.map(chat => chat.id === active.id ? { ...chat, messages: chat.messages.map(item => item.id === payload.messageId ? { ...item, expiresAt: payload.expiresAt } : item) } : chat));
            return
          }
          if (payload.type === 'message-deleted' && payload.messageId) {
            setChats(prev => prev.map(chat => chat.id === active.id ? { ...chat, messages: payload.forEveryone ? chat.messages.map(item => item.id === payload.messageId ? { ...item, text: "This message was deleted", deleted: true } : item) : chat.messages.filter(item => item.id !== payload.messageId) } : chat));
            return
          }
          if (payload.type !== 'message' || !payload.message) return
          const incoming = payload.message
          if (incoming.sender_id !== user.id) {
            try {
              const notificationPrefs = JSON.parse(localStorage.getItem('ontors-notification-preferences') || '{}')
              const soundPrefs = JSON.parse(localStorage.getItem('ontors-message-sound-settings') || '{}')
              const isGroupMessage = Boolean(active.group)
              const soundEnabled = notificationPrefs.enabled !== false && notificationPrefs.sound !== false &&
                (isGroupMessage ? soundPrefs.groupEnabled !== false : soundPrefs.privateEnabled !== false)
              if (soundEnabled && document.visibilityState === 'visible') {
                playMessageNotificationSound(isGroupMessage ? (soundPrefs.groupStyle || 'sparkle') : (soundPrefs.privateStyle || 'chime'))
              }
            } catch { /* Ignore local sound preference errors. */ }
            api.markMessageSeen(active.id, incoming.id).then(({ expiresAt }) => {
              if (expiresAt) setChats(prev => prev.map(chat => chat.id === active.id ? { ...chat, messages: chat.messages.map(item => item.id === incoming.id ? { ...item, expiresAt } : item) } : chat));
            }).catch(() => {});
          }
          setChats(prev => prev.map(chat => {
            if (chat.id !== active.id || chat.messages.some(item => item.id === incoming.id)) return chat
            return { ...chat, preview: conversationPreview(incoming.body), time: 'Now', messages: [...chat.messages, {
              id: incoming.id, from: incoming.sender_id === user.id ? 'me' : 'them',
              name: incoming.sender_id === user.id ? undefined : incoming.sender_name,
              avatarUrl: incoming.sender_id === user.id ? user.avatarUrl : messageAvatarUrl(incoming.sender_avatar_url),
              text: incoming.body, replyToId: incoming.reply_to_id || null, replyText: incoming.reply_body || null, replySender: incoming.reply_sender_name || null,
              time: new Date(incoming.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              seen: incoming.sender_id !== user.id,
            }] }
          }))
        } catch { /* Ignore malformed live events. */ }
      }
      currentSocket.onclose = () => {
        if (stopped || socketRef.current !== currentSocket) return
        socketRef.current = null
        clearHeartbeat()
        const delay = Math.min(2500 * (2 ** reconnectAttempt), 15000)
        reconnectAttempt += 1
        reconnectTimer = setTimeout(connect, delay)
      }
      currentSocket.onerror = () => {
        if (currentSocket.readyState < WebSocket.CLOSING) currentSocket.close()
      }
    }
    connect()
    // Refresh sender photo URLs periodically so profile changes by other users
    // propagate to already-rendered messages without requiring a page reload.
    const profileRefreshTimer = window.setInterval(syncMessages, 15000)
    return () => {
      stopped = true
      window.clearInterval(profileRefreshTimer)
      clearTimeout(reconnectTimer)
      for (const timer of typingTimers.values()) clearTimeout(timer)
      typingTimers.clear()
      clearTimeout(localTypingTimerRef.current)
      clearHeartbeat()
      if (callRef.current.callId) {
        try { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(callRef.current.isGroupCall ? { type: 'call-leave', callId: callRef.current.callId, isGroupCall: true } : { type: 'call-end', callId: callRef.current.callId })) } catch {}
        closeCall(false)
      }
      if (socketRef.current === socket) socketRef.current = null
      if (socket && socket.readyState < WebSocket.CLOSING) socket.close()
    }
  }, [active?.id, user?.id])
  const sendStoredMessage = async (body) => {
    if (!active || sending) return
    setSending(true)
    setChatError('')
    try {
      const { message: saved } = await api.sendMessage(active.id, body, replyingTo?.id || null)
      const next = { id: saved.id, from: 'me', text: saved.body, time: new Date(saved.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), seen: false, replyToId: saved.reply_to_id || null, replyText: saved.reply_body || null, replySender: saved.reply_sender_name || null }
      setChats(prev => prev.map(c => c.id === active.id ? {
        ...c,
        preview: body.startsWith('ONTORS_MEDIA:') ? '📎 Media' : next.text,
        time: 'Now',
        messages: c.messages.some(item => item.id === next.id) ? c.messages : [...c.messages, next],
      } : c))
      setMessage('')
      setReplyingTo(null)
      clearTimeout(localTypingTimerRef.current)
      if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify({ type: 'typing', isTyping: false }))
    } catch (error) { setChatError(error.message) }
    finally { setSending(false) }
  }
  const sendComposerLike = async (emoji = '👍') => {
    if (!active || sending) return
    setQuickReactionOpen(false)
    await sendStoredMessage(emoji)
  }
  const handleComposerLikePointerDown = () => {
    quickReactionLongPressRef.current = false
    clearTimeout(quickReactionTimerRef.current)
    quickReactionTimerRef.current = window.setTimeout(() => {
      quickReactionLongPressRef.current = true
      setQuickReactionOpen(true)
    }, 450)
  }
  const handleComposerLikePointerEnd = () => clearTimeout(quickReactionTimerRef.current)
  const sendMessage = async (e) => {
    e.preventDefault()
    const text = message.trim()
    if (!text || !active || sending) return
    await sendStoredMessage(text)
  }
  const startReply = (item) => { setReplyingTo(item); setDeleteMenuId(null); setShowEmoji(false) }
  const beginEditMessage = item => { setEditingMessageId(item.id); setEditingMessageText(item.text || ''); setDeleteMenuId(null); setReactionPickerId(null) }
  const saveEditedMessage = async item => {
    const body = editingMessageText.trim()
    if (!body || body.length > 5000 || !active) return
    try {
      const result = await api.editMessage(active.id, item.id, body)
      setChats(prev => prev.map(chat => chat.id === active.id ? { ...chat, messages: chat.messages.map(message => message.id === item.id ? { ...message, text: result.message.body, edited: true } : message) } : chat))
      setEditingMessageId(null); setEditingMessageText('')
    } catch (error) { setChatError(error.message) }
  }
  const reactToMessage = async (item, emoji) => {
    if (!active) return
    try {
      const result = await api.reactToMessage(active.id, item.id, emoji)
      setChats(prev => prev.map(chat => chat.id === active.id ? { ...chat, messages: chat.messages.map(message => message.id === item.id ? { ...message, reactions: result.reactions || [] } : message) } : chat))
      setReactionPickerId(null); setDeleteMenuId(null)
      const burst = { messageId: item.id, emoji, key: Date.now() }
      setReactionBurst(burst)
      window.setTimeout(() => setReactionBurst(current => current?.key === burst.key ? null : current), 1500)
    } catch (error) { setChatError(error.message) }
  }
  const handleReactionPointerUp = (event, item, reaction) => {
    if (event.pointerType !== 'touch') return
    const key = `${item.id}:${reaction.emoji}`
    const now = Date.now()
    const previous = reactionTouchTapRef.current
    if (previous.key === key && now - previous.time <= 350) {
      reactionTouchTapRef.current = { key: null, time: 0, suppressClick: true }
      if (reaction.reacted) reactToMessage(item, reaction.emoji)
      window.setTimeout(() => {
        if (reactionTouchTapRef.current.suppressClick) reactionTouchTapRef.current.suppressClick = false
      }, 0)
    } else {
      reactionTouchTapRef.current = { key, time: now, suppressClick: false }
    }
  }
  const handleReactionClick = (event, item, reaction) => {
    if (reactionTouchTapRef.current.suppressClick) {
      reactionTouchTapRef.current.suppressClick = false
      event.preventDefault()
      event.stopPropagation()
      return
    }
    setReactionDetails(current => current?.messageId === item.id && current?.emoji === reaction.emoji ? null : { messageId: item.id, emoji: reaction.emoji })
  }
  const jumpToMessage = (id) => { if (!id) return; setHighlightedMessageId(id); document.getElementById('message-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); window.setTimeout(() => setHighlightedMessageId(null), 1800) }
  const cancelMediaUpload = pendingId => uploadAbortRef.current.get(pendingId)?.abort()
  const sendMediaFile = async (file) => {
    if (!file || !active || sending) return false
    const conversationId = active.id
    const pendingId = `upload-${crypto.randomUUID()}`
    const localUrl = URL.createObjectURL(file)
    const uploadController = new AbortController()
    uploadAbortRef.current.set(pendingId, uploadController)
    const mediaType = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'audio'
    const label = mediaType === 'image' ? 'Photo' : mediaType === 'video' ? 'Video' : 'Voice message'
    setSending(true)
    setChatError('')
    setChats(prev => prev.map(chat => chat.id === conversationId ? { ...chat, preview: `Sending ${label.toLowerCase()}…`, time: 'Now', messages: [...chat.messages, { id: pendingId, from: 'me', text: '', uploading: true, uploadProgress: 0, localUrl, mediaType, uploadLabel: label, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }] } : chat))
    try {
      const media = await api.uploadChatMedia(conversationId, file, progress => {
        setChats(prev => prev.map(chat => chat.id === conversationId ? { ...chat, messages: chat.messages.map(item => item.id === pendingId ? { ...item, uploadProgress: progress } : item) } : chat))
      }, uploadController.signal)
      const body = 'ONTORS_MEDIA:' + JSON.stringify(media)
      const { message: saved } = await api.sendMessage(conversationId, body)
      const next = { id: saved.id, from: 'me', text: saved.body, time: new Date(saved.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), seen: false }
      setChats(prev => prev.map(chat => { if (chat.id !== conversationId) return chat; const messages = chat.messages.filter(item => item.id !== pendingId); const alreadyReceived = messages.some(item => item.id === next.id); return { ...chat, preview: media.kind === 'image' ? '📷 Photo' : media.kind === 'video' ? '🎬 Video' : '🎤 Voice message', time: 'Now', messages: alreadyReceived ? messages : [...messages, next] }; }))
      return true
    } catch (error) {
      setChats(prev => prev.map(chat => chat.id === conversationId ? { ...chat, messages: chat.messages.filter(item => item.id !== pendingId) } : chat))
      if (error.name !== 'AbortError') setChatError(error.message)
      return false
    } finally {
      uploadAbortRef.current.delete(pendingId)
      URL.revokeObjectURL(localUrl)
      setSending(false)
    }
  }
  const clearVoicePreview = () => {
    setVoicePreview(current => { if (current?.url) URL.revokeObjectURL(current.url); return null })
  }
  const cancelVoiceRecording = () => {
    voiceDiscardRef.current = true
    const recorder = voiceRecorderRef.current
    if (recorder && recorder.state !== 'inactive') recorder.stop()
    voiceRecorderRef.current = null
    setRecordingVoice(false); setVoicePaused(false); setVoiceDuration(0); voiceDurationRef.current = 0
    voiceChunksRef.current = []
  }
  const toggleVoiceRecording = async () => {
    const recorder = voiceRecorderRef.current
    if (recordingVoice && recorder) {
      if (recorder.state === 'recording') { recorder.pause(); setVoicePaused(true) }
      else if (recorder.state === 'paused') { recorder.resume(); setVoicePaused(false) }
      return
    }
    if (voicePreview) { clearVoicePreview(); return }
    if (voiceStartLockRef.current) return
    if (!active || sending || !navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setChatError('Voice recording is not supported in this browser.'); return
    }
    voiceStartLockRef.current = true
    try {
      setChatError(''); voiceDiscardRef.current = false; voiceDurationRef.current = 0; setVoiceDuration(0)
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find(type => MediaRecorder.isTypeSupported(type))
      const mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      voiceRecorderRef.current = mediaRecorder; voiceChunksRef.current = []
      mediaRecorder.ondataavailable = event => { if (event.data?.size) voiceChunksRef.current.push(event.data) }
      mediaRecorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop())
        if (voiceRecorderRef.current === mediaRecorder) voiceRecorderRef.current = null
        setRecordingVoice(false); setVoicePaused(false)
        if (voiceDiscardRef.current) { voiceChunksRef.current = []; return }
        const blob = new Blob(voiceChunksRef.current, { type: mediaRecorder.mimeType || 'audio/webm' })
        voiceChunksRef.current = []
        if (!blob.size) { setChatError('No audio was recorded. Please try again.'); return }
        const extension = blob.type.includes('ogg') ? 'ogg' : blob.type.includes('mp4') ? 'mp4' : 'webm'
        const file = new File([blob], 'voice-message.' + extension, { type: blob.type })
        const url = URL.createObjectURL(blob)
        setVoicePreview(old => { if (old?.url) URL.revokeObjectURL(old.url); return { file, url, duration: voiceDurationRef.current } })
      }
      mediaRecorder.start(250); setRecordingVoice(true)
    } catch (error) {
      setChatError(error.name === 'NotAllowedError' ? 'Allow microphone permission to record a voice message.' : 'Could not start recording: ' + error.message)
    } finally {
      voiceStartLockRef.current = false
    }
  }
  const finishVoiceRecording = () => {
    const recorder = voiceRecorderRef.current
    if (recorder && recorder.state !== 'inactive') recorder.stop()
  }
  const sendVoicePreview = async () => {
    if (!voicePreview?.file || sending || voiceSendLockRef.current) return
    voiceSendLockRef.current = true
    try {
      const file = voicePreview.file
      const sent = await sendMediaFile(file)
      if (sent) { clearVoicePreview(); setVoiceDuration(0); voiceDurationRef.current = 0 }
    } finally {
      voiceSendLockRef.current = false
    }
  }
  useEffect(() => {
    if (!recordingVoice || voicePaused) return
    const timer = window.setInterval(() => {
      voiceDurationRef.current += 1
      setVoiceDuration(voiceDurationRef.current)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [recordingVoice, voicePaused])
  useEffect(() => () => { clearTimeout(quickReactionTimerRef.current) }, [])
  useEffect(() => () => {
    const recorder = voiceRecorderRef.current
    if (recorder && recorder.state !== 'inactive') recorder.stop()
    if (voicePreview?.url) URL.revokeObjectURL(voicePreview.url)
  }, [voicePreview?.url])
  const startingDirectIdsRef = useRef(new Set())
  const startConversation = async (person) => {
    // Reuse the existing one-to-one chat instead of creating another record.
    const existing = chats.find(chat => !chat.group && chat.peerId === person.id)
    if (existing) {
      setActiveId(existing.id)
      setMobileChat(true)
      setNewChatOpen(false)
      setNewChatQuery('')
      setChatError('')
      return
    }
    // Ignore rapid repeated clicks while the first create request is pending.
    if (startingDirectIdsRef.current.has(person.id)) return
    startingDirectIdsRef.current.add(person.id)
    try {
      const { conversation } = await api.createConversation([person.id])
      const chat = {
        id: conversation.id, name: person.displayName, handle: person.email,
        avatar: person.displayName.split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase(),
        avatarUrl: person.avatarUrl || null, peerId: person.id,
        color: 'blue', online: false, time: 'Now', unread: 0, group: false,
        preview: 'Start a conversation', messages: [],
      }
      setChats(prev => {
        const alreadyExists = prev.find(item => !item.group && item.peerId === person.id)
        if (alreadyExists) return prev
        return [chat, ...prev.filter(item => item.id !== chat.id)]
      })
      setActiveId(chat.id)
      setMobileChat(true)
      setNewChatOpen(false)
      setNewChatQuery('')
      setChatError('')
    } catch (error) { setChatError(error.message) }
    finally { startingDirectIdsRef.current.delete(person.id) }
  }

  const toggleGroupPerson = (person) => {
    setSelectedPeople(prev => {
      if (prev.some(item => item.id === person.id)) return prev.filter(item => item.id !== person.id)
      if (prev.length >= 499) {
        setChatError('A group can have at most 500 members, including you.')
        return prev
      }
      return [...prev, person]
    })
  }
  const startGroupConversation = async () => {
    if (!selectedPeople.length) return
    try {
      const title = groupTitle.trim() || selectedPeople.map(person => person.displayName.split(' ')[0]).join(', ')
      const { conversation } = await api.createConversation(selectedPeople.map(person => person.id), title, true)
      const chat = {
        id: conversation.id, name: title, handle: (selectedPeople.length + 1) + ' members',
        avatar: title.split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase(),
        color: 'mint', online: false, time: 'Now', unread: 0, group: true,
        preview: 'Group created — say hello!', messages: [],
      }
      setChats(prev => [chat, ...prev.filter(item => item.id !== chat.id)])
      setActiveId(chat.id)
      setMobileChat(true)
      setNewChatOpen(false)
      setNewChatQuery('')
      setSelectedPeople([])
      setGroupTitle('')
      setNewChatMode('direct')
      setChatError('')
    } catch (error) { setChatError(error.message) }
  }
  const openGroupMembers = async () => {
    if (!active?.group) return
    setGroupMembersOpen(true)
    setGroupMembersLoading(true)
    try {
      const { members = [], avatarUrl, memberAddPolicy = "admin_approval" } = await api.groupMembers(active.id)
      setGroupMembers(members)
      setMemberAddPolicy(memberAddPolicy)
      setGroupAddQuery("")
      setGroupAddSelection([])
      const isAdmin = members.some(member => member.id === user.id && member.role === "admin")
      if (isAdmin) {
        const { requests = [] } = await api.groupMemberRequests(active.id)
        setGroupAddRequests(requests)
      } else setGroupAddRequests([])
      if (avatarUrl) setChats(prev => prev.map(chat => chat.id === active.id ? { ...chat, avatarUrl } : chat))
    } catch (error) {
      setChatError(error.message)
      setGroupMembersOpen(false)
    } finally {
      setGroupMembersLoading(false)
    }
  }

  useEffect(() => {
    if (!groupMembersOpen || groupAddQuery.trim().length < 2) { setGroupAddResults([]); return }
    let alive = true
    const timer = setTimeout(() => api.searchUsers(groupAddQuery.trim())
      .then(({ users = [] }) => { if (alive) setGroupAddResults(users.filter(person => !groupMembers.some(member => member.id === person.id))) })
      .catch(error => { if (alive) setChatError(error.message) }), 250)
    return () => { alive = false; clearTimeout(timer) }
  }, [groupMembersOpen, groupAddQuery, groupMembers])

  const addSelectedGroupMembers = async () => {
    if (!active?.group || !groupAddSelection.length) return
    setGroupActionLoading(true)
    try {
      const result = await api.addGroupMembers(active.id, groupAddSelection.map(person => person.id))
      if (result.added?.length) {
        const { members = [] } = await api.groupMembers(active.id)
        setGroupMembers(members)
      }
      if (result.requested?.length) setChatError("Member request sent to group admins for approval.")
      setGroupAddSelection([])
      setGroupAddQuery("")
      setGroupAddResults([])
      if (groupMembers.some(member => member.id === user.id && member.role === "admin")) {
        const { requests = [] } = await api.groupMemberRequests(active.id)
        setGroupAddRequests(requests)
      }
    } catch (error) { setChatError(error.message) }
    finally { setGroupActionLoading(false) }
  }

  const reviewGroupMemberRequest = async (requestId, action) => {
    if (!active?.group || !groupMembers.some(member => member.id === user.id && member.role === "admin")) return
    setGroupActionLoading(true)
    try {
      await api.reviewGroupMemberRequest(active.id, requestId, action)
      const [{ members = [] }, { requests = [] }] = await Promise.all([api.groupMembers(active.id), api.groupMemberRequests(active.id)])
      setGroupMembers(members)
      setGroupAddRequests(requests)
    } catch (error) { setChatError(error.message) }
    finally { setGroupActionLoading(false) }
  }

  const changeGroupMemberAddPolicy = async (policy) => {
    if (!active?.group || !groupMembers.some(member => member.id === user.id && member.role === "admin")) return
    setGroupActionLoading(true)
    try {
      await api.updateGroupMemberAddPolicy(active.id, policy)
      setMemberAddPolicy(policy)
    } catch (error) { setChatError(error.message) }
    finally { setGroupActionLoading(false) }
  }

  const changeGroupPhoto = (file) => { if (!file) return; setGroupPhotoError(""); if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) { setGroupPhotoError("Choose JPG, PNG or WebP up to 5 MB."); return; } setGroupPhotoCropFile(file); if (groupPhotoInputRef.current) groupPhotoInputRef.current.value = ""; }
  const saveCroppedGroupPhoto = async (file) => { if (!active?.group) return; setGroupPhotoBusy(true); setGroupPhotoError(""); try { const result = await api.uploadGroupPhoto(active.id, file); setChats(prev => prev.map(chat => chat.id === active.id ? { ...chat, avatarUrl: result.avatarUrl } : chat)); setGroupPhotoCropFile(null); } catch (error) { setGroupPhotoError(error.message); } finally { setGroupPhotoBusy(false); } }
  const renameGroup = async () => {
    if (!active?.group || !groupMembers.some(member => member.id === user.id && member.role === 'admin')) return
    const nextName = window.prompt('Enter a new group name', active.name)
    if (nextName === null || nextName.trim() === active.name) return
    setGroupActionLoading(true)
    try {
      const { title } = await api.updateGroup(active.id, nextName.trim())
      setChats(prev => prev.map(chat => chat.id === active.id ? { ...chat, name: title } : chat))
    } catch (error) { setChatError(error.message) }
    finally { setGroupActionLoading(false) }
  }

  const [groupActionConfirm, setGroupActionConfirm] = useState(null)

  const removeGroupMember = (member) => {
    if (!active?.group || !groupMembers.some(item => item.id === user.id && item.role === 'admin')) return
    setGroupActionConfirm({ type: 'remove', member })
  }

  const changeGroupMemberRole = (member, role) => {
    if (!active?.group || !groupMembers.some(item => item.id === user.id && item.role === 'admin') || member.id === active.createdBy) return
    setGroupActionConfirm({ type: role === 'admin' ? 'promote' : 'demote', member, role })
  }

  const confirmGroupMemberAction = async () => {
    const pending = groupActionConfirm
    if (!pending || groupActionLoading) return
    setGroupActionLoading(true)
    try {
      if (pending.type === 'remove') {
        await api.removeGroupMember(active.id, pending.member.id)
        setGroupMembers(prev => prev.filter(item => item.id !== pending.member.id))
      } else {
        await api.setGroupMemberRole(active.id, pending.member.id, pending.role)
        setGroupMembers(prev => prev.map(item => item.id === pending.member.id ? { ...item, role: pending.role } : item))
      }
      setGroupActionConfirm(null)
    } catch (error) { setChatError(error.message) }
    finally { setGroupActionLoading(false) }
  }


  const openChatActions = () => setShowChatActions(value => !value)

  const deleteChatFromList = async (chat) => {
    if (!chat?.id || deletingChatId) return
    setPendingChatAction({ action: 'delete-list', chatId: chat.id, name: chat.name })
  }

  const confirmPendingChatAction = async () => {
    const pending = pendingChatAction
    if (!pending) return
    setPendingChatAction(null)
    if (pending.action === 'delete-list') {
      const chat = chats.find(item => item.id === pending.chatId)
      if (chat) await performDeleteChatFromList(chat)
      return
    }
    if (active?.id === pending.chatId) await executeChatAction(pending.action)
  }

  const performDeleteChatFromList = async (chat) => {
    if (!chat?.id || deletingChatId) return
    setDeletingChatId(chat.id)
    try {
      await api.deleteChat(chat.id)
      setChats(prev => prev.filter(item => item.id !== chat.id))
      if (activeId === chat.id) {
        setActiveId(null)
        setMobileChat(false)
      }
    } catch (error) {
      setChatError(error.message)
    } finally {
      setDeletingChatId(null)
    }
  }

  const runChatAction = (action) => {
    if (!active || chatActionBusy) return
    const current = chats.find(chat => chat.id === active.id)
    if (!current) return
    const turningOn = action === 'archive' ? !current.archived : action === 'restrict' ? !current.restricted : action === 'block' ? !current.blocked : action === 'delete'
    if (turningOn) { setPendingChatAction({ action, chatId: current.id, name: current.name }); return }
    executeChatAction(action)
  }

  const executeChatAction = async (action) => {
    if (!active || chatActionBusy) return
    const chatId = active.id
    const current = chats.find(chat => chat.id === chatId)
    if (!current) return
    setChatActionBusy(true)
    try {
      if (action === 'archive' || action === 'restrict' || action === 'secret') {
        const key = action === 'archive' ? 'archived' : action === 'restrict' ? 'restricted' : 'secretEnabled'
        const value = !Boolean(current[key])
        await api.updateConversationSettings(chatId, { [key]: value })
        setChats(prev => prev.map(chat => chat.id === chatId ? { ...chat, [key]: value } : chat))
        if ((action === 'archive' && value) || (action === 'restrict' && value)) {
          setActiveId(null); setMobileChat(false)
        }
        setChatToast(action === 'archive' ? (value ? 'Chat archived.' : 'Chat restored to Inbox.') : action === 'restrict' ? (value ? 'Chat restricted.' : 'Restriction removed.') : (value ? 'Secret chat enabled.' : 'Secret chat disabled.'))
      } else if (action === 'block') {
        if (!current.peerId || current.group) throw new Error('Blocking is available for one-to-one conversations only.')
        if (current.blocked) await api.unblockUser(current.peerId)
        else await api.blockUser(current.peerId)
        setChats(prev => prev.map(chat => chat.id === chatId ? { ...chat, blocked: !current.blocked } : chat))
        setChatToast(current.blocked ? 'Person unblocked.' : 'Person blocked.')
      } else if (action === 'delete') {
        await api.deleteChat(chatId)
        setChats(prev => prev.filter(chat => chat.id !== chatId))
        setActiveId(null); setMobileChat(false)
        setChatToast('Conversation deleted from your inbox.')
      }
      setShowChatActions(false)
      window.setTimeout(() => setChatToast(''), 3000)
    } catch (error) { setChatError(error.message) }
    finally { setChatActionBusy(false) }
  };
  const deleteOneMessage = async (message, forEveryone = false) => {
    if (!active) return;
    
    setDeletingMessageId(message.id);
    try {
      await api.deleteMessage(active.id, message.id, forEveryone);
      setChats(prev => prev.map(c => c.id === active.id ? {
        ...c,
        messages: forEveryone
          ? c.messages.map(m => m.id === message.id ? { ...m, text: "This message was deleted", deleted: true } : m)
          : c.messages.filter(m => m.id !== message.id),
      } : c));
      setDeleteMenuId(null);
    } catch (error) { setChatError(error.message); }
    finally { setDeletingMessageId(null); }
  };

  const refreshConversations = async () => {
    try {
      const { conversations = [] } = await api.conversations();
      setChats(previous => conversations.map(c => {
        const existing = previous.find(chat => chat.id === c.id);
        const name = c.title || c.peer_name || 'Direct conversation';
        return {
          ...existing, id: c.id, name,
          handle: c.peer_email || (c.is_group ? 'Group conversation' : 'Conversation'),
          avatar: (name || 'DM').split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase(),
          color: existing?.color || ['coral','blue','violet','mint','amber','pink'][Math.abs(String(c.id).charCodeAt(0)) % 6],
          online: existing?.online || false, lastSeenAt: c.peer_last_seen_at || existing?.lastSeenAt || null, time: c.last_message_at ? new Date(c.last_message_at).toLocaleDateString() : 'New',
          unread: Number(c.unread_count || 0), group: Boolean(c.is_group), role: c.my_role || 'member', peerId: c.peer_id, archived: Boolean(c.is_archived), restricted: Boolean(c.is_restricted), secretEnabled: Boolean(c.secret_enabled), blocked: Boolean(c.is_blocked), preview: conversationPreview(c.last_message),
          messages: existing?.messages || [],
        };
      }));
      setChatError('');
    } catch (error) { setChatError(error.message); }
  }

  const openInviteManager = async () => {
    setInviteOpen(true); setInviteUrl(''); setInviteError('');
    setInviteType(active?.group ? 'group' : 'private');
    setInviteGroupId(active?.group ? active.id : (chats.find(chat => chat.group)?.id || ''));
    try { const { invites = [] } = await api.guestInvites(); setInviteItems(invites); }
    catch (error) { setInviteError(error.message); }
  }
  const createGuestInvite = async () => {
    if (inviteType === 'group' && !inviteGroupId) { setInviteError('Choose a group first.'); return; }
    setInviteLoading(true); setInviteError(''); setInviteUrl('');
    try {
      const { invite } = await api.createGuestInvite(inviteType, inviteType === 'group' ? inviteGroupId : undefined, Number(inviteExpiry));
      const token = invite.url.split('/').pop();
      setInviteUrl(window.location.origin + '/guest/' + token);
      const { invites = [] } = await api.guestInvites(); setInviteItems(invites);
    } catch (error) { setInviteError(error.message); }
    finally { setInviteLoading(false); }
  }
  const revokeGuestInvite = async (id) => {
    if (!window.confirm('Revoke this guest invite link? Anyone using it will lose access.')) return;
    setInviteLoading(true); setInviteError('');
    try { await api.revokeGuestInvite(id); const { invites = [] } = await api.guestInvites(); setInviteItems(invites); }
    catch (error) { setInviteError(error.message); }
    finally { setInviteLoading(false); }
  }
  const copyGuestInvite = async () => {
    try { await navigator.clipboard.writeText(inviteUrl); setInviteError('Link copied. Share it with your guest.'); }
    catch { setInviteError('Copy was blocked by the browser. Select and copy the link manually.'); }
  }

  const shareGuestInvite = async () => {
    if (!inviteUrl) return;
    try {
      if (navigator.share) await navigator.share({ title: 'Join me on ONTORS Messenger', text: 'You are invited to join our conversation on ONTORS Messenger.', url: inviteUrl });
      else { await navigator.clipboard.writeText(inviteUrl); setInviteError('Invite link copied. You can now share it with your friends.'); }
    } catch (error) {
      if (error.name !== 'AbortError') setInviteError('Unable to open sharing. Please copy the invite link instead.');
    }
  }

  const changeTheme = (name) => {
    setTheme(name)
    localStorage.setItem('ontors-theme', name)
    setShowThemes(false)
  }
  const currentTheme = themes.find(t => t[0] === theme) || themes[0]
  const changeProfilePhoto = (file) => { if (!file) return; setProfileError(''); setProfileCropFile(file); if (profileFileRef.current) profileFileRef.current.value = ''; }
  const saveCroppedProfilePhoto = async (file) => { setProfileBusy(true); setProfileError(''); try { const result = await api.uploadProfilePhoto(file); setUser(prev => ({ ...prev, avatarUrl: result.avatarUrl })); setProfileCropFile(null); } catch (error) { setProfileError(error.message); } finally { setProfileBusy(false); } }
  const logout = async () => { try { await api.logout() } finally { setUser(null); setShowProfile(false) } }

  if (authLoading) return <div className="auth-loading"><div className="auth-loading-card"><div className="auth-loading-brand"><img className="auth-loading-logo" src={appLogo} alt="" /><div className="auth-loading-wordmark"><strong>ONTORS</strong><span>MESSENGER</span></div></div><span className="auth-spinner"/><small>Loading your secure space…</small></div></div>
  if (!user) return <AuthScreen onAuthenticated={setUser} />

  return (
    <div className={`app-shell theme-${theme.toLowerCase()}`} style={{ '--accent': currentTheme[2] }}>
      {showCameraTools && <CameraToolsModal onClose={() => setShowCameraTools(false)} onSend={sendMediaFile}/>}
      <aside className="rail">
        <button className="brand-mark" aria-label="ONTORS Messenger"><img src={appLogo} alt="" /><i /></button>
        <div className="rail-main">
          <button className={tab === 'chats' ? 'rail-btn selected' : 'rail-btn'} onClick={() => setTab('chats')} title="Messages"><MessageCircle /><b /></button>
          <button className={tab === 'people' ? 'rail-btn selected' : 'rail-btn'} onClick={() => setTab('people')} title="People"><Users /></button>
          <button className={tab === 'calls' ? 'rail-btn selected' : 'rail-btn'} onClick={() => setTab('calls')} title="Calls"><Phone /></button>
          <button className={showSoundSettings ? 'rail-btn selected' : 'rail-btn'} onClick={() => setShowSoundSettings(true)} title="Sound settings" aria-label="Open sound settings"><Volume2 /></button>
        </div>
        <div className="rail-bottom">
          <button className="rail-btn" onClick={() => setShowThemes(true)} title="Themes"><Palette /></button>
          <button className="rail-btn" onClick={() => setShowProfile(true)} title="Settings"><Settings /></button>
          <button className="my-avatar" onClick={() => setShowProfile(true)} aria-label="Open your profile">{user.avatarUrl ? <img src={user.avatarUrl} alt="" onError={event => event.currentTarget.remove()} /> : (user.displayName || 'U').split(/\s+/).slice(0,2).map(part => part[0]).join('').toUpperCase()}<span /></button>
        </div>
      </aside>

      <section className={`inbox-panel ${mobileChat ? 'mobile-hidden' : ''}`}>
        <header className="inbox-header">
          <div className="inbox-brand"><div className="inbox-brand-line"><img src={appLogo} alt="" /><span className="inbox-brand-name"><strong>ONTORS</strong><small>MESSENGER</small></span></div><h1>Messages<span className="live-dot" /></h1></div>
          <button className="icon-button new-chat" title="New message" onClick={() => setNewChatOpen(true)}><Plus /></button>
        </header>
        <div className="search-box"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search conversations..." /><kbd>⌘ K</kbd></div>
        <div className="inbox-tabs"><button className={tab === "chats" ? "active" : ""} onClick={() => setTab("chats")}>Inbox</button><button className={tab === "archive" ? "active" : ""} onClick={() => setTab("archive")}>Archive</button><button className={tab === "restricted" ? "active" : ""} onClick={() => setTab("restricted")}>Restricted</button><button className={tab === "groups" ? "active" : ""} onClick={() => setTab("groups")}>Groups</button></div>
        <div className="conversation-list">
          <div className="section-label">YOUR CONVERSATIONS <MessageCircle size={12}/></div>
          {chatLoading && <div className="empty-search">Loading your conversations…</div>}
          {!chatLoading && filtered.map(c => <Conversation key={c.id} chat={c} active={activeId === c.id} deleting={deletingChatId === c.id} onClick={() => setActive(c.id)} onDelete={() => deleteChatFromList(c)} />)}
          {!chatLoading && filtered.length === 0 && <div className="empty-search">{chatError || 'No conversations yet. Start a new chat to begin.'}</div>}
        </div>
        <footer className="inbox-footer"><div className="sync-indicator"><span/> All messages synced</div><div className="inbox-footer-actions"><button onClick={refreshConversations}><RefreshCw size={13}/> Refresh</button><button onClick={() => setShowThemes(true)}><Sparkles size={14}/> Personalize</button></div></footer>
      </section>

      <main className={`chat-panel ${mobileChat ? 'mobile-visible' : ''}`}>
        <header className="chat-header">
          <button className="mobile-back icon-button" onClick={() => setMobileChat(false)}><ArrowLeft/></button>
          <button type="button" className="chat-profile-trigger" onClick={() => active && (active.group ? openGroupMembers() : setProfilePanelOpen(true))} aria-label="Open profile">
            {active ? <Avatar person={active}/> : <div className="avatar blue">O</div>}
          </button>
          <div className={`chat-person ${active?.group ? "group-chat-person" : ""}`} onClick={() => active && (active.group ? openGroupMembers() : setProfilePanelOpen(true))} role={active ? "button" : undefined} tabIndex={active ? 0 : undefined} onKeyDown={e => { if (active && (e.key === "Enter" || e.key === " ")) active.group ? openGroupMembers() : setProfilePanelOpen(true) }}><strong>{active?.name || 'Welcome to ONTORS Messenger'}</strong><span>{active ? (active.group ? 'Group conversation' : active.online ? '🟢 Active now' : formatLastSeen(active.lastSeenAt)) : 'Select a conversation to start chatting'}</span></div>
          <div className="header-actions"><button className="icon-button invite-link-button" title="Create guest invite link" onClick={openInviteManager}><Link2/></button><button className="icon-button audio-call-button" title={active?.group ? 'Group audio call (up to 12)' : 'Personal audio call'} disabled={!active || Boolean(callState)} onClick={() => startConversationCall('audio')}><PhoneCall/></button><button className="icon-button video-call-button" title={active?.group ? 'Group video call (up to 8)' : 'Personal video call'} disabled={!active || Boolean(callState)} onClick={() => startConversationCall('video')}><Video/></button><span className="action-divider"/><button className={`icon-button chat-more-button ${showChatActions ? "is-open" : ""}`} title="Chat options" aria-label="Chat options" aria-expanded={showChatActions} onClick={openChatActions}><MoreHorizontal/></button></div>
        </header>
        <div className="chat-scroll" ref={chatScrollRef}>
          {active ? <div className="conversation-intro"><Avatar person={active} size="large"/><h2>{active.name}</h2><p>{active.group ? 'A shared space for the team' : active.handle}</p><span className="secure-label"><ShieldCheck size={13}/> Secure account session</span></div> : <div className="empty-search">Your real conversations will appear here.</div>}
          <div className="date-divider"><span>TODAY</span></div>
          
          <div className="message-stack">
            {(active?.messages || []).filter(m => !m.expiresAt || Date.parse(m.expiresAt) > clockNow).map((m, i) => <div key={m.id || i} id={'message-' + m.id} className={`message-row ${m.from === 'me' ? 'outgoing' : 'incoming'} ${highlightedMessageId === m.id ? 'message-highlighted' : ''}`} onContextMenu={e => { e.preventDefault(); setDeleteMenuId(m.id) }} onTouchStart={() => { window.clearTimeout(window.__ontorsLongPress); window.__ontorsLongPress = window.setTimeout(() => setDeleteMenuId(m.id), 550) }} onTouchEnd={() => window.clearTimeout(window.__ontorsLongPress)} onTouchMove={() => window.clearTimeout(window.__ontorsLongPress)}>
              {m.from !== 'me' && <div className="message-avatar">{m.avatarUrl ? <img src={m.avatarUrl} alt={m.name || 'Profile'} /> : (m.name || active.avatar)[0]}</div>}<div className="message-content">{m.name && <span className="sender-name">{m.name}</span>}{m.replyToId && <button type="button" className="message-reply-quote" onClick={() => jumpToMessage(m.replyToId)}><strong>{m.replySender || 'Reply'}</strong><span>{m.replyText || 'Original message unavailable'}</span></button>}{editingMessageId === m.id ? <div className="message-edit-box"><textarea value={editingMessageText} maxLength={5000} onChange={e => setEditingMessageText(e.target.value)} aria-label="Edit message" /><div><button type="button" onClick={() => { setEditingMessageId(null); setEditingMessageText('') }}>Cancel</button><button type="button" disabled={!editingMessageText.trim()} onClick={() => saveEditedMessage(m)}>Save</button></div></div> : <div className={`bubble ${String(m.text || '').startsWith('ONTORS_MEDIA:') ? 'media-bubble' : ''} ${!m.deleted && !m.uploading ? emojiOnlyClass(m.text) : ''}`}>{(() => { if (m.deleted) return 'This message was deleted'; if (m.uploading) return <div className="media-upload-preview">{m.mediaType === 'image' ? <img src={m.localUrl} alt="Uploading photo" /> : m.mediaType === 'video' ? <video src={m.localUrl} muted playsInline /> : <span className="media-upload-file-icon"><Mic size={22}/></span>}<div className="media-upload-overlay"><strong>{m.uploadLabel === 'Photo' ? 'Sending photo' : m.uploadLabel === 'Video' ? 'Sending video' : 'Sending voice message'}</strong><div className="media-upload-track"><i style={{ width: `${m.uploadProgress || 0}%` }} /></div><small>{m.uploadProgress || 0}% · Uploading</small><button type="button" className="media-upload-cancel" onClick={() => cancelMediaUpload(m.id)}><X size={14}/> Cancel</button></div></div>; if (String(m.text || '').startsWith('ONTORS_CALL:')) { try { const call = JSON.parse(String(m.text).slice(12)); const statusLabels = { completed: 'Call ended', declined: 'Call declined', missed: 'Missed call', cancelled: 'Call cancelled' }; const label = statusLabels[call.status] || 'Call'; const duration = `${Math.floor((call.duration || 0) / 60)}:${String((call.duration || 0) % 60).padStart(2, '0')}`; return <div className="call-history-card"><span className="call-history-icon">{call.mode === 'video' ? <Video size={18}/> : <PhoneCall size={18}/>}</span><span><strong>{label}</strong><small>{call.mode === 'video' ? 'Video call' : 'Audio call'}{call.status === 'completed' ? ` · ${duration}` : ''}</small></span></div> } catch { return 'Call history unavailable' } } if (!String(m.text || '').startsWith('ONTORS_MEDIA:')) return m.text; try { const media = JSON.parse(String(m.text).slice(13)); return media.kind === 'image' ? <a href={media.url} target="_blank" rel="noreferrer"><img className="chat-media-image" src={media.url} alt={media.name || 'Shared photo'} loading="lazy" /></a> : media.kind === 'video' ? <video className="chat-media-video" src={media.url} controls preload="metadata" /> : <VoiceMessagePlayer src={media.url} /> } catch { return 'Media unavailable'; } })()}</div>}
                {m.edited && <span className="message-edited-label">Edited</span>}
                 {!!m.reactions?.length && <div className="message-reactions-wrap"><div className="message-reactions" aria-label="Message reactions">{m.reactions.map(reaction => <button type="button" key={reaction.emoji} className={reaction.reacted ? 'message-reaction active' : 'message-reaction'} onClick={event => handleReactionClick(event, m, reaction)} onPointerUp={event => handleReactionPointerUp(event, m, reaction)} onDoubleClick={event => { event.preventDefault(); event.stopPropagation(); if (reaction.reacted) reactToMessage(m, reaction.emoji) }} title={reaction.reacted ? "Double-click to remove your reaction" : "Click to see who reacted"} aria-label={reaction.emoji + ', ' + reaction.count + ' reactions. Click to see who reacted; double-click to remove your reaction if yours'}><span className="reaction-count-line">{reaction.emoji} <b>{reaction.count}</b></span></button>)}</div>{reactionDetails?.messageId === m.id && (() => { const selected = m.reactions.find(item => item.emoji === reactionDetails.emoji); const people = selected?.users || []; return <div className="reaction-details" role="dialog" aria-label="People who reacted"><strong>{selected?.emoji} Reactions</strong>{people.length ? people.map((person, index) => <span key={person.user_id || person.id || index}>{person.display_name || person.username || 'Unknown user'}</span>) : <span>No reaction details available</span>}</div> })()}</div>}
                {reactionBurst?.messageId === m.id && <div className="reaction-fly-burst" aria-hidden="true">{Array.from({ length: 9 }, (_, index) => <span key={`${reactionBurst.key}-${index}`} style={{ '--fly-index': index }}>{reactionBurst.emoji}</span>)}</div>}{reactionPickerId === m.id && <div className={`message-reaction-picker ${reactionPickerExpanded ? 'expanded' : ''}`}><div className="message-reaction-quick">{['❤️','😂','👍','😮','😢','😡'].map(emoji => <button type="button" key={emoji} aria-label={`React ${emoji}`} onClick={() => reactToMessage(m, emoji)}>{emoji}</button>)}<button type="button" className="reaction-more-button" title="All emojis" aria-label="Show all emojis" aria-expanded={reactionPickerExpanded} onClick={() => setReactionPickerExpanded(value => !value)}><Plus size={18}/></button></div>{reactionPickerExpanded && <div className="message-reaction-all" role="group" aria-label="All reaction emojis">{Object.values(emojiCategories).flatMap(list => list.split(/\s+/)).filter(Boolean).map((emoji, index) => <button type="button" key={`${emoji}-${index}`} aria-label={`React ${emoji}`} onClick={() => reactToMessage(m, emoji)}>{pickerEmojiContent(emoji)}</button>)}</div>}</div>}<div className="message-meta">{m.expiresAt && <span className="secret-countdown">Secret · {Math.max(0,Math.ceil((Date.parse(m.expiresAt)-clockNow)/1000))}s</span>}{m.time}<div className="message-hover-actions">{!m.deleted && <button type="button" className="message-react-shortcut" title="React to message" aria-label="React to message" onClick={() => { setReactionPickerExpanded(false); setReactionPickerId(current => current === m.id ? null : m.id); setDeleteMenuId(null) }}><Smile size={16}/></button>}{m.from === 'me' && m.id === lastOutgoingMessageId && !m.uploading && <span className={`message-delivery-status ${m.seen ? 'seen' : 'sent'}`} title={m.seen ? 'Seen' : 'Sent'}>{m.seen ? <CheckCheck size={13}/> : <Check size={13}/>}<small>{m.seen ? 'Seen' : 'Sent'}</small></span>}{m.from === 'me' && m.id === lastOutgoingMessageId && m.seen && m.seenByAvatarUrl && <img className="seen-avatar" src={m.seenByAvatarUrl} alt="Seen" title="Seen" />}{!m.deleted && <div className="message-menu-wrap">
                  <button type="button" className="message-delete" title="Message options" aria-label="Message options" aria-expanded={deleteMenuId === m.id} onClick={() => setDeleteMenuId(current => current === m.id ? null : m.id)}><MoreHorizontal size={16}/></button>
                  {deleteMenuId === m.id && <div className="message-delete-menu" role="menu">
                    <button type="button" role="menuitem" onClick={() => { setReactionPickerExpanded(false); setReactionPickerId(reactionPickerId === m.id ? null : m.id); setDeleteMenuId(null) }}><Smile size={15}/><span>React</span></button>
                    {m.from === 'me' && !String(m.text || '').startsWith('ONTORS_MEDIA:') && <button type="button" role="menuitem" onClick={() => beginEditMessage(m)}><span>Edit message</span></button>}
                    <button type="button" role="menuitem" onClick={() => startReply(m)}><Reply size={15}/><span>Reply</span></button>
                    <button type="button" role="menuitem" onClick={() => { navigator.clipboard?.writeText(m.text || "").catch(() => {}); setDeleteMenuId(null) }}><Copy size={15}/><span>Copy</span></button>
                    <button type="button" role="menuitem" disabled={deletingMessageId === m.id} onClick={() => deleteOneMessage(m, false)}><Trash2 size={15}/><span>Delete for me</span></button>
                    {m.from === 'me' && <button type="button" role="menuitem" className="delete-everyone-option" disabled={deletingMessageId === m.id} onClick={() => deleteOneMessage(m, true)}><Users size={15}/><span>Delete for everyone</span></button>}
                  </div>}
                </div>}</div></div></div>
              
            </div>)}
          </div>
          {remoteTypers.length > 0 && <div className="typing-indicator" role="status" aria-label={`${remoteTypers.map(person => person.displayName).join(", ")} is typing`}>{remoteTypers.map(person => <div className="typing-person" key={person.userId}><Avatar person={person} size="small" /><span className="typing-name">{person.displayName}</span></div>)}<div className="typing-dots" aria-hidden="true"><i/><i/><i/></div></div>}
          {chatError && <div className="chat-error">{chatError}</div>}
        </div>
        <form className="composer" onSubmit={sendMessage}>
          {replyingTo && <div className="reply-composer-preview"><div><strong>{"Replying to " + (replyingTo.from === "me" ? "yourself" : (replyingTo.name || active?.name || "message"))}</strong><span>{replyingTo.deleted ? "This message was deleted" : String(replyingTo.text || "").slice(0, 180)}</span></div><button type="button" onClick={() => setReplyingTo(null)} aria-label="Cancel reply"><X size={17}/></button></div>}
          <input ref={imageFileRef} className="media-file-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e => { sendMediaFile(e.target.files?.[0]); e.target.value = '' }} />
          <input ref={cameraCaptureRef} className="media-file-input" type="file" accept="image/*,video/*" capture="environment" onChange={e => { sendMediaFile(e.target.files?.[0]); e.target.value = '' }} />
          <input ref={videoFileRef} className="media-file-input" type="file" accept="video/mp4,video/webm,video/quicktime" onChange={e => { sendMediaFile(e.target.files?.[0]); e.target.value = '' }} />
          {(recordingVoice || voicePreview) && <div className="voice-recording-panel">
            <div className="voice-recording-status"><span className={recordingVoice && !voicePaused ? 'voice-live-dot' : 'voice-idle-dot'} />{recordingVoice ? (voicePaused ? 'Paused' : 'Recording') : 'Preview'}</div>
            <div className="voice-waveform" aria-label="Voice waveform">{Array.from({ length: 30 }, (_, index) => <i key={index} style={{ '--bar-height': `${18 + ((index * 17 + voiceDuration * 7) % 27)}%` }} />)}</div>
            <time>{String(Math.floor(voiceDuration / 60)).padStart(2, '0')}:{String(voiceDuration % 60).padStart(2, '0')}</time>
            {recordingVoice ? <>
              <button type="button" title={voicePaused ? 'Resume' : 'Pause'} onClick={toggleVoiceRecording}>{voicePaused ? <Play size={16}/> : <Pause size={16}/>}</button>
              <button type="button" title="Finish recording" onClick={finishVoiceRecording}><Check size={17}/></button>
              <button type="button" title="Discard recording" onClick={cancelVoiceRecording}><Trash2 size={16}/></button>
            </> : <>
              
              <button type="button" title="Discard voice message" onClick={clearVoicePreview}><Trash2 size={16}/></button>
              <button type="button" className="voice-send-button" title="Send voice message" disabled={sending} onClick={sendVoicePreview}><Send size={16}/></button>
              <VoiceMessagePlayer src={voicePreview?.url || ''} />
            </>}
          </div>}
          <div className="composer-tools"><button type="button" className="composer-camera-button" title="Take a photo or video" aria-label="Open camera to take a photo or video" disabled={!active || sending} onClick={() => setShowCameraTools(true)}><Camera/></button><button type="button" title="Send video" aria-label="Attach video" disabled={!active || sending} onClick={() => videoFileRef.current?.click()}><Paperclip/></button><button type="button" title="Send image" aria-label="Attach image" disabled={!active || sending} onClick={() => imageFileRef.current?.click()}><Image/></button></div>
          <input ref={composerInputRef} value={message} onChange={e => {
            const value = e.target.value
            setMessage(value)
            if (socketRef.current?.readyState === WebSocket.OPEN) {
              socketRef.current.send(JSON.stringify({ type: "typing", isTyping: Boolean(value.trim()) }))
              clearTimeout(localTypingTimerRef.current)
              if (value.trim()) localTypingTimerRef.current = setTimeout(() => {
                if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify({ type: "typing", isTyping: false }))
              }, 3000)
            }
          }} onBlur={() => { clearTimeout(localTypingTimerRef.current); if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify({ type: 'typing', isTyping: false })) }} disabled={!active || sending} placeholder={active ? `Message ${active.name.split(' ')[0]}...` : 'Choose a conversation first'} />
          <div className="composer-actions">
            <button type="button" className="composer-emoji-button" onClick={() => setShowEmoji(v => !v)} title="Emoji" aria-label="Emoji"><Smile/></button>
            <button type="button" title={recordingVoice ? (voicePaused ? "Resume recording" : "Pause recording") : voicePreview ? "Discard preview" : "Record voice message"} className={recordingVoice ? "recording-button" : ""} onClick={toggleVoiceRecording} disabled={!active || sending}><Mic/></button>
            {message.trim()
              ? <button className="send-button" type="submit" disabled={!active || sending} title="Send" aria-label="Send"><Send size={17}/></button>
              : <div className="composer-like-wrap">
                  {quickReactionOpen && <div className="composer-quick-reactions" role="group" aria-label="Choose a quick reaction">{['❤️','😂','👍','😮','😢','😡'].map(emoji => <button type="button" key={emoji} onClick={() => sendComposerLike(emoji)} aria-label={`Send ${emoji}`}>{emoji}</button>)}</div>}
                  <button type="button" className="composer-like-button" disabled={!active || sending} title="Like (hold for more reactions)" aria-label="Send Like" onPointerDown={handleComposerLikePointerDown} onPointerUp={handleComposerLikePointerEnd} onPointerLeave={handleComposerLikePointerEnd} onPointerCancel={handleComposerLikePointerEnd} onContextMenu={event => event.preventDefault()} onClick={() => { if (quickReactionLongPressRef.current) { quickReactionLongPressRef.current = false; return } if (quickReactionOpen) { setQuickReactionOpen(false); return } sendComposerLike('👍') }}>👍</button>
                </div>}
          </div>
          {showEmoji && <section className="emoji-picker" aria-label="Emoji picker">
            <div className="emoji-picker-top"><strong>Emoji</strong><button type="button" className="emoji-close" onClick={() => setShowEmoji(false)} aria-label="Close emoji picker">×</button></div>
            <input className="emoji-search" value={emojiSearch} onKeyDown={e => { if (e.key === "Enter") e.preventDefault() }} onChange={e => setEmojiSearch(e.target.value)} placeholder="Search emoji or category…" aria-label="Search emoji" />
            <div className="emoji-categories">
              {['Smileys','People','Animals','Nature','Food','Travel','Activities','Objects','Symbols','Flags','Recent','Favorites'].map(category => <button type="button" key={category} className={emojiCategory === category ? 'active' : ''} onClick={() => {setEmojiCategory(category); setEmojiSearch('')}}>{category}</button>)}
            </div>
            <div className="emoji-grid">
              {(emojiSearch.trim()
                ? Object.entries(emojiCategories).filter(([category]) => category.toLowerCase().includes(emojiSearch.trim().toLowerCase())).flatMap(([, list]) => list.split(' '))
                    .concat(Object.values(emojiCategories).flatMap(list => list.split(' ')).filter(emoji => emoji.includes(emojiSearch.trim())))
                : emojiCategory === 'Recent' ? recentEmojis
                : emojiCategory === 'Favorites' ? favoriteEmojis
                : (emojiCategories[emojiCategory] || '').split(' ')
              ).filter((emoji, index, all) => emoji && all.indexOf(emoji) === index).map(emoji => <div className="emoji-cell" key={emoji}>
                <button type="button" className="emoji-choice" title={emoji} onClick={() => {setMessage(value => { const nextMessage = value + emoji; requestAnimationFrame(() => { const input = composerInputRef.current; if (input) input.scrollLeft = input.scrollWidth; }); return nextMessage }); setRecentEmojis(previous => {const next = [emoji, ...previous.filter(item => item !== emoji)].slice(0, 32); localStorage.setItem('ontors-recent-emojis', JSON.stringify(next)); return next})}}>{pickerEmojiContent(emoji)}</button>
                <button type="button" className={favoriteEmojis.includes(emoji) ? 'emoji-favorite saved' : 'emoji-favorite'} title={favoriteEmojis.includes(emoji) ? 'Remove favorite' : 'Add favorite'} onClick={() => setFavoriteEmojis(previous => {const next = previous.includes(emoji) ? previous.filter(item => item !== emoji) : [...previous, emoji]; localStorage.setItem('ontors-favorite-emojis', JSON.stringify(next)); return next})}>★</button>
              </div>)}
              {emojiCategory === 'Favorites' && !favoriteEmojis.length && !emojiSearch && <p className="emoji-empty">Tap ★ on any emoji to save it here.</p>}
              {emojiCategory === 'Recent' && !recentEmojis.length && !emojiSearch && <p className="emoji-empty">Your recently used emoji will appear here.</p>}
            </div>
          </section>}
        </form>
        <div className="composer-hint">Press <kbd>Enter</kbd> to send <span>•</span> <kbd>Shift + Enter</kbd> for a new line</div>
      </main>

      {profilePanelOpen && active && <><button className="profile-panel-dismiss" aria-label="Close profile" onClick={() => setProfilePanelOpen(false)} /><section className="conversation-profile-panel" role="dialog" aria-modal="true" aria-label="Conversation profile">
        <div className="chat-actions-heading"><span>Profile</span><button type="button" onClick={() => setProfilePanelOpen(false)} aria-label="Close"><X size={16}/></button></div>
        <div className="conversation-profile-hero"><Avatar person={active} size="large"/><h2>{active.name}</h2><p>{active.handle || (active.group ? 'Group conversation' : active.online ? 'Active now' : formatLastSeen(active.lastSeenAt))}</p></div>
        <div className="chat-actions-divider"/>
        <button role="menuitem" disabled={chatActionBusy} onClick={() => { setProfilePanelOpen(false); runChatAction("archive") }}><Archive/><span><strong>{active.archived ? "Unarchive" : "Archive"}</strong><small>{active.archived ? "Move this chat back to Inbox" : "Move this chat out of Inbox"}</small></span></button>
        <button role="menuitem" disabled={chatActionBusy} onClick={() => { setProfilePanelOpen(false); runChatAction("restrict") }}><Shield/><span><strong>{active.restricted ? "Unrestrict" : "Restrict"}</strong><small>{active.restricted ? "Restore this conversation" : "Keep this chat out of your main Inbox"}</small></span></button>
        <button role="menuitem" disabled={chatActionBusy} onClick={() => { setProfilePanelOpen(false); runChatAction("secret") }}><LockKeyhole/><span><strong>Secret chat {active.secretEnabled ? "On" : "Off"}</strong><small>{active.secretEnabled ? "Turn off secret mode" : "Turn on disappearing messages"}</small></span></button>
        {!active.group && <button role="menuitem" disabled={chatActionBusy} onClick={() => { setProfilePanelOpen(false); runChatAction("block") }}><Ban/><span><strong>{active.blocked ? "Unblock" : "Block"}</strong><small>{active.blocked ? "Allow this person to contact you" : "Stop this person from contacting you"}</small></span></button>}
        <button role="menuitem" className="danger-action" disabled={chatActionBusy} onClick={() => { setProfilePanelOpen(false); runChatAction("delete") }}><Trash2/><span><strong>Delete conversation</strong><small>Remove this conversation from your inbox</small></span></button>
      </section></>}
      {showChatActions && active && <><button className="chat-menu-dismiss" aria-label="Close chat options" onClick={() => setShowChatActions(false)} /><section className="chat-actions-menu" role="menu" aria-label="Conversation options">
        <div className="chat-actions-heading"><span>Conversation options</span><button onClick={() => setShowChatActions(false)} aria-label="Close"><X size={16}/></button></div>
        <div className="chat-actions-identity"><Avatar person={active}/><span><strong>{active.name}</strong><small>{active.group ? "Group conversation" : "Private conversation"}</small></span></div>
        <div className="chat-actions-divider"/>
        <button role="menuitem" disabled={chatActionBusy} onClick={() => runChatAction("archive")}><Archive/><span><strong>{active.archived ? "Unarchive" : "Archive"}</strong><small>{active.archived ? "Move this chat back to Inbox" : "Move this chat out of Inbox"}</small></span></button>
        <button role="menuitem" disabled={chatActionBusy} onClick={() => runChatAction("restrict")}><Shield/><span><strong>{active.restricted ? "Unrestrict" : "Restrict"}</strong><small>{active.restricted ? "Restore this conversation" : "Keep this chat out of your main Inbox"}</small></span></button>
        <button role="menuitem" disabled={chatActionBusy} onClick={() => runChatAction("secret")}><LockKeyhole/><span><strong>Secret chat {active.secretEnabled ? "On" : "Off"}</strong><small>{active.secretEnabled ? "Turn off secret mode" : "Turn on disappearing messages"}</small></span><i className={active.secretEnabled ? "chat-action-switch enabled" : "chat-action-switch"}/></button>
        {!active.group && <button role="menuitem" disabled={chatActionBusy} onClick={() => runChatAction("block")}><Ban/><span><strong>{active.blocked ? "Unblock" : "Block"}</strong><small>{active.blocked ? "Allow this person to contact you" : "Stop this person from contacting you"}</small></span></button>}
        <div className="chat-actions-divider"/>
        <button role="menuitem" className="danger-action" disabled={chatActionBusy} onClick={() => runChatAction("delete")}><Trash2/><span><strong>Delete entire chat</strong><small>Remove this conversation from your inbox</small></span></button>
        {chatActionBusy && <div className="chat-action-progress">Updating conversation…</div>}
      </section></>}
      {pendingChatAction && <div className="safety-confirm-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setPendingChatAction(null) }}><section className="safety-confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="safety-confirm-title"><div className="safety-confirm-icon">⚠️</div><span className="safety-confirm-eyebrow">ONTORS MESSENGER · SAFETY CHECK</span><h2 id="safety-confirm-title">{pendingChatAction.action === 'delete' || pendingChatAction.action === 'delete-list' ? 'Delete conversation?' : pendingChatAction.action === 'block' ? 'Block this person?' : pendingChatAction.action === 'archive' ? 'Archive this conversation?' : 'Restrict this conversation?'}</h2><p>{pendingChatAction.action === 'delete' || pendingChatAction.action === 'delete-list' ? 'This conversation will be removed from your inbox. Make sure you selected the right person.' : pendingChatAction.action === 'block' ? 'This person will no longer be able to contact you. Continue only if you are sure.' : pendingChatAction.action === 'archive' ? 'The conversation will move out of your main inbox. You can find it in Archive.' : 'This conversation will be moved to Restricted. You can undo this later.'}</p><strong className="safety-confirm-name">{pendingChatAction.name}</strong><div className="safety-confirm-actions"><button onClick={() => setPendingChatAction(null)}>Cancel</button><button className="safety-confirm-proceed" onClick={confirmPendingChatAction}>Yes, continue</button></div></section></div>}
      {chatToast && <div className="chat-action-toast"><CheckCircle2 size={17}/>{chatToast}</div>}
      {callPermissionAction && <div className="call-permission-backdrop" role="presentation"><section className="call-permission-card" role="alertdialog" aria-modal="true" aria-labelledby="call-permission-title"><img className="call-permission-logo" src={appLogo} alt="ONTORS Messenger logo"/><span className="call-permission-brand">ONTORS MESSENGER</span><div className="call-permission-warning-icon"><Shield size={24}/></div><h2 id="call-permission-title">Camera &amp; Microphone Permission Blocked</h2><p>Android/Chrome could not show the permission request. Close floating bubbles, chat heads, screen overlays or pop-up windows from other apps, then allow Camera and Microphone for Chrome.</p><ol><li>Close any floating bubble or overlay.</li><li>Open Chrome Settings → Site settings → Camera and Microphone.</li><li>Set both permissions to Allow, then try again.</li></ol><div className="call-permission-actions"><button type="button" className="call-permission-secondary" onClick={() => setCallPermissionAction(null)}>Close</button><button type="button" className="call-permission-retry" onClick={() => { const action = callPermissionAction; setCallPermissionAction(null); if (action === 'join') void joinIncomingCall(); else void startConversationCall(action.split(':')[1] || 'video') }}><RefreshCw size={16}/> Try Again</button></div></section></div>}
      {incomingCall && <section className="call-incoming-card" role="dialog" aria-label={`Incoming call from ${incomingCall.callerName}`}><div className="call-incoming-avatar"><Avatar person={{ displayName: incomingCall.callerName, avatarUrl: incomingCall.avatarUrl }} size="large"/></div><div className="call-incoming-profile"><strong>{incomingCall.callerName}</strong><small className="call-ringing-label">{incomingCall.mode === 'video' ? 'Video call' : 'Audio call'}</small></div><div className="call-incoming-actions"><button className="call-answer" onClick={joinIncomingCall}>Answer</button><button className="call-decline" onClick={() => { if (!active?.group) sendCallEvent({ type: 'call-reject', callId: incomingCall.callId }); stopCallTone(); setIncomingCall(null) }}>Decline</button></div></section>}
      {callState && <div className="call-overlay" onClick={() => {
        document.querySelectorAll('.call-remote-tile audio, .call-remote-tile video').forEach(media => {
          if (media.paused) media.play().catch(error => {
            if (error.name !== 'NotAllowedError') setChatError('Call playback could not start: ' + error.message)
          })
        })
      }}><div className="call-window"><div className="call-topline"><span className={callStatus === 'connected' ? 'call-live-dot' : 'call-pending-dot'}/>{callStatus === 'connected' ? 'CONNECTED' : callStatus === 'answered' ? 'ANSWERED · CONNECTING' : callStatus === 'failed' ? 'CONNECTION FAILED' : callStatus === 'connecting' ? 'CONNECTING' : 'CALLING'} <span className={`call-quality-badge is-${callConnectionQuality}`}><i/>{callConnectionQuality === 'good' ? 'Stable connection' : callConnectionQuality === 'recovering' ? 'Reconnecting…' : callConnectionQuality === 'poor' ? 'Connection issue' : 'Checking network'}</span> · {active?.group ? 'GROUP' : 'PERSONAL'} {callState.mode.toUpperCase()} CALL</div><h2>{active?.name || 'Conversation call'}</h2><p className="call-duration">{callStatus === 'connected' ? formatCallDuration(callState.startedAt) : callStatus === 'answered' ? 'They answered. Connecting audio and video…' : callStatus === 'failed' ? 'Could not establish media connection. Try again or change network.' : callStatus === 'connecting' ? 'Establishing secure connection…' : 'Ringing · waiting for answer'}</p><div className={`call-remote-grid${focusedCallParticipantId ? ' call-focused-grid' : ''}`}>{remoteStreams.map(item => <div className={`call-remote-tile${focusedCallParticipantId === item.userId ? ' call-focused-tile' : focusedCallParticipantId ? ' call-secondary-tile' : ''}`} key={item.userId} onClick={() => setFocusedCallParticipantId(current => current === item.userId ? null : item.userId)} role="button" tabIndex={0} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setFocusedCallParticipantId(current => current === item.userId ? null : item.userId) } }}>{callWhiteboards[item.userId] && <WhiteboardSurface elements={callWhiteboards[item.userId].elements} editable={false}/>}{callState.mode === 'video' || item.stream.getVideoTracks().some(track => track.readyState === 'live') ? <><video className="call-camera-video" autoPlay muted playsInline ref={node => { if (node) { node.autoPictureInPicture = true; node.disablePictureInPicture = false; if (node.srcObject !== item.stream) node.srcObject = item.stream; if (node.paused) node.play().catch(() => {}) } }} /><audio className="call-remote-audio" autoPlay playsInline ref={node => { if (node) { node.srcObject = item.stream; if (node.paused) node.play().catch(() => {}) } }} /></> : <audio className="call-remote-audio" autoPlay playsInline ref={node => { if (node) { if (node.srcObject !== item.stream) node.srcObject = item.stream; if (node.paused) node.play().catch(() => {}) } }} />}{(remoteCameraStates[item.userId] === false || !item.stream.getVideoTracks().some(track => track.readyState === 'live' && track.enabled)) && <div className="call-video-avatar"><Avatar person={{ displayName: item.name, avatarUrl: item.avatarUrl || (!active?.group ? callState.target?.avatarUrl : null) }} size="large"/></div>}<span>{item.name}</span>{item.stream.getVideoTracks().some(track => track.readyState === 'live') && <button type="button" className="call-video-fullscreen" aria-label={`View ${item.name}'s video fullscreen`} title="Full screen" onClick={event => { event.stopPropagation(); const tile = event.currentTarget.closest('.call-remote-tile'); const video = tile?.querySelector('video'); if (tile?.requestFullscreen) tile.requestFullscreen().catch(() => video?.webkitEnterFullscreen?.()); else video?.webkitEnterFullscreen?.(); }}>⛶</button>}</div>)}{callState.mode === 'video' && !remoteStreams.length && callState.target && <div className="call-remote-tile call-target-tile"><div className="call-video-avatar"><Avatar person={{ displayName: callState.target.name, avatarUrl: callState.target.avatarUrl }} size="large"/></div><span>{callState.target.name}</span><small>Calling…</small></div>}{callState.mode === 'video' && callRef.current.stream && <div className={`call-remote-tile call-self-tile${focusedCallParticipantId === user.id ? ' call-focused-tile' : focusedCallParticipantId ? ' call-secondary-tile' : ''}`} onClick={() => setFocusedCallParticipantId(current => current === user.id ? null : user.id)} role="button" tabIndex={0} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setFocusedCallParticipantId(current => current === user.id ? null : user.id) } }}><video className="call-camera-video" autoPlay muted playsInline ref={node => { if (node && node.srcObject !== callRef.current.stream) node.srcObject = callRef.current.stream }} />{callWhiteboards[user.id] && <WhiteboardSurface elements={callWhiteboards[user.id].elements} editable onChange={updateWhiteboard}/>}{!screenSharing && !cameraEnabled && <div className="call-video-avatar"><Avatar person={{ displayName: user.displayName, avatarUrl: user.avatarUrl }} size="large"/></div>}<span>You</span></div>}{screenSharing && <div className="call-remote-tile call-screen-preview"><video autoPlay muted playsInline ref={node => { if (node && node.srcObject !== callRef.current.screenStream) node.srcObject = callRef.current.screenStream }} /><span>{screenSharePaused ? 'Screen sharing paused' : 'Your screen'}{screenAudioSharing ? ' · Tab audio shared' : ' · Video only'}</span></div>}{callState.mode === 'audio' && <div className="call-audio-note"><div className="call-audio-participants">{remoteStreams.length ? remoteStreams.map(item => <div className="call-audio-person" key={item.userId}><Avatar person={{ displayName: item.name, avatarUrl: item.avatarUrl }} size="large"/><strong>{item.name}</strong></div>) : callState.target ? <div className="call-audio-person call-target-person"><Avatar person={{ displayName: callState.target.name, avatarUrl: callState.target.avatarUrl }} size="large"/><strong>{callState.target.name}</strong><small>{callRef.current.direction === 'outgoing' ? (callStatus === 'ringing' ? 'Calling…' : 'Waiting to connect') : 'On the call'}</small></div> : null}<div className="call-audio-person"><Avatar person={{ displayName: user.displayName, avatarUrl: user.avatarUrl }} size="large"/><strong>You</strong></div></div><span>Microphone is on</span></div>}</div><div className="call-controls"><button onClick={() => { const next = !callMuted; callRef.current.stream?.getAudioTracks().forEach(track => { track.enabled = !next }); setCallMuted(next) }}>{callMuted ? 'Unmute' : 'Mute'}</button>{callState.mode === 'video' && <button onClick={() => { const next = !cameraEnabled; callRef.current.stream?.getVideoTracks().forEach(track => { track.enabled = next }); sendCallEvent({ type: 'call-camera-state', callId: callRef.current.callId, enabled: next }); setCameraEnabled(next) }}>{cameraEnabled ? 'Camera off' : 'Camera on'}</button>}{callState.mode === 'video' && <button type="button" aria-pressed={cameraMirrorCorrection} title="Use this only if your camera source itself sends mirrored video" onClick={() => { const next = !cameraMirrorCorrection; if (callRef.current.videoProcessor?.mirrorRef) { callRef.current.videoProcessor.mirrorRef.current = next; try { localStorage.setItem(callRef.current.videoProcessor.storageKey, String(next)) } catch {} } setCameraMirrorCorrection(next) }}>{cameraMirrorCorrection ? 'Mirror correction on' : 'Fix camera mirror'}</button>}{callState.mode === 'video' && (callWhiteboards[user.id] ? <button className="call-whiteboard-toggle active" onClick={stopWhiteboard}>Close whiteboard</button> : <button className="call-whiteboard-toggle" onClick={startWhiteboard}>Whiteboard</button>)}{screenSharing && <button className={screenSharePaused ? 'call-share-button' : 'call-share-button is-sharing'} onClick={toggleScreenSharePause}>{screenSharePaused ? 'Resume share' : 'Pause share'}</button>}<button className={screenSharing ? 'call-share-button is-sharing' : 'call-share-button'} disabled={screenShareStarting} onClick={() => screenSharing ? stopScreenShare() : void startScreenShare()}>{screenSharing ? 'Stop sharing' : screenShareStarting ? 'Opening picker…' : 'Share screen'}</button>{callState.mode === 'video' && focusedCallParticipantId && <button type="button" className="call-equal-view-button" aria-label="Return to equal video layout" title="Equal view" onClick={() => setFocusedCallParticipantId(null)}><PanelsTopLeft size={18}/></button>}<button onClick={openCallPictureInPicture}>Mini view</button><button className="call-hangup" onClick={() => closeCall(true)}>Leave call</button></div></div></div>}
      {groupPhotoCropFile && <ProfilePhotoCropper file={groupPhotoCropFile} onCancel={() => setGroupPhotoCropFile(null)} onSave={saveCroppedGroupPhoto} busy={groupPhotoBusy} />}
      {groupMembersOpen && <div className="overlay" onClick={() => setGroupMembersOpen(false)}><section className="modal group-members-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-heading"><div><span className="eyebrow">GROUP DETAILS & SETTINGS</span><h2>{active?.name || "Group members"}</h2><p>{groupMembers.length} members in this conversation</p></div><button className="icon-button" onClick={() => setGroupMembersOpen(false)}><X/></button></div>
        {groupMembers.some(member => member.id === user.id && member.role === 'admin') && <div className="group-photo-editor"><button type="button" className={groupPhotoDragOver ? "group-photo-dropzone is-dragging" : "group-photo-dropzone"} onClick={() => groupPhotoInputRef.current?.click()} onDragOver={event => { event.preventDefault(); setGroupPhotoDragOver(true) }} onDragLeave={() => setGroupPhotoDragOver(false)} onDrop={event => { event.preventDefault(); setGroupPhotoDragOver(false); changeGroupPhoto(event.dataTransfer.files?.[0]) }} disabled={groupPhotoBusy}><Avatar person={{ displayName: active?.name, avatarUrl: active?.avatarUrl }} size="large"/><span><strong>{groupPhotoBusy ? "Uploading photo…" : "Change group photo"}</strong><small>Click or drag an image here · JPG, PNG, WebP · 5 MB max</small></span><Upload size={18}/></button><input ref={groupPhotoInputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={event => changeGroupPhoto(event.target.files?.[0])}/>{groupPhotoError && <div className="chat-error">{groupPhotoError}</div>}</div>}
        {groupMembers.some(member => member.id === user.id && member.role === 'admin') && <button className="group-rename-button" onClick={renameGroup} disabled={groupActionLoading}><Settings size={15}/> Rename group</button>}
        <section className="group-add-panel">
          <div className="group-add-heading"><div><strong>Add people</strong><small>{memberAddPolicy === "anyone" ? "All members can add people instantly." : "New member requests need admin approval."}</small></div><Users size={18}/></div>
          {groupMembers.some(member => member.id === user.id && member.role === "admin") && <label className="group-add-policy"><span>Who can add members?</span><select value={memberAddPolicy} disabled={groupActionLoading} onChange={event => changeGroupMemberAddPolicy(event.target.value)}><option value="admin_approval">Admin approval required</option><option value="anyone">Anyone can add instantly</option></select></label>}
          <div className="group-add-search"><Search size={16}/><input value={groupAddQuery} onChange={event => setGroupAddQuery(event.target.value)} placeholder="Search people by name or email…" /></div>
          {groupAddSelection.length > 0 && <div className="group-add-selected">{groupAddSelection.map(person => <button key={person.id} onClick={() => setGroupAddSelection(prev => prev.filter(item => item.id !== person.id))}>{person.displayName} <X size={12}/></button>)}</div>}
          {groupAddResults.length > 0 && <div className="group-add-results">{groupAddResults.map(person => <button key={person.id} onClick={() => setGroupAddSelection(prev => prev.some(item => item.id === person.id) ? prev.filter(item => item.id !== person.id) : [...prev, person])}><Avatar person={{displayName:person.displayName,avatarUrl:person.avatarUrl}}/><span><strong>{person.displayName}</strong><small>{person.email}</small></span><i>{groupAddSelection.some(item => item.id === person.id) ? "Selected" : "Add"}</i></button>)}</div>}
          {groupAddQuery.trim().length >= 2 && !groupAddResults.length && <small className="group-add-hint">No new people found.</small>}
          <button className="group-add-submit" disabled={!groupAddSelection.length || groupActionLoading} onClick={addSelectedGroupMembers}>{groupActionLoading ? "Working…" : memberAddPolicy === "anyone" || groupMembers.some(member => member.id === user.id && member.role === "admin") ? "Add to group" : "Request admin approval"}</button>
        </section>
        {groupMembers.some(member => member.id === user.id && member.role === "admin") && groupAddRequests.length > 0 && <section className="group-add-requests"><div className="group-add-heading"><div><strong>Pending approvals</strong><small>{groupAddRequests.length} request(s) waiting for an admin</small></div><span>{groupAddRequests.length}</span></div>{groupAddRequests.map(request => <div className="group-add-request" key={request.id}><div><strong>{request.targetName}</strong><small>Added by {request.requesterName}</small></div><button disabled={groupActionLoading} onClick={() => reviewGroupMemberRequest(request.id, "approve")}>Approve</button><button className="reject" disabled={groupActionLoading} onClick={() => reviewGroupMemberRequest(request.id, "reject")}>Decline</button></div>)}</section>}
        <div className="group-members-list">{groupMembersLoading ? <div className="empty-search">Loading members…</div> : groupMembers.map(member => <div className="group-member-row" key={member.id}><Avatar person={{ displayName: member.displayName, avatarUrl: member.avatarUrl, color: 'blue' }} /><span><strong>{member.displayName}</strong><small>{member.email}</small></span><i className={member.role === 'admin' ? 'group-role-admin' : 'group-role-member'}>{member.id === user.id ? 'You · ' : ''}{member.role === 'admin' ? 'Admin' : 'Member'}</i>{groupMembers.some(item => item.id === user.id && item.role === 'admin') && member.id !== user.id && <><div className="group-member-actions">{member.role === 'admin' ? <button className="group-role-button" disabled={groupActionLoading} onClick={() => changeGroupMemberRole(member, 'member')}>Remove admin</button> : <button className="group-role-button" disabled={groupActionLoading} onClick={() => changeGroupMemberRole(member, 'admin')}>Make admin</button>}<button className="group-remove-button" disabled={groupActionLoading} onClick={() => removeGroupMember(member)}>Remove</button></div><div className="group-member-mobile-menu"><button type="button" className="group-member-more" aria-label={`Actions for ${member.displayName}`} aria-expanded={groupMemberMenuId === member.id} onClick={() => setGroupMemberMenuId(current => current === member.id ? null : member.id)}><MoreHorizontal size={19}/></button>{groupMemberMenuId === member.id && <div className="group-member-menu-popover" role="menu"><button type="button" role="menuitem" disabled={groupActionLoading} onClick={() => { setGroupMemberMenuId(null); changeGroupMemberRole(member, member.role === 'admin' ? 'member' : 'admin') }}>{member.role === 'admin' ? 'Remove admin' : 'Make admin'}</button><button type="button" role="menuitem" className="danger" disabled={groupActionLoading} onClick={() => { setGroupMemberMenuId(null); removeGroupMember(member) }}>Remove</button></div>}</div></>}</div>)}</div>
        <div className="group-members-foot">Admins can rename the group, manage admin roles, and remove members. The group creator always remains an admin.</div>
      </section></div>}
      {newChatOpen && <div className="overlay" onClick={() => setNewChatOpen(false)}><section className="modal new-chat-modal" onClick={e => e.stopPropagation()}><div className="modal-heading"><div><span className="eyebrow">START A CONVERSATION</span><h2>New message</h2><p>Find someone by name or email address.</p></div><button className="icon-button" onClick={() => setNewChatOpen(false)}><X/></button></div><div className="new-chat-mode"><button className={newChatMode === 'direct' ? 'selected' : ''} onClick={() => setNewChatMode('direct')}>Direct message</button><button className={newChatMode === 'group' ? 'selected' : ''} onClick={() => setNewChatMode('group')}>Create group</button></div>{newChatMode === 'group' && <input className="group-title-input" value={groupTitle} onChange={e => setGroupTitle(e.target.value)} placeholder="Group name (optional)" />}<div className="new-chat-search"><Search size={17}/><input autoFocus value={newChatQuery} onChange={e => setNewChatQuery(e.target.value)} placeholder="Search people or email..." /></div>{newChatMode === 'group' && <div className="selected-people">{selectedPeople.map(person => <button key={person.id} onClick={() => toggleGroupPerson(person)}>{person.displayName} <X size={12}/></button>)}</div>}<div className="new-chat-results">{newChatLoading && <div className="empty-search">Searching…</div>}{!newChatLoading && newChatQuery.trim().length >= 2 && newChatResults.length === 0 && <div className="empty-search">No matching accounts found.</div>}{newChatResults.map(person => <button className={selectedPeople.some(item => item.id === person.id) ? "new-chat-person person-selected" : "new-chat-person"} key={person.id} onClick={() => newChatMode === 'group' ? toggleGroupPerson(person) : startConversation(person)}><Avatar person={{ displayName: person.displayName, avatarUrl: person.avatarUrl, color: 'blue' }} /><span><strong>{person.displayName}</strong><small>{person.email}</small></span>{newChatMode === 'group' && selectedPeople.some(item => item.id === person.id) ? <Check size={17}/> : <Plus size={17}/>}</button>)}{newChatQuery.trim().length < 2 && <div className="empty-search">Type at least 2 characters to search.</div>}</div>{newChatMode === 'group' && <button className="create-group-button" disabled={!selectedPeople.length} onClick={startGroupConversation}>Create group · {selectedPeople.length + 1}/500 members</button>}</section></div>}

      {inviteOpen && <div className="overlay" onClick={() => setInviteOpen(false)}><section className="modal guest-invite-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-heading"><div><span className="eyebrow">NO-ACCOUNT ACCESS</span><h2>Guest invite links</h2><p>Invite someone without email, password or OTP.</p></div><button className="icon-button" onClick={() => setInviteOpen(false)}><X/></button></div>
        <div className="guest-invite-types">
          <button className={inviteType === 'group' ? 'selected' : ''} onClick={() => {setInviteType('group');setInviteUrl('');setInviteError('')}} disabled={!chats.some(chat => chat.group && chat.role === 'admin')}>Group chat</button>
          <button className={inviteType === 'private' ? 'selected' : ''} onClick={() => {setInviteType('private');setInviteUrl('');setInviteError('')}}>Private chat</button>
        </div>
        {inviteType === 'group' && <label className="guest-invite-label">Select group<select value={inviteGroupId} onChange={e => setInviteGroupId(e.target.value)}><option value="">Choose a group</option>{chats.filter(chat => chat.group && chat.role === 'admin').map(chat => <option key={chat.id} value={chat.id}>{chat.name}</option>)}</select></label>}
        <label className="guest-invite-label">Link expires<select value={inviteExpiry} onChange={e => setInviteExpiry(Number(e.target.value))}><option value={1}>After 1 hour</option><option value={24}>After 24 hours</option><option value={168}>After 7 days</option><option value={0}>Never (until revoked)</option></select></label>
        <button className="create-group-button guest-create-link" onClick={createGuestInvite} disabled={inviteLoading || (inviteType === 'group' && !inviteGroupId)}>{inviteLoading ? 'Please wait…' : 'Create invite link'}</button>
        {inviteUrl && <>
          <div className="guest-created-link"><span>{inviteUrl}</span><button onClick={copyGuestInvite} title="Copy link" aria-label="Copy invite link"><Copy size={16}/></button></div>
          <section className="guest-invite-promo">
            <div className="guest-invite-promo-copy">
              <span className="guest-invite-promo-icon"><Users size={19}/></span>
              <div><h3>Invite Friends</h3><p>Bring your friends together. Share this link and invite them to join your conversation.</p></div>
            </div>
            <button className="guest-share-button" onClick={shareGuestInvite}><Share2 size={16}/> Share Invite</button>
          </section>
        </>}
        {inviteError && <div className="chat-error guest-invite-notice">{inviteError}</div>}
        <div className="guest-invite-list-title">YOUR ACTIVE & REVOKED LINKS</div>
        <div className="guest-invite-list">{inviteItems.map(item => <div className="guest-invite-item" key={item.id}><span><strong>{item.type === 'group' ? 'Group invite' : 'Private invite'}</strong><small>{item.title || 'Chat'} · {item.revokedAt ? 'Revoked' : item.expiresAt && Date.parse(item.expiresAt) < Date.now() ? 'Expired' : 'Active'}</small></span>{!item.revokedAt && (!item.expiresAt || Date.parse(item.expiresAt) > Date.now()) && <button disabled={inviteLoading} onClick={() => revokeGuestInvite(item.id)}>Revoke</button>}</div>)}</div>
        <p className="guest-invite-foot">{inviteType === 'group' ? 'Only group admins can create links. Guests can only access the selected group and chat with its members.' : 'Each guest gets a separate private room and can chat only with you.'} Copy the link now; for security, the full link is shown only when created.</p>
      </section></div>}
      {showThemes && <div className="overlay" onClick={() => setShowThemes(false)}><section className="modal theme-modal" onClick={e => e.stopPropagation()}><div className="modal-heading"><div><span className="eyebrow">MAKE IT YOURS</span><h2>Choose your theme</h2><p>Set the mood for every conversation.</p></div><button className="icon-button" onClick={() => setShowThemes(false)}><X/></button></div><div className="theme-grid">{themes.map(([name,bg,accent]) => <button key={name} className={`theme-option ${theme === name ? 'chosen' : ''}`} onClick={() => changeTheme(name)}><span className="theme-preview" style={{background:bg}}><i style={{background:accent}}/><i/><i/></span><span>{name}</span>{theme === name && <Check size={14}/>}</button>)}</div></section></div>}
      {supportOpen && <SupportCenter user={user} onClose={() => setSupportOpen(false)} />}
      {profileCropFile && <ProfilePhotoCropper file={profileCropFile} onCancel={() => setProfileCropFile(null)} onSave={saveCroppedProfilePhoto} busy={profileBusy} />}
      {showProfile && <div className="overlay" onClick={() => setShowProfile(false)}><section className="modal profile-modal" onClick={e => e.stopPropagation()}><div className="modal-heading"><div><span className="eyebrow">ACCOUNT</span><h2>Your profile</h2></div><button className="icon-button" onClick={() => setShowProfile(false)}><X/></button></div><div className="profile-card"><button className="profile-photo-button" onClick={() => profileFileRef.current?.click()} disabled={profileBusy}>{user.avatarUrl ? <img src={(user.avatarUrl.startsWith('http') ? user.avatarUrl : (import.meta.env.PROD ? window.location.origin : (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8787')).replace(/\/$/, '') + user.avatarUrl)} alt="Your profile"/> : <div className="my-avatar big">OS</div>}<span>{profileBusy ? 'Uploading…' : 'Change photo'}</span></button><input ref={profileFileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => changeProfilePhoto(e.target.files?.[0])}/><div><strong>{user.displayName}</strong><span>{user.email}</span></div></div>{profileError && <div className="chat-error">{profileError}</div>}<button className="settings-row" onClick={() => profileFileRef.current?.click()}><UserRound/> Edit profile photo <ChevronDown/></button><button className="settings-row" onClick={() => {setShowProfile(false);setShowThemes(true)}}><Palette/> Appearance & themes <ChevronDown/></button><button className="settings-row" onClick={() => {setShowProfile(false);setSupportOpen(true)}}><MessageCircle/> Help & Support <ChevronDown/></button>{user.email?.toLowerCase() === 'skontorsheikh1613@gmail.com' && <button className="settings-row support-admin-entry" onClick={() => {setShowProfile(false);setSupportOpen(true)}}><ShieldCheck/> Support Dashboard <ChevronDown/></button>}<button type="button" className="settings-row" onClick={() => setShowNotificationSettings(true)}><Bell/> Notifications <ChevronDown/></button><button className="settings-row"><ShieldCheck/> Privacy & security <ChevronDown/></button><button className="settings-row logout-row" onClick={logout}><LogOut/> Sign out</button><div className="profile-note">ONTORS Messenger <span>Preview build · 0.1.0</span></div></section></div>}
      {showNotificationSettings && <NotificationSettings onClose={() => setShowNotificationSettings(false)} user={user} />}
      {showSoundSettings && <SoundSettings onClose={() => setShowSoundSettings(false)} />}
    </div>
  )
}


function SupportCenter({ user, onClose }) {
  const [isAdmin, setIsAdmin] = useState(false)
  const [conversations, setConversations] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const scrollRef = useRef(null)
  const activeConversation = conversations.find(item => item.id === activeId) || null

  const loadOverview = async (initial = false) => {
    try {
      const data = await api.supportOverview()
      setIsAdmin(Boolean(data.isAdmin))
      if (data.isAdmin) {
        const items = data.conversations || []
        setConversations(items)
        setActiveId(current => current && items.some(item => item.id === current) ? current : (items[0]?.id || null))
      } else {
        let conversation = data.conversation
        if (!conversation) conversation = (await api.createSupportConversation()).conversation
        setConversations([conversation])
        setActiveId(conversation.id)
      }
      setError('')
    } catch (err) { setError(err.message) }
    finally { if (initial) setLoading(false) }
  }

  useEffect(() => {
    let alive = true
    const start = async () => {
      await loadOverview(true)
    }
    start()
    const timer = window.setInterval(() => { if (alive) loadOverview(false) }, 5000)
    return () => { alive = false; window.clearInterval(timer) }
  }, [])

  useEffect(() => {
    if (!activeId) { setMessages([]); return }
    let alive = true
    const load = async () => {
      try {
        const data = await api.supportMessages(activeId)
        if (alive) { setMessages(data.messages || []); setError('') }
      } catch (err) { if (alive) setError(err.message) }
    }
    load()
    const timer = window.setInterval(load, 2500)
    return () => { alive = false; window.clearInterval(timer) }
  }, [activeId])

  useEffect(() => {
    if (!activeId) return
    let socket
    try {
      socket = new WebSocket(api.supportLiveUrl(activeId))
      socket.onmessage = event => {
        try {
          const payload = JSON.parse(event.data)
          if (payload.type === 'support-message' && payload.conversationId === activeId) {
            api.supportMessages(activeId).then(data => setMessages(data.messages || [])).catch(() => {})
          }
        } catch {}
      }
    } catch {}
    return () => { try { socket?.close() } catch {} }
  }, [activeId])

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages, activeId])

  const send = async (event) => {
    event.preventDefault()
    const text = draft.trim()
    if (!text || !activeId || sending) return
    setSending(true); setError('')
    try {
      await api.sendSupportMessage(activeId, text)
      setDraft('')
      const data = await api.supportMessages(activeId)
      setMessages(data.messages || [])
      await loadOverview(false)
    } catch (err) { setError(err.message) }
    finally { setSending(false) }
  }

  const changeStatus = async (status) => {
    if (!activeId || !isAdmin) return
    try {
      await api.updateSupportStatus(activeId, status)
      setConversations(items => items.map(item => item.id === activeId ? { ...item, status } : item))
    } catch (err) { setError(err.message) }
  }

  const title = isAdmin ? 'Support Inbox' : 'ONTORS Support'
  return <div className="support-overlay" onClick={onClose}>
    <section className={isAdmin ? "support-window support-admin-window" : "support-window"} onClick={event => event.stopPropagation()}>
      <header className="support-header">
        <div className="support-brand-icon"><img src={appLogo} alt="ONTORS Messenger" /></div>
        <div className="support-heading"><strong>{title}</strong><span>{isAdmin ? 'Official customer support dashboard' : 'We are here to help you'}</span></div>
        <button className="icon-button" onClick={onClose} aria-label="Close support"><X/></button>
      </header>
      <div className="support-layout">
        {isAdmin && <aside className="support-conversation-list">
          <div className="support-list-title">CUSTOMER CONVERSATIONS <span>{conversations.length}</span></div>
          {conversations.length === 0 && <div className="support-empty-list">No support messages yet.</div>}
          {conversations.map(item => <button key={item.id} className={activeId === item.id ? "support-conversation active" : "support-conversation"} onClick={() => setActiveId(item.id)}>
            <span className="support-avatar">{(item.display_name || 'U').slice(0,1).toUpperCase()}</span>
            <span className="support-conversation-copy"><strong>{item.display_name || 'User'}</strong><small>{item.last_message || item.email}</small><em>{item.status || 'open'}</em></span>
            {Number(item.unread_count) > 0 && <i className="support-unread">{item.unread_count}</i>}
          </button>)}
        </aside>}
        <div className="support-chat">
          {loading ? <div className="support-placeholder">Opening secure support…</div> : activeId ? <>
            <div className="support-chat-top">
              <div><strong>{isAdmin ? (activeConversation?.display_name || 'Customer') : 'Official ONTORS Support'}</strong><span>{isAdmin ? (activeConversation?.email || 'Customer conversation') : 'Usually replies as soon as possible'}</span></div>
              {isAdmin && <select value={activeConversation?.status || 'open'} onChange={event => changeStatus(event.target.value)} aria-label="Support conversation status"><option value="open">Open</option><option value="pending">Pending</option><option value="resolved">Resolved</option></select>}
            </div>
            <div className="support-messages" ref={scrollRef}>
              <div className="support-welcome"><span className="support-welcome-icon"><ShieldCheck size={22}/></span><strong>{isAdmin ? 'Customer support conversation' : 'Welcome to ONTORS Support'}</strong><p>{isAdmin ? 'Messages in this conversation are visible only to this customer and the support admin.' : `Hi ${user?.displayName || 'there'}, tell us what you need help with. Your conversation is private.`}</p></div>
              {messages.map(message => <div key={message.id} className={message.sender_role === (isAdmin ? 'admin' : 'user') ? 'support-message outgoing' : 'support-message incoming'}>
                <div className="support-bubble">{message.body}</div><time>{new Date(message.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</time>
              </div>)}
            </div>
            <form className="support-composer" onSubmit={send}>
              <input value={draft} onChange={event => setDraft(event.target.value)} maxLength={5000} placeholder="Write a message…" />
              <button type="submit" disabled={!draft.trim() || sending}>{sending ? '…' : <Send size={18}/>}</button>
            </form>
          </> : <div className="support-placeholder">{isAdmin ? 'Select a customer conversation to reply.' : 'Your support conversation is ready.'}</div>}
          {error && <div className="support-error">{error}</div>}
        </div>
      </div>
      <footer className="support-footer"><ShieldCheck size={13}/> Private support conversation · ONTORS Messenger</footer>
    </section>
  </div>
}

function conversationPreview(value) {
  const body = String(value || '')
  if (!body) return 'Start a conversation'

  if (body.startsWith('ONTORS_MEDIA:')) {
    try {
      const media = JSON.parse(body.slice('ONTORS_MEDIA:'.length))
      if (media.kind === 'video') return '🎬 Video'
      if (media.kind === 'image') return '📷 Photo'
      if (media.kind === 'audio' || media.kind === 'voice') return '🎤 Voice message'
      return '📎 Attachment'
    } catch {
      return '📎 Attachment'
    }
  }

  if (!body.startsWith('ONTORS_CALL:')) return body
  try {
    const call = JSON.parse(body.slice('ONTORS_CALL:'.length))
    const mode = call.mode === 'video' ? 'Video call' : 'Audio call'
    const labels = { completed: 'Call ended', declined: 'Call declined', missed: 'Missed call', cancelled: 'Call cancelled' }
    const status = labels[call.status] || 'Call'
    if (call.status === 'completed' && Number(call.duration) > 0) {
      const minutes = Math.floor(call.duration / 60)
      const seconds = String(call.duration % 60).padStart(2, '0')
      return `📞 ${mode} · ${minutes}:${seconds}`
    }
    return `📞 ${mode} · ${status}`
  } catch {
    return '📞 Call'
  }
}

function formatLastSeen(value) {
  if (!value) return 'Last seen recently'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Last seen recently'
  const now = new Date()
  const time = date.toLocaleTimeString('en-BD', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Dhaka' })
  const dateKey = date.toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' })
  const todayKey = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' })
  const yesterday = new Date(now.getTime() - 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' })
  if (dateKey === todayKey) return `Last seen today at ${time}`
  if (dateKey === yesterday) return `Last seen yesterday at ${time}`
  return `Last seen ${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Dhaka' })} at ${time}`
}

function Conversation({ chat, active, onClick, onDelete, deleting }) {
  return <div className={`conversation-item-wrap ${active ? 'active' : ''}`}>
    <button className={`conversation-item ${active ? 'active' : ''}`} onClick={onClick}>
      <Avatar person={{ ...chat, showPresenceDot: !chat.group }}/>
      <span className="conversation-copy"><span className="conversation-top"><strong>{chat.name}</strong><time>{chat.time}</time></span><span className="conversation-bottom"><span>{chat.preview}</span>{chat.unread > 0 && <i>{chat.unread}</i>}</span>{!chat.group && <span className={`conversation-presence ${chat.online ? 'online' : ''}`}>{chat.online ? 'Active now' : formatLastSeen(chat.lastSeenAt)}</span>}</span>
    </button>
    <button type="button" className="conversation-delete-button" title="Delete chat" aria-label={`Delete chat with ${chat.name}`} disabled={deleting} onClick={event => { event.stopPropagation(); onDelete?.() }}>
      {deleting ? <span className="conversation-delete-spinner"/> : <Trash2 size={16}/>}
    </button>
  </div>
}

function App() {
  const match = window.location.pathname.match(/^\/guest\/([^/]+)\/?$/);
  return match ? <GuestRoom token={decodeURIComponent(match[1])} /> : <AuthenticatedApp />;
}

export default App
