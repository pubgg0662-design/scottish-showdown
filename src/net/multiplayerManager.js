import { getIceServers } from "./iceConfig.js";

const APP_NS = "ss-showdown-v2-";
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
    this.onOpen = null;     // fired when the data channel opens
    this.onClose = null;
    this.onError = null;
    this.pingMs = 0;
    this._pingTimer = null;
    this._lastPing = 0;
    this._openTimer = null;
    this._opened = false;
    this._openResolver = null;
    this._destroyed = false;
  }

  async waitPeerJs() {
    if (window.Peer) return;
    await new Promise((resolve, reject) => {
      let tries = 0;
      const t = setInterval(() => {
        if (window.Peer || this._destroyed) { clearInterval(t); resolve(); }
        if (++tries > 100) { clearInterval(t); reject(new Error("PeerJS not loaded")); }
      }, 100);
    });
  }

  async createHost(code) {
    await this.waitPeerJs();
    if (this._destroyed) return;
    this.role = "host";
    this.code = code;
    const iceServers = await getIceServers();
    if (this._destroyed) return;
    this.peer = new window.Peer(peerId(code), { config: { iceServers } });
    return new Promise((resolve, reject) => {
      this.peer.on("open", () => resolve());
      this.peer.on("error", (e) => { if (this.onError) this.onError(e); reject(e); });
      this.peer.on("connection", (conn) => {
        if (this.conn) { try { conn.close(); } catch {} return; }
        this.conn = conn;
        this._wireConn(conn);
        this._attachOpen(conn);
      });
    });
  }

  async joinGuest(code) {
    await this.waitPeerJs();
    if (this._destroyed) return;
    this.role = "guest";
    this.code = code;
    const iceServers = await getIceServers();
    if (this._destroyed) return;
    const suffix = Math.random().toString(36).slice(2, 8);
    this.peer = new window.Peer(peerId(code, suffix), { config: { iceServers } });
    return new Promise((resolve, reject) => {
      let settled = false;
      const fail = (err) => {
        if (settled) return; settled = true;
        clearTimeout(this._openTimer);
        if (this.onError) this.onError(err);
        reject(err);
      };
      this.peer.on("open", () => {
        if (this._destroyed || this.conn) return;
        const conn = this.peer.connect(peerId(code), { reliable: true, serialization: 'json' });
        if (!conn) { fail(new Error('Could not open a connection')); return; }
        this.conn = conn;
        this._wireConn(conn);
        this._openResolver = () => { if (!settled) { settled = true; resolve(); } };
        // 10s open timeout
        this._openTimer = setTimeout(() => {
          if (!this._opened) fail(new Error("timeout"));
        }, 10000);
        this._attachOpen(conn);
      });
      this.peer.on("error", (e) => { fail(e); });
    });
  }

  _wireConn(conn) {
    // Attach data handler immediately.
    conn.on("data", (data) => {
      if (data && data.type === "ping") { this.send({ type: "pong", t: data.t }); return; }
      if (data && data.type === "pong") {
        this.pingMs = Math.max(0, Date.now() - (data.t || this._lastPing));
        return;
      }
      if (this.onMessage) this.onMessage(data);
    });
    conn.on("close", () => { if (this.onClose) this.onClose(); this._stopPing(); });
    conn.on("error", (e) => { if (this.onError) this.onError(e); });
  }

  _attachOpen(conn) {
    const handleOpen = () => {
      if (this._opened || this._destroyed) return;
      this._opened = true;
      if (this._openTimer) { clearTimeout(this._openTimer); this._openTimer = null; }
      if (this._openResolver) { try { this._openResolver(); } catch {} this._openResolver = null; }
      if (this.onOpen) this.onOpen();
      this._startPing();
    };
    if (conn.open === true) {
      setTimeout(handleOpen, 0);
    } else {
      conn.on("open", handleOpen);
    }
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
    try { if (this.conn?.open) this.conn.send(obj); }
    catch (err) { this.onError?.(err); }
  }

  destroy() {
    this._destroyed = true;
    this.onMessage = this.onOpen = this.onClose = this.onError = null;
    this._stopPing();
    if (this._openTimer) { clearTimeout(this._openTimer); this._openTimer = null; }
    try { if (this.conn) this.conn.close(); } catch {}
    try { if (this.peer) this.peer.destroy(); } catch {}
    this.conn = null;
    this.peer = null;
    this.role = null;
    this._opened = false;
    this._openResolver = null;
  }
}
