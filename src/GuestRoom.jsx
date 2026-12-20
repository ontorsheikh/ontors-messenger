import { useEffect, useRef, useState } from "react";
import { ArrowLeft, LockKeyhole, Send, ShieldCheck } from "lucide-react";
import { api } from "./lib/api.js";
import "./GuestRoom.css";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8787").replace(/\/$/, "");

export default function GuestRoom({ token }) {
  const saved = (() => { try { return JSON.parse(sessionStorage.getItem("ontors-guest-session") || "null"); } catch { return null; } })();
  const [displayName, setDisplayName] = useState(saved?.displayName || "");
  const [session, setSession] = useState(saved?.token === token ? saved : null);
  const isGroup = session?.room?.type === "group";
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const socketRef = useRef(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (!session?.guestToken || !session?.room?.id) return;
    let alive = true;
    let socket;
    let reconnectTimer;
    let heartbeatTimer;
    let heartbeatTimeout;
    let reconnectAttempt = 0;
    const clearHeartbeat = () => {
      clearInterval(heartbeatTimer);
      clearTimeout(heartbeatTimeout);
    };
    const syncMessages = async () => {
      try {
        const { messages: rows = [] } = await api.guestMessages(session.room.id, session.guestToken);
        if (!alive) return;
        setMessages(prev => {
          const known = new Set(prev.map(item => item.id));
          const additions = rows.filter(item => !known.has(item.id)).map(item => mapMessage(item, session.guest.id));
          return additions.length ? [...prev, ...additions] : prev;
        });
      } catch (err) {
        if (!alive) return;
        setError(err.message);
        if (err.message.toLowerCase().includes("expired") || err.message.toLowerCase().includes("revoked")) {
          sessionStorage.removeItem("ontors-guest-session");
          setSession(null);
        }
      }
    };
    const connect = () => {
      if (!alive) return;
      clearTimeout(reconnectTimer);
      const currentSocket = new WebSocket(api.guestLiveUrl(session.room.id, session.guestToken));
      socket = currentSocket;
      socketRef.current = currentSocket;
      currentSocket.onopen = () => {
        reconnectAttempt = 0;
        syncMessages();
        clearHeartbeat();
        heartbeatTimer = setInterval(() => {
          if (currentSocket.readyState !== WebSocket.OPEN) return;
          try {
            currentSocket.send("ping");
            clearTimeout(heartbeatTimeout);
            heartbeatTimeout = setTimeout(() => {
              if (currentSocket.readyState < WebSocket.CLOSING) currentSocket.close();
            }, 10000);
          } catch {
            currentSocket.close();
          }
        }, 25000);
      };
      currentSocket.onmessage = event => {
        if (event.data === "pong") {
          clearTimeout(heartbeatTimeout);
          return;
        }
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === "message" && payload.message) {
            const next = mapMessage(payload.message, session.guest.id);
            setMessages(prev => prev.some(item => item.id === next.id) ? prev : [...prev, next]);
          }
        } catch { /* Ignore malformed events. */ }
      };
      currentSocket.onclose = () => {
        if (!alive || socketRef.current !== currentSocket) return;
        socketRef.current = null;
        clearHeartbeat();
        const delay = Math.min(2500 * (2 ** reconnectAttempt), 15000);
        reconnectAttempt += 1;
        reconnectTimer = setTimeout(connect, delay);
      };
      currentSocket.onerror = () => {
        if (currentSocket.readyState < WebSocket.CLOSING) currentSocket.close();
      };
    };
    syncMessages();
    connect();
    return () => {
      alive = false;
      clearTimeout(reconnectTimer);
      clearHeartbeat();
      if (socketRef.current === socket) socketRef.current = null;
      if (socket && socket.readyState < WebSocket.CLOSING) socket.close();
    };
  }, [session?.guestToken, session?.room?.id, session?.guest?.id]);

  useEffect(() => {
    const viewport = scrollRef.current;
    if (!viewport) return;
    const frame = requestAnimationFrame(() => {
      viewport.scrollTo({ top: viewport.scrollHeight, behavior: "auto" });
    });
    return () => cancelAnimationFrame(frame);
  }, [messages.length, messages[messages.length - 1]?.id]);

  const join = async event => {
    event.preventDefault();
    if (displayName.trim().length < 2) return setError("Name must be at least 2 characters.");
    setLoading(true); setError("");
    try {
      const data = await api.joinGuest(token, displayName.trim());
      const next = { ...data, token, displayName: data.guest.displayName };
      sessionStorage.setItem("ontors-guest-session", JSON.stringify(next));
      setSession(next);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  const send = async event => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !session || sending) return;
    setSending(true); setError("");
    try {
      const { message } = await api.guestSendMessage(session.room.id, session.guestToken, text);
      const next = mapMessage(message, session.guest.id);
      setMessages(prev => prev.some(item => item.id === next.id) ? prev : [...prev, next]);
      setDraft("");
    } catch (err) { setError(err.message); }
    finally { setSending(false); }
  };

  if (!session) return <main className="guest-page"><form className="guest-join-card" onSubmit={join}>
    <div className="guest-logo">O</div><span className="guest-eyebrow">ONTORS MESSENGER · GUEST ACCESS</span>
    <h1>Join the conversation</h1><p>You were invited to a chat room. No account, email, password or OTP is needed.</p>
    <label htmlFor="guest-name">Your display name</label><input id="guest-name" autoFocus maxLength={40} value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Enter your name" />
    {error && <div className="guest-error">{error}</div>}
    <button className="guest-primary" disabled={loading || displayName.trim().length < 2}>{loading ? "Joining…" : "Join as Guest"}</button>
    <div className="guest-privacy"><LockKeyhole size={14}/> Access is limited to this invited conversation.</div>
  </form></main>;

  return <main className="guest-page guest-chat-page"><section className={`guest-chat ${isGroup ? "guest-group-chat" : "guest-personal-chat"}`}>
    <header className="chat-header guest-chat-header">
      <div className="guest-brand-mini">O</div>
      <div className="chat-person guest-chat-person">
        <strong>{session.room.title}</strong>
        <span><i className="guest-online-dot"/> Joined as {session.displayName}</span>
      </div>
      <span className="guest-badge">GUEST</span>
    </header>
    <div className="guest-chat-info"><ShieldCheck size={15}/><span>{isGroup ? "You can chat only in this invited group." : "Only you and the person who invited you can access this chat."}</span></div>
    <div className="chat-scroll guest-messages" ref={scrollRef}>
      <div className="conversation-intro guest-conversation-intro">
        <div className="avatar blue guest-room-avatar">O</div>
        <h2>{session.room.title}</h2>
        <p>{isGroup ? "Invited group conversation" : "Private one-to-one conversation"}</p>
        <span className="secure-label"><ShieldCheck size={13}/> Secure guest session</span>
      </div>
      <div className="date-divider"><span>TODAY</span></div>
      <div className="message-stack">
        {messages.map(item => <div key={item.id} className={`message-row ${item.mine ? "outgoing" : "incoming"} guest-message-row`}>
          {!item.mine && <div className="message-avatar">{(item.name || "M").slice(0,1).toUpperCase()}</div>}
          <div className="message-content">
            {isGroup && item.name && !item.mine && <span className="sender-name">{item.name}</span>}
            <div className="bubble">{item.text}</div>
            <div className="message-meta">{item.time}</div>
          </div>
        </div>)}
      </div>
      {error && <div className="chat-error guest-chat-error">{error}</div>}
    </div>
    <form className="composer guest-composer" onSubmit={send}>
      <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Write a message…" maxLength={5000} aria-label="Write a message"/>
      <div className="composer-actions">
        <button className="send-button" type="submit" disabled={!draft.trim() || sending} aria-label="Send message" title="Send"><Send size={17}/></button>
      </div>
    </form>
    <div className="composer-hint guest-chat-footer"><LockKeyhole size={12}/> Guest session · no account required</div>
  </section></main>;
}

function mapMessage(message, guestId) {
  return { id: message.id, name: message.sender_name || "Member", mine: message.sender_guest_id === guestId, text: message.body, time: new Date(message.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) };
}
