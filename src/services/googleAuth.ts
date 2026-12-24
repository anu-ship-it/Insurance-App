import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/calendar.events.owned',
];
export const GMAIL_SCOPES = WORKSPACE_SCOPES;

export const app =
  getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);

// In-memory cache ONLY — OAuth access tokens are NEVER persisted to localStorage, sessionStorage, or Firestore.
// Firebase Auth itself persists the user session across page reloads so your saved Firestore database loads automatically!
let isSigningIn = false;
let cachedAccessToken: string | null = null;
const tokenByEmail = new Map<string, string>();

function buildBasicProvider(forceSelectAccount: boolean): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  if (forceSelectAccount) {
    provider.setCustomParameters({ prompt: 'select_account' });
  }
  return provider;
}

function buildWorkspaceProvider(forceSelectAccount: boolean): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of WORKSPACE_SCOPES) {
    provider.addScope(scope);
  }
  if (forceSelectAccount) {
    provider.setCustomParameters({ prompt: 'select_account' });
  }
  return provider;
}

export const initAuth = (
  onUserSignedIn: (user: User, token: string | null) => void,
  onUserSignedOut: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      // Keep the user signed in across refreshes so Firestore data loads immediately without re-prompting!
      // cachedAccessToken only holds a scoped Gmail/Calendar token after the user explicitly connects Gmail/Calendar.
      onUserSignedIn(user, cachedAccessToken);
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      tokenByEmail.clear();
      onUserSignedOut();
    }
  });
};

// Basic Google Sign-In ONLY (email + profile, zero Gmail/Calendar scopes).
// Prevents Google's "unverified app" warning screen on initial account creation and sign-in.
export const googleSignIn = async (
  forceSelectAccount = false
): Promise<{ user: User; accessToken: string | null }> => {
  isSigningIn = true;
  try {
    const provider = buildBasicProvider(forceSelectAccount);
    const result = await signInWithPopup(auth, provider);
    return { user: result.user, accessToken: null };
  } finally {
    isSigningIn = false;
  }
};

// On-demand Google Workspace authorization (gmail.readonly + calendar.events.owned).
// Called ONLY when the user explicitly clicks Connect/Sync Gmail or Google Calendar.
export const requestWorkspaceAccess = async (
  forceSelectAccount = false
): Promise<{ user: User; accessToken: string }> => {
  isSigningIn = true;
  try {
    const provider = buildWorkspaceProvider(forceSelectAccount);
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to get Google access token for Gmail/Calendar.');
    }
    cachedAccessToken = credential.accessToken;
    if (result.user.email) {
      tokenByEmail.set(result.user.email.toLowerCase(), credential.accessToken);
    }
    return { user: result.user, accessToken: credential.accessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (email?: string): Promise<string | null> => {
  if (email) {
    const match = tokenByEmail.get(email.toLowerCase());
    if (match) return match;
  }
  return cachedAccessToken;
};

export const revokeMailboxToken = (email: string) => {
  tokenByEmail.delete(email.toLowerCase());
};

export const logout = async () => {
  await auth.signOut();
  cachedAccessToken = null;
  tokenByEmail.clear();
};
