// Deterministic fixed-step duel. The host simulates at 60 Hz and sends compact
// step batches at 20 Hz. The guest replays the same fixed steps from a small
// playout buffer, so a 30 FPS phone and a 60 FPS desktop stay in sync without
// slow motion, speed-up or rubber-banding.
const STEP = 1 / 60;
const FLUSH = 0.05;          // 20 Hz host -> guest step batches
const KEEPALIVE = 0.1;       // 10 Hz idle input heartbeat from the guest
const BUFFER_STEPS = 2;      // ~33 ms playout cushion before the first step
const ACTIONS = ["jump", "punch", "kick", "grab", "super"];
const validMask = n => Number.isInteger(n) && n >= 0 && n < 32;
const validTaps = q => Array.isArray(q) && q.length <= 12 && q.every(tap =>
  Array.isArray(tap) && tap.length === 4 &&
  Number.isInteger(tap[0]) && tap[0] >= 0 && tap[0] <= 16 &&
  Number.isInteger(tap[1]) && tap[1] >= 0 && tap[1] < ACTIONS.length &&
  validMask(tap[2]) && (tap[3] === 0 || tap[3] === 1));
const encodeMask = mask => String.fromCharCode(65 + mask);
const decodeMask = ch => {
  const code = ch.charCodeAt(0) - 65;
  return code >= 0 && code < 32 ? code : -1;
};
const validSteps = msg =>
  msg && msg.t === "s" && Number.isInteger(msg.n) && msg.n >= 1 && msg.n <= 12 &&
  typeof msg.a === "string" && typeof msg.b === "string" &&
  msg.a.length === msg.n && msg.b.length === msg.n &&
  [...msg.a].every(ch => decodeMask(ch) >= 0) && [...msg.b].every(ch => decodeMask(ch) >= 0) &&
  (msg.q === undefined || validTaps(msg.q));
const validInput = msg =>
  msg && msg.t === "i" && validMask(msg.m) &&
  (msg.k === undefined || (Number.isInteger(msg.k) && msg.k >= 0 && msg.k < ACTIONS.length));

export function movement(mask) {
  return {left: !!(mask & 1), right: !!(mask & 2), down: !!(mask & 4),
    jump: !!(mask & 8), block: !!(mask & 16)};
}

export function movementMask(keys, guard) {
  return Number(keys.has('a') || keys.has('arrowleft')) |
    (keys.has('d') || keys.has('arrowright') ? 2 : 0) |
    (keys.has('s') || keys.has('arrowdown') ? 4 : 0) |
    (keys.has('w') || keys.has('arrowup') ? 8 : 0) |
    (keys.has('shift') || guard ? 16 : 0);
}

export class Duel {
  constructor(host, send, simulate) {
    this.host = host;
    this.send = send; // (message, isRealtime) -> void
    this.simulate = simulate;
    this.clear();
  }

  clear() {
    this.local = this.remote = 0;
    this.taps = [];
    this.accumulator = 0;
    this.pendingN = 0;
    this.pendingA = "";
    this.pendingB = "";
    this.pendingQ = [];
    this.sinceSend = 0;
    this.lastSent = 0;
    this.queue = [];
    this.queueSteps = 0;
    this.primed = false;
  }

  // Kept for diagnostics.
  queued() { return this.queueSteps; }

  // Replay every buffered step now (match end / forced sync).
  drain() { if (!this.host) this._drain(); }

  resetInputs() {
    this.local = this.remote = 0;
    this.taps = [];
  }

  // Taps carry the direction at press time. Never sample a short tap as a
  // held key, or a fast combo (especially on a phone) can lose an attack.
  input(mask, action) {
    if (!action && this.local === mask) {
      if (!this.host) this._keepalive();
      return;
    }
    this.local = mask;
    const now = performance.now();
    if (this.host) {
      if (action) this._tap(action, mask, 0);
    } else if (action) {
      const k = ACTIONS.indexOf(action);
      if (k >= 0) {
        this.lastSent = now;
        this.send({t: "i", m: mask, k}, false);
      }
    } else {
      this.lastSent = now;
      // Movement bits tolerate loss; a reliable 10 Hz heartbeat corrects them.
      this.send({t: "i", m: mask}, true);
    }
  }

  _keepalive() {
    const now = performance.now();
    if (now - this.lastSent < KEEPALIVE * 1000) return;
    this.lastSent = now;
    this.send({t: "i", m: this.local}, false);
  }

  _tap(action, mask, side) {
    const k = ACTIONS.indexOf(action);
    if (k < 0 || this.taps.length >= 12) return;
    // Step index is relative to the current unflushed batch: the tap resolves
    // on the first step that has not been simulated yet.
    this.taps.push([this.pendingN, k, mask, side]);
  }

