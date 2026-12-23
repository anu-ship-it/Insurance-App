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

function buildProvider(forceSelectAccount: boolean): GoogleAuthProvider {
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
      // If cachedAccessToken is null (after reload), Gmail/Calendar actions simply prompt a quick re-auth on click.
      onUserSignedIn(user, cachedAccessToken);
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      tokenByEmail.clear();
      onUserSignedOut();
    }
  });
};

export const googleSignIn = async (
  forceSelectAccount = false
): Promise<{ user: User; accessToken: string }> => {
  isSigningIn = true;
  try {
    const provider = buildProvider(forceSelectAccount);
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to get Google access token from sign-in.');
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
