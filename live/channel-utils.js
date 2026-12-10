// Accept only canonical public CHZZK channel/live links; no arbitrary embeds.
export function parseChannel(value) {
    if (typeof value !== 'string') return null;
    const raw = value.trim();
    if (!raw) return null;
    let url;
    try { url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); }
    catch { return null; }
    if (url.origin !== 'https://chzzk.naver.com' || url.username || url.password) return null;
    const match = url.pathname.match(/^\/(?:live\/)?([a-f0-9]{32})\/?$/i);
    if (!match) return null;
    const id = match[1].toLowerCase();
    return { id, link: `https://chzzk.naver.com/live/${id}` };
}
export function normalizeChannels(rows) {
    const sorted = [...rows].sort((a,b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0) || String(a.id).localeCompare(String(b.id)));
    const seen = new Set();
    return sorted.flatMap(row => {
        const channel = parseChannel(row.link);
        if (!channel || seen.has(channel.id)) return [];
        seen.add(channel.id);
        return [{ ...channel, title: String(row.title || '').trim().slice(0,100) || '이름 없는 채널', number: seen.size }];
    });
}
export const playerUrl = id => `https://chzzk-embed-player.netlify.app/${encodeURIComponent(id)}`;
