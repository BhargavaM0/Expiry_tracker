import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteField,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { createSampleState, DEFAULT_SETTINGS } from '../data/sampleData';
import {
  auth,
  db,
  ensureAuthPersistence,
  googleProvider,
  handleFirestoreError,
  isEmbeddedIframe,
  isFirebaseConfigured,
  isInAppBrowser,
  mapGoogleAuthError,
  OperationType,
  shouldFallbackToRedirect,
} from '../firebase';
import type {
  AppPage,
  AppState,
  ConsumptionRecord,
  ExpiryStatusKey,
  NotificationItem,
  Product,
  UserSettings,
} from '../types/expiryguard';
import {
  deriveDisplayNameFromEmail,
  type AuthSession,
} from '../utils/authValidation';
import {
  calculateDashboardMetrics,
  formatCountdown,
  getDaysRemaining,
  markProductConsumed,
  markProductPartiallyUsed,
  respondNotYet,
  snoozeNotification,
  syncAllProductNotifications,
  syncNotificationsForProduct,
  toLocalDateString,
  type DashboardMetrics,
} from '../utils/expiryLogic';

export type InventoryStatusFilter = 'All' | 'Expiring Soon' | ExpiryStatusKey;

export interface ToastAction {
  label: string;
  onAction: () => void;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
  celebrate?: boolean;
  action?: ToastAction;
}

interface NewProductInput
  extends Omit<Product, 'id' | 'userId' | 'createdAt' | 'updatedAt' | 'status' | 'reminderIntervals'> {
  reminderIntervals?: number[];
}

interface InventoryContextValue {
  user: User | null;
  authSession: AuthSession;
  isAuthenticated: boolean;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  authErrorCode: string | null;
  dataLoading: boolean;
  state: AppState;
  metrics: DashboardMetrics;
  now: Date;
  currentPage: AppPage;
  selectedProductId: string | null;
  inventoryStatusFilter: InventoryStatusFilter;
  commandPaletteOpen: boolean;
  openCommandPalette: () => void;
  closeCommandPalette: () => void;
  toasts: ToastMessage[];
  signInWithGoogle: () => Promise<void>;
  signInWithGoogleRedirect: () => Promise<void>;
  continueWithDemoAccount: () => void;
  signInWithEmail: (email: string, displayName?: string) => void;
  signInWithPhone: (formattedPhone: string) => void;
  clearAuthError: () => void;
  signOutUser: () => Promise<void>;
  navigate: (page: AppPage, productId?: string) => void;
  setInventoryStatusFilter: (filter: InventoryStatusFilter) => void;
  openInventoryWithFilter: (filter: InventoryStatusFilter) => void;
  dismissToast: (id: string) => void;
  pushToast: (
    type: ToastMessage['type'],
    text: string,
    options?: { celebrate?: boolean; action?: ToastAction; durationMs?: number },
  ) => void;
  addProduct: (input: NewProductInput) => Product;
  updateProduct: (id: string, patch: Partial<Product>) => void;
  adjustProductQuantity: (id: string, delta: number) => void;
  deleteProduct: (id: string) => void;
  consumeProduct: (id: string) => void;
  partialConsumeProduct: (id: string, remainingQuantity: number, storageLocation?: string) => void;
  handleNotYet: (notificationId: string) => void;
  handleSnooze: (notificationId: string, hours: number) => void;
  clearCompletedNotifications: () => void;
  triggerReminderPreview: (productId: string) => void;
  updateSettings: (patch: Partial<UserSettings>) => void;
  resetDemoData: () => void;
  requestBrowserNotificationPermission: () => Promise<NotificationPermission | 'unsupported'>;
  browserPermission: NotificationPermission | 'unsupported';
}

const InventoryContext = createContext<InventoryContextValue | null>(null);

const DEMO_STORAGE_KEY = 'expirytracker_demo_state_v1';
const LOCAL_AUTH_SESSION_KEY = 'expirytracker_auth_session_v1';
const PENDING_REDIRECT_KEY = 'expirytracker_pending_google_redirect_v1';

function setPendingGoogleRedirect(pending: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (pending) {
      window.sessionStorage.setItem(PENDING_REDIRECT_KEY, '1');
    } else {
      window.sessionStorage.removeItem(PENDING_REDIRECT_KEY);
    }
  } catch {
    // Ignore storage restrictions
  }
}

function hasPendingGoogleRedirect(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(PENDING_REDIRECT_KEY) === '1';
  } catch {
    return false;
  }
}

function loadLocalAuthSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (parsed && (parsed.method === 'email' || parsed.method === 'phone') && parsed.identifier) {
      return parsed;
    }
  } catch {
    // Ignore malformed session cache
  }
  return null;
}

function saveLocalAuthSession(session: AuthSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(LOCAL_AUTH_SESSION_KEY);
    } else {
      window.localStorage.setItem(LOCAL_AUTH_SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota/privacy restrictions
  }
}

function getUserStorageKey(uid: string): string {
  return `expirytracker_user_state_${uid}_v1`;
}

const VALID_PAGES: AppPage[] = [
  'landing',
  'login',
  'dashboard',
  'inventory',
  'scan',
  'add',
  'details',
  'calendar',
  'notifications',
  'insights',
  'analytics',
  'pos',
  'settings',
];

function getInitialPage(): AppPage {
  if (typeof window === 'undefined') return 'landing';
  const params = new URLSearchParams(window.location.search);
  const pageParam = params.get('page') as AppPage | null;
  if (pageParam && VALID_PAGES.includes(pageParam)) return pageParam;
  if (params.get('autostart') === '1') return 'dashboard';
  const savedPage = window.sessionStorage.getItem('expirytracker_current_page') as AppPage | null;
  if (savedPage && VALID_PAGES.includes(savedPage)) return savedPage;
  return 'landing';
}

function toIsoFromTimestamp(val: unknown, fallback: string): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return fallback;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

function safeImageUrl(url?: string): string | undefined {
  if (!url || url.startsWith('data:')) return undefined;
  return url.slice(0, 300);
}

function clampString(val: string | undefined, maxLen: number): string | undefined {
  if (val === undefined) return undefined;
  const trimmed = val.trim();
  return trimmed ? trimmed.slice(0, maxLen) : undefined;
}

function saveStateToLocalStorage(storageKey: string, appState: AppState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(appState));
  } catch {
    // If quota exceeded due to base64 images, strip data URLs and retry
    try {
      const compact: AppState = {
        ...appState,
        products: appState.products.map((p) =>
          p.imageUrl?.startsWith('data:') ? { ...p, imageUrl: undefined } : p,
        ),
        notifications: appState.notifications.map((n) =>
          n.productImageUrl?.startsWith('data:') ? { ...n, productImageUrl: undefined } : n,
        ),
      };
      window.localStorage.setItem(storageKey, JSON.stringify(compact));
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }
}

function loadStateFromLocalStorage(storageKey: string, seedIfMissing: boolean): AppState {
  const current = new Date();
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppState>;
        if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.notifications)) {
          const hydrated: AppState = {
            products: parsed.products,
            notifications: syncAllProductNotifications(parsed.products, parsed.notifications, current),
            consumptionHistory: Array.isArray(parsed.consumptionHistory) ? parsed.consumptionHistory : [],
            settings: parsed.settings
              ? {
                  ...DEFAULT_SETTINGS,
                  ...parsed.settings,
                  thresholds: {
                    ...DEFAULT_SETTINGS.thresholds,
                    ...(parsed.settings.thresholds || {}),
                  },
                }
              : DEFAULT_SETTINGS,
            lastUpdated: typeof parsed.lastUpdated === 'string' ? parsed.lastUpdated : current.toISOString(),
          };
          saveStateToLocalStorage(storageKey, hydrated);
          return hydrated;
        }
      }
    } catch {
      // Fallback to fresh sample state if stored JSON is corrupted
    }
  }

  if (seedIfMissing) {
    const seeded = createSampleState(current);
    saveStateToLocalStorage(storageKey, seeded);
    return seeded;
  }

  return {
    products: [],
    notifications: [],
    consumptionHistory: [],
    settings: DEFAULT_SETTINGS,
    lastUpdated: current.toISOString(),
  };
}

