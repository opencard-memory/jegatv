import { normalizeChannels, playerUrl } from './channel-utils.js?v=20261223b';
import { subscribeChannels } from './channel-store.js?v=20261223a';
const $ = id => document.getElementById(`tv-${id}`);
const storageKey = 'jega-tv-favorites-v1';
let favorites = new Set();
try { const saved = JSON.parse(localStorage.getItem(storageKey) || '[]'); if (Array.isArray(saved)) favorites = new Set(saved.filter(id => typeof id === 'string')); } catch {}
let channels = [], selected = null, onlyFavorites = false, unsubscribe = null, active = false, frameTimer;
const num = value => `CH ${String(value).padStart(2,'0')}`;
function filtered() {
    const query = $('search').value.trim().toLowerCase();
    const platform = $('platform').value;
    return channels.filter(ch => (platform === 'all' || ch.platform === platform) && (!onlyFavorites || favorites.has(ch.id)) && (!query || ch.title.toLowerCase().includes(query) || ch.platform.includes(query) || ch.platformLabel.toLowerCase().includes(query) || (ch.platform === 'soop' && '숲 아프리카tv'.includes(query)) || num(ch.number).toLowerCase().includes(query) || String(ch.number) === query));
}
function renderList() {
    const visible = filtered();
    $('count').textContent = `${visible.length} / ${channels.length}개 채널`;
    const list = $('list'); list.replaceChildren();
    for (const ch of visible) {
        const button = document.createElement('button'); button.type = 'button'; button.className = 'tv-channel';
        button.setAttribute('aria-current', String(selected === ch.id));
        const icon = document.createElement('span'); icon.className = 'tv-channel-icon'; icon.textContent = ch.platform === 'soop' ? 'S' : '▣'; icon.dataset.platform = ch.platform; icon.setAttribute('aria-hidden','true');
        const text = document.createElement('span'); text.className = 'tv-channel-text';
        const title = document.createElement('strong'); title.textContent = ch.title;
        const sub = document.createElement('small'); sub.textContent = `${num(ch.number)} · ${ch.platformLabel}`;
        text.append(title,sub); button.append(icon,text);
        if (favorites.has(ch.id)) { const star = document.createElement('span'); star.className = 'tv-channel-star'; star.textContent = '★'; star.setAttribute('aria-label','즐겨찾기'); button.append(star); }
        button.addEventListener('click', () => select(ch.id)); list.append(button);
    }
    if (!visible.length && channels.length) { const empty = document.createElement('p'); empty.className='tv-muted'; empty.textContent = '조건에 맞는 채널이 없습니다.'; list.append(empty); }
    updateControls();
}
function updateControls() {
    const ch = channels.find(item => item.id === selected);
    const items = filtered(); const index = items.findIndex(item => item.id === selected);
    $('prev').disabled = items.length === 0 || index === 0;
    $('next').disabled = items.length === 0 || index === items.length-1;
    for (const id of ['favorite','reload','fullscreen']) $(id).disabled = !ch;
    $('original').hidden = !ch;
    if (ch) { $('original').href = ch.link; $('original').textContent = `${ch.platformLabel}에서 보기 ↗`; } else $('original').removeAttribute('href');
    $('current-number').textContent = ch ? num(ch.number) : 'CH --';
    $('current-title').textContent = ch ? `${ch.title} · ${ch.platformLabel}` : '선택된 채널 없음';
    $('favorite').setAttribute('aria-pressed', String(!!ch && favorites.has(ch.id)));
    $('favorite').textContent = ch && favorites.has(ch.id) ? '★ 즐겨찾기 해제' : '☆ 즐겨찾기';
}
function stopPlayer() {
    clearTimeout(frameTimer); $('frame-host').replaceChildren(); $('placeholder').hidden = false;
    if (document.fullscreenElement === $('screen')) document.exitFullscreen().catch(() => {});
}
function select(id, force = false) {
    if (!active) return;
    const ch = channels.find(item => item.id === id); if (!ch) return;
    if (selected === id && $('frame-host').firstChild && !force) return;
    stopPlayer(); selected = id; $('placeholder').hidden = true;
    $('playback-status').textContent = '외부 플레이어 연결 중… 재생 버튼이 표시되면 눌러 주세요.';
    const frame = document.createElement('iframe');
    frame.title = `${ch.title} ${ch.platformLabel} 라이브 플레이어`;
    frame.allow = 'autoplay; fullscreen; picture-in-picture'; frame.allowFullscreen = true;
    frame.referrerPolicy = ch.platform === 'soop' ? 'strict-origin-when-cross-origin' : 'no-referrer';
    frame.setAttribute('sandbox', ch.platform === 'soop' ? 'allow-scripts allow-same-origin allow-presentation allow-forms allow-popups allow-popups-to-escape-sandbox' : 'allow-scripts allow-same-origin allow-presentation');
    frame.addEventListener('load', () => {
        if (frame.parentNode !== $('frame-host')) return;
        clearTimeout(frameTimer);
        // Cross-origin iframe load does not prove playback actually started.
        $('playback-status').textContent = `플레이어 연결 요청 완료 · 영상이 보이지 않으면 ${ch.platformLabel}에서 보기 버튼을 이용하세요.`;
    });
    frame.addEventListener('error', () => { if (frame.parentNode === $('frame-host')) $('playback-status').textContent = `플레이어 연결 실패 · ${ch.platformLabel} 원본에서 시청하세요.`; });
    frame.src = playerUrl(ch); $('frame-host').append(frame);
    frameTimer = setTimeout(() => { if (frame.parentNode === $('frame-host')) $('playback-status').textContent = `연결이 지연되고 있습니다. 다시 연결하거나 ${ch.platformLabel}에서 시청하세요.`; }, 12000);
    renderList();
}
function move(delta) {
    const list = filtered(); const idx = list.findIndex(ch => ch.id === selected);
    const target = idx < 0 ? list[delta < 0 ? list.length-1 : 0] : list[idx + delta];
    if (target) select(target.id);
}
function connect() {
    if (unsubscribe) unsubscribe();
    $('list-status').textContent = '채널 목록을 불러오는 중…';
    unsubscribe = subscribeChannels((rows, cached) => {
        if (!active) return;
        channels = normalizeChannels(rows);
        if (selected && !channels.some(ch => ch.id === selected) && !cached) { stopPlayer(); selected = null; $('playback-status').textContent = '선택한 채널이 목록에서 삭제되었습니다.'; }
        $('list-status').textContent = channels.length ? (cached ? '저장된 목록 · 서버 연결 확인 중' : '채널 목록 실시간 연동 중') : (cached ? '서버에서 채널을 확인하는 중…' : '등록된 라이브 채널이 없습니다. 채널 관리에서 추가하세요.');
        renderList();
    }, error => { console.error('TV channel list',error); if (active) $('list-status').textContent = `목록 연결 실패${error?.message ? ` (${error.message})` : ''} · 서버 연결을 확인하세요.`; });
}
function route() {
    const onTV = location.hash === '#/vod';
    if (onTV && !active) { active = true; connect(); }
    else if (!onTV && active) { active = false; unsubscribe?.(); unsubscribe = null; stopPlayer(); selected = null; $('playback-status').textContent = '채널을 선택하면 외부 임베드 플레이어가 열립니다.'; renderList(); }
}
$('search').addEventListener('input', renderList);
$('platform').addEventListener('change', renderList);
function changeTab(value) { onlyFavorites = value; $('all').setAttribute('aria-pressed',String(!value)); $('only-favorites').setAttribute('aria-pressed',String(value)); renderList(); }
$('all').addEventListener('click', () => changeTab(false));
$('only-favorites').addEventListener('click', () => changeTab(true));
$('prev').addEventListener('click', () => move(-1)); $('next').addEventListener('click', () => move(1));
$('reload').addEventListener('click', () => select(selected,true));
$('refresh').addEventListener('click', connect);
$('favorite').addEventListener('click', () => {
    if (!selected) return;
    if (favorites.has(selected)) favorites.delete(selected); else favorites.add(selected);
    try { localStorage.setItem(storageKey,JSON.stringify([...favorites])); } catch {}
    renderList();
});
$('fullscreen').addEventListener('click', async () => {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else if ($('screen').requestFullscreen) await $('screen').requestFullscreen(); else throw Error('Fullscreen unavailable'); }
    catch { $('playback-status').textContent = '이 브라우저에서는 전체 화면을 사용할 수 없습니다. 플레이어 내부 전체 화면 또는 해당 플랫폼 원본을 이용하세요.'; }
});
window.addEventListener('hashchange',route); route();
