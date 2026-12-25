// Paste your free Metered.ca TURN REST API URL here, e.g.
// "https://yourapp.metered.live/api/v1/turn/credentials?apiKey=YOUR_KEY"
export const METERED_TURN_API_URL = "https://scottish-showdown.metered.live/api/v1/turn/credentials?apiKey=5aa7b74fec437513f098f2eab6cbaf26ad8e";

export const STUN_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" }
];

export async function getIceServers() {
  if (!METERED_TURN_API_URL) return STUN_SERVERS;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(METERED_TURN_API_URL, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error("bad status");
    const data = await res.json();
    const servers = Array.isArray(data) ? data : (data.iceServers || []);
    if (!servers.length) throw new Error("empty");
    return servers;
  } catch (e) {
    return STUN_SERVERS;
  }
}