export const InventoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [localAuthSession, setLocalAuthSession] = useState<AuthSession | null>(() => loadLocalAuthSession());
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authErrorCode, setAuthErrorCode] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [profileReadyUid, setProfileReadyUid] = useState<string | null>(null);

  const initialDemo = useMemo(() => loadStateFromLocalStorage(DEMO_STORAGE_KEY, true), []);

  const [products, setProducts] = useState<Product[]>(initialDemo.products);
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialDemo.notifications);
  const [consumptionHistory, setConsumptionHistory] = useState<ConsumptionRecord[]>(
    initialDemo.consumptionHistory,
  );
  const [settings, setSettings] = useState<UserSettings>(initialDemo.settings);
  const [lastUpdated, setLastUpdated] = useState<string>(initialDemo.lastUpdated);

  // Session-only map so scanned canvas photos render nicely in UI without saving base64 in Firestore
  const [localImages, setLocalImages] = useState<Record<string, string>>({});

  const [now, setNow] = useState<Date>(() => new Date());
  const [currentPage, setCurrentPage] = useState<AppPage>(() => getInitialPage());
  const [inventoryStatusFilter, setInventoryStatusFilter] = useState<InventoryStatusFilter>('All');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return window.sessionStorage.getItem('expirytracker_selected_product') || null;
    }
    return null;
  });
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const openCommandPalette = useCallback(() => setCommandPaletteOpen(true), []);
  const closeCommandPalette = useCallback(() => setCommandPaletteOpen(false), []);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [browserPermission, setBrowserPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return window.Notification.permission;
    }
    return 'unsupported';
  });

  const activeStorageKey = user ? getUserStorageKey(user.uid) : DEMO_STORAGE_KEY;

  // Always keep a clean ref to latest state for synchronous localStorage writes
  const stateRef = useRef<AppState>(initialDemo);

  const commitLocalState = useCallback(
    (next: AppState, storageKeyOverride?: string) => {
      stateRef.current = next;
      setProducts(next.products);
      setNotifications(next.notifications);
      setConsumptionHistory(next.consumptionHistory);
      setSettings(next.settings);
      setLastUpdated(next.lastUpdated);
      saveStateToLocalStorage(storageKeyOverride ?? activeStorageKey, next);
    },
    [activeStorageKey],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (
      type: ToastMessage['type'],
      text: string,
      options?: { celebrate?: boolean; action?: ToastAction; durationMs?: number },
    ) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const duration = options?.durationMs ?? (options?.action ? 6500 : 4500);
      setToasts((prev) => [
        ...prev,
        { id, type, text, celebrate: options?.celebrate, action: options?.action },
      ]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    },
    [],
  );

  const navigate = useCallback((page: AppPage, productId?: string) => {
    if (page === 'inventory') {
      setInventoryStatusFilter('All');
    }
    setCurrentPage(page);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('expirytracker_current_page', page);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (productId) {
      setSelectedProductId(productId);
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem('expirytracker_selected_product', productId);
      }
    }
  }, []);

  const openInventoryWithFilter = useCallback((filter: InventoryStatusFilter) => {
    setInventoryStatusFilter(filter);
    setCurrentPage('inventory');
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('expirytracker_current_page', 'inventory');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  // Live clock tick every 60s + keep snoozed/upcoming reminders up to date
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Auth listener + redirect result recovery + ensure user profile doc exists in Firestore
  useEffect(() => {
    let active = true;
    let unsub: (() => void) | undefined;

    const completeRedirectIfPresent = async () => {
      await ensureAuthPersistence();
      if (!active || !isFirebaseConfigured) return;

      const wasRedirecting = hasPendingGoogleRedirect();
      try {
        const redirectResult = await getRedirectResult(auth);
        if (!active) return;
        if (redirectResult?.user) {
          setPendingGoogleRedirect(false);
          setLocalAuthSession(null);
          saveLocalAuthSession(null);
          setAuthError(null);
          setAuthErrorCode(null);
          pushToast(
            'success',
            `Signed in with Google as ${redirectResult.user.displayName || redirectResult.user.email || 'Google User'}.`,
          );
          navigate('dashboard');
          return;
        }
        if (wasRedirecting) {
          setPendingGoogleRedirect(false);
        }
      } catch (err) {
        if (!active) return;
        setPendingGoogleRedirect(false);
        const mapped = mapGoogleAuthError(err);
        setAuthError(mapped.message);
        setAuthErrorCode(mapped.code);
      }
    };

    void completeRedirectIfPresent().finally(() => {
      if (!active) return;
      unsub = onAuthStateChanged(auth, async (firebaseUser) => {
        if (!active) return;
        setUser(firebaseUser);

        if (!firebaseUser) {
          setProfileReadyUid(null);
          const restoredDemo = loadStateFromLocalStorage(DEMO_STORAGE_KEY, true);
          stateRef.current = restoredDemo;
          setProducts(restoredDemo.products);
          setNotifications(restoredDemo.notifications);
          setConsumptionHistory(restoredDemo.consumptionHistory);
          setSettings(restoredDemo.settings);
          setLastUpdated(restoredDemo.lastUpdated);
          setDataLoading(false);
          setAuthReady(true);
          return;
        }

        // Clear any pending redirect marker & local demo session once Google auth succeeds
        if (hasPendingGoogleRedirect()) {
          setPendingGoogleRedirect(false);
          setLocalAuthSession(null);
          saveLocalAuthSession(null);
          setCurrentPage((prev) => (prev === 'login' || prev === 'landing' ? 'dashboard' : prev));
          if (typeof window !== 'undefined') {
            window.sessionStorage.setItem('expirytracker_current_page', 'dashboard');
          }
        }
        setAuthError(null);
        setAuthErrorCode(null);

        // Immediately restore cached local state for this signed-in user while Firestore syncs
        const cachedUserState = loadStateFromLocalStorage(getUserStorageKey(firebaseUser.uid), false);
        if (cachedUserState.products.length > 0) {
          stateRef.current = cachedUserState;
          setProducts(cachedUserState.products);
          setNotifications(cachedUserState.notifications);
          setConsumptionHistory(cachedUserState.consumptionHistory);
          setSettings(cachedUserState.settings);
          setLastUpdated(cachedUserState.lastUpdated);
        }

        setDataLoading(true);
        const profilePath = `users/${firebaseUser.uid}`;
        try {
          const userRef = doc(db, 'users', firebaseUser.uid);
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            const initialName = (
              firebaseUser.displayName ||
              firebaseUser.email?.split('@')[0] ||
              'User'
            ).slice(0, 80);
            const initialProfile = stripUndefined({
              uid: firebaseUser.uid,
              userName: initialName,
              householdLabel: DEFAULT_SETTINGS.householdLabel.slice(0, 100),
              photoURL: firebaseUser.photoURL ? firebaseUser.photoURL.slice(0, 512) : undefined,
              reminderIntervals: DEFAULT_SETTINGS.reminderIntervals,
              thresholds: DEFAULT_SETTINGS.thresholds,
              defaultViewMode: DEFAULT_SETTINGS.defaultViewMode,
              browserNotificationsEnabled: false,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            await setDoc(userRef, initialProfile);
          }
          if (active) setProfileReadyUid(firebaseUser.uid);
        } catch (err) {
          if (active) {
            setDataLoading(false);
            setAuthReady(true);
          }
          const errCode = (err as { code?: string })?.code || '';
          const errMsg = err instanceof Error ? err.message : String(err);
          // Gracefully continue with cached local state if mobile device is offline or Firestore unreachable
          if (
            errCode === 'unavailable' ||
            errCode === 'failed-precondition' ||
            errMsg.includes('client is offline') ||
            errMsg.includes('network')
          ) {
            console.warn('Firestore profile sync deferred (offline):', errMsg);
            return;
          }
          handleFirestoreError(err, OperationType.GET, profilePath);
        }
        if (active) setAuthReady(true);
      });
    });

    return () => {
      active = false;
      unsub?.();
    };
  }, [navigate, pushToast]);

  // Real-time Firestore subscriptions when signed in with Google
  useEffect(() => {
    if (!authReady || !user || profileReadyUid !== user.uid) return;
    const uid = user.uid;
    const userKey = getUserStorageKey(uid);

    const userDocRef = doc(db, 'users', uid);
    const unsubUser = onSnapshot(
      userDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const nextSettings: UserSettings = {
            userName: typeof data.userName === 'string' ? data.userName : DEFAULT_SETTINGS.userName,
            householdLabel:
              typeof data.householdLabel === 'string'
                ? data.householdLabel
                : DEFAULT_SETTINGS.householdLabel,
            reminderIntervals: Array.isArray(data.reminderIntervals)
              ? data.reminderIntervals
              : DEFAULT_SETTINGS.reminderIntervals,
            thresholds: data.thresholds
              ? { ...DEFAULT_SETTINGS.thresholds, ...data.thresholds }
              : DEFAULT_SETTINGS.thresholds,
            defaultViewMode: data.defaultViewMode === 'list' ? 'list' : 'grid',
            browserNotificationsEnabled: Boolean(data.browserNotificationsEnabled),
          };
          setSettings(nextSettings);
          const nextUpdated = new Date().toISOString();
          setLastUpdated(nextUpdated);
          const nextState = { ...stateRef.current, settings: nextSettings, lastUpdated: nextUpdated };
          stateRef.current = nextState;
          saveStateToLocalStorage(userKey, nextState);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      },
    );

    const productsPath = `users/${uid}/products`;
    const productsQuery = query(
      collection(db, 'users', uid, 'products'),
      where('userId', '==', uid),
      limit(100),
    );
    const unsubProducts = onSnapshot(
      productsQuery,
      (snap) => {
        const list: Product[] = snap.docs.map((d) => {
          const data = d.data({ serverTimestamps: 'estimate' });
          const nowIso = new Date().toISOString();
          return {
            id: String(data.id || d.id),
            userId: String(data.userId || uid),
            name: String(data.name || ''),
            category: data.category,
            storageType: data.storageType,
            productForm: data.productForm,
            imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
            barcode: typeof data.barcode === 'string' ? data.barcode : undefined,
            batchNumber: typeof data.batchNumber === 'string' ? data.batchNumber : undefined,
            quantity: typeof data.quantity === 'number' ? data.quantity : 1,
            unit: typeof data.unit === 'string' ? data.unit : 'pcs',
            purchaseDate: typeof data.purchaseDate === 'string' ? data.purchaseDate : toLocalDateString(new Date()),
            manufacturingDate: typeof data.manufacturingDate === 'string' ? data.manufacturingDate : undefined,
            expiryDate: typeof data.expiryDate === 'string' ? data.expiryDate : null,
            expiryDateSource: data.expiryDateSource,
            ocrConfidence: typeof data.ocrConfidence === 'number' ? data.ocrConfidence : undefined,
            verificationStatus: data.verificationStatus,
            storageLocation: typeof data.storageLocation === 'string' ? data.storageLocation : undefined,
            status: data.status === 'Consumed' ? 'Consumed' : 'Active',
            reminderIntervals: Array.isArray(data.reminderIntervals)
              ? data.reminderIntervals
              : DEFAULT_SETTINGS.reminderIntervals,
            consumedAt: typeof data.consumedAt === 'string' ? data.consumedAt : undefined,
            createdAt: toIsoFromTimestamp(data.createdAt, nowIso),
            updatedAt: toIsoFromTimestamp(data.updatedAt, nowIso),
          };
        });
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setProducts(list);
        setDataLoading(false);
        const nextUpdated = new Date().toISOString();
        setLastUpdated(nextUpdated);
        const nextState = { ...stateRef.current, products: list, lastUpdated: nextUpdated };
        stateRef.current = nextState;
        saveStateToLocalStorage(userKey, nextState);
      },
      (error) => {
        setDataLoading(false);
        handleFirestoreError(error, OperationType.LIST, productsPath);
      },
    );

    const notifsPath = `users/${uid}/notifications`;
    const notifsQuery = query(
      collection(db, 'users', uid, 'notifications'),
      where('userId', '==', uid),
      limit(100),
    );
    const unsubNotifs = onSnapshot(
      notifsQuery,
      (snap) => {
        const list: NotificationItem[] = snap.docs.map((d) => {
          const data = d.data({ serverTimestamps: 'estimate' });
          const nowIso = new Date().toISOString();
          return {
            id: String(data.id || d.id),
            productId: String(data.productId || ''),
            productName: String(data.productName || ''),
            productImageUrl: typeof data.productImageUrl === 'string' ? data.productImageUrl : undefined,
            category: data.category,
            storageType: data.storageType,
            expiryDate: typeof data.expiryDate === 'string' ? data.expiryDate : null,
            scheduledFor: typeof data.scheduledFor === 'string' ? data.scheduledFor : nowIso,
            triggerOffsetDays: typeof data.triggerOffsetDays === 'number' ? data.triggerOffsetDays : 0,
            notificationType: data.notificationType,
            status: data.status,
            userResponse: data.userResponse,
            snoozeUntil: typeof data.snoozeUntil === 'string' ? data.snoozeUntil : undefined,
            responseTimestamp: typeof data.responseTimestamp === 'string' ? data.responseTimestamp : undefined,
            createdAt: toIsoFromTimestamp(data.createdAt, nowIso),
          };
        });
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setNotifications(list);
        const nextState = { ...stateRef.current, notifications: list };
        stateRef.current = nextState;
        saveStateToLocalStorage(userKey, nextState);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, notifsPath);
      },
    );

    const historyPath = `users/${uid}/consumptionHistory`;
    const historyQuery = query(
      collection(db, 'users', uid, 'consumptionHistory'),
      where('userId', '==', uid),
      limit(100),
    );
    const unsubHistory = onSnapshot(
      historyQuery,
      (snap) => {
        const list: ConsumptionRecord[] = snap.docs.map((d) => {
          const data = d.data({ serverTimestamps: 'estimate' });
          return {
            id: String(data.id || d.id),
            productId: String(data.productId || ''),
            productName: String(data.productName || ''),
            category: data.category,
            quantityConsumed: typeof data.quantityConsumed === 'number' ? data.quantityConsumed : 1,
            unit: typeof data.unit === 'string' ? data.unit : 'pcs',
            consumptionDate:
              typeof data.consumptionDate === 'string'
                ? data.consumptionDate
                : toLocalDateString(new Date()),
            consumptionType: data.consumptionType,
            daysBeforeExpiry: typeof data.daysBeforeExpiry === 'number' ? data.daysBeforeExpiry : null,
          };
        });
        list.sort((a, b) => b.consumptionDate.localeCompare(a.consumptionDate));
        setConsumptionHistory(list);
        const nextState = { ...stateRef.current, consumptionHistory: list };
        stateRef.current = nextState;
        saveStateToLocalStorage(userKey, nextState);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, historyPath);
      },
    );

    return () => {
      unsubUser();
      unsubProducts();
      unsubNotifs();
      unsubHistory();
    };
  }, [authReady, profileReadyUid, user]);

  // Wake any snoozed reminders whose snoozeUntil has passed (works in both Demo & Firestore mode)
  useEffect(() => {
    const nowMs = now.getTime();
    const dueSnoozed = notifications.filter(
      (n) => n.status === 'Snoozed' && n.snoozeUntil && new Date(n.snoozeUntil).getTime() <= nowMs,
    );
    if (dueSnoozed.length === 0) return;

    const updatedNotifs = notifications.map((n) =>
      n.status === 'Snoozed' && n.snoozeUntil && new Date(n.snoozeUntil).getTime() <= nowMs
        ? { ...n, status: 'Pending' as const }
        : n,
    );
    commitLocalState({
      ...stateRef.current,
      notifications: updatedNotifs,
      lastUpdated: new Date().toISOString(),
    });

    if (authReady && user && profileReadyUid === user.uid) {
      const uid = user.uid;
      const batch = writeBatch(db);
      for (const n of dueSnoozed) {
        const ref = doc(db, 'users', uid, 'notifications', n.id);
        batch.update(ref, {
          status: 'Pending',
          updatedAt: serverTimestamp(),
        });
      }
      void batch.commit().catch((err) => {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/notifications`);
      });
    }
  }, [authReady, commitLocalState, notifications, now, profileReadyUid, user]);

  const signInWithGoogleRedirect = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    setAuthErrorCode(null);

    if (!isFirebaseConfigured) {
      setAuthErrorCode('auth/unconfigured');
      setAuthError(
        'Firebase Google Sign-In is not configured in this environment. Continue with Demo Account, Email, or Phone OTP.',
      );
      setAuthLoading(false);
      return;
    }

    if (isInAppBrowser()) {
      setAuthErrorCode('auth/disallowed-useragent');
      setAuthError(
        'Google blocks sign-in inside in-app browsers (WhatsApp, Instagram, Facebook, etc.). Open this page in Safari or Chrome, or continue with Demo Account / Email / Phone OTP.',
      );
      setAuthLoading(false);
      return;
    }

    if (isEmbeddedIframe()) {
      setAuthErrorCode('auth/iframe-redirect-blocked');
      setAuthError(
        'Redirect sign-in cannot finish inside an embedded preview frame. Open this app in its own browser tab, try Continue with Google again, or use Demo Account.',
      );
      setAuthLoading(false);
      return;
    }

    try {
      await ensureAuthPersistence();
      setPendingGoogleRedirect(true);
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      setPendingGoogleRedirect(false);
      const mapped = mapGoogleAuthError(err);
      setAuthError(mapped.message);
      setAuthErrorCode(mapped.code);
      setAuthLoading(false);
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    setAuthErrorCode(null);

    if (!isFirebaseConfigured) {
      setAuthErrorCode('auth/unconfigured');
      setAuthError(
        'Firebase Google Sign-In is not configured in this environment. Continue with Demo Account, Email, or Phone OTP.',
      );
      setAuthLoading(false);
      return;
    }

    let fallingBackToRedirect = false;
    try {
      await ensureAuthPersistence();
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        setPendingGoogleRedirect(false);
        setLocalAuthSession(null);
        saveLocalAuthSession(null);
        pushToast(
          'success',
          `Signed in with Google as ${cred.user.displayName || cred.user.email || 'Google User'}.`,
        );
        navigate('dashboard');
      }
    } catch (err) {
      const mapped = mapGoogleAuthError(err);

      // Graceful mobile fallback: if popup is blocked or unsupported outside an iframe/in-app browser, redirect seamlessly
      if (
        shouldFallbackToRedirect(mapped.code) &&
        !isEmbeddedIframe() &&
        !isInAppBrowser()
      ) {
        try {
          fallingBackToRedirect = true;
          setPendingGoogleRedirect(true);
          pushToast('info', 'Opening Google Sign-In in this tab...');
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          fallingBackToRedirect = false;
          setPendingGoogleRedirect(false);
          const redirectMapped = mapGoogleAuthError(redirectErr);
          setAuthError(redirectMapped.message);
          setAuthErrorCode(redirectMapped.code);
          return;
        }
      }

      if (isInAppBrowser() && shouldFallbackToRedirect(mapped.code)) {
        setAuthErrorCode('auth/disallowed-useragent');
        setAuthError(
          'Google blocks sign-in inside embedded in-app browsers. Open this link in Safari or Chrome, or continue with Email, Phone OTP, or the Demo Account below.',
        );
      } else {
        setAuthError(mapped.message);
        setAuthErrorCode(mapped.code);
      }
    } finally {
      if (!fallingBackToRedirect) {
        setAuthLoading(false);
      }
    }
  }, [navigate, pushToast]);

  const continueWithDemoAccount = useCallback(() => {
    setPendingGoogleRedirect(false);
    setAuthError(null);
    setAuthErrorCode(null);
    setLocalAuthSession(null);
    saveLocalAuthSession(null);
    pushToast('info', 'Opened your local EXPIRY TRACKER demo workspace.');
    navigate('dashboard');
  }, [navigate, pushToast]);

  const signInWithEmail = useCallback(
    (email: string, displayName?: string) => {
      const trimmedEmail = email.trim().toLowerCase();
      const resolvedName = (displayName?.trim() || deriveDisplayNameFromEmail(trimmedEmail)).slice(0, 80);
      const nextSession: AuthSession = {
        uid: `email_${trimmedEmail}`,
        method: 'email',
        displayName: resolvedName,
        identifier: trimmedEmail,
        signedInAt: new Date().toISOString(),
      };
      if (user) {
        void signOut(auth).catch(() => undefined);
      }
      setLocalAuthSession(nextSession);
      saveLocalAuthSession(nextSession);
      setAuthError(null);
      setAuthErrorCode(null);
      pushToast('success', `Signed in via Email as ${resolvedName}.`);
      navigate('dashboard');
    },
    [navigate, pushToast, user],
  );

  const signInWithPhone = useCallback(
    (formattedPhone: string) => {
      const nextSession: AuthSession = {
        uid: `phone_${formattedPhone.replace(/\s+/g, '')}`,
        method: 'phone',
        displayName: settings.userName || 'Mobile User',
        identifier: formattedPhone,
        signedInAt: new Date().toISOString(),
      };
      if (user) {
        void signOut(auth).catch(() => undefined);
      }
      setLocalAuthSession(nextSession);
      saveLocalAuthSession(nextSession);
      setAuthError(null);
      setAuthErrorCode(null);
      pushToast('success', `Phone verified (${formattedPhone}). Signed in.`);
      navigate('dashboard');
    },
    [navigate, pushToast, settings.userName, user],
  );

  const clearAuthError = useCallback(() => {
    setAuthError(null);
    setAuthErrorCode(null);
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthLoading(true);
    try {
      if (user) {
        await signOut(auth);
        setLocalImages({});
      }
      setLocalAuthSession(null);
      saveLocalAuthSession(null);
      setAuthError(null);
      navigate('login');
      pushToast('info', 'Signed out. Your local demo inventory has been preserved.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-out failed.';
      pushToast('error', msg);
    } finally {
      setAuthLoading(false);
    }
  }, [navigate, pushToast, user]);

  const fireBrowserNotification = useCallback(
    (product: Product) => {
      if (
        settings.browserNotificationsEnabled &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        const cd = formatCountdown(product, new Date());
        try {
          new window.Notification(`EXPIRY TRACKER: ${product.name}`, {
            body: `${cd.headline}. Have you used this product?`,
          });
        } catch {
          // Ignore browser restriction inside iframe
        }
      }
    },
    [settings.browserNotificationsEnabled],
  );

  const productsWithLocalImages = useMemo(
    () =>
      products.map((p) =>
        localImages[p.id] && !p.imageUrl ? { ...p, imageUrl: localImages[p.id] } : p,
      ),
    [localImages, products],
  );

  const state: AppState = useMemo(
    () => ({
      products: productsWithLocalImages,
      notifications,
      consumptionHistory,
      settings,
      lastUpdated,
    }),
    [consumptionHistory, lastUpdated, notifications, productsWithLocalImages, settings],
  );

  // Keep stateRef updated
  stateRef.current = state;

  const addProduct = useCallback(
    (input: NewProductInput): Product => {
      const current = new Date();
      const iso = current.toISOString();
      const uid = user?.uid || 'demo_user';
      const id = `prod_${current.getTime()}_${Math.random().toString(36).slice(2, 6)}`;

      const isDataImage = Boolean(input.imageUrl?.startsWith('data:'));
      if (isDataImage && input.imageUrl) {
        setLocalImages((prev) => ({ ...prev, [id]: input.imageUrl! }));
      }
      const firestoreImage = safeImageUrl(input.imageUrl);

      const newProduct: Product = {
        ...input,
        id,
        userId: uid,
        name: input.name.trim().slice(0, 120),
        unit: (input.unit.trim() || 'pcs').slice(0, 24),
        imageUrl: isDataImage ? input.imageUrl : firestoreImage,
        barcode: clampString(input.barcode, 64),
        batchNumber: clampString(input.batchNumber, 64),
        storageLocation: clampString(input.storageLocation, 120),
        status: 'Active',
        reminderIntervals: (input.reminderIntervals ?? settings.reminderIntervals).slice(0, 10),
        createdAt: iso,
        updatedAt: iso,
      };

      const syncedNotifications = syncNotificationsForProduct(newProduct, stateRef.current.notifications, current);
      const nextProducts = [newProduct, ...stateRef.current.products];
      commitLocalState({
        ...stateRef.current,
        products: nextProducts,
        notifications: syncedNotifications,
        lastUpdated: iso,
      });

      if (user && profileReadyUid === user.uid) {
        const batch = writeBatch(db);
        const prodRef = doc(db, 'users', user.uid, 'products', id);
        batch.set(
          prodRef,
          stripUndefined({
            id: newProduct.id,
            userId: user.uid,
            name: newProduct.name,
            category: newProduct.category,
            storageType: newProduct.storageType,
            productForm: newProduct.productForm,
            imageUrl: firestoreImage,
            barcode: newProduct.barcode,
            batchNumber: newProduct.batchNumber,
            quantity: newProduct.quantity,
            unit: newProduct.unit,
            purchaseDate: newProduct.purchaseDate,
            manufacturingDate: newProduct.manufacturingDate,
            expiryDate: newProduct.expiryDate,
            expiryDateSource: newProduct.expiryDateSource,
            ocrConfidence: newProduct.ocrConfidence,
            verificationStatus: newProduct.verificationStatus,
            storageLocation: newProduct.storageLocation,
            status: 'Active',
            reminderIntervals: newProduct.reminderIntervals,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        );

        for (const n of syncedNotifications) {
          if (n.productId !== id) continue;
          const notifRef = doc(db, 'users', user.uid, 'notifications', n.id);
          batch.set(
            notifRef,
            stripUndefined({
              id: n.id,
              userId: user.uid,
              productId: n.productId,
              productName: n.productName.slice(0, 120),
              productImageUrl: safeImageUrl(n.productImageUrl),
              category: n.category,
              storageType: n.storageType,
              expiryDate: n.expiryDate,
              scheduledFor: n.scheduledFor.slice(0, 40),
              triggerOffsetDays: Math.round(n.triggerOffsetDays),
              notificationType: n.notificationType,
              status: 'Pending',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            }),
          );
        }

        void batch.commit().catch((err) => {
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/products/${id}`);
        });
      }

      const cd = formatCountdown(newProduct, current);
      if (cd.daysRemaining !== null && cd.daysRemaining <= 3) {
        fireBrowserNotification(newProduct);
      }
      pushToast('success', `${newProduct.name} saved to inventory.`);
      return newProduct;
    },
    [commitLocalState, fireBrowserNotification, profileReadyUid, pushToast, settings.reminderIntervals, user],
  );

  const updateProduct = useCallback(
    (id: string, patch: Partial<Product>) => {
      const existingProd = stateRef.current.products.find((p) => p.id === id);
      if (!existingProd || existingProd.status === 'Consumed') return;

      const current = new Date();
      const iso = current.toISOString();
      const merged: Product = { ...existingProd, ...patch, updatedAt: iso };
      const nextProducts = stateRef.current.products.map((p) => (p.id === id ? merged : p));
      const synced = syncNotificationsForProduct(merged, stateRef.current.notifications, current);

      commitLocalState({
        ...stateRef.current,
        products: nextProducts,
        notifications: synced,
        lastUpdated: iso,
      });

      if (user && profileReadyUid === user.uid) {
        const uid = user.uid;
        const sanitizedPatch = stripUndefined({
          name: patch.name !== undefined ? patch.name.trim().slice(0, 120) : undefined,
          category: patch.category,
          storageType: patch.storageType,
          productForm: patch.productForm,
          imageUrl: patch.imageUrl !== undefined ? safeImageUrl(patch.imageUrl) : undefined,
          barcode: patch.barcode !== undefined ? clampString(patch.barcode, 64) : undefined,
          batchNumber: patch.batchNumber !== undefined ? clampString(patch.batchNumber, 64) : undefined,
          quantity: patch.quantity,
          unit: patch.unit !== undefined ? (patch.unit.trim() || 'pcs').slice(0, 24) : undefined,
          purchaseDate: patch.purchaseDate,
          manufacturingDate: patch.manufacturingDate,
          expiryDate: patch.expiryDate,
          expiryDateSource: patch.expiryDateSource,
          ocrConfidence: patch.ocrConfidence,
          verificationStatus: patch.verificationStatus,
          storageLocation:
            patch.storageLocation !== undefined ? clampString(patch.storageLocation, 120) : undefined,
          reminderIntervals: patch.reminderIntervals?.slice(0, 10),
          updatedAt: serverTimestamp(),
        });

        const prodRef = doc(db, 'users', uid, 'products', id);
        const batch = writeBatch(db);
        batch.update(prodRef, sanitizedPatch);

        for (const n of synced) {
          if (n.productId !== id) continue;
          const prev = notifications.find((x) => x.id === n.id);
          const notifRef = doc(db, 'users', uid, 'notifications', n.id);
          if (!prev) {
            batch.set(
              notifRef,
              stripUndefined({
                id: n.id,
                userId: uid,
                productId: n.productId,
                productName: n.productName.slice(0, 120),
                productImageUrl: safeImageUrl(n.productImageUrl),
                category: n.category,
                storageType: n.storageType,
                expiryDate: n.expiryDate,
                scheduledFor: n.scheduledFor.slice(0, 40),
                triggerOffsetDays: Math.round(n.triggerOffsetDays),
                notificationType: n.notificationType,
                status: 'Pending',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              }),
            );
          } else if (prev.status === 'Pending' || prev.status === 'Snoozed') {
            batch.update(
              notifRef,
              stripUndefined({
                productName: n.productName.slice(0, 120),
                productImageUrl: safeImageUrl(n.productImageUrl),
                category: n.category,
                storageType: n.storageType,
                expiryDate: n.expiryDate,
                status: n.status,
                updatedAt: serverTimestamp(),
              }),
            );
          }
        }

        void batch.commit().catch((err) => {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/products/${id}`);
        });
      }

      pushToast('success', 'Product updated and expiry countdown recalculated.');
    },
    [commitLocalState, notifications, profileReadyUid, pushToast, user],
  );

  const adjustProductQuantity = useCallback(
    (id: string, delta: number) => {
      const target = stateRef.current.products.find((p) => p.id === id);
      if (!target || target.status === 'Consumed') return;

      const nextQty = Math.max(0.25, Number((target.quantity + delta).toFixed(2)));
      if (nextQty === target.quantity) return;

      const iso = new Date().toISOString();
      const nextProducts = stateRef.current.products.map((p) =>
        p.id === id ? { ...p, quantity: nextQty, updatedAt: iso } : p,
      );

      commitLocalState({
        ...stateRef.current,
        products: nextProducts,
        lastUpdated: iso,
      });

      if (user && profileReadyUid === user.uid) {
        const uid = user.uid;
        void updateDoc(doc(db, 'users', uid, 'products', id), {
          quantity: nextQty,
          updatedAt: serverTimestamp(),
        }).catch((err) => {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/products/${id}`);
        });
      }
    },
    [commitLocalState, profileReadyUid, user],
  );

  const deleteProduct = useCallback(
    (id: string) => {
      const deletedIndex = stateRef.current.products.findIndex((p) => p.id === id);
      if (deletedIndex === -1) return;
      const deletedProduct = stateRef.current.products[deletedIndex];
      const affectedNotifs = stateRef.current.notifications.filter(
        (n) => n.productId === id && (n.status === 'Pending' || n.status === 'Snoozed'),
      );
      const prevNotifById = new Map(affectedNotifs.map((n) => [n.id, n]));

      const nowIso = new Date().toISOString();
      const nextProducts = stateRef.current.products.filter((p) => p.id !== id);
      const nextNotifs = stateRef.current.notifications.map((n) =>
        prevNotifById.has(n.id) ? { ...n, status: 'Cancelled' as const } : n,
      );

      commitLocalState({
        ...stateRef.current,
        products: nextProducts,
        notifications: nextNotifs,
        lastUpdated: nowIso,
      });

      if (user && profileReadyUid === user.uid) {
        const uid = user.uid;
        const batch = writeBatch(db);
        batch.delete(doc(db, 'users', uid, 'products', id));
        for (const n of affectedNotifs) {
          batch.update(doc(db, 'users', uid, 'notifications', n.id), {
            status: 'Cancelled',
            updatedAt: serverTimestamp(),
          });
        }
        void batch.commit().catch((err) => {
          handleFirestoreError(err, OperationType.DELETE, `users/${uid}/products/${id}`);
        });
      }

      const undoDelete = () => {
        if (stateRef.current.products.some((p) => p.id === deletedProduct.id)) return;
        const restoreIso = new Date().toISOString();
        const restoredProducts = [...stateRef.current.products];
        const insertAt = Math.min(deletedIndex, restoredProducts.length);
        restoredProducts.splice(insertAt, 0, deletedProduct);

        const restoredNotifs = stateRef.current.notifications.map((n) => {
          const orig = prevNotifById.get(n.id);
          return orig ? { ...orig } : n;
        });

        commitLocalState({
          ...stateRef.current,
          products: restoredProducts,
          notifications: restoredNotifs,
          lastUpdated: restoreIso,
        });

        if (user && profileReadyUid === user.uid) {
          const uid = user.uid;
          const batch = writeBatch(db);
          batch.set(
            doc(db, 'users', uid, 'products', deletedProduct.id),
            stripUndefined({
              id: deletedProduct.id,
              userId: uid,
              name: deletedProduct.name.slice(0, 120),
              category: deletedProduct.category,
              storageType: deletedProduct.storageType,
              productForm: deletedProduct.productForm,
              imageUrl: safeImageUrl(deletedProduct.imageUrl),
              barcode: clampString(deletedProduct.barcode, 64),
              batchNumber: clampString(deletedProduct.batchNumber, 64),
              quantity: deletedProduct.quantity,
              unit: deletedProduct.unit.slice(0, 24),
              purchaseDate: deletedProduct.purchaseDate,
              manufacturingDate: deletedProduct.manufacturingDate,
              expiryDate: deletedProduct.expiryDate,
              expiryDateSource: deletedProduct.expiryDateSource,
              ocrConfidence: deletedProduct.ocrConfidence,
              verificationStatus: deletedProduct.verificationStatus,
              storageLocation: clampString(deletedProduct.storageLocation, 120),
              status: deletedProduct.status,
              consumedAt: deletedProduct.consumedAt,
              reminderIntervals: deletedProduct.reminderIntervals.slice(0, 10),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            }),
          );
          for (const orig of affectedNotifs) {
            batch.update(doc(db, 'users', uid, 'notifications', orig.id), {
              status: orig.status,
              updatedAt: serverTimestamp(),
            });
          }
          void batch.commit().catch((err) => {
            handleFirestoreError(err, OperationType.WRITE, `users/${uid}/products/${deletedProduct.id}`);
          });
        }

        pushToast('success', `Restored ${deletedProduct.name} to inventory.`);
      };

      pushToast('info', `${deletedProduct.name} removed from inventory.`, {
        action: {
          label: 'Undo',
          onAction: undoDelete,
        },
      });
    },
    [commitLocalState, profileReadyUid, pushToast, user],
  );

  const consumeProduct = useCallback(
    (id: string) => {
      const target = stateRef.current.products.find((p) => p.id === id);
      if (!target || target.status === 'Consumed') return;

      const prevNotifs = stateRef.current.notifications.filter(
        (n) => n.productId === id && (n.status === 'Pending' || n.status === 'Snoozed'),
      );
      const prevNotifById = new Map(prevNotifs.map((n) => [n.id, n]));

      const current = new Date();
      const nowIso = current.toISOString();
      const daysLeft = getDaysRemaining(target.expiryDate, current);
      const nextState = markProductConsumed(stateRef.current, id, current);
      const addedRecordId = nextState.consumptionHistory[0]?.id;
      commitLocalState(nextState);

      if (user && profileReadyUid === user.uid) {
        const uid = user.uid;
        const recordId = addedRecordId || `cons_${id}_${current.getTime()}`;

        const batch = writeBatch(db);
        batch.update(doc(db, 'users', uid, 'products', id), {
          status: 'Consumed',
          consumedAt: nowIso,
          updatedAt: serverTimestamp(),
        });

        for (const n of prevNotifs) {
          batch.update(doc(db, 'users', uid, 'notifications', n.id), {
            status: 'Responded',
            userResponse: 'Yes, Used It',
            responseTimestamp: nowIso,
            updatedAt: serverTimestamp(),
          });
        }

        batch.set(
          doc(db, 'users', uid, 'consumptionHistory', recordId),
          stripUndefined({
            id: recordId,
            userId: uid,
            productId: target.id,
            productName: target.name.slice(0, 120),
            category: target.category,
            quantityConsumed: target.quantity,
            unit: target.unit.slice(0, 24),
            consumptionDate: toLocalDateString(current),
            consumptionType: daysLeft !== null && daysLeft < 0 ? 'Expired Discarded' : 'Full',
            daysBeforeExpiry: daysLeft,
            createdAt: serverTimestamp(),
          }),
        );

        void batch.commit().catch((err) => {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/products/${id}`);
        });
      }

      const undoConsume = () => {
        const restoreIso = new Date().toISOString();
        const restoredProducts = stateRef.current.products.map((p) =>
          p.id === target.id ? { ...target, updatedAt: restoreIso } : p,
        );
        const restoredNotifs = stateRef.current.notifications.map((n) => {
          const orig = prevNotifById.get(n.id);
          return orig ? { ...orig } : n;
        });
        const restoredHistory = addedRecordId
          ? stateRef.current.consumptionHistory.filter((c) => c.id !== addedRecordId)
          : stateRef.current.consumptionHistory;

        commitLocalState({
          ...stateRef.current,
          products: restoredProducts,
          notifications: restoredNotifs,
          consumptionHistory: restoredHistory,
          lastUpdated: restoreIso,
        });

        if (user && profileReadyUid === user.uid) {
          const uid = user.uid;
          const batch = writeBatch(db);
          batch.update(doc(db, 'users', uid, 'products', target.id), {
            status: 'Active',
            consumedAt: deleteField(),
            updatedAt: serverTimestamp(),
          });
          for (const orig of prevNotifs) {
            batch.update(doc(db, 'users', uid, 'notifications', orig.id), {
              status: orig.status,
              userResponse: deleteField(),
              responseTimestamp: deleteField(),
              updatedAt: serverTimestamp(),
            });
          }
          if (addedRecordId) {
            batch.delete(doc(db, 'users', uid, 'consumptionHistory', addedRecordId));
          }
          void batch.commit().catch((err) => {
            handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/products/${target.id}`);
          });
        }

        pushToast('info', `Restored ${target.name} to active tracking.`);
      };

      pushToast('success', `${target.name} marked as consumed. Countdown stopped.`, {
        celebrate: true,
        action: {
          label: 'Undo',
          onAction: undoConsume,
        },
      });
    },
    [commitLocalState, profileReadyUid, pushToast, user],
  );

  const partialConsumeProduct = useCallback(
    (id: string, remainingQuantity: number, storageLocation?: string) => {
      if (remainingQuantity <= 0) {
        consumeProduct(id);
        return;
      }

      const target = stateRef.current.products.find((p) => p.id === id);
      if (!target || target.status === 'Consumed') return;

      const current = new Date();
      const nowIso = current.toISOString();
      const usedAmount = Math.max(0.01, Number((target.quantity - remainingQuantity).toFixed(2)));
      const daysLeft = getDaysRemaining(target.expiryDate, current);
      const nextState = markProductPartiallyUsed(
        stateRef.current,
        id,
        remainingQuantity,
        storageLocation !== undefined ? clampString(storageLocation, 120) : undefined,
        current,
      );
      commitLocalState(nextState);

      if (user && profileReadyUid === user.uid) {
        const uid = user.uid;
        const recordId = nextState.consumptionHistory[0]?.id || `cons_${id}_${current.getTime()}`;

        const batch = writeBatch(db);
        batch.update(
          doc(db, 'users', uid, 'products', id),
          stripUndefined({
            quantity: remainingQuantity,
            storageLocation:
              storageLocation !== undefined ? clampString(storageLocation, 120) : undefined,
            updatedAt: serverTimestamp(),
          }),
        );

        for (const n of notifications) {
          if (n.productId === id && (n.status === 'Pending' || n.status === 'Snoozed')) {
            batch.update(doc(db, 'users', uid, 'notifications', n.id), {
              status: 'Responded',
              userResponse: 'Partially Used',
              responseTimestamp: nowIso,
              updatedAt: serverTimestamp(),
            });
          }
        }

        batch.set(
          doc(db, 'users', uid, 'consumptionHistory', recordId),
          stripUndefined({
            id: recordId,
            userId: uid,
            productId: target.id,
            productName: target.name.slice(0, 120),
            category: target.category,
            quantityConsumed: usedAmount,
            unit: target.unit.slice(0, 24),
            consumptionDate: toLocalDateString(current),
            consumptionType: 'Partial',
            daysBeforeExpiry: daysLeft,
            createdAt: serverTimestamp(),
          }),
        );

        void batch.commit().catch((err) => {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/products/${id}`);
        });
      }

      pushToast('success', 'Remaining quantity updated. Tracking continues.');
    },
    [commitLocalState, consumeProduct, notifications, profileReadyUid, pushToast, user],
  );

  const handleNotYet = useCallback(
    (notificationId: string) => {
      const current = new Date();
      const nowIso = current.toISOString();
      commitLocalState(respondNotYet(stateRef.current, notificationId, current));

      if (user && profileReadyUid === user.uid) {
        const uid = user.uid;
        void updateDoc(doc(db, 'users', uid, 'notifications', notificationId), {
          status: 'Responded',
          userResponse: 'Not Yet',
          responseTimestamp: nowIso,
          updatedAt: serverTimestamp(),
        }).catch((err) => {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/notifications/${notificationId}`);
        });
      }

      pushToast('info', 'Product kept active. Monitoring continues.');
    },
    [commitLocalState, profileReadyUid, pushToast, user],
  );

  const handleSnooze = useCallback(
    (notificationId: string, hours: number) => {
      const current = new Date();
      const snoozeDate = new Date(current.getTime() + hours * 60 * 60 * 1000);
      const nowIso = current.toISOString();
      commitLocalState(snoozeNotification(stateRef.current, notificationId, hours, current));

      if (user && profileReadyUid === user.uid) {
        const uid = user.uid;
        void updateDoc(doc(db, 'users', uid, 'notifications', notificationId), {
          status: 'Snoozed',
          notificationType: 'Snoozed Reminder',
          userResponse: 'Remind Me Later',
          snoozeUntil: snoozeDate.toISOString(),
          scheduledFor: snoozeDate.toISOString(),
          responseTimestamp: nowIso,
          updatedAt: serverTimestamp(),
        }).catch((err) => {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/notifications/${notificationId}`);
        });
      }

      pushToast('info', `Reminder snoozed for ${hours >= 24 ? '1 day' : `${hours} hours`}.`);
    },
    [commitLocalState, profileReadyUid, pushToast, user],
  );

  const clearCompletedNotifications = useCallback(() => {
    const completed = stateRef.current.notifications.filter(
      (n) => n.status === 'Responded' || n.status === 'Cancelled',
    );
    if (completed.length === 0) return;

    const remaining = stateRef.current.notifications.filter(
      (n) => n.status !== 'Responded' && n.status !== 'Cancelled',
    );
    commitLocalState({
      ...stateRef.current,
      notifications: remaining,
      lastUpdated: new Date().toISOString(),
    });

    if (user && profileReadyUid === user.uid) {
      const uid = user.uid;
      const batch = writeBatch(db);
      for (const n of completed) {
        batch.delete(doc(db, 'users', uid, 'notifications', n.id));
      }
      void batch.commit().catch((err) => {
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/notifications`);
      });
    }

    pushToast('info', 'Cleared completed notification history.');
  }, [commitLocalState, profileReadyUid, pushToast, user]);

  const triggerReminderPreview = useCallback(
    (productId: string) => {
      const current = new Date();
      const target = stateRef.current.products.find((p) => p.id === productId);
      if (!target || target.status === 'Consumed') return;

      const notifId = `notif_preview_${productId}_${current.getTime()}`;
      const newNotif: NotificationItem = {
        id: notifId,
        productId: target.id,
        productName: target.name,
        productImageUrl: target.imageUrl,
        category: target.category,
        storageType: target.storageType,
        expiryDate: target.expiryDate,
        scheduledFor: current.toISOString(),
        triggerOffsetDays: 0,
        notificationType: 'Upcoming Expiry',
        status: 'Pending',
        createdAt: current.toISOString(),
      };

      commitLocalState({
        ...stateRef.current,
        notifications: [newNotif, ...stateRef.current.notifications],
        lastUpdated: current.toISOString(),
      });

      if (user && profileReadyUid === user.uid) {
        const uid = user.uid;
        void setDoc(
          doc(db, 'users', uid, 'notifications', notifId),
          stripUndefined({
            id: notifId,
            userId: uid,
            productId: target.id,
            productName: target.name.slice(0, 120),
            productImageUrl: safeImageUrl(target.imageUrl),
            category: target.category,
            storageType: target.storageType,
            expiryDate: target.expiryDate,
            scheduledFor: current.toISOString(),
            triggerOffsetDays: 0,
            notificationType: 'Upcoming Expiry',
            status: 'Pending',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        ).catch((err) => {
          handleFirestoreError(err, OperationType.CREATE, `users/${uid}/notifications/${notifId}`);
        });
      }

      fireBrowserNotification(target);
      pushToast('info', `Reminder triggered for ${target.name}.`);
    },
    [commitLocalState, fireBrowserNotification, profileReadyUid, pushToast, user],
  );

  const updateSettings = useCallback(
    (patch: Partial<UserSettings>) => {
      const current = new Date();
      const nextSettings: UserSettings = {
        ...stateRef.current.settings,
        ...patch,
        userName: (patch.userName ?? stateRef.current.settings.userName).trim().slice(0, 80) || 'User',
        householdLabel:
          (patch.householdLabel ?? stateRef.current.settings.householdLabel).trim().slice(0, 100) ||
          'Kitchen',
        reminderIntervals: (patch.reminderIntervals ?? stateRef.current.settings.reminderIntervals).slice(0, 10),
        thresholds: {
          ...stateRef.current.settings.thresholds,
          ...(patch.thresholds || {}),
        },
      };

      const updatedProducts = patch.reminderIntervals
        ? stateRef.current.products.map((p) =>
            p.status === 'Active' ? { ...p, reminderIntervals: nextSettings.reminderIntervals } : p,
          )
        : stateRef.current.products;

      commitLocalState({
        ...stateRef.current,
        products: updatedProducts,
        settings: nextSettings,
        lastUpdated: current.toISOString(),
      });

      if (user && profileReadyUid === user.uid) {
        const uid = user.uid;
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', uid), {
          userName: nextSettings.userName,
          householdLabel: nextSettings.householdLabel,
          reminderIntervals: nextSettings.reminderIntervals,
          thresholds: nextSettings.thresholds,
          defaultViewMode: nextSettings.defaultViewMode,
          browserNotificationsEnabled: nextSettings.browserNotificationsEnabled,
          updatedAt: serverTimestamp(),
        });

        if (patch.reminderIntervals) {
          for (const p of stateRef.current.products) {
            if (p.status !== 'Active') continue;
            batch.update(doc(db, 'users', uid, 'products', p.id), {
              reminderIntervals: nextSettings.reminderIntervals,
              updatedAt: serverTimestamp(),
            });
          }
        }

        void batch.commit().catch((err) => {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
        });
      }

      pushToast('success', 'Settings saved.');
    },
    [commitLocalState, profileReadyUid, pushToast, user],
  );

  const resetDemoData = useCallback(() => {
    const current = new Date();
    const sample = createSampleState(current);
    setLocalImages({});
    setSelectedProductId(null);

    if (!user || profileReadyUid !== user.uid) {
      commitLocalState(sample, DEMO_STORAGE_KEY);
      pushToast('success', 'Demo data restored with sample products and live countdowns.');
      return;
    }

    const uid = user.uid;
    // Include all 8 primary items + Expired + Consumed (10 items) cleanly
    const starterProducts = [
      ...sample.products.slice(0, 8),
      ...sample.products.filter(
        (p) => p.id === 'prod_yogurt_expired' || p.id === 'prod_consumed_spinach',
      ),
    ].map((p) => ({ ...p, userId: uid }));

    const starterNotifs = syncAllProductNotifications(starterProducts, [], current);

    const nextUserState: AppState = {
      products: starterProducts,
      notifications: starterNotifs,
      consumptionHistory: sample.consumptionHistory.slice(0, 2),
      settings: stateRef.current.settings,
      lastUpdated: current.toISOString(),
    };
    commitLocalState(nextUserState, getUserStorageKey(uid));

    const runReset = async () => {
      const batch = writeBatch(db);
      for (const existingProd of products) {
        batch.delete(doc(db, 'users', uid, 'products', existingProd.id));
      }
      for (const existingNotif of notifications) {
        batch.delete(doc(db, 'users', uid, 'notifications', existingNotif.id));
      }
      for (const existingCons of consumptionHistory) {
        batch.delete(doc(db, 'users', uid, 'consumptionHistory', existingCons.id));
      }

      for (const p of starterProducts) {
        batch.set(
          doc(db, 'users', uid, 'products', p.id),
          stripUndefined({
            id: p.id,
            userId: uid,
            name: p.name.slice(0, 120),
            category: p.category,
            storageType: p.storageType,
            productForm: p.productForm,
            imageUrl: safeImageUrl(p.imageUrl),
            barcode: clampString(p.barcode, 64),
            batchNumber: clampString(p.batchNumber, 64),
            quantity: p.quantity,
            unit: p.unit.slice(0, 24),
            purchaseDate: p.purchaseDate,
            manufacturingDate: p.manufacturingDate,
            expiryDate: p.expiryDate,
            expiryDateSource: p.expiryDateSource,
            ocrConfidence: p.ocrConfidence,
            verificationStatus: p.verificationStatus,
            storageLocation: clampString(p.storageLocation, 120),
            status: p.status,
            consumedAt: p.consumedAt,
            reminderIntervals: p.reminderIntervals.slice(0, 10),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        );
      }

      for (const n of starterNotifs) {
        batch.set(
          doc(db, 'users', uid, 'notifications', n.id),
          stripUndefined({
            id: n.id,
            userId: uid,
            productId: n.productId,
            productName: n.productName.slice(0, 120),
            productImageUrl: safeImageUrl(n.productImageUrl),
            category: n.category,
            storageType: n.storageType,
            expiryDate: n.expiryDate,
            scheduledFor: n.scheduledFor.slice(0, 40),
            triggerOffsetDays: Math.round(n.triggerOffsetDays),
            notificationType: n.notificationType,
            status: 'Pending',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        );
      }

      for (const c of sample.consumptionHistory.slice(0, 2)) {
        batch.set(
          doc(db, 'users', uid, 'consumptionHistory', c.id),
          stripUndefined({
            id: c.id,
            userId: uid,
            productId: c.productId,
            productName: c.productName.slice(0, 120),
            category: c.category,
            quantityConsumed: c.quantityConsumed,
            unit: c.unit.slice(0, 24),
            consumptionDate: c.consumptionDate,
            consumptionType: c.consumptionType,
            daysBeforeExpiry: c.daysBeforeExpiry,
            createdAt: serverTimestamp(),
          }),
        );
      }

      await batch.commit();
      pushToast('success', 'Demo data restored with sample products and reminders.');
    };

    void runReset().catch((err) => {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/products`);
    });
  }, [commitLocalState, consumptionHistory, notifications, products, profileReadyUid, pushToast, user]);

  const requestBrowserNotificationPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserPermission('unsupported');
      return 'unsupported';
    }
    try {
      const perm = await window.Notification.requestPermission();
      setBrowserPermission(perm);
      if (perm === 'granted') {
        updateSettings({ browserNotificationsEnabled: true });
      }
      return perm;
    } catch {
      return 'denied';
    }
  }, [updateSettings]);

  const metrics = useMemo(() => calculateDashboardMetrics(state, now), [state, now]);

  const authSession: AuthSession = useMemo(() => {
    if (user) {
      return {
        uid: user.uid,
        method: 'google',
        displayName: user.displayName || settings.userName || 'Google User',
        identifier: user.email || 'Google Account',
        photoURL: user.photoURL || undefined,
        signedInAt: user.metadata?.lastSignInTime || '',
      };
    }
    if (localAuthSession) {
      return localAuthSession;
    }
    return {
      uid: 'demo_user',
      method: 'guest',
      displayName: settings.userName,
      identifier: 'Local Demo · Auto-saved',
      signedInAt: '',
    };
  }, [localAuthSession, settings.userName, user]);

  const isAuthenticated = Boolean(user || localAuthSession);

  const value: InventoryContextValue = {
    user,
    authSession,
    isAuthenticated,
    authReady,
    authLoading,
    authError,
    authErrorCode,
    dataLoading,
    state,
    metrics,
    now,
    currentPage,
    selectedProductId,
    inventoryStatusFilter,
    commandPaletteOpen,
    openCommandPalette,
    closeCommandPalette,
    toasts,
    signInWithGoogle,
    signInWithGoogleRedirect,
    continueWithDemoAccount,
    signInWithEmail,
    signInWithPhone,
    clearAuthError,
    signOutUser,
    navigate,
    setInventoryStatusFilter,
    openInventoryWithFilter,
    dismissToast,
    pushToast,
    addProduct,
    updateProduct,
    adjustProductQuantity,
    deleteProduct,
    consumeProduct,
    partialConsumeProduct,
    handleNotYet,
    handleSnooze,
    clearCompletedNotifications,
    triggerReminderPreview,
    updateSettings,
    resetDemoData,
    requestBrowserNotificationPermission,
    browserPermission,
  };

  return <InventoryContext.Provider value={value}>{children}</InventoryContext.Provider>;
};

export function useInventory() {
  const ctx = useContext(InventoryContext);
  if (!ctx) {
    throw new Error('useInventory must be used within InventoryProvider');
  }
  return ctx;
}
