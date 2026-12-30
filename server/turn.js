// Short-lived TURN credentials from Cloudflare's public endpoint.
// Cached briefly in memory; on failure the last known servers are reused.
const TURN_ENDPOINT = "https://speed.cloudflare.com/turn-creds";
const REFRESH_MS = 10 * 60 * 1000;
const FETCH_TIMEOUT_MS = 6000;

let cache = { at: 0, servers: null, pending: null };

export async function cloudflareTurnServers() {
  if (cache.servers && Date.now() - cache.at < REFRESH_MS) return cache.servers;
  if (!cache.pending) {
    cache.pending = fetch(TURN_ENDPOINT, {
      headers: {
        Origin: "https://speed.cloudflare.com",
        Referer: "https://speed.cloudflare.com/",
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.username && data.credential && Array.isArray(data.urls) && data.urls.length) {
          cache.servers = [{ urls: data.urls, username: data.username, credential: data.credential }];
          cache.at = Date.now();
        }
        return cache.servers || [];
      })
      .catch(() => cache.servers || [])
      .finally(() => {
        cache.pending = null;
      });
  }
  return cache.pending;
}
