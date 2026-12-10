import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, EmailAuthProvider, linkWithCredential, linkWithPopup, sendPasswordResetEmail, signOut, updateProfile } from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js';
import { getFirestore, doc, getDoc, setDoc, serverTimestamp, collection, getDocs, writeBatch } from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js';
import { getStorage, ref as storageRef, uploadString, getDownloadURL } from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-storage.js';

const firebaseConfig = { apiKey: 'AIzaSyCTNjOqtdChzQ4iesRH2oGN9H2kE7qz5R4', authDomain: 'khiyati-prestige.firebaseapp.com', projectId: 'khiyati-prestige', storageBucket: 'khiyati-prestige.firebasestorage.app', messagingSenderId: '631033193994', appId: '1:631033193994:web:da127c2ed7ce58cd0ca1f3' };
const app = initializeApp(firebaseConfig);
const auth = getAuth(app), db = getFirestore(app), storage = getStorage(app), googleProvider = new GoogleAuthProvider();
let currentUser = null, authMode = 'login', firebaseSyncQueue = Promise.resolve();
const ensureQueues = new Map();
const uploadedImageCache = new Map();
const SCHEMA_VERSION = 2;
// Storage is not enabled in the current official deployment. Text data must sync even when an order has local images.
const ENABLE_IMAGE_STORAGE = false;
const ARRAY_FIELDS = ['orders','clients','supplies','inventoryProducts','shoppingItems','goals','expenses','financialArchives','pricingCalculations','supplyCatalog'];

const authError = message => { const el = document.getElementById('auth-error'); if (el) el.textContent = message; };
const firebaseMessage = error => ({
  'auth/invalid-credential':'The email or password is incorrect.','auth/user-not-found':'No account was found with this email address.','auth/wrong-password':'The password is incorrect.','auth/email-already-in-use':'This email address is already in use.','auth/weak-password':'The password must be at least 6 characters.','auth/invalid-email':'Please enter a valid email address.','auth/popup-closed-by-user':'The Google sign-in window was closed before completion.','auth/popup-blocked':'The browser blocked the Google sign-in window.','auth/unauthorized-domain':'This website domain is not authorized in Firebase Authentication.','auth/operation-not-allowed':'This sign-in method is not enabled.','auth/network-request-failed':'No internet connection. Local data will remain available.','auth/too-many-requests':'Too many attempts. Please try again later.' }[error?.code] || `Authentication error (${error?.code || 'unknown'}).`);
const cleanId = (value, fallback) => String(value ?? fallback ?? crypto.randomUUID()).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || String(fallback || crypto.randomUUID());
const isDataUrl = value => typeof value === 'string' && value.startsWith('data:image/');

