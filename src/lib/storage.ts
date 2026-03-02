import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, signInAnonymously } from "firebase/auth";
import { doc, getDoc, getFirestore, setDoc, type Firestore } from "firebase/firestore";
import { Chemical, StockTransaction } from "@/types/chemical";

const CHEMICALS_KEY = "stockflow_chemicals";
const TRANSACTIONS_KEY = "stockflow_transactions";
const META_KEY = "stockflow_meta";

const CLOUD_COLLECTION = "chemtrack";
const CLOUD_DOC_ID = "inventory";

const memoryFallback = new Map<string, string>();
let hasWarnedStorageUnavailable = false;
let hasWarnedCloudError = false;
let cloudPushQueue: Promise<void> = Promise.resolve();
let authReadyPromise: Promise<void> | null = null;
let firestoreDb: Firestore | null | undefined;

export type CloudSyncStatus = "disabled" | "ready" | "error";

export interface CloudSyncState {
  status: CloudSyncStatus;
  message?: string;
}

let cloudSyncState: CloudSyncState = { status: "disabled" };
const cloudSyncListeners = new Set<(state: CloudSyncState) => void>();

interface LocalMeta {
  updatedAt: number;
}

interface CloudSnapshot {
  chemicals: Chemical[];
  transactions: StockTransaction[];
  updatedAt: number;
}