  receive(msg) {
    if (!msg || typeof msg.t !== "string") return;
    if (this.host) {
      if (!validInput(msg)) return;
      this.remote = msg.m;
      if (msg.k !== undefined) this._tap(ACTIONS[msg.k], msg.m, 1);
    } else if (validSteps(msg)) {
      this.queue.push({a: msg.a, b: msg.b, n: msg.n, q: msg.q || [], i: 0});
      this.queueSteps += msg.n;
      // Guard against an unbounded backlog after long stalls.
      while (this.queueSteps > 60 && this.queue.length > 1) {
        this.queueSteps -= this.queue.shift().n;
      }
    }
  }

  // Host: simulate fixed steps, batch and flush them at 20 Hz.
  // Guest: consume queued steps at 60 Hz for smooth, FPS-independent motion.
  advance(dt) {
    if (!this.host) { this._advanceGuest(dt); return; }
    this.accumulator += dt;
    const count = Math.min(6, Math.floor(this.accumulator / STEP));
    if (!count) { this.sinceSend += dt; return; }
    this.accumulator -= count * STEP;
    for (let i = 0; i < count; i++) {
      const stepTaps = [];
      for (let j = this.taps.length - 1; j >= 0; j--) {
        const tap = this.taps[j];
        if (tap[0] !== this.pendingN) continue;
        stepTaps.push([ACTIONS[tap[1]], tap[2], tap[3]]);
        this.pendingQ.push([this.pendingN, tap[1], tap[2], tap[3]]);
        this.taps.splice(j, 1);
      }
      stepTaps.reverse();
      this.simulate(STEP, movement(this.local), movement(this.remote), stepTaps);
      this.pendingA += encodeMask(this.local);
      this.pendingB += encodeMask(this.remote);
      this.pendingN++;
    }
    this.sinceSend += dt;
    // Flush at 20 Hz, or early when a long frame has queued too many steps.
    if (this.sinceSend >= FLUSH || this.pendingN >= 10) this.flush();
  }

  flush() {
    if (!this.host || !this.pendingN) { if (this.host) this.sinceSend = 0; return; }
    const n = this.pendingN;
    // Taps applied during this batch go out with it so the guest replays them
    // on the exact same step. Any still-pending taps shift to the next batch.
    const q = this.pendingQ;
    this.pendingQ = [];
    this.taps = this.taps.map(tap => [tap[0] - n, tap[1], tap[2], tap[3]]);
    const msg = {t: "s", n, a: this.pendingA, b: this.pendingB, q};
    this.pendingA = "";
    this.pendingB = "";
    this.pendingN = 0;
    this.sinceSend = 0;
    this.send(msg, false);
  }

  // Pausing keeps unsent steps on the wire and buffered steps for the guest.
  // The guest drains its playout buffer first so both paused states match.
  pauseClear() {
    this.local = this.remote = 0;
    this.taps = [];
    this.accumulator = 0;
    if (this.host) { this.pendingA = ""; this.pendingB = ""; this.pendingQ = []; this.pendingN = 0; this.sinceSend = 0; }
    else this._drain();
  }

  _drain() {
    while (this.queue.length) {
      const batch = this.queue[0];
      const i = batch.i;
      const stepTaps = [];
      for (const tap of batch.q) {
        if (tap[0] === i) stepTaps.push([ACTIONS[tap[1]], tap[2], tap[3]]);
      }
      this.simulate(STEP, movement(decodeMask(batch.a.charAt(i))), movement(decodeMask(batch.b.charAt(i))), stepTaps);
      batch.i++;
      this.queueSteps--;
      if (batch.i >= batch.n) this.queue.shift();
    }
    this.queueSteps = 0;
    this.queue = [];
    this.accumulator = 0;
    this.primed = false;
  }

  snap() {
    this.queue = [];
    this.queueSteps = 0;
    this.accumulator = 0;
    this.primed = false;
  }

  _advanceGuest(dt) {
    if (!this.queue.length) { this.accumulator = 0; return; }
    if (!this.primed) {
      // Wait for a small cushion so jitter does not show as stop-start motion.
      this.accumulator = Math.min(this.accumulator + dt, 0.12);
      if (this.queueSteps < BUFFER_STEPS && this.accumulator < 0.12) return;
      this.primed = true;
      this.accumulator = 0;
    }
    // Consume at exactly 60 fixed steps per second, never faster than 4 steps
    // per rendered frame, independent of the guest's display refresh rate.
    this.accumulator = Math.min(this.accumulator + dt, STEP * 4);
    let due = Math.floor(this.accumulator / STEP);
    while (due > 0 && this.queue.length) {
      const batch = this.queue[0];
      const i = batch.i;
      const stepTaps = [];
      for (const tap of batch.q) {
        if (tap[0] === i) stepTaps.push([ACTIONS[tap[1]], tap[2], tap[3]]);
      }
      this.simulate(STEP, movement(decodeMask(batch.a.charAt(i))), movement(decodeMask(batch.b.charAt(i))), stepTaps);
      batch.i++;
      this.queueSteps--;
      due--;
      this.accumulator -= STEP;
      if (batch.i >= batch.n) this.queue.shift();
    }
    if (!this.queue.length) this.accumulator = 0;
  }
}