async function uploadImageIfNeeded(uid, recordId, field, index, value) {
  if (!isDataUrl(value)) return value || '';
  const cached = uploadedImageCache.get(value);
  if (cached) return cached;
  const extension = value.startsWith('data:image/png') ? 'png' : value.startsWith('data:image/webp') ? 'webp' : 'jpg';
  const path = `users/${uid}/media/${cleanId(recordId, 'record')}/${cleanId(field, 'image')}-${index}.${extension}`;
  const target = storageRef(storage, path);
  await uploadString(target, value, 'data_url', { contentType: `image/${extension}`, cacheControl: 'public,max-age=31536000' });
  const url = await getDownloadURL(target);
  uploadedImageCache.set(value, url);
  return url;
}
async function migrateImages(uid, record) {
  const output = JSON.parse(JSON.stringify(record || {}));
  const recordId = output.id ?? output.orderId ?? output.clientId ?? 'record';
  const failedFields = [];
  if (!ENABLE_IMAGE_STORAGE) {
    for (const field of ['fabricImages','modelImages']) {
      if (Array.isArray(output[field]) && output[field].some(isDataUrl)) { output[field] = []; failedFields.push(field); }
    }
    for (const field of ['fabricImage','modelImage','image','image1','image2']) {
      if (isDataUrl(output[field])) { output[field] = ''; failedFields.push(field); }
    }
    if (failedFields.length) output.imageSyncPending = true;
    return output;
  }
  for (const field of ['fabricImages','modelImages']) {
    if (!Array.isArray(output[field])) continue;
    try { output[field] = await Promise.all(output[field].map((image, i) => uploadImageIfNeeded(uid, recordId, field, i, image))); }
    catch (error) { console.warn('Image upload skipped:', field, error); output[field] = []; failedFields.push(field); }
  }
  for (const field of ['fabricImage','modelImage','image','image1','image2']) {
    if (!isDataUrl(output[field])) continue;
    try { output[field] = await uploadImageIfNeeded(uid, recordId, field, 0, output[field]); }
    catch (error) { console.warn('Image upload skipped:', field, error); output[field] = ''; failedFields.push(field); }
  }
  if (failedFields.length) output.imageSyncPending = true;
  return output;
}
async function writeCollection(uid, field, records) {
  const ref = collection(db, 'users', uid, 'appData', 'v2', 'collections', field, 'records');
  const existing = await getDocs(ref), operations = [], incoming = new Set();
  for (const record of Array.isArray(records) ? records : []) {
    const recordId = cleanId(record?.id ?? record?.orderId ?? record?.clientId, `${field}-${crypto.randomUUID()}`);
    incoming.add(recordId);
    const migrated = await migrateImages(uid, record);
    operations.push({ ref: doc(ref, recordId), data: { ...migrated, ownerUid: uid, recordId, schemaVersion: SCHEMA_VERSION, updatedAt: serverTimestamp() } });
  }
  existing.forEach(item => { if (!incoming.has(item.id)) operations.push({ ref: item.ref, delete: true }); });
  for (let start = 0; start < operations.length; start += 450) { const batch = writeBatch(db); operations.slice(start, start + 450).forEach(op => op.delete ? batch.delete(op.ref) : batch.set(op.ref, op.data, { merge: false })); await batch.commit(); }
}
async function readCollection(uid, field) {
  const snapshot = await getDocs(collection(db, 'users', uid, 'appData', 'v2', 'collections', field, 'records'));
  return snapshot.docs.map(item => { const value = item.data(); delete value.ownerUid; delete value.recordId; delete value.schemaVersion; delete value.updatedAt; return value; });
}
async function loadV2(uid) {
  const snapshot = await getDoc(doc(db, 'users', uid, 'appData', 'meta'));
  if (!snapshot.exists() || snapshot.data()?.schemaVersion !== SCHEMA_VERSION) return null;
  const result = { ...snapshot.data() }; ['ownerUid','schemaVersion','updatedAt','migrationId'].forEach(key => delete result[key]);
  for (const field of ARRAY_FIELDS) result[field] = await readCollection(uid, field);
  return result;
}
const useful = data => data && typeof data === 'object' && (ARRAY_FIELDS.some(field => Array.isArray(data[field]) && data[field].length) || Boolean(data.workshopLogo));
function preserveLocalImages(remote, local) {
  const result = { ...remote };
  for (const field of ['orders', 'inventoryProducts', 'shoppingItems']) {
    const localItems = new Map((Array.isArray(local?.[field]) ? local[field] : []).map(item => [String(item?.id), item]));
    result[field] = (Array.isArray(result[field]) ? result[field] : []).map(item => {
      const old = localItems.get(String(item?.id));
      if (!old) return item;
      const copy = { ...item };
      for (const key of ['fabricImages', 'modelImages', 'fabricImage', 'modelImage', 'image', 'image1', 'image2']) {
        const value = old[key];
        const hasValue = Array.isArray(value) ? value.some(Boolean) : Boolean(value);
        const remoteValue = copy[key];
        const remoteHasValue = Array.isArray(remoteValue) ? remoteValue.some(Boolean) : Boolean(remoteValue);
        if (!remoteHasValue && hasValue) copy[key] = value;
      }
      return copy;
    });
  }
  return result;
}
const syncErrorText = error => `${error?.code || 'unknown'}${error?.message ? ` — ${String(error.message).slice(0, 140)}` : ''}`;
async function syncV2(uid, data, migrationId = `sync-${Date.now()}`) {
  const snapshot = JSON.parse(JSON.stringify(data || {}));
  for (const field of ARRAY_FIELDS) await writeCollection(uid, field, snapshot[field]);
  const meta = { ...snapshot }; ARRAY_FIELDS.forEach(field => delete meta[field]); delete meta.exportDate;
  await setDoc(doc(db, uid ? `users/${uid}/appData/meta` : 'users/invalid'), { ...meta, ownerUid: uid, schemaVersion: SCHEMA_VERSION, migrationId, updatedAt: serverTimestamp() }, { merge: false });
}

// Preserve records created/updated offline while retaining records added on another device.
 // Local records win on matching IDs; remote-only records are never discarded during reconnect.
function mergeOfflineSnapshot(localData, remoteData) {
  const local = localData || {}, remote = remoteData || {};
  const merged = { ...remote, ...local };
  for (const field of ARRAY_FIELDS) {
    const remoteRows = Array.isArray(remote[field]) ? remote[field] : [];
    const localRows = Array.isArray(local[field]) ? local[field] : [];
    const byId = new Map();
    const idOf = (row, index, prefix) => String(row?.id ?? row?.orderId ?? row?.clientId ?? `${prefix}-fallback-${index}`);
    remoteRows.forEach((row, index) => byId.set(idOf(row, index, 'remote'), row));
    localRows.forEach((row, index) => byId.set(idOf(row, index, 'local'), row));
    merged[field] = Array.from(byId.values());
  }
  return merged;
}

