import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js';
import { getAuth, signInAnonymously } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';
import { getFirestore, collection, addDoc, onSnapshot, serverTimestamp, deleteDoc, doc } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';
const config = {
    apiKey: 'AIzaSyDOu8jfgNproVHenknRdsG-HPScyFMdO0k',
    authDomain: 'joygonews318.firebaseapp.com', projectId: 'joygonews318',
    storageBucket: 'joygonews318.firebasestorage.app', messagingSenderId: '18066193272',
    appId: '1:18066193272:web:e425fee8bc6deb4070e68d',
    measurementId: 'G-MRLBC2RXTT'
};
// Independent auth session: opening TV must not sign the news user out.
const app = initializeApp(config, 'jega-tv-channels');
// Initialize Analytics only on the standalone live registration page.
export function enableChannelAnalytics() {
    return import('https://www.gstatic.com/firebasejs/13.5.0/firebase-analytics.js')
        .then(async ({ getAnalytics, isSupported }) => {
            if (await isSupported()) getAnalytics(app);
        })
        .catch(error => console.warn('Firebase Analytics initialization failed:', error));
}
const db = getFirestore(app);
const auth = getAuth(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'joygo-chzzk-manager';
const path = ['artifacts', appId, 'public', 'data', 'chzzk_links'];
const links = collection(db, ...path);
let authPromise;
async function ensureAuth() {
    await auth.authStateReady();
    if (auth.currentUser) return auth.currentUser;
    if (!authPromise) authPromise = signInAnonymously(auth).then(result => result.user).finally(() => { authPromise = null; });
    return authPromise;
}
export function subscribeChannels(onRows, onError) {
    let closed = false, unsubscribe = () => {};
    // Try public reads first. Only create anonymous session if the rules require it.
    function start(retry) {
        if (closed) return;
        unsubscribe = onSnapshot(links, { includeMetadataChanges: true }, snapshot => {
            if (!closed) onRows(snapshot.docs.map(item => ({ ...item.data(), id: item.id })), snapshot.metadata.fromCache);
        }, async error => {
            if (closed) return;
            if (retry && error.code === 'permission-denied') {
                try { await ensureAuth(); start(false); }
                catch (authError) { if (!closed) onError(authError); }
            } else onError(error);
        });
    }
    auth.authStateReady().then(() => start(true)).catch(error => { if (!closed) onError(error); });
    return () => { closed = true; unsubscribe(); };
}
export async function registerChannel(title, link) {
    const user = await ensureAuth();
    return addDoc(links, { title, link, userId: user.uid, createdAt: serverTimestamp() });
}
export async function removeChannel(id) {
    await ensureAuth();
    return deleteDoc(doc(db, ...path, id));
}
