import React, {createContext, useCallback, useContext, useEffect, useRef, useState} from 'react';
import {
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  inMemoryPersistence,
  onAuthStateChanged,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import type {User} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  fetchFirestoreDocRest,
  googleProvider,
  isOfflineOrUnavailableError,
  OperationType,
  queryFirestoreCollectionRest,
  reportFirestoreActionError,
  setWorkspaceAccessToken,
  withFirestoreRetry,
  workspaceGoogleProvider,
} from '../lib/firebase';
import {getTrustedNowMs, syncServerTime} from '../lib/serverTime';
import type {
  InChargeAccount,
  InChargeBinding,
  NotificationItem,
  SubAdminAccount,
  SubAdminBinding,
  UserProfile,
} from '../types/isports';

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  isMainAdmin: boolean;
  isSubAdmin: boolean;
  isAdmin: boolean;
  subAdminAccount: SubAdminAccount | null;
  subAdminActive: boolean;
  inChargeAccount: InChargeAccount | null;
  inChargeActive: boolean;
  inChargeExpired: boolean;
  unreadNotificationsCount: number;
  workspaceToken: string | null;
  workspaceConnecting: boolean;
  authError: string | null;
  authNotice: string | null;
  signingIn: boolean;
  clearAuthFeedback: () => void;
  signInWithGoogle: () => Promise<User | null>;
  connectGoogleWorkspace: () => Promise<string | null>;
  clearWorkspaceToken: () => void;
  signInWithEmail: (email: string, password: string) => Promise<User | null>;
  signUpWithEmail: (email: string, password: string, fullName: string) => Promise<User | null>;
  resendVerificationEmail: () => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  refreshUserContext: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isDbTimeoutError(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  return raw.includes('DB_TIMEOUT') || raw.includes('auth/internal-error');
}

function formatFirebaseAuthError(error: unknown, fallback: string): string {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('DB_TIMEOUT') || raw.includes('auth/internal-error')) {
    return 'Browser storage timed out during sign-in. Close extra tabs for this app or allow site storage/popups, then click Sign In again.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Switch to Sign In instead.';
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
    return 'Incorrect email or password. Double-check your credentials or reset your password.';
  }
  if (raw.includes('auth/user-not-found')) {
    return 'No account found for that email. Switch to Student Sign Up to create one.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password must be at least 6 characters long.';
  }
  if (raw.includes('auth/invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Email/Password login is not enabled in Firebase Authentication yet. Use Google Sign-In instead.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Google Sign-In popup was closed before completing login.';
  }
  if (raw.includes('auth/popup-blocked')) {
    return 'Browser blocked the Google Sign-In popup. Allow popups for this site and try again.';
  }
  if (raw.includes('auth/cancelled-popup-request')) {
    return 'Another Sign-In window is already open. Complete or close it and try again.';
  }
  if (raw.includes('auth/unauthorized-domain')) {
    return 'This domain is not allowlisted under Firebase Authentication > Authorized domains.';
  }
  if (raw.includes('auth/network-request-failed')) {
    return 'Network error while contacting authentication servers. Check your connection and retry.';
  }
  if (raw.includes('auth/too-many-requests')) {
    return 'Too many attempts. Please wait a minute before trying again.';
  }
  if (raw.includes('auth/user-mismatch')) {
    return 'Selected Google account does not match your current session. Please sign in with the same account or sign out first.';
  }
  return error instanceof Error ? error.message : fallback;
}

async function runWithPersistenceRetry<T>(action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (err) {
    if (!isDbTimeoutError(err)) throw err;
    try {
      await setPersistence(auth, browserSessionPersistence);
      return await action();
    } catch (retryErr) {
      if (!isDbTimeoutError(retryErr)) throw retryErr;
      await setPersistence(auth, inMemoryPersistence);
      return await action();
    }
  }
}