async function ensureUserDocumentInternal(user) {
  const uid = user.uid;
  try {
    await window.restoreIndexedDbBackup?.(uid);
    const localData = window.getAppDataSnapshot?.() || {};
    // An explicit local import or offline edit is newer than the cloud copy.
    // Push it first so logout/relogin cannot restore the older cloud snapshot.
    if (window.hasPendingLocalSync?.(uid) && useful(localData)) {
      window.firebaseCloudStatus?.('جاري دمج التغييرات المحفوظة دون اتصال…');
      const remoteData = await loadV2(uid);
      const mergedData = remoteData ? mergeOfflineSnapshot(localData, remoteData) : localData;
      await syncV2(uid, mergedData, `offline-merge-${Date.now()}`);
      window.clearLocalSyncPending?.(uid);
      window.applyAppDataSnapshot?.(mergedData);
      window.firebaseCloudStatus?.('تم دمج البيانات المحلية والسحابية');
      return;
    }
    const current = await loadV2(uid);
    if (current) { window.applyAppDataSnapshot?.(preserveLocalImages(current, localData)); window.firebaseCloudStatus?.('متصل بالسحابة — الإصدار الآمن'); return; }
    const legacySnap = await getDoc(doc(db, 'users', uid, 'appData', 'main'));
    const legacy = legacySnap.exists() ? legacySnap.data() : null;
    const localSize = JSON.stringify(localData).length, legacySize = JSON.stringify(legacy || {}).length;
    const useLocal = useful(localData) && (window.hasPendingLocalSync?.(uid) || !legacy || localSize > legacySize + 100000);
    const source = useLocal ? localData : (legacy || localData);
    if (useful(source)) {
      window.firebaseCloudStatus?.('جاري ترحيل بياناتك بأمان…');
      await syncV2(uid, source, `migration-v1-to-v2-${Date.now()}`);
      window.clearLocalSyncPending?.(uid); window.applyAppDataSnapshot?.(source);
      window.firebaseCloudStatus?.('تم ترحيل البيانات ومزامنتها بأمان');
    } else {
      await setDoc(doc(db, 'users', uid, 'appData', 'meta'), { ownerUid: uid, schemaVersion: SCHEMA_VERSION, userName: 'خولة', workshopLogo: '', appLanguage: 'ar', appCurrency: 'DZD', selectedTheme: 'theme-day', purchasedCatalogItems: {}, cycle: { start: new Date().toISOString().slice(0,10), end: new Date(Date.now() + 30 * 86400000).toISOString().slice(0,10) }, migrationId: 'initial-v2', updatedAt: serverTimestamp() }, { merge: false });
      window.firebaseCloudStatus?.('متصل بالسحابة');
    }
  } catch (error) { console.error('Firestore migration error:', error); window.firebaseSyncLastError = syncErrorText(error); window.firebaseCloudStatus?.(`فشل Firebase: ${syncErrorText(error)}`); }
}
async function ensureUserDocument(user) {
  const uid = user.uid;
  if (!ensureQueues.has(uid)) ensureQueues.set(uid, ensureUserDocumentInternal(user).finally(() => ensureQueues.delete(uid)));
  return ensureQueues.get(uid);
}
window.firebaseSyncAppData = data => {
  if (!currentUser || !navigator.onLine) return Promise.resolve(false);
  const uid = currentUser.uid, snapshot = JSON.parse(JSON.stringify(data || {}));
  const write = firebaseSyncQueue.catch(() => {}).then(async () => {
    if (!currentUser || currentUser.uid !== uid || !navigator.onLine) return false;
    try { await syncV2(uid, snapshot); window.clearLocalSyncPending?.(uid); window.firebaseCloudStatus?.('تمت المزامنة السحابية'); return true; }
    catch (error) { console.error('Firestore v2 sync error:', error); window.firebaseSyncLastError = syncErrorText(error); window.firebaseCloudStatus?.(`فشل Firebase: ${syncErrorText(error)}`); return false; }
  }); firebaseSyncQueue = write; return write;
};

