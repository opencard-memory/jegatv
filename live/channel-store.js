/* JEGA TV 라이브 채널 저장소 — OpenCard API(api.opencard.uk) + OpenCard One 세션 */
import { api, getToken, loginOne } from '../jg-api.js';

export function enableChannelAnalytics() { return Promise.resolve(); }
export function isLoggedIn() { return !!getToken(); }
export function loginWithOne() { return loginOne('jega-tv'); }

export function subscribeChannels(onRows, onError) {
    let closed = false, timer = null, last = '';
    async function load(first) {
        if (closed) return;
        try {
            const j = await api('/api/jegatv/channels');
            if (closed) return;
            const rows = j.channels || [];
            const sig = JSON.stringify(rows);
            if (first || sig !== last) { last = sig; onRows(rows, false); }
        } catch (e) {
            if (!closed) onError(e);
        }
    }
    load(true);
    timer = setInterval(() => load(false), 5000);
    return () => { closed = true; if (timer) clearInterval(timer); };
}

export async function registerChannel(title, link) {
    const j = await api('/api/jegatv/channels', { method: 'POST', body: { title, link } });
    return j.channel;
}

export async function updateChannel(id, patch) {
    const j = await api('/api/jegatv/channels/' + encodeURIComponent(id), { method: 'PATCH', body: patch });
    return j.channel;
}

export async function removeChannel(id) {
    return api('/api/jegatv/channels/' + encodeURIComponent(id), { method: 'DELETE' });
}
