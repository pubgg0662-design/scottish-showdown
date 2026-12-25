import { getIceServers } from "./iceConfig.js";

const APP_NS = "ss-showdown-v1-";
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateRoomCode() {
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

function peerId(code, suffix = "") {
  return APP_NS + code + (suffix ? "-" + suffix : "");
}

export class MultiplayerManager {
  constructor() {
    this.role = null; // "host" | "guest"
    this.code = "";
    this.peer = null;
    this.conn = null;
    this.onMessage = null;
    this.onOpen = null;
    this.onClose = null;
    this.onError = null;
    this.pingMs = 0;
    this._pingTimer = null;
    this._lastPing = 0;
  }

  async waitPeerJs() {
    if (window.Peer) return;
    await new Promise((resolve, reject) => {
      let tries = 0;
      const t = setInterval(() => {
        if (window.Peer) { clearInterval(t); resolve(); }
        if (++tries > 100) { clearInterval(t); reject(new Error("PeerJS not loaded")); }
      }, 100);
    });
  }

  async createHost(code) {
    await this.waitPeerJs();
    this.role = "host";
    this.code = code;
    const iceServers = await getIceServers();
    this.peer = new window.Peer(peerId(code), { config: { iceServers } });
    return new Promise((resolve, reject) => {
      this.peer.on("open", () => resolve());
      this.peer.on("error", (e) => { if (this.onError) this.onError(e); reject(e); });
      this.peer.on("connection", (conn) => {
        if (this.conn) { try { conn.close(); } catch {} return; }
        this.conn = conn;
        this._wireConn(conn);
      });
    });
  }

  async joinGuest(code) {
    await this.waitPeerJs();
    this.role = "guest";
    this.code = code;
    const iceServers = await getIceServers();
    const suffix = Math.random().toString(36).slice(2, 8);
    this.peer = new window.Peer(peerId(code, suffix), { config: { iceServers } });
    return new Promise((resolve, reject) => {
      this.peer.on("open", () => {
        const conn = this.peer.connect(peerId(code), { reliable: true });
        this.conn = conn;
        this._wireConn(conn);
        const timeout = setTimeout(() => {
          if (!conn.open) { reject(new Error("timeout")); if (this.onError) this.onError(new Error("timeout")); }
        }, 12000);
        conn.on("open", () => { clearTimeout(timeout); resolve(); if (this.onOpen) this.onOpen(); });
      });
      this.peer.on("error", (e) => { if (this.onError) this.onError(e); reject(e); });
    });
  }

  _wireConn(conn) {
    conn.on("data", (data) => {
      if (data && data.type === "ping") { this.send({ type: "pong", t: data.t }); return; }
      if (data && data.type === "pong") {
        this.pingMs = Math.max(0, Date.now() - (data.t || this._lastPing));
        return;
      }
      if (this.onMessage) this.onMessage(data);
    });
    conn.on("open", () => { if (this.onOpen) this.onOpen(); this._startPing(); });
    conn.on("close", () => { if (this.onClose) this.onClose(); this._stopPing(); });
    conn.on("error", (e) => { if (this.onError) this.onError(e); });
  }

  _startPing() {
    this._stopPing();
    this._pingTimer = setInterval(() => {
      if (this.conn && this.conn.open) {
        this._lastPing = Date.now();
        this.send({ type: "ping", t: this._lastPing });
      }
    }, 2000);
  }

  _stopPing() {
    if (this._pingTimer) { clearInterval(this._pingTimer); this._pingTimer = null; }
  }

  send(obj) {
    try { if (this.conn && this.conn.open) this.conn.send(obj); } catch {}
  }

  sendInput(state) { this.send({ type: "input", state }); }
  sendState(state) { this.send({ type: "state", state }); }
  sendEvent(name, payload) { this.send({ type: "event", name, payload }); }

  destroy() {
    this._stopPing();
    try { if (this.conn) this.conn.close(); } catch {}
    try { if (this.peer) this.peer.destroy(); } catch {}
    this.conn = null;
    this.peer = null;
    this.role = null;
  }
}
