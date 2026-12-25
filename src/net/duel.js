// Only the host orders input. Both ends replay the same fixed steps, including
// hit freezes and round transitions, over PeerJS's ordered reliable channel.
const STEP = 1 / 60;
const actions = new Set(['jump', 'punch', 'kick', 'grab', 'super']);
const validMask = n => Number.isInteger(n) && n >= 0 && n < 32;
const validTap = tap => Array.isArray(tap) && actions.has(tap[0]) && validMask(tap[1]);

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
    this.send = send;
    this.simulate = simulate;
    this.accumulator = 0;
    this.clear();
  }

  clear() {
    this.local = this.remote = 0;
    this.taps = [];
  }

  // Taps carry the direction at press time. Never sample a short tap as a
  // held key, or a fast combo (especially on a phone) can lose an attack.
  input(mask, action) {
    if (!action && this.local === mask) return;
    this.local = mask;
    const tap = action ? [action, mask] : null;
    if (!this.host) this.send({type: 'input', mask, tap});
    else if (tap && this.taps.length < 12) this.taps.push([...tap, 0]);
  }

  receive(msg) {
    if (this.host) {
      if (msg.type !== 'input' || !validMask(msg.mask)) return;
      this.remote = msg.mask;
      if (validTap(msg.tap) && this.taps.length < 12) this.taps.push([...msg.tap, 1]);
    } else if (msg.type === 'steps' && Number.isInteger(msg.count) && msg.count >= 1 && msg.count <= 5 &&
        validMask(msg.p1) && validMask(msg.p2) && Array.isArray(msg.taps) && msg.taps.length <= 12 &&
        msg.taps.every(t => validTap(t) && (t[2] === 0 || t[2] === 1))) {
      this.replay(msg);
    }
  }

  advance(dt) {
    if (!this.host) return;
    this.accumulator += dt;
    const count = Math.min(5, Math.floor(this.accumulator / STEP));
    if (!count) return;
    this.accumulator -= count * STEP;
    const batch = {type: 'steps', count, p1: this.local, p2: this.remote, taps: this.taps};
    this.taps = [];
    this.send(batch);
    this.replay(batch);
  }

  replay(batch) {
    const p1 = movement(batch.p1), p2 = movement(batch.p2);
    for (let i = 0; i < batch.count; i++) {
      this.simulate(STEP, p1, p2, i === 0 ? batch.taps : []);
    }
  }
}