export const AuthProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isMainAdmin, setIsMainAdmin] = useState(false);
  const [subAdminAccount, setSubAdminAccount] = useState<SubAdminAccount | null>(null);
  const [inChargeAccount, setInChargeAccount] = useState<InChargeAccount | null>(null);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [workspaceToken, setWorkspaceTokenState] = useState<string | null>(null);
  const [workspaceConnecting, setWorkspaceConnecting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const isSigningInRef = useRef(false);

  const updateWorkspaceToken = useCallback((token: string | null) => {
    setWorkspaceAccessToken(token);
    setWorkspaceTokenState(token);
  }, []);

  const clearWorkspaceToken = useCallback(() => {
    updateWorkspaceToken(null);
  }, [updateWorkspaceToken]);

  const clearAuthFeedback = useCallback(() => {
    setAuthError(null);
    setAuthNotice(null);
  }, []);

  const loadUserRoleData = useCallback(async (currentUser: User | null) => {
    if (!currentUser) {
      setProfile(null);
      setIsMainAdmin(false);
      setSubAdminAccount(null);
      setInChargeAccount(null);
      setUnreadNotificationsCount(0);
      return;
    }

    await syncServerTime();
    const trustedNow = getTrustedNowMs();

    if (!currentUser.emailVerified) {
      setProfile(null);
      setIsMainAdmin(false);
      setSubAdminAccount(null);
      setInChargeAccount(null);
      setUnreadNotificationsCount(0);
      return;
    }

    const idToken = await currentUser.getIdToken().catch(() => null);

    // 1. Student / User Profile
    try {
      const profileSnap = await withFirestoreRetry(() =>
        getDoc(doc(db, 'users', currentUser.uid)),
      );
      setProfile(profileSnap.exists() ? (profileSnap.data() as UserProfile) : null);
    } catch (error) {
      if (isOfflineOrUnavailableError(error)) {
        try {
          const restProfile = await fetchFirestoreDocRest<UserProfile>(
            `users/${currentUser.uid}`,
            idToken,
          );
          setProfile(restProfile);
        } catch (restErr) {
          reportFirestoreActionError(restErr, OperationType.GET, `users/${currentUser.uid}`);
          setProfile(null);
        }
      } else {
        reportFirestoreActionError(error, OperationType.GET, `users/${currentUser.uid}`);
        setProfile(null);
      }
    }

    // 2. Main Admin check (Bootstrap email or /admins/{uid})
    const isBootstrap =
      Boolean(currentUser.emailVerified) &&
      (currentUser.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
    if (isBootstrap) {
      setIsMainAdmin(true);
    } else {
      try {
        const adminSnap = await withFirestoreRetry(() =>
          getDoc(doc(db, 'admins', currentUser.uid)),
        );
        setIsMainAdmin(adminSnap.exists());
      } catch (error) {
        if (isOfflineOrUnavailableError(error)) {
          try {
            const restAdmin = await fetchFirestoreDocRest<Record<string, unknown>>(
              `admins/${currentUser.uid}`,
              idToken,
            );
            setIsMainAdmin(Boolean(restAdmin));
          } catch (restErr) {
            reportFirestoreActionError(restErr, OperationType.GET, `admins/${currentUser.uid}`);
            setIsMainAdmin(false);
          }
        } else {
          reportFirestoreActionError(error, OperationType.GET, `admins/${currentUser.uid}`);
          setIsMainAdmin(false);
        }
      }
    }

    const exactEmail = currentUser.email || '';
    const lowerEmail = exactEmail.toLowerCase();

    // 3. Sub-Admin assignment & binding
    if (exactEmail && currentUser.emailVerified) {
      try {
        let subAccounts: SubAdminAccount[];
        try {
          let subSnap = await withFirestoreRetry(() =>
            getDocs(
              query(
                collection(db, 'sub_admin_accounts'),
                where('assignedEmail', '==', exactEmail),
                limit(10),
              ),
            ),
          );
          if (subSnap.empty && lowerEmail !== exactEmail) {
            subSnap = await getDocs(
              query(
                collection(db, 'sub_admin_accounts'),
                where('assignedEmail', '==', lowerEmail),
                limit(10),
              ),
            );
          }
          subAccounts = subSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SubAdminAccount, 'id'>),
          }));
        } catch (sdkErr) {
          if (!isOfflineOrUnavailableError(sdkErr)) throw sdkErr;
          subAccounts = await queryFirestoreCollectionRest<SubAdminAccount>('sub_admin_accounts', {
            equalFilter: {field: 'assignedEmail', value: exactEmail},
            limitCount: 10,
            idToken,
          });
          if (subAccounts.length === 0 && lowerEmail !== exactEmail) {
            subAccounts = await queryFirestoreCollectionRest<SubAdminAccount>('sub_admin_accounts', {
              equalFilter: {field: 'assignedEmail', value: lowerEmail},
              limitCount: 10,
              idToken,
            });
          }
        }
        const activeSub = subAccounts.find((a) => a.isActive) ?? null;
        setSubAdminAccount(activeSub ?? subAccounts[0] ?? null);

        if (activeSub) {
          const bindingRef = doc(db, 'sub_admin_bindings', currentUser.uid);
          const bindingSnap = await getDoc(bindingRef);
          const existingBinding = bindingSnap.exists()
            ? (bindingSnap.data() as SubAdminBinding)
            : null;
          if (!existingBinding) {
            await setDoc(bindingRef, {
              uid: currentUser.uid,
              accountId: activeSub.id,
              email: exactEmail,
              createdAt: serverTimestamp(),
            });
          } else if (existingBinding.accountId !== activeSub.id) {
            await setDoc(bindingRef, {accountId: activeSub.id}, {merge: true});
          }
        }
      } catch (error) {
        reportFirestoreActionError(error, OperationType.LIST, 'sub_admin_accounts');
        setSubAdminAccount(null);
      }
    } else {
      setSubAdminAccount(null);
    }

    // 4. In-Charge assignment & binding
    if (exactEmail && currentUser.emailVerified) {
      try {
        let accounts: InChargeAccount[];
        try {
          let snap = await withFirestoreRetry(() =>
            getDocs(
              query(
                collection(db, 'incharge_accounts'),
                where('assignedEmail', '==', exactEmail),
                limit(10),
              ),
            ),
          );
          if (snap.empty && lowerEmail !== exactEmail) {
            snap = await getDocs(
              query(
                collection(db, 'incharge_accounts'),
                where('assignedEmail', '==', lowerEmail),
                limit(10),
              ),
            );
          }
          accounts = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<InChargeAccount, 'id'>),
          }));
        } catch (sdkErr) {
          if (!isOfflineOrUnavailableError(sdkErr)) throw sdkErr;
          accounts = await queryFirestoreCollectionRest<InChargeAccount>('incharge_accounts', {
            equalFilter: {field: 'assignedEmail', value: exactEmail},
            limitCount: 10,
            idToken,
          });
          if (accounts.length === 0 && lowerEmail !== exactEmail) {
            accounts = await queryFirestoreCollectionRest<InChargeAccount>('incharge_accounts', {
              equalFilter: {field: 'assignedEmail', value: lowerEmail},
              limitCount: 10,
              idToken,
            });
          }
        }

        const activeAcct = accounts.find(
          (a) => a.isActive && a.expiresAt.toMillis() > trustedNow,
        );
        setInChargeAccount(activeAcct ?? accounts[0] ?? null);

        if (activeAcct) {
          const bindingRef = doc(db, 'incharge_bindings', currentUser.uid);
          const bindingSnap = await getDoc(bindingRef);
          const existingBinding = bindingSnap.exists()
            ? (bindingSnap.data() as InChargeBinding)
            : null;
          if (!existingBinding) {
            await setDoc(bindingRef, {
              uid: currentUser.uid,
              accountId: activeAcct.id,
              email: exactEmail,
              createdAt: serverTimestamp(),
            });
          } else if (existingBinding.accountId !== activeAcct.id) {
            await setDoc(bindingRef, {accountId: activeAcct.id}, {merge: true});
          }
        }
      } catch (error) {
        reportFirestoreActionError(error, OperationType.LIST, 'incharge_accounts');
        setInChargeAccount(null);
      }
    } else {
      setInChargeAccount(null);
    }

    // 5. Unread notifications count
    if (currentUser.emailVerified) {
      try {
        const notifQ = query(
          collection(db, 'notifications'),
          where('recipientUid', 'in', [currentUser.uid, 'ALL']),
          limit(30),
        );
        const notifSnap = await getDocs(notifQ);
        const items = notifSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<NotificationItem, 'id'>),
        }));
        const readAllRaw = window.localStorage.getItem('isports_read_broadcasts_v1');
        const readAllSet = new Set<string>(readAllRaw ? (JSON.parse(readAllRaw) as string[]) : []);
        const unread = items.filter((n) =>
          n.recipientUid === 'ALL' ? !readAllSet.has(n.id) : !n.isRead,
        ).length;
        setUnreadNotificationsCount(unread);
      } catch {
        // Non-blocking notification count
      }
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser && !isSigningInRef.current) {
        updateWorkspaceToken(null);
      }
      try {
        await loadUserRoleData(nextUser);
      } catch (err) {
        setAuthError(formatFirebaseAuthError(err, 'Failed to load account context.'));
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [loadUserRoleData, updateWorkspaceToken]);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    isSigningInRef.current = true;
    setAuthError(null);
    setAuthNotice(null);
    try {
      const cred = await runWithPersistenceRetry(() => signInWithPopup(auth, googleProvider));
      await loadUserRoleData(cred.user);
      return cred.user;
    } catch (error) {
      setAuthError(formatFirebaseAuthError(error, 'Google Sign-In failed.'));
      return null;
    } finally {
      isSigningInRef.current = false;
      setSigningIn(false);
    }
  }, [loadUserRoleData]);

  const connectGoogleWorkspace = useCallback(async (): Promise<string | null> => {
    setWorkspaceConnecting(true);
    isSigningInRef.current = true;
    setAuthError(null);
    setAuthNotice(null);
    try {
      const current = auth.currentUser;
      const hasGoogleProvider = Boolean(
        current?.providerData.some((p) => p.providerId === 'google.com'),
      );
      const cred = await runWithPersistenceRetry(async () => {
        if (current && hasGoogleProvider) {
          try {
            return await reauthenticateWithPopup(current, workspaceGoogleProvider);
          } catch (reauthErr) {
            const msg = reauthErr instanceof Error ? reauthErr.message : String(reauthErr);
            if (msg.includes('auth/user-mismatch')) {
              return signInWithPopup(auth, workspaceGoogleProvider);
            }
            throw reauthErr;
          }
        }
        return signInWithPopup(auth, workspaceGoogleProvider);
      });
      const oauthCred = GoogleAuthProvider.credentialFromResult(cred);
      const accessToken = oauthCred?.accessToken ?? null;
      if (!accessToken) {
        throw new Error(
          'Google did not return an access token for Calendar & Drive. Please try again and approve permissions.',
        );
      }
      updateWorkspaceToken(accessToken);
      setUser(cred.user);
      await loadUserRoleData(cred.user);
      return accessToken;
    } catch (error) {
      setAuthError(
        formatFirebaseAuthError(error, 'Could not connect Google Calendar & Drive.'),
      );
      return null;
    } finally {
      isSigningInRef.current = false;
      setWorkspaceConnecting(false);
    }
  }, [loadUserRoleData, updateWorkspaceToken]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      setSigningIn(true);
      isSigningInRef.current = true;
      setAuthError(null);
      setAuthNotice(null);
      try {
        const cred = await runWithPersistenceRetry(() =>
          signInWithEmailAndPassword(auth, email.trim(), password),
        );
        await loadUserRoleData(cred.user);
        if (!cred.user.emailVerified) {
          setAuthNotice('Check your inbox and verify your email address to unlock portal actions.');
        }
        return cred.user;
      } catch (error) {
        setAuthError(formatFirebaseAuthError(error, 'Email sign-in failed.'));
        return null;
      } finally {
        isSigningInRef.current = false;
        setSigningIn(false);
      }
    },
    [loadUserRoleData],
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string, fullName: string) => {
      setSigningIn(true);
      isSigningInRef.current = true;
      setAuthError(null);
      setAuthNotice(null);
      try {
        const cred = await runWithPersistenceRetry(() =>
          createUserWithEmailAndPassword(auth, email.trim(), password),
        );
        if (fullName.trim()) {
          await updateProfile(cred.user, {displayName: fullName.trim().slice(0, 100)});
        }
        await sendEmailVerification(cred.user);
        setAuthNotice(
          `Verification link sent to ${cred.user.email}. Click the link in your email, then click Refresh Verification Status.`,
        );
        await loadUserRoleData(cred.user);
        return cred.user;
      } catch (error) {
        setAuthError(formatFirebaseAuthError(error, 'Account creation failed.'));
        return null;
      } finally {
        isSigningInRef.current = false;
        setSigningIn(false);
      }
    },
    [loadUserRoleData],
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return false;
    setAuthError(null);
    setAuthNotice(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setAuthNotice(`Verification email resent to ${auth.currentUser.email}.`);
      return true;
    } catch (error) {
      setAuthError(formatFirebaseAuthError(error, 'Could not resend verification email.'));
      return false;
    }
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    if (!email.trim()) {
      setAuthError('Enter your email address first to receive a password reset link.');
      return false;
    }
    setSigningIn(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setAuthNotice(`Password reset link sent to ${email.trim()}.`);
      return true;
    } catch (error) {
      setAuthError(formatFirebaseAuthError(error, 'Failed to send password reset email.'));
      return false;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    updateWorkspaceToken(null);
    setProfile(null);
    setIsMainAdmin(false);
    setSubAdminAccount(null);
    setInChargeAccount(null);
    setUnreadNotificationsCount(0);
    setAuthError(null);
    setAuthNotice(null);
  }, [updateWorkspaceToken]);

  const [, setRefreshTick] = useState(0);

  const refreshUserContext = useCallback(async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload();
      setUser(auth.currentUser);
      setRefreshTick((t) => t + 1);
    }
    await loadUserRoleData(auth.currentUser);
  }, [loadUserRoleData]);

  const trustedNow = getTrustedNowMs();
  const subAdminActive = Boolean(subAdminAccount && subAdminAccount.isActive);
  const isSubAdmin = subAdminActive;
  const isAdmin = isMainAdmin || subAdminActive;

  const inChargeActive = Boolean(
    inChargeAccount &&
      inChargeAccount.isActive &&
      inChargeAccount.expiresAt.toMillis() > trustedNow,
  );
  const inChargeExpired = Boolean(
    inChargeAccount &&
      (!inChargeAccount.isActive || inChargeAccount.expiresAt.toMillis() <= trustedNow),
  );

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
        isMainAdmin,
        isSubAdmin,
        isAdmin,
        subAdminAccount,
        subAdminActive,
        inChargeAccount,
        inChargeActive,
        inChargeExpired,
        unreadNotificationsCount,
        workspaceToken,
        workspaceConnecting,
        authError,
        authNotice,
        signingIn,
        clearAuthFeedback,
        signInWithGoogle,
        connectGoogleWorkspace,
        clearWorkspaceToken,
        signInWithEmail,
        signUpWithEmail,
        resendVerificationEmail,
        sendPasswordReset,
        signOut,
        refreshUserContext,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
