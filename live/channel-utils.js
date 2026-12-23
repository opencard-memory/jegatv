// Only recognized HTTPS channel links are accepted. Never embed arbitrary URLs.
export function parseChannel(value) {
    if (typeof value !== 'string') return null;
    const raw = value.trim();
    if (!raw) return null;
    let url;
    try { url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); }
    catch { return null; }
    if (url.username || url.password || url.port) return null;
    if (url.origin === 'https://chzzk.naver.com') {
        const match = url.pathname.match(/^\/(?:live\/)?([a-f0-9]{32})\/?$/i);
        if (!match) return null;
        const id = match[1].toLowerCase();
        // Preserve legacy CHZZK favorite IDs.
        return { id, platform: 'chzzk', platformLabel: '치지직', channelId: id, link: `https://chzzk.naver.com/live/${id}` };
    }
    const playHosts = ['play.sooplive.co.kr', 'play.sooplive.com', 'play.afreecatv.com'];
    const stationHosts = ['ch.sooplive.co.kr', 'ch.sooplive.com', 'bj.afreecatv.com'];
    const portalHosts = ['www.sooplive.com', 'sooplive.com', 'www.sooplive.co.kr', 'sooplive.co.kr'];
    const isPlay = playHosts.includes(url.hostname);
    const isPortal = portalHosts.includes(url.hostname);
    if (!['https:', 'http:'].includes(url.protocol) || (!isPlay && !isPortal && !stationHosts.includes(url.hostname))) return null;
    const match = url.pathname.match(isPlay ? /^\/([a-zA-Z0-9_]{1,64})(?:\/\d+)?(?:\/embed)?\/?$/ : isPortal ? /^\/station\/([a-zA-Z0-9_]{1,64})\/?$/ : /^\/([a-zA-Z0-9_]{1,64})\/?$/);
    if (!match) return null;
    const channelId = match[1].toLowerCase();
    // Store the persistent channel URL, not an expiring broadcast number.
    return { id: `soop:${channelId}`, platform: 'soop', platformLabel: 'SOOP', channelId, link: `https://play.sooplive.com/${channelId}` };
}
export function normalizeChannels(rows) {
    const sorted = [...rows].sort((a,b) => (a.createdAtMs || a.createdAt?.seconds*1000 || 0) - (b.createdAtMs || b.createdAt?.seconds*1000 || 0) || String(a.id).localeCompare(String(b.id)));
    const seen = new Set();
    return sorted.flatMap(row => {
        const channel = parseChannel(row.link);
        if (!channel || seen.has(channel.id)) return [];
        seen.add(channel.id);
        return [{ ...channel, title: String(row.title || '').trim().slice(0,100) || '이름 없는 채널', number: seen.size }];
    });
}
export function playerUrl(channel) {
    const parsed = parseChannel(channel?.link);
    if (!parsed) return null;
    return parsed.platform === 'soop'
        ? `${parsed.link}/embed`
        : `https://chzzk-embed-player.netlify.app/${encodeURIComponent(parsed.channelId)}`;
}
