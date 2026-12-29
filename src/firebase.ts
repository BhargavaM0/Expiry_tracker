import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  inMemoryPersistence,
  setPersistence,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export const isFirebaseConfigured = Boolean(
  firebaseConfig?.apiKey &&
    firebaseConfig?.authDomain &&
    firebaseConfig?.projectId &&
    firebaseConfig.projectId !== 'remixed-project-id' &&
    !firebaseConfig.apiKey.includes('YOUR_'),
);

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let persistenceReadyPromise: Promise<void> | null = null;

/**
 * Ensures Firebase Auth persistence degrades gracefully on mobile Safari private
 * browsing or restricted in-app WebViews instead of failing auth silently.
 */
export function ensureAuthPersistence(): Promise<void> {
  if (persistenceReadyPromise) return persistenceReadyPromise;
  persistenceReadyPromise = (async () => {
    const candidates = [
      browserLocalPersistence,
      browserSessionPersistence,
      inMemoryPersistence,
    ];
    for (const persistence of candidates) {
      try {
        await setPersistence(auth, persistence);
        return;
      } catch {
        // Try next available persistence backend
      }
    }
  })();
  return persistenceReadyPromise;
}

export function isEmbeddedIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /\b(FBAN|FBAV|FB_IAB|Instagram|Line\/|WhatsApp|Snapchat|TikTok|BytedanceWebview|Twitter|MicroMessenger)\b|;\s*wv\)/i.test(
    ua,
  );
}

export function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
    return true;
  }
  return typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 768px)').matches;
}

export function shouldFallbackToRedirect(errCode: string): boolean {
  return (
    errCode === 'auth/popup-blocked' ||
    errCode === 'auth/operation-not-supported-in-this-environment' ||
    errCode === 'auth/web-storage-unsupported'
  );
}

export function mapGoogleAuthError(err: unknown): { code: string; message: string } {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return {
        code,
        message: 'Google sign-in was cancelled before finishing. Tap Continue with Google to try again.',
      };
    case 'auth/popup-blocked':
      return {
        code,
        message:
          'Your browser blocked the Google sign-in popup. Try Redirect Sign-In below, or allow popups for this site.',
      };
    case 'auth/operation-not-supported-in-this-environment':
      return {
        code,
        message:
          'This mobile or in-app browser does not support Google popups. Try Redirect Sign-In, open in Chrome/Safari, or continue with Demo/Email.',
      };
    case 'auth/unauthorized-domain':
      return {
        code,
        message:
          'This preview domain is not authorized for Google Sign-In in Firebase yet. You can continue with Email, Phone OTP, or the Demo Workspace.',
      };
    case 'auth/web-storage-unsupported':
      return {
        code,
        message:
          'Browser storage/cookies are blocked (common in private mode or in-app browsers). Enable cookies or use Email / Phone OTP / Demo access.',
      };
    case 'auth/network-request-failed':
      return {
        code,
        message:
          'Network error while contacting Google Sign-In. Check your mobile connection and try again.',
      };
    case 'auth/disallowed-useragent':
      return {
        code,
        message:
          'Google blocks sign-in inside embedded in-app browsers. Open this link in Safari or Chrome, or continue with Email / Phone OTP / Demo access.',
      };
    default: {
      const rawMsg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      if (/disallowed_useragent/i.test(rawMsg)) {
        return {
          code: 'auth/disallowed-useragent',
          message:
            'Google blocks sign-in inside embedded in-app browsers. Open this link in Safari or Chrome, or continue with Email / Phone OTP / Demo access.',
        };
      }
      return {
        code: code || 'auth/unknown',
        message: rawMsg,
      };
    }
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