function getPersistentStorage(): Storage | null {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
    return null;
  }
  try {
    const probe = "__stockflow_storage_probe__";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

function warnStorageUnavailableOnce() {
  if (hasWarnedStorageUnavailable) return;
  hasWarnedStorageUnavailable = true;
  console.warn("Persistent browser storage is unavailable. Data will not survive page reload.");
}

function warnCloudErrorOnce(error: unknown) {
  if (hasWarnedCloudError) return;
  hasWarnedCloudError = true;
  console.warn("Cloud sync failed. Falling back to local-only mode.", error);
}

function getCloudErrorMessage(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
      ? error.code.toLowerCase()
      : "";
  const message =
    typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
      ? error.message
      : "";

  if (code.includes("permission-denied")) {
    return "Firestore permission denied. Ensure your rules allow this path, and if rules require auth, enable Firebase Anonymous Auth.";
  }

  if (code.includes("unauthenticated")) {
    return "Firebase requires authentication before reading or writing data.";
  }

  if (code.includes("operation-not-allowed")) {
    return "Firebase Anonymous Auth is disabled. Enable it in Firebase Console > Authentication > Sign-in method > Anonymous.";
  }

  if (code.includes("unauthorized-domain")) {
    return "This domain is not allowed by Firebase Auth. Add your domain (for local dev: localhost) in Firebase Console > Authentication > Settings > Authorized domains.";
  }

  if (code.includes("failed-precondition")) {
    return "Firestore is not ready for this project. Create/enable Firestore in Firebase Console, then retry.";
  }

  if (code.includes("not-found")) {
    return "Firestore database was not found for this Firebase project. Verify your project and Firestore database setup.";
  }

  if (code.includes("network-request-failed")) {
    return "Network error while connecting to Firebase. Check internet/VPN/firewall and retry.";
  }

  if (code.includes("invalid-api-key")) {
    return "Firebase API key is invalid. Re-check your VITE_FIREBASE_* values.";
  }

  if (code.includes("unavailable")) {
    return "Firebase service is currently unavailable. Please retry in a moment.";
  }

  const compactCode = code ? ` (${code})` : "";
  const compactMessage = message ? ` ${message}` : "";
  return `Could not sync with Firebase${compactCode}. Data is saving locally in this browser only.${compactMessage}`;
}

function setCloudSyncState(next: CloudSyncState) {
  if (cloudSyncState.status === next.status && cloudSyncState.message === next.message) return;
  cloudSyncState = next;
  cloudSyncListeners.forEach(listener => listener(cloudSyncState));
}

function setCloudSyncError(error: unknown) {
  warnCloudErrorOnce(error);
  setCloudSyncState({
    status: "error",
    message: getCloudErrorMessage(error),
  });
}

function readList<T>(key: string): T[] {
  const storage = getPersistentStorage();
  if (!storage) {
    warnStorageUnavailableOnce();
  }
  try {
    const stored = storage?.getItem(key);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    const cached = memoryFallback.get(key);
    if (!cached) return [];
    try {
      const parsed = JSON.parse(cached);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
}

function writeRaw(key: string, value: string) {
  memoryFallback.set(key, value);
  const storage = getPersistentStorage();
  if (!storage) {
    warnStorageUnavailableOnce();
    return;
  }
  try {
    storage.setItem(key, value);
  } catch {
    warnStorageUnavailableOnce();
  }
}

function writeList<T>(key: string, data: T[]) {
  writeRaw(key, JSON.stringify(data));
}

function readMeta(): LocalMeta {
  const storage = getPersistentStorage();
  try {
    const raw = storage?.getItem(META_KEY) ?? memoryFallback.get(META_KEY);
    if (!raw) return { updatedAt: 0 };
    const parsed = JSON.parse(raw);
    if (typeof parsed?.updatedAt === "number") {
      return { updatedAt: parsed.updatedAt };
    }
    return { updatedAt: 0 };
  } catch {
    return { updatedAt: 0 };
  }
}

function touchMeta(updatedAt = Date.now()) {
  writeRaw(META_KEY, JSON.stringify({ updatedAt }));
}

function getFirebaseConfig() {
  const config = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
    appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
  };
  const hasRequired = config.apiKey && config.authDomain && config.projectId && config.appId;
  return hasRequired ? config : null;
}

function getCloudDb(): Firestore | null {
  if (firestoreDb !== undefined) return firestoreDb;
  const config = getFirebaseConfig();
  if (!config) {
    firestoreDb = null;
    setCloudSyncState({
      status: "disabled",
      message: "Firebase is not configured. Data sync is local-only.",
    });
    return firestoreDb;
  }
  try {
    const app = getApps().length ? getApp() : initializeApp(config);
    firestoreDb = getFirestore(app);
    setCloudSyncState({ status: "ready" });
    return firestoreDb;
  } catch (error) {
    setCloudSyncError(error);
    firestoreDb = null;
    return null;
  }
}

function readLocalSnapshot(): CloudSnapshot {
  return {
    chemicals: readList<Chemical>(CHEMICALS_KEY),
    transactions: readList<StockTransaction>(TRANSACTIONS_KEY),
    updatedAt: readMeta().updatedAt,
  };
}

function writeSnapshotToLocal(snapshot: CloudSnapshot) {
  writeList(CHEMICALS_KEY, snapshot.chemicals);
  writeList(TRANSACTIONS_KEY, snapshot.transactions);
  touchMeta(snapshot.updatedAt || Date.now());
}

async function ensureCloudAuth() {
  const config = getFirebaseConfig();
  if (!config) return;

  try {
    const app = getApps().length ? getApp() : initializeApp(config);
    const auth = getAuth(app);

    if (auth.currentUser) return;

    if (!authReadyPromise) {
      authReadyPromise = signInAnonymously(auth)
        .then(() => undefined)
        .finally(() => {
          authReadyPromise = null;
        });
    }

    await authReadyPromise;
  } catch (error) {
    setCloudSyncError(error);
    throw error;
  }
}

async function pushLocalSnapshotToCloud() {
  const db = getCloudDb();
  if (!db) return;
  await ensureCloudAuth();
  const snapshot = readLocalSnapshot();
  try {
    await setDoc(doc(db, CLOUD_COLLECTION, CLOUD_DOC_ID), snapshot, { merge: true });
    setCloudSyncState({ status: "ready" });
  } catch (error) {
    setCloudSyncError(error);
  }
}

function queueCloudPush() {
  cloudPushQueue = cloudPushQueue
    .catch(() => undefined)
    .then(async () => {
      await pushLocalSnapshotToCloud();
    });
}

function readCloudSnapshot(data: unknown): CloudSnapshot | null {
  if (!data || typeof data !== "object") return null;
  const maybe = data as Partial<CloudSnapshot>;
  if (!Array.isArray(maybe.chemicals) || !Array.isArray(maybe.transactions)) {
    return null;
  }
  const updatedAt = typeof maybe.updatedAt === "number" ? maybe.updatedAt : 0;
  return {
    chemicals: maybe.chemicals as Chemical[],
    transactions: maybe.transactions as StockTransaction[],
    updatedAt,
  };
}

export async function initCloudSync(): Promise<void> {
  const db = getCloudDb();
  if (!db) return;
  try {
    await ensureCloudAuth();
    const remoteDoc = await getDoc(doc(db, CLOUD_COLLECTION, CLOUD_DOC_ID));
    const localSnapshot = readLocalSnapshot();

    if (!remoteDoc.exists()) {
      if (localSnapshot.chemicals.length || localSnapshot.transactions.length) {
        await pushLocalSnapshotToCloud();
      }
      return;
    }

    const remoteSnapshot = readCloudSnapshot(remoteDoc.data());
    if (!remoteSnapshot) return;

    if (remoteSnapshot.updatedAt > localSnapshot.updatedAt) {
      writeSnapshotToLocal(remoteSnapshot);
      return;
    }

    if (localSnapshot.updatedAt > remoteSnapshot.updatedAt) {
      await pushLocalSnapshotToCloud();
    }
    setCloudSyncState({ status: "ready" });
  } catch (error) {
    setCloudSyncError(error);
  }
}

export function getCloudSyncState(): CloudSyncState {
  return cloudSyncState;
}

export function subscribeCloudSyncState(listener: (state: CloudSyncState) => void): () => void {
  cloudSyncListeners.add(listener);
  listener(cloudSyncState);
  return () => {
    cloudSyncListeners.delete(listener);
  };
}

export function isPersistentStorageAvailable(): boolean {
  return getPersistentStorage() !== null;
}

export function getChemicals(): Chemical[] {
  return readList<Chemical>(CHEMICALS_KEY);
}

export function saveChemicals(chemicals: Chemical[]) {
  writeList(CHEMICALS_KEY, chemicals);
  touchMeta();
  queueCloudPush();
}

export function getTransactions(): StockTransaction[] {
  return readList<StockTransaction>(TRANSACTIONS_KEY);
}

export function saveTransaction(tx: StockTransaction) {
  const txs = getTransactions();
  txs.push(tx);
  writeList(TRANSACTIONS_KEY, txs);
  touchMeta();
  queueCloudPush();
}

export function getChemicalBalance(chemicalId: string): { totalIn: number; totalOut: number; balance: number } {
  const chemicals = getChemicals();
  const chem = chemicals.find(c => c.id === chemicalId);
  const opening = chem?.openingStock ?? 0;
  const txs = getTransactions().filter(t => t.chemicalId === chemicalId);
  const totalIn = txs.filter(t => t.type === "in").reduce((s, t) => s + t.quantity, 0);
  const totalOut = txs.filter(t => t.type === "out").reduce((s, t) => s + t.quantity, 0);
  return { totalIn, totalOut, balance: opening + totalIn - totalOut };
}

export function getTransactionsForDate(date: string): StockTransaction[] {
  return getTransactions().filter(t => t.date === date);
}

export function getDayActivities(year: number, month: number): Map<string, { hasIn: boolean; hasOut: boolean }> {
  const txs = getTransactions();
  const map = new Map<string, { hasIn: boolean; hasOut: boolean }>();
  txs.forEach(tx => {
    const d = new Date(tx.date);
    if (d.getFullYear() === year && d.getMonth() === month) {
      const existing = map.get(tx.date) || { hasIn: false, hasOut: false };
      if (tx.type === "in") existing.hasIn = true;
      if (tx.type === "out") existing.hasOut = true;
      map.set(tx.date, existing);
    }
  });
  return map;
}

export function resetAllData() {
  memoryFallback.delete(CHEMICALS_KEY);
  memoryFallback.delete(TRANSACTIONS_KEY);
  memoryFallback.delete(META_KEY);
  const storage = getPersistentStorage();
  if (storage) {
    try {
      storage.removeItem(CHEMICALS_KEY);
      storage.removeItem(TRANSACTIONS_KEY);
      storage.removeItem(META_KEY);
    } catch {
      warnStorageUnavailableOnce();
    }
  }
  touchMeta();
  queueCloudPush();
}