window.submitAuthForm = async event => { event.preventDefault(); const email = document.getElementById('auth-email').value.trim(), password = document.getElementById('auth-password').value; if (!email || password.length < 6) return authError('Enter a valid email and a password of at least 6 characters.'); const submit = document.getElementById('auth-submit'); submit.disabled = true; authError(''); try { if (authMode === 'signup') { const result = await createUserWithEmailAndPassword(auth, email, password); window.prepareUserLocalData?.(result.user.uid); await updateProfile(result.user, { displayName: window.getCurrentUserName?.() || 'خولة' }).catch(() => {}); await ensureUserDocument(result.user); } else await signInWithEmailAndPassword(auth, email, password); } catch (error) { console.error(error); authError(firebaseMessage(error)); } finally { submit.disabled = false; } };
window.toggleAuthMode = () => { authMode = authMode === 'login' ? 'signup' : 'login'; document.querySelector('.auth-title').textContent = authMode === 'login' ? 'Welcome back' : 'Create your account'; document.querySelector('.auth-subtitle').textContent = authMode === 'login' ? 'Sign in to manage your orders and data securely from any device' : 'Start organizing your sewing workshop and keep your data safe'; document.getElementById('auth-submit').textContent = authMode === 'login' ? 'Sign in' : 'Create account'; document.getElementById('auth-mode-toggle').textContent = authMode === 'login' ? 'Create one' : 'Sign in'; document.getElementById('auth-password').setAttribute('autocomplete', authMode === 'login' ? 'current-password' : 'new-password'); authError(''); };
window.resetPassword = async event => { event.preventDefault(); const email = document.getElementById('auth-email').value.trim(); if (!email) return authError('Enter your email address first to receive a reset link.'); try { await sendPasswordResetEmail(auth, email); authError('✅ A password reset link has been sent to your email.'); } catch (error) { authError(firebaseMessage(error)); } };
window.loginWithGoogle = async () => { authError(''); try { const result = await signInWithPopup(auth, googleProvider); window.prepareUserLocalData?.(result.user.uid); await ensureUserDocument(result.user); if (!result.user.providerData.some(provider => provider.providerId === 'password')) document.getElementById('google-password-modal')?.classList.remove('hidden'); } catch (error) { authError(firebaseMessage(error)); } };
window.linkEmailPassword = async event => { event.preventDefault(); if (!currentUser) return authError('Please sign in first.'); const password = document.getElementById('google-account-password-modal')?.value || document.getElementById('google-account-password')?.value || '', confirmation = document.getElementById('google-account-password-confirm-modal')?.value || document.getElementById('google-account-password-confirm')?.value || ''; if (password.length < 6) return window.showAlert?.('كلمة المرور يجب أن تتكون من 6 أحرف على الأقل.'); if (password !== confirmation) return window.showAlert?.('كلمتا المرور غير متطابقتين.'); if (currentUser.providerData.some(provider => provider.providerId === 'password')) return window.showAlert?.('هذا الحساب مرتبط مسبقًا بتسجيل الدخول عبر البريد.'); try { await linkWithCredential(currentUser, EmailAuthProvider.credential(currentUser.email, password)); document.getElementById('google-account-password')?.form?.reset(); document.getElementById('google-password-panel')?.classList.add('hidden'); document.getElementById('google-password-modal')?.classList.add('hidden'); window.showAlert?.('✅ تمت إضافة كلمة المرور.'); } catch (error) { console.error(error); window.showAlert?.(firebaseMessage(error)); } };
window.linkGoogleProvider = async () => { if (!currentUser) return authError('Please sign in first.'); if (currentUser.providerData.some(provider => provider.providerId === 'google.com')) return window.showAlert?.('هذا الحساب مرتبط مسبقًا بحساب Google.'); try { await linkWithPopup(currentUser, googleProvider); document.getElementById('email-google-panel')?.classList.add('hidden'); window.showAlert?.('✅ تم ربط Google بالحساب.'); } catch (error) { console.error(error); window.showAlert?.(firebaseMessage(error)); } };
window.logoutUser = async () => {
  // Mark this as an intentional logout so the offline fallback does not
  // immediately restore the local session after Firebase emits signed-out.
  window.__khiyatiExplicitLogout = true;
  window.closeAppMenu?.();
  try { await signOut(auth); }
  catch (error) { window.__khiyatiExplicitLogout = false; alert('❌ تعذر تسجيل الخروج.'); }
};
document.getElementById('google-sign-in')?.addEventListener('click', window.loginWithGoogle);
onAuthStateChanged(auth, async user => { currentUser = user; if (user) { window.prepareUserLocalData?.(user.uid); await ensureUserDocument(user); window.handleFirebaseUser?.(user); } else window.handleFirebaseSignedOut?.(); });
window.addEventListener('online', () => { if (currentUser && window.getAppDataSnapshot) window.firebaseSyncAppData(window.getAppDataSnapshot()); });
