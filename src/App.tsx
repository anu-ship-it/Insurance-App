import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  CalendarClock,
  CheckSquare,
  GitCompare,
  Home,
  Inbox,
  LogOut,
  Mail,
  Menu,
  Phone,
  Plus,
  RefreshCw,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import {
  AppState,
  AuditEntry,
  CoverageTargets,
  Language,
  Mailbox,
  Member,
  Policy,
  Quote,
  ReviewItem,
  Role,
  ScreenId,
  Vehicle,
} from './types';
import {
  addOneYearIso,
  exportJsonBackup,
  filterPoliciesByRole,
  nowTimestampIST,
} from './utils/format';
import { evaluateMissingCoverRules, countUnresolvedLegalGaps } from './utils/ruleEngine';
import { NAV_LABELS, ROLE_LABELS, UI, t } from './i18n';
import {
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
  revokeMailboxToken,
} from './services/googleAuth';
import {
  fetchGmailProfile,
  GmailAuthError,
  scanGmailForInsurance,
} from './services/gmailService';
import {
  CalendarAuthError,
  CalendarSyncResult,
  deletePolicyCalendarEvent,
  listPolicyDeskCalendarEvents,
  syncPolicyToCalendar,
} from './services/calendarService';
import { DocumentSnapshot } from 'firebase/firestore';
import {
  createDemoSyncReviewItems,
  createInitialDemoState,
  isDemoMailbox,
} from './data/demoData';
import {
  commitBulkReviewResolutionBatch,
  commitMailboxAndAuditBatch,
  commitPoliciesAndAuditBatch,
  commitReviewResolutionBatch,
  commitScanResultsBatch,
  deleteQuoteDoc,
  eraseWorkspaceFromFirestore,
  loadAuditLogsPage,
  loadMorePolicies,
  loadWorkspaceFromFirestore,
  PAGE_SIZES,
  saveAuditEntry,
  saveMailbox,
  saveMember,
  savePolicy,
  saveQuote,
  saveVehicle,
  seedDemoWorkspaceBatch,
  testFirestoreConnection,
  updateWorkspacePrefs,
  WorkspacePrefPatch,
} from './services/firestoreService';
import { AuthLaunchOptions, SignedOutLanding } from './components/SignedOutLanding';
import {
  CalendarConfirmModal,
  CalendarConfirmRequest,
} from './components/CalendarConfirmModal';
import { HomeView } from './components/HomeView';
import { PlannerView } from './components/PlannerView';
import { PolicyDetailView } from './components/PolicyDetailView';
import { ReviewView } from './components/ReviewView';
import { MissingCoverView } from './components/MissingCoverView';
import { CompareView } from './components/CompareView';
import { FamilyView } from './components/FamilyView';
import { MailboxesView } from './components/MailboxesView';
import { AddPolicyModal } from './components/AddPolicyModal';
import { OfflineSheetModal } from './components/OfflineSheetModal';

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isLoadingWorkspace, setIsLoadingWorkspace] = useState(false);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isReconnectingGoogle, setIsReconnectingGoogle] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);

  const [state, setState] = useState<AppState | null>(null);
  const [policiesCursor, setPoliciesCursor] = useState<DocumentSnapshot | null>(null);
  const [hasMorePolicies, setHasMorePolicies] = useState(false);
  const [loadingMorePolicies, setLoadingMorePolicies] = useState(false);
  const [pendingReviewServerCount, setPendingReviewServerCount] = useState<number>(0);

  const [auditLogsLoaded, setAuditLogsLoaded] = useState(false);
  const [auditCursor, setAuditCursor] = useState<DocumentSnapshot | null>(null);
  const [hasMoreAuditLogs, setHasMoreAuditLogs] = useState(false);
  const [loadingAuditLogs, setLoadingAuditLogs] = useState(false);

  const [isSeedingDemo, setIsSeedingDemo] = useState(false);
  const [pendingDraftsByReviewId, setPendingDraftsByReviewId] = useState<
    Record<string, Policy>
  >({});
  const [pendingScanAddress, setPendingScanAddress] = useState<string | null>(null);
  const [gmailError, setGmailError] = useState<string | null>(null);
  const [scanProgress, setScanProgress] = useState<{
    mailboxId: string;
    checked: number;
    total: number;
  } | null>(null);

  const [activeScreen, setActiveScreen] = useState<ScreenId>('home');
  const [selectedPolicyId, setSelectedPolicyId] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [addPolicyOpen, setAddPolicyOpen] = useState(false);
  const [offlineSheetOpen, setOfflineSheetOpen] = useState(false);
  const [calendarConfirm, setCalendarConfirm] = useState<CalendarConfirmRequest | null>(null);
  const [calendarBusy, setCalendarBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const loginInProgressRef = useRef(false);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  };

  const reportSaveError = (err: unknown) => {
    console.error('Database save failed:', err);
    setDbError('Could not save your latest change to the database. Please check your connection and try again.');
    showToast('Could not save change to database.');
  };

  // Load workspace and run one-time guarded demo seed if workspace has never been seeded
  const hydrateWorkspace = async (signedInUser: User): Promise<AppState> => {
    const loaded = await loadWorkspaceFromFirestore(signedInUser);
    let nextState = loaded.state;

    if (
      !loaded.demoSeeded &&
      loaded.state.policies.length === 0 &&
      loaded.state.reviewItems.length === 0
    ) {
      const demo = createInitialDemoState();
      await seedDemoWorkspaceBatch(signedInUser, demo, false);
      nextState = demo;
      setPoliciesCursor(null);
      setHasMorePolicies(false);
      setPendingReviewServerCount(
        demo.reviewItems.filter((r) => r.status === 'pending').length
      );
      setAuditLogsLoaded(false);
      setAuditCursor(null);
      setHasMoreAuditLogs(false);
      showToast('Loaded Sharma family demo data into your database.');
      return { ...nextState, auditLog: [] };
    }

    setPoliciesCursor(loaded.cursors.policies);
    setHasMorePolicies(loaded.hasMore.policies);
    setPendingReviewServerCount(loaded.pendingReviewServerCount);
    setAuditLogsLoaded(false);
    setAuditCursor(null);
    setHasMoreAuditLogs(false);
    return nextState;
  };

  // Verify Firestore reachability once on startup
  useEffect(() => {
    testFirestoreConnection().then((ok) => {
      if (!ok) {
        setDbError('Unable to reach the database right now. Saved data may load slowly or fail to sync.');
      }
    });
  }, []);

  // Initialize Firebase Auth listener.
  // Keeps the signed-in user active across page reloads and loads saved Firestore data automatically.
  // Short-lived Gmail/Calendar OAuth access tokens stay strictly in memory.
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);

        if (loginInProgressRef.current) return;

        setIsLoadingWorkspace(true);
        setDbError(null);
        hydrateWorkspace(signedInUser)
          .then((workspace) => {
            setState(workspace);
            setDbError(null);
          })
          .catch((err) => {
            console.error('Failed to load Firestore workspace:', err);
            setDbError('Could not load your saved data from the database. Please refresh or sign in again.');
          })
          .finally(() => {
            setIsLoadingWorkspace(false);
          });
      },
      () => {
        setUser(null);
        setToken(null);
        setState(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
        setIsLoadingWorkspace(false);
      }
    );
    return unsubscribe;
  }, []);

  // Lazy-load audit logs ONLY when the user navigates to Mailboxes & privacy
  useEffect(() => {
    if (activeScreen !== 'mailboxes' || !user || auditLogsLoaded || loadingAuditLogs) return;
    setLoadingAuditLogs(true);
    loadAuditLogsPage(user.uid, null, PAGE_SIZES.auditLogs)
      .then((page) => {
        setState((prev) => (prev ? { ...prev, auditLog: page.items } : prev));
        setAuditCursor(page.lastDoc);
        setHasMoreAuditLogs(page.hasMore);
        setAuditLogsLoaded(true);
      })
      .catch((err) => {
        console.error('Failed to load audit logs:', err);
      })
      .finally(() => setLoadingAuditLogs(false));
  }, [activeScreen, user, auditLogsLoaded, loadingAuditLogs]);

  const persistWorkspacePrefs = (patch: WorkspacePrefPatch) => {
    if (!user) return;
    updateWorkspacePrefs(user.uid, patch)
      .then(() => setDbError(null))
      .catch(reportSaveError);
  };

  const persistPolicy = (policy: Policy) => {
    if (!user) return;
    savePolicy(user.uid, policy)
      .then(() => setDbError(null))
      .catch(reportSaveError);
  };

  const persistMember = (member: Member) => {
    if (!user) return;
    saveMember(user.uid, member)
      .then(() => setDbError(null))
      .catch(reportSaveError);
  };

  const persistVehicle = (vehicle: Vehicle) => {
    if (!user) return;
    saveVehicle(user.uid, vehicle)
      .then(() => setDbError(null))
      .catch(reportSaveError);
  };

  const persistQuote = (quote: Quote) => {
    if (!user) return;
    saveQuote(user.uid, quote)
      .then(() => setDbError(null))
      .catch(reportSaveError);
  };

  const removeQuote = (quoteId: string) => {
    if (!user) return;
    deleteQuoteDoc(user.uid, quoteId)
      .then(() => setDbError(null))
      .catch(reportSaveError);
  };

  const persistAudit = (entry: AuditEntry) => {
    if (!user) return;
    saveAuditEntry(user.uid, entry).catch((err) => {
      console.error('Audit log write failed:', err);
    });
  };

  // Obtain an in-memory Google access token for Gmail/Calendar actions without forcing app sign-out on reload
  const ensureGoogleToken = async (email?: string, forceSelect = false): Promise<string | null> => {
    if (!forceSelect) {
      const existing = (await getAccessToken(email)) || token;
      if (existing) return existing;
    }
    setIsReconnectingGoogle(true);
    try {
      const res = await googleSignIn(forceSelect);
      setToken(res.accessToken);
      setGmailError(null);
      return res.accessToken;
    } catch (err: any) {
      const msg = err?.message || 'Google authorization was cancelled or blocked. Please allow pop-ups and try again.';
      setGmailError(msg);
      showToast('Google reconnection cancelled.');
      return null;
    } finally {
      setIsReconnectingGoogle(false);
    }
  };

  useEffect(() => {
    if (state?.largeText) {
      document.documentElement.classList.add('text-large');
    } else {
      document.documentElement.classList.remove('text-large');
    }
  }, [state?.largeText]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const makeAudit = (
    currentState: AppState,
    action: string,
    target: string,
    category: AuditEntry['category'],
    oldValue?: string,
    newValue?: string
  ): AuditEntry => ({
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: nowTimestampIST(),
    who: currentState.members[0]?.name || user?.email || 'Owner',
    role: currentState.role,
    action,
    target,
    oldValue,
    newValue,
    category,
  });

  const handleLogin = async (options?: AuthLaunchOptions) => {
    setIsLoggingIn(true);
    loginInProgressRef.current = true;
    setAuthNotice(null);
    setGmailError(null);
    setDbError(null);
    try {
      const result = await googleSignIn(options?.mode === 'signup');
      setUser(result.user);
      setToken(result.accessToken);
      setIsLoadingWorkspace(true);
      const workspace = await hydrateWorkspace(result.user);

      // Apply account creation preferences (household/name & language) if provided
      if (options) {
        const prefPatch: WorkspacePrefPatch = {};
        if (options.language && workspace.language !== options.language) {
          prefPatch.language = options.language;
          workspace.language = options.language;
        }
        if (options.mode === 'signup' && options.displayName) {
          prefPatch.displayName = options.displayName;
          const ownerIdx = workspace.members.findIndex((m) => m.id === 'm_owner' || m.role === 'owner');
          if (ownerIdx >= 0) {
            const updatedOwner: Member = {
              ...workspace.members[ownerIdx],
              name: options.displayName,
              email: result.user.email || workspace.members[ownerIdx].email,
            };
            workspace.members = workspace.members.map((m, idx) =>
              idx === ownerIdx ? updatedOwner : m
            );
            await saveMember(result.user.uid, updatedOwner);
          }
        }
        if (Object.keys(prefPatch).length > 0) {
          await updateWorkspacePrefs(result.user.uid, prefPatch);
        }
      }

      // Verify exact Gmail address & ensure live mailbox exists, then auto-fetch emails immediately
      const profile = await fetchGmailProfile(result.accessToken);
      const email = profile.emailAddress;
      const liveMbId = `mb_${email.toLowerCase()}`;
      const existingLiveMb = workspace.mailboxes.find(
        (m) => m.address.toLowerCase() === email.toLowerCase()
      );
      if (!existingLiveMb) {
        const newMailbox: Mailbox = {
          id: liveMbId,
          address: email,
          label: 'Primary Gmail',
          status: 'connected',
          lastScan: 'Scanning now...',
          periodStart: 'Dec 2021',
          periodEnd: 'Dec 2026',
          emailsScanned: 0,
          insuranceEmailsFound: 0,
          categoryCounts: {},
          scopes: ['gmail.readonly'],
        };
        workspace.mailboxes = [newMailbox, ...workspace.mailboxes];
        await saveMailbox(result.user.uid, newMailbox);
      }
      setPendingScanAddress(null);

      // Reconcile any existing PolicyDesk Google Calendar events silently on login
      try {
        const calEvents = await listPolicyDeskCalendarEvents(result.accessToken);
        if (calEvents.length > 0) {
          const updatedPolicies: Policy[] = [];
          workspace.policies = workspace.policies.map((p) => {
            const match = calEvents.find((ev) => ev.policyId === p.id);
            if (match && (p.calendarEventId !== match.id || p.calendarEventLink !== match.htmlLink)) {
              const nextP = { ...p, calendarEventId: match.id, calendarEventLink: match.htmlLink };
              updatedPolicies.push(nextP);
              return nextP;
            }
            return p;
          });
          if (updatedPolicies.length > 0) {
            await commitPoliciesAndAuditBatch(
              result.user.uid,
              updatedPolicies,
              makeAudit(
                workspace,
                `Reconciled ${updatedPolicies.length} Calendar link${updatedPolicies.length === 1 ? '' : 's'}`,
                'Primary Calendar',
                'edit'
              )
            );
          }
        }
      } catch {
        // Calendar scope may not yet be granted on older tokens; handle gracefully on explicit sync
      }

      setState(workspace);
      setNeedsAuth(false);
      setIsLoadingWorkspace(false);

      // Auto-fetch emails in background right after login so the user doesn't have to click manually
      const targetMbId = existingLiveMb ? existingLiveMb.id : liveMbId;
      void executeLiveScan(result.user, workspace, targetMbId, result.accessToken);
    } catch (err: any) {
      if (err instanceof GmailAuthError || err?.status === 401) {
        setAuthNotice('Your Gmail session expired. Please sign in again.');
      } else {
        setAuthNotice(
          err?.message ||
            'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
        );
      }
      setNeedsAuth(true);
    } finally {
      loginInProgressRef.current = false;
      setIsLoggingIn(false);
      setIsLoadingWorkspace(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setState(null);
    setPendingScanAddress(null);
    setSelectedPolicyId(null);
    setDbError(null);
    setGmailError(null);
    setActiveScreen('home');
    setNeedsAuth(true);
  };

  const handleEraseAccount = async () => {
    if (user) {
      try {
        await eraseWorkspaceFromFirestore(user.uid);
      } catch (err) {
        reportSaveError(err);
        return;
      }
    }
    await handleSignOut();
  };

  const handleResetDemoData = async () => {
    if (!user) return;
    setIsSeedingDemo(true);
    setDbError(null);
    try {
      const demo = createInitialDemoState();
      await seedDemoWorkspaceBatch(user, demo, true);
      setState(demo);
      setPoliciesCursor(null);
      setHasMorePolicies(false);
      setAuditLogsLoaded(true);
      setAuditCursor(null);
      setHasMoreAuditLogs(false);
      setPendingReviewServerCount(
        demo.reviewItems.filter((r) => r.status === 'pending').length
      );
      setSelectedPolicyId(null);
      setPendingScanAddress(null);
      setGmailError(null);
      showToast('Filled workspace with Sharma family demo data.');
    } catch (err) {
      reportSaveError(err);
    } finally {
      setIsSeedingDemo(false);
    }
  };

  const handleLoadMorePolicies = async () => {
    if (!user || !policiesCursor || loadingMorePolicies) return;
    setLoadingMorePolicies(true);
    try {
      const page = await loadMorePolicies(user.uid, policiesCursor, PAGE_SIZES.policies);
      setState((prev) => {
        if (!prev) return prev;
        const existingIds = new Set(prev.policies.map((p) => p.id));
        const added = page.items.filter((p) => !existingIds.has(p.id));
        return { ...prev, policies: [...prev.policies, ...added] };
      });
      setPoliciesCursor(page.lastDoc);
      setHasMorePolicies(page.hasMore);
    } catch (err) {
      reportSaveError(err);
    } finally {
      setLoadingMorePolicies(false);
    }
  };

  const handleLoadMoreAuditLogs = async () => {
    if (!user || !auditCursor || loadingAuditLogs) return;
    setLoadingAuditLogs(true);
    try {
      const page = await loadAuditLogsPage(user.uid, auditCursor, PAGE_SIZES.auditLogs);
      setState((prev) => {
        if (!prev) return prev;
        const existingIds = new Set(prev.auditLog.map((a) => a.id));
        const added = page.items.filter((a) => !existingIds.has(a.id));
        return { ...prev, auditLog: [...prev.auditLog, ...added] };
      });
      setAuditCursor(page.lastDoc);
      setHasMoreAuditLogs(page.hasMore);
    } catch (err) {
      reportSaveError(err);
    } finally {
      setLoadingAuditLogs(false);
    }
  };

  const runDemoMailboxSync = async (mailboxId: string) => {
    if (!state || !user) return;
    const mb = state.mailboxes.find((m) => m.id === mailboxId);
    if (!mb) return;

    setGmailError(null);
    setPendingScanAddress(null);
    const total = mailboxId === 'mb_company' ? 18 : 24;
    setScanProgress({ mailboxId, checked: 0, total });

    for (let step = 1; step <= 4; step++) {
      await new Promise((resolve) => window.setTimeout(resolve, 180));
      setScanProgress({
        mailboxId,
        checked: Math.min(total, Math.round((total * step) / 4)),
        total,
      });
    }

    const candidates = createDemoSyncReviewItems(mailboxId);
    const existingRvIds = new Set(state.reviewItems.map((r) => r.id));
    const newReviews = candidates.filter((r) => !existingRvIds.has(r.id));

    const updatedMailbox: Mailbox = {
      ...mb,
      status: 'connected',
      stoppedSince: undefined,
      lastScan: nowTimestampIST(),
      emailsScanned: mb.emailsScanned + total,
      insuranceEmailsFound: mb.insuranceEmailsFound + newReviews.length,
    };

    const auditEntry = makeAudit(
      state,
      'Synced sample demo mailbox',
      mb.address,
      'mailbox',
      mb.status === 'disconnected' ? 'Paused' : undefined,
      `${total} sample emails checked · ${newReviews.length} new review item${newReviews.length === 1 ? '' : 's'}`
    );

    setState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        mailboxes: prev.mailboxes.map((m) => (m.id === mailboxId ? updatedMailbox : m)),
        reviewItems: [...newReviews, ...prev.reviewItems],
        auditLog: [auditEntry, ...prev.auditLog],
      };
    });

    if (newReviews.length > 0) {
      setPendingReviewServerCount((prev) => prev + newReviews.length);
    }

    commitScanResultsBatch(user.uid, updatedMailbox, newReviews, auditEntry)
      .then(() => setDbError(null))
      .catch(reportSaveError);

    setScanProgress(null);
    showToast(
      newReviews.length > 0
        ? `Synced ${mb.address}: ${newReviews.length} new item added to Review queue.`
        : `Synced ${mb.address}: already up to date.`
    );
  };

  const executeLiveScan = async (
    targetUser: User,
    currentState: AppState,
    mailboxId: string,
    activeToken: string
  ) => {
    const mb = currentState.mailboxes.find((m) => m.id === mailboxId);
    setGmailError(null);
    setPendingScanAddress(null);
    setScanProgress({ mailboxId, checked: 0, total: 1 });

    try {
      const result = await scanGmailForInsurance(
        activeToken,
        mailboxId,
        (prog) => setScanProgress({ mailboxId, checked: prog.checked, total: prog.total }),
        48
      );

      // Map review items to their draft policy templates so confirming moves them into Planner
      const draftMap: Record<string, Policy> = {};
      for (const rv of result.extractedReviewItems) {
        const match = result.autoDraftPolicies.find((p) =>
          p.emails.some((e) => e.id === rv.sourceEmail.id)
        );
        if (match) {
          draftMap[rv.id] = match;
        }
      }
      setPendingDraftsByReviewId((prev) => ({ ...prev, ...draftMap }));

      const existingRvIds = new Set(currentState.reviewItems.map((r) => r.id));
      const newReviews = result.extractedReviewItems.filter(
        (r) => !existingRvIds.has(r.id)
      );
      const updatedMailbox: Mailbox | undefined = mb
        ? {
            ...mb,
            address: result.profile.emailAddress,
            status: 'connected',
            stoppedSince: undefined,
            lastScan: nowTimestampIST(),
            periodStart: result.periodStartLabel,
            periodEnd: result.periodEndLabel,
            emailsScanned: result.emailsScanned,
            insuranceEmailsFound: result.insuranceEmailsFound,
            categoryCounts: result.categoryCounts,
          }
        : undefined;
      const auditEntry = makeAudit(
        currentState,
        'Auto-fetched Gmail (read-only)',
        result.profile.emailAddress,
        'mailbox',
        undefined,
        `${result.emailsScanned} emails checked · ${newReviews.length} new review items`
      );

      setState((prev) => {
        if (!prev) return prev;
        const prevIds = new Set(prev.reviewItems.map((r) => r.id));
        const uniqueNew = newReviews.filter((r) => !prevIds.has(r.id));
        return {
          ...prev,
          mailboxes: updatedMailbox
            ? prev.mailboxes.map((m) => (m.id === mailboxId ? updatedMailbox : m))
            : prev.mailboxes,
          reviewItems: [...uniqueNew, ...prev.reviewItems],
          auditLog: [auditEntry, ...prev.auditLog],
        };
      });

      const newPendingAdded = newReviews.filter((r) => r.status === 'pending').length;
      if (newPendingAdded > 0) {
        setPendingReviewServerCount((prev) => prev + newPendingAdded);
      }

      commitScanResultsBatch(targetUser.uid, updatedMailbox, newReviews, auditEntry)
        .then(() => setDbError(null))
        .catch(reportSaveError);

      showToast(
        newReviews.length > 0
          ? `Fetched ${newReviews.length} new insurance item${newReviews.length === 1 ? '' : 's'} from ${result.profile.emailAddress}. Check Review queue.`
          : `Checked ${result.profile.emailAddress} (${result.emailsScanned} matching emails) — already up to date.`
      );
    } catch (err: any) {
      if (err instanceof GmailAuthError || err?.status === 401) {
        setToken(null);
        setGmailError('Your Gmail access token expired. Click "Sync Gmail" to auto-fetch again.');
        showToast('Gmail access expired. Click Sync Gmail.');
      } else {
        setGmailError(err?.message || 'Could not read Gmail messages. Please retry.');
      }
    } finally {
      setScanProgress(null);
    }
  };

  const runLiveGmailScan = async (mailboxId: string, overrideToken?: string) => {
    if (!state || !user) return;
    if (isDemoMailbox(mailboxId)) {
      await runDemoMailboxSync(mailboxId);
      return;
    }
    const mb = state.mailboxes.find((m) => m.id === mailboxId);
    const activeToken =
      overrideToken || (await ensureGoogleToken(mb?.address));
    if (!activeToken) return;
    await executeLiveScan(user, state, mailboxId, activeToken);
  };

  const handleConnectAnotherMailbox = async () => {
    if (!state) return;
    setGmailError(null);
    try {
      const activeToken = await ensureGoogleToken(undefined, true);
      if (!activeToken) return;
      const profile = await fetchGmailProfile(activeToken);
      const email = profile.emailAddress;
      const mbId = `mb_${email.toLowerCase()}`;

      const existingMb = state.mailboxes.find(
        (m) => m.address.toLowerCase() === email.toLowerCase()
      );
      const savedMailbox: Mailbox = existingMb
        ? { ...existingMb, status: 'connected', stoppedSince: undefined }
        : {
            id: mbId,
            address: email,
            label: 'Connected Gmail',
            status: 'connected',
            lastScan: 'Not scanned yet',
            periodStart: 'Dec 2021',
            periodEnd: 'Dec 2026',
            emailsScanned: 0,
            insuranceEmailsFound: 0,
            categoryCounts: {},
            scopes: ['gmail.readonly'],
          };
      const auditEntry = makeAudit(state, 'Connected Gmail account (read-only)', email, 'mailbox');

      setState((prev) => {
        if (!prev) return prev;
        const updatedMailboxes = existingMb
          ? prev.mailboxes.map((m) =>
              m.address.toLowerCase() === email.toLowerCase() ? savedMailbox : m
            )
          : [...prev.mailboxes, savedMailbox];
        return {
          ...prev,
          mailboxes: updatedMailboxes,
          auditLog: [auditEntry, ...prev.auditLog],
        };
      });

      if (user) {
        commitMailboxAndAuditBatch(user.uid, savedMailbox, auditEntry)
          .then(() => setDbError(null))
          .catch(reportSaveError);
      }

      setPendingScanAddress(email);
      setActiveScreen('home');
      showToast(`Connected ${email}. Confirm address before scanning.`);
    } catch (err: any) {
      setGmailError(err?.message || 'Could not connect Gmail account.');
    }
  };

  const handleReconnectMailbox = async (mailboxId: string) => {
    if (isDemoMailbox(mailboxId)) {
      await runDemoMailboxSync(mailboxId);
      return;
    }
    const activeToken = await ensureGoogleToken(undefined, true);
    if (!activeToken) return;
    await runLiveGmailScan(mailboxId, activeToken);
  };

  const handleExecuteCalendarConfirm = async () => {
    if (!calendarConfirm || !state) return;
    const activeToken = await ensureGoogleToken();
    if (!activeToken) {
      setCalendarConfirm(null);
      return;
    }

    setCalendarBusy(true);
    try {
      if (calendarConfirm.mode === 'sync') {
        const results: CalendarSyncResult[] = [];
        for (const p of calendarConfirm.policies) {
          const res = await syncPolicyToCalendar(
            activeToken,
            p,
            state.lockScreenPrivacy
          );
          results.push(res);
        }

        const updatedPolicies: Policy[] = [];
        const nextPolicies = state.policies.map((p) => {
          const hit = results.find((r) => r.policyId === p.id);
          if (hit) {
            const nextP = {
              ...p,
              calendarEventId: hit.eventId,
              calendarEventLink: hit.htmlLink,
            };
            updatedPolicies.push(nextP);
            return nextP;
          }
          return p;
        });
        const auditEntry = makeAudit(
          state,
          `Synced ${results.length} renewal event${results.length === 1 ? '' : 's'} to Google Calendar`,
          'Primary Calendar',
          'edit',
          undefined,
          results.map((r) => `${r.action}: ${r.policyId}`).join(', ')
        );

        setState((prev) =>
          prev
            ? {
                ...prev,
                policies: nextPolicies,
                auditLog: [auditEntry, ...prev.auditLog],
              }
            : prev
        );
        if (user) {
          commitPoliciesAndAuditBatch(user.uid, updatedPolicies, auditEntry)
            .then(() => setDbError(null))
            .catch(reportSaveError);
        }

        const createdCount = results.filter((r) => r.action === 'created').length;
        const updatedCount = results.filter((r) => r.action === 'updated').length;
        showToast(
          `Google Calendar synced: ${createdCount} added, ${updatedCount} updated.`
        );
      } else {
        const deletedIds: string[] = [];
        for (const p of calendarConfirm.policies) {
          if (p.calendarEventId) {
            await deletePolicyCalendarEvent(activeToken, p.calendarEventId);
            deletedIds.push(p.id);
          }
        }
        const updatedPolicies: Policy[] = [];
        const nextPolicies = state.policies.map((p) => {
          if (deletedIds.includes(p.id)) {
            const nextP = { ...p, calendarEventId: undefined, calendarEventLink: undefined };
            updatedPolicies.push(nextP);
            return nextP;
          }
          return p;
        });
        const auditEntry = makeAudit(
          state,
          `Removed ${deletedIds.length} event${deletedIds.length === 1 ? '' : 's'} from Google Calendar`,
          'Primary Calendar',
          'edit'
        );

        setState((prev) =>
          prev
            ? {
                ...prev,
                policies: nextPolicies,
                auditLog: [auditEntry, ...prev.auditLog],
              }
            : prev
        );
        if (user) {
          commitPoliciesAndAuditBatch(user.uid, updatedPolicies, auditEntry)
            .then(() => setDbError(null))
            .catch(reportSaveError);
        }

        showToast(
          `Removed ${deletedIds.length} renewal event${deletedIds.length === 1 ? '' : 's'} from Google Calendar.`
        );
      }
      setCalendarConfirm(null);
    } catch (err: any) {
      if (err instanceof CalendarAuthError || err?.status === 401 || err?.status === 403) {
        setCalendarConfirm(null);
        if (err?.status === 401) {
          setToken(null);
        }
        setGmailError(err.message);
        showToast(err.message);
      } else {
        const msg = err?.message || 'Google Calendar action failed.';
        setGmailError(msg);
        showToast(msg);
        setCalendarConfirm(null);
      }
    } finally {
      setCalendarBusy(false);
    }
  };

  const handleDisconnectMailbox = (mailboxId: string) => {
    if (!state) return;
    const mb = state.mailboxes.find((m) => m.id === mailboxId);
    if (!mb) return;
    if (!isDemoMailbox(mb.id)) {
      revokeMailboxToken(mb.address);
    }
    const updatedMb: Mailbox = {
      ...mb,
      status: 'disconnected',
      stoppedSince: nowTimestampIST(),
    };
    const auditEntry = makeAudit(state, 'Disconnected mailbox in app', mb.address, 'mailbox');
    setState((prev) =>
      prev
        ? {
            ...prev,
            mailboxes: prev.mailboxes.map((m) => (m.id === mailboxId ? updatedMb : m)),
            auditLog: [auditEntry, ...prev.auditLog],
          }
        : prev
    );
    if (user) {
      commitMailboxAndAuditBatch(user.uid, updatedMb, auditEntry)
        .then(() => setDbError(null))
        .catch(reportSaveError);
    }
    showToast(`Disconnected ${mb.address} from active scanning.`);
  };

  const visiblePolicies = useMemo(
    () => (state ? filterPoliciesByRole(state.policies, state.role) : []),
    [state]
  );

  const rules = useMemo(
    () => (state ? evaluateMissingCoverRules(state) : []),
    [state]
  );
  const legalGapCount = useMemo(() => countUnresolvedLegalGaps(rules), [rules]);
  const pendingReviewCount = useMemo(() => {
    if (!state) return 0;
    const loadedPending = state.reviewItems.filter((r) => r.status === 'pending').length;
    return Math.max(loadedPending, pendingReviewServerCount);
  }, [state, pendingReviewServerCount]);
  const selectedPolicy = useMemo(
    () => visiblePolicies.find((p) => p.id === selectedPolicyId) || null,
    [visiblePolicies, selectedPolicyId]
  );

  if (isCheckingAuth || isLoadingWorkspace) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center px-4">
        <div className="text-sm text-[#475467]">
          {isCheckingAuth ? 'Restoring your PolicyDesk session...' : 'Loading your saved policies...'}
        </div>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <SignedOutLanding
        onSignIn={handleLogin}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  if (!state) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4 text-center">
          <h1 className="text-base font-semibold text-[#101828]">Unable to load your database</h1>
          <p className="text-xs text-[#475467]">
            {dbError || 'We could not reach your saved PolicyDesk workspace right now.'}
          </p>
          <div className="flex justify-center gap-2">
            <button
              onClick={() => {
                if (!user) return;
                setIsLoadingWorkspace(true);
                setDbError(null);
                hydrateWorkspace(user)
                  .then((ws) => setState(ws))
                  .catch((err) => reportSaveError(err))
                  .finally(() => setIsLoadingWorkspace(false));
              }}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[#1B4D6E] text-white cursor-pointer"
            >
              Retry
            </button>
            <button
              onClick={handleSignOut}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#344054] cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleNavigate = (screen: ScreenId) => {
    setActiveScreen(screen);
    setSelectedPolicyId(null);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSelectPolicy = (policy: Policy) => {
    setSelectedPolicyId(policy.id);
    const auditEntry = makeAudit(
      state,
      'Viewed policy record',
      `${policy.insurer} ${policy.policyNumber}`,
      'view'
    );
    setState((prev) =>
      prev
        ? {
            ...prev,
            auditLog: [auditEntry, ...prev.auditLog],
          }
        : prev
    );
    persistAudit(auditEntry);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleResolveReview = (
    itemId: string,
    decision: 'confirmed' | 'rejected',
    overrideHolder?: string,
    overrideAmount?: number
  ) => {
    const item = state.reviewItems.find((r) => r.id === itemId);
    if (!item) return;

    let policyToPersist: Policy | null = null;
    let nextPolicies = [...state.policies];

    if (decision === 'confirmed') {
      const draft = pendingDraftsByReviewId[itemId];
      const ownerMemberId =
        state.members.find((m) => m.role === 'owner')?.id ||
        state.members[0]?.id ||
        'm_owner';
      const holderName = overrideHolder || item.holderDetected || user?.email || 'Owner';
      const amount = overrideAmount !== undefined ? overrideAmount : item.amount || 0;
      const pNum =
        item.policyNumber ||
        draft?.policyNumber ||
        (item.kind === 'marketing_warning'
          ? `TO-CONFIRM-${item.id.slice(-5).toUpperCase()}`
          : `REF-${item.id.slice(-5).toUpperCase()}`);

      // Deduplicate & merge if same proposedPolicyId or policy number exists (Spec M8!)
      const existingIdx = nextPolicies.findIndex(
        (p) =>
          (item.proposedPolicyId && p.id === item.proposedPolicyId) ||
          (pNum && p.policyNumber.toLowerCase() === pNum.toLowerCase())
      );

      if (existingIdx >= 0 && item.kind !== 'marketing_warning') {
        const existing = nextPolicies[existingIdx];
        const emailSet = new Set([
          ...existing.sourceMailboxAddresses,
          item.sourceEmail.mailboxAddress,
        ]);
        const alreadyHasEmail = existing.emails.some((e) => e.id === item.sourceEmail.id);
        const merged: Policy = {
          ...existing,
          premium: amount || existing.premium,
          holderName,
          isEstimate: overrideAmount !== undefined ? false : existing.isEstimate,
          sourceMailboxAddresses: Array.from(emailSet),
          mergedCount: Math.max(existing.mergedCount, emailSet.size),
          emails: alreadyHasEmail ? existing.emails : [item.sourceEmail, ...existing.emails],
        };
        nextPolicies[existingIdx] = merged;
        policyToPersist = merged;
      } else {
        const combinedText = `${item.title} ${item.sourceEmail.subject} ${item.sourceEmail.snippet}`.toLowerCase();
        const detectedVehicle = state.vehicles.find(
          (v) =>
            combinedText.includes(v.registration.toLowerCase()) ||
            combinedText.includes(v.name.toLowerCase().split(' ')[1] || '__none__')
        );
        const detectedType: Policy['type'] =
          draft?.type ||
          (/motor|car|bike|two[- ]?wheeler|vehicle|activa|third[- ]?party|own[- ]?damage/.test(combinedText)
            ? 'motor'
            : /term life|life insurance|\blic\b/.test(combinedText)
            ? 'life'
            : /accident|disability/.test(combinedText)
            ? 'accident'
            : /home|griha|building/.test(combinedText)
            ? 'home'
            : 'health');
        const detectedSubType: Policy['subType'] =
          draft?.subType ||
          (detectedType === 'motor'
            ? /third[- ]?party|\btp\b/.test(combinedText)
              ? 'third_party'
              : /own[- ]?damage|\bod\b/.test(combinedText)
              ? 'own_damage'
              : 'comprehensive'
            : undefined);
        const resolvedStatus: Policy['status'] =
          item.kind === 'marketing_warning'
            ? 'to_confirm'
            : item.sourceEmail.category === 'cancellation'
            ? 'cancelled'
            : item.kind === 'payment_link'
            ? 'looks_lapsed'
            : 'active';

        const newPolicy: Policy = draft
          ? {
              ...draft,
              holderName,
              premium: amount,
              status: resolvedStatus,
              coveredVehicleId: detectedVehicle?.id || draft.coveredVehicleId,
            }
          : {
              id: `p_conf_${Date.now()}`,
              insurer: item.insurer,
              plan:
                item.kind === 'marketing_warning'
                  ? `Unverified offer: ${item.sourceEmail.subject.slice(0, 42)}`
                  : item.sourceEmail.subject.slice(0, 56),
              policyNumber: pNum,
              type: detectedType,
              subType: detectedSubType,
              holderName,
              holderId:
                state.members.find((m) =>
                  holderName.toLowerCase().includes(m.name.split(' ')[0].toLowerCase())
                )?.id || ownerMemberId,
              status: resolvedStatus,
              premium: amount,
              coverAmount: detectedType === 'motor' && detectedSubType === 'third_party' ? 750000 : 0,
              startDate: item.sourceEmail.date,
              endDate: item.dueDate || addOneYearIso(item.sourceEmail.date),
              dueDate: item.dueDate || addOneYearIso(item.sourceEmail.date),
              isEstimate: item.kind === 'marketing_warning' ? true : Boolean(item.isEstimate),
              estimateReason:
                item.kind === 'marketing_warning'
                  ? 'Created from promotional email as "To confirm" only — verify policy document before treating as active.'
                  : item.estimateReason,
              emergencyPhone: '1800-000-000',
              coveredMemberIds: [ownerMemberId],
              coveredVehicleId: detectedVehicle?.id,
              sharedWithMemberIds: [],
              assignedToHelper: detectedVehicle?.ownerType === 'company',
              sourceMailboxAddresses: [item.sourceEmail.mailboxAddress],
              mergedCount: 1,
              features: [],
              evidence: [
                {
                  id: `ev_${Date.now()}`,
                  field:
                    item.kind === 'marketing_warning'
                      ? 'Marketing flag (to confirm)'
                      : 'Confirmed from email',
                  value: item.sourceEmail.subject,
                  sourceEmailId: item.sourceEmail.id,
                  sourceMailbox: item.sourceEmail.mailboxAddress,
                  sourceSubject: item.sourceEmail.subject,
                  sourceDate: item.sourceEmail.date,
                  confidence: item.confidence,
                  confirmedBy: holderName,
                },
              ],
              documents: [],
              emails: [item.sourceEmail],
              history: [],
              reminders: {
                daysBefore: detectedType === 'health' ? [60, 30, 7, 1] : [30, 7, 1],
                channels: ['phone', 'email'],
                stoppedAfterPayment: item.sourceEmail.category === 'payment_received',
                healthSwitchReminder60d: detectedType === 'health',
              },
            };
        nextPolicies = [newPolicy, ...nextPolicies];
        policyToPersist = newPolicy;
      }
    }

    const updatedReview: ReviewItem = {
      ...item,
      status: decision,
      holderDetected: overrideHolder || item.holderDetected,
      amount: overrideAmount !== undefined ? overrideAmount : item.amount,
    };
    const auditEntry = makeAudit(
      state,
      `Review item ${decision}`,
      item.title,
      'confirm',
      'Pending review',
      decision === 'confirmed' ? 'Confirmed into planner' : 'Rejected'
    );

    setState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        policies: nextPolicies,
        reviewItems: prev.reviewItems.map((r) => (r.id === itemId ? updatedReview : r)),
        auditLog: [auditEntry, ...prev.auditLog],
      };
    });

    if (item.status === 'pending') {
      setPendingReviewServerCount((prev) => Math.max(0, prev - 1));
    }
    if (user) {
      commitReviewResolutionBatch(user.uid, updatedReview, policyToPersist, auditEntry)
        .then(() => setDbError(null))
        .catch(reportSaveError);
    }

    showToast(
      decision === 'confirmed'
        ? `Confirmed: ${item.insurer}.`
        : `Rejected: ${item.insurer}.`
    );
  };

  const handleBulkConfirmHigh = () => {
    const candidates = state.reviewItems.filter(
      (r) =>
        r.status === 'pending' &&
        r.confidence === 'high' &&
        (r.kind === 'new_extraction' || r.kind === 'forwarded_parent')
    );
    if (candidates.length === 0) return;

    const ownerMemberId =
      state.members.find((m) => m.role === 'owner')?.id ||
      state.members[0]?.id ||
      'm_owner';
    let nextPolicies = [...state.policies];
    const policiesToPersist: Policy[] = [];
    const updatedReviews: ReviewItem[] = [];
    const updatedReviewMap = new Map<string, ReviewItem>();

    candidates.forEach((item, idx) => {
      const draft = pendingDraftsByReviewId[item.id];
      const holderName = item.holderDetected || user?.email || 'Owner';
      const amount = item.amount || 0;
      const pNum = item.policyNumber || draft?.policyNumber || `REF-${item.id.slice(-5).toUpperCase()}`;

      const existingIdx = nextPolicies.findIndex(
        (p) =>
          (item.proposedPolicyId && p.id === item.proposedPolicyId) ||
          (pNum && p.policyNumber.toLowerCase() === pNum.toLowerCase())
      );

      if (existingIdx >= 0) {
        const existing = nextPolicies[existingIdx];
        const emailSet = new Set([
          ...existing.sourceMailboxAddresses,
          item.sourceEmail.mailboxAddress,
        ]);
        const alreadyHasEmail = existing.emails.some((e) => e.id === item.sourceEmail.id);
        const merged: Policy = {
          ...existing,
          premium: amount || existing.premium,
          holderName,
          sourceMailboxAddresses: Array.from(emailSet),
          mergedCount: Math.max(existing.mergedCount, emailSet.size),
          emails: alreadyHasEmail ? existing.emails : [item.sourceEmail, ...existing.emails],
        };
        nextPolicies[existingIdx] = merged;
        const pIdx = policiesToPersist.findIndex((p) => p.id === merged.id);
        if (pIdx >= 0) policiesToPersist[pIdx] = merged;
        else policiesToPersist.push(merged);
      } else {
        const combinedText = `${item.title} ${item.sourceEmail.subject} ${item.sourceEmail.snippet}`.toLowerCase();
        const detectedVehicle = state.vehicles.find(
          (v) =>
            combinedText.includes(v.registration.toLowerCase()) ||
            combinedText.includes(v.name.toLowerCase().split(' ')[1] || '__none__')
        );
        const detectedType: Policy['type'] =
          draft?.type ||
          (/motor|car|bike|two[- ]?wheeler|vehicle|activa|third[- ]?party|own[- ]?damage/.test(combinedText)
            ? 'motor'
            : /term life|life insurance|\blic\b/.test(combinedText)
            ? 'life'
            : /accident|disability/.test(combinedText)
            ? 'accident'
            : /home|griha|building/.test(combinedText)
            ? 'home'
            : 'health');
        const detectedSubType: Policy['subType'] =
          draft?.subType ||
          (detectedType === 'motor'
            ? /third[- ]?party|\btp\b/.test(combinedText)
              ? 'third_party'
              : /own[- ]?damage|\bod\b/.test(combinedText)
              ? 'own_damage'
              : 'comprehensive'
            : undefined);
        const newPolicy: Policy = draft
          ? {
              ...draft,
              holderName,
              premium: amount,
              status: 'active',
              coveredVehicleId: detectedVehicle?.id || draft.coveredVehicleId,
            }
          : {
              id: `p_conf_${Date.now()}_${idx}`,
              insurer: item.insurer,
              plan: item.sourceEmail.subject.slice(0, 56),
              policyNumber: pNum,
              type: detectedType,
              subType: detectedSubType,
              holderName,
              holderId:
                state.members.find((m) =>
                  holderName.toLowerCase().includes(m.name.split(' ')[0].toLowerCase())
                )?.id || ownerMemberId,
              status: 'active',
              premium: amount,
              coverAmount: detectedType === 'motor' && detectedSubType === 'third_party' ? 750000 : 0,
              startDate: item.sourceEmail.date,
              endDate: item.dueDate || addOneYearIso(item.sourceEmail.date),
              dueDate: item.dueDate || addOneYearIso(item.sourceEmail.date),
              isEstimate: Boolean(item.isEstimate),
              estimateReason: item.estimateReason,
              emergencyPhone: '1800-000-000',
              coveredMemberIds: [ownerMemberId],
              coveredVehicleId: detectedVehicle?.id,
              sharedWithMemberIds: [],
              assignedToHelper: detectedVehicle?.ownerType === 'company',
              sourceMailboxAddresses: [item.sourceEmail.mailboxAddress],
              mergedCount: 1,
              features: [],
              evidence: [
                {
                  id: `ev_${Date.now()}_${idx}`,
                  field: 'Bulk confirmed from email',
                  value: item.sourceEmail.subject,
                  sourceEmailId: item.sourceEmail.id,
                  sourceMailbox: item.sourceEmail.mailboxAddress,
                  sourceSubject: item.sourceEmail.subject,
                  sourceDate: item.sourceEmail.date,
                  confidence: item.confidence,
                  confirmedBy: holderName,
                },
              ],
              documents: [],
              emails: [item.sourceEmail],
              history: [],
              reminders: {
                daysBefore: detectedType === 'health' ? [60, 30, 7, 1] : [30, 7, 1],
                channels: ['phone', 'email'],
                stoppedAfterPayment: item.sourceEmail.category === 'payment_received',
                healthSwitchReminder60d: detectedType === 'health',
              },
            };
        nextPolicies = [newPolicy, ...nextPolicies];
        policiesToPersist.push(newPolicy);
      }

      const resolved: ReviewItem = { ...item, status: 'confirmed' };
      updatedReviews.push(resolved);
      updatedReviewMap.set(resolved.id, resolved);
    });

    const auditEntry = makeAudit(
      state,
      `Bulk confirmed ${candidates.length} high-confidence review item${candidates.length === 1 ? '' : 's'}`,
      'Review queue',
      'confirm',
      'Pending review',
      candidates.map((c) => c.insurer).join(', ')
    );

    setState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        policies: nextPolicies,
        reviewItems: prev.reviewItems.map((r) => updatedReviewMap.get(r.id) || r),
        auditLog: [auditEntry, ...prev.auditLog],
      };
    });
    setPendingReviewServerCount((prev) => Math.max(0, prev - candidates.length));

    if (user) {
      commitBulkReviewResolutionBatch(user.uid, updatedReviews, policiesToPersist, auditEntry)
        .then(() => setDbError(null))
        .catch(reportSaveError);
    }

    showToast(`Confirmed ${candidates.length} high-confidence item${candidates.length === 1 ? '' : 's'}.`);
  };

  const handleMarkRenewed = (policyId: string) => {
    const target = state.policies.find((p) => p.id === policyId);
    if (!target) return;
    const todayIso = new Date().toISOString().slice(0, 10);
    const newDue = addOneYearIso(
      target.status === 'looks_lapsed' ? todayIso : target.dueDate
    );
    const updatedPolicy: Policy = {
      ...target,
      status: 'active',
      startDate: target.dueDate,
      endDate: newDue,
      dueDate: newDue,
      isEstimate: false,
      estimateReason: undefined,
      history: [
        {
          id: `ht_${Date.now()}`,
          startDate: target.startDate,
          endDate: target.endDate,
          premium: target.premium,
          coverAmount: target.coverAmount,
          isEstimate: target.isEstimate,
          status: 'renewed_history',
          confirmedAt: todayIso,
        },
        ...target.history,
      ],
      reminders: { ...target.reminders, stoppedAfterPayment: true },
    };
    const auditEntry = makeAudit(
      state,
      'Confirmed renewal & moved old term to history',
      `${target.insurer} ${target.policyNumber}`,
      'confirm',
      `Due ${target.dueDate}`,
      `Active until ${newDue}`
    );
    setState((prev) =>
      prev
        ? {
            ...prev,
            policies: prev.policies.map((p) => (p.id === policyId ? updatedPolicy : p)),
            auditLog: [auditEntry, ...prev.auditLog],
          }
        : prev
    );
    if (user) {
      commitPoliciesAndAuditBatch(user.uid, [updatedPolicy], auditEntry)
        .then(() => setDbError(null))
        .catch(reportSaveError);
    }
    showToast(`Confirmed renewal for ${target.insurer}. Reminders stopped.`);
  };

  const navItems: {
    id: ScreenId;
    label: string;
    Icon: React.FC<{ className?: string }>;
    count?: number;
    urgent?: boolean;
  }[] = [
    { id: 'home', label: t(NAV_LABELS.home, state.language), Icon: Home },
    { id: 'planner', label: t(NAV_LABELS.planner, state.language), Icon: CalendarClock },
    {
      id: 'review',
      label: t(NAV_LABELS.review, state.language),
      Icon: CheckSquare,
      count: state.role === 'owner' ? pendingReviewCount : undefined,
    },
    {
      id: 'missing_cover',
      label: t(NAV_LABELS.missing_cover, state.language),
      Icon: ShieldAlert,
      count: state.role === 'helper' ? undefined : legalGapCount,
      urgent: legalGapCount > 0 && state.role !== 'helper',
    },
    { id: 'compare', label: t(NAV_LABELS.compare, state.language), Icon: GitCompare },
    { id: 'family', label: t(NAV_LABELS.family, state.language), Icon: Users },
    { id: 'mailboxes', label: t(NAV_LABELS.mailboxes, state.language), Icon: Mail },
  ];

  const SidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 h-16 flex items-center border-b border-[#E4E7EC]">
        <button
          onClick={() => handleNavigate('home')}
          className="text-lg font-bold tracking-tight text-[#101828] font-display whitespace-nowrap cursor-pointer"
        >
          PolicyDesk
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
        {navItems.map(({ id, label, Icon, count, urgent }) => {
          const active = activeScreen === id && !selectedPolicy;
          return (
            <button
              key={id}
              onClick={() => handleNavigate(id)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#EEF4F8] text-[#1B4D6E]'
                  : 'text-[#475467] hover:bg-[#F2F4F7] hover:text-[#101828]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
              </span>
              {count !== undefined && count > 0 && (
                <span
                  className={`text-xs font-mono tabular-nums font-semibold shrink-0 ${
                    urgent ? 'text-[#B42318]' : 'text-[#667085]'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#E4E7EC] space-y-3 bg-[#F7F8FA]/70">
        <div className="text-xs text-[#475467] truncate" title={user?.email || ''}>
          {user?.email}
        </div>

        <label className="block text-xs text-[#667085]">
          Access view
          <select
            value={state.role}
            onChange={(e) => {
              const role = e.target.value as Role;
              setState({ ...state, role });
              persistWorkspacePrefs({ role });
              setSelectedPolicyId(null);
            }}
            className="mt-1 w-full px-2.5 py-1.5 text-xs font-medium text-[#101828] bg-white border border-[#D0D5DD] rounded-lg"
          >
            <option value="owner">{t(ROLE_LABELS.owner, state.language)}</option>
            <option value="family">{t(ROLE_LABELS.family, state.language)}</option>
            <option value="helper">{t(ROLE_LABELS.helper, state.language)}</option>
          </select>
        </label>

        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-[#D0D5DD] bg-white overflow-hidden">
            {(['en', 'hi'] as Language[]).map((lang) => (
              <button
                key={lang}
                onClick={() => {
                  setState({ ...state, language: lang });
                  persistWorkspacePrefs({ language: lang });
                }}
                className={`px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  state.language === lang
                    ? 'bg-[#1B4D6E] text-white'
                    : 'text-[#475467] hover:bg-[#F2F4F7]'
                }`}
              >
                {lang === 'en' ? 'EN' : 'हिं'}
              </button>
            ))}
          </div>
          <button
            onClick={() => {
              const largeText = !state.largeText;
              setState({ ...state, largeText });
              persistWorkspacePrefs({ largeText });
            }}
            className={`px-2.5 py-1 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
              state.largeText
                ? 'bg-[#EEF4F8] text-[#1B4D6E] border-[#1B4D6E]/40'
                : 'bg-white text-[#475467] border-[#D0D5DD]'
            }`}
          >
            {t(UI.largeText, state.language)}
          </button>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setOfflineSheetOpen(true)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#101828] hover:bg-[#F2F4F7] cursor-pointer"
          >
            <Phone className="w-3.5 h-3.5" />
            SOS
          </button>
          <button
            onClick={handleSignOut}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border border-[#D0D5DD] bg-white text-[#475467] hover:text-[#101828] hover:bg-[#F2F4F7] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#101828] flex">
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-[#E4E7EC] sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] bg-white h-full border-r border-[#E4E7EC] relative z-10">
            <button
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-4 p-1.5 text-[#475467]"
            >
              <X className="w-5 h-5" />
            </button>
            {SidebarContent}
          </div>
          <div className="flex-1 bg-[#101828]/40" onClick={() => setMobileNavOpen(false)} />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-[#E4E7EC] px-4 md:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 text-[#475467] hover:text-[#101828]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-[#475467] min-w-0 truncate">
              <span className="lg:hidden font-bold text-[#101828] font-display shrink-0">
                PolicyDesk
              </span>
              <span className="hidden lg:inline font-medium text-[#101828]">
                {selectedPolicy
                  ? `${t(NAV_LABELS.planner, state.language)} / ${selectedPolicy.insurer}`
                  : t(NAV_LABELS[activeScreen], state.language)}
              </span>
              <span className="hidden sm:inline text-xs text-[#667085]" aria-hidden="true">
                ·
              </span>
              <span className="hidden sm:inline text-xs text-[#667085] truncate">
                {user?.email}
              </span>
            </div>
          </div>

          <button
            onClick={() => setAddPolicyOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-[#1B4D6E] text-white hover:bg-[#153C57] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {t(UI.addPolicy, state.language)}
          </button>
        </header>

        <div className="px-4 md:px-8 py-2 bg-[#EEF4F8]/70 border-b border-[#E4E7EC] text-xs text-[#475467] flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 truncate">
            <Inbox className="w-3.5 h-3.5 text-[#1B4D6E] shrink-0" />
            <span className="truncate">
              Saved in your account database · Gmail (read-only) &amp; Google Calendar access tokens stay in memory only.
            </span>
          </span>
          <button
            onClick={async () => {
              const liveMb = state.mailboxes.find((m) => !isDemoMailbox(m.id));
              if (liveMb) {
                await runLiveGmailScan(liveMb.id);
              } else {
                const target = state.mailboxes[0];
                if (target) await runDemoMailboxSync(target.id);
              }
            }}
            disabled={isReconnectingGoogle || Boolean(scanProgress)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border border-[#1B4D6E]/30 bg-white text-[#1B4D6E] hover:bg-[#EEF4F8] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3 h-3 ${isReconnectingGoogle || Boolean(scanProgress) ? 'animate-spin' : ''}`}
            />
            {isReconnectingGoogle
              ? 'Connecting...'
              : scanProgress
              ? 'Syncing...'
              : token
              ? 'Sync Gmail now'
              : 'Sync Gmail'}
          </button>
        </div>

        {dbError && (
          <div
            role="alert"
            className="px-4 md:px-8 py-2 bg-[#FEF3F2] border-b border-[#FDA29B] text-xs text-[#B42318] flex items-center justify-between gap-3"
          >
            <span>{dbError}</span>
            <button
              onClick={() => setDbError(null)}
              className="underline font-medium shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 px-4 md:px-8 py-6 md:py-8 max-w-[1200px] w-full mx-auto">
          {selectedPolicy ? (
            <PolicyDetailView
              policy={selectedPolicy}
              language={state.language}
              role={state.role}
              lockScreenPrivacy={state.lockScreenPrivacy}
              members={state.members}
              vehicles={state.vehicles}
              onOpenOfflineSheet={() => setOfflineSheetOpen(true)}
              onBack={() => setSelectedPolicyId(null)}
              onConfirmEvidence={(policyId, evidenceId) => {
                const target = state.policies.find((p) => p.id === policyId);
                if (!target) return;
                const updatedPolicy: Policy = {
                  ...target,
                  evidence: target.evidence.map((ev) =>
                    ev.id === evidenceId
                      ? { ...ev, confirmedBy: user?.email || 'Owner' }
                      : ev
                  ),
                };
                setState((prev) =>
                  prev
                    ? {
                        ...prev,
                        policies: prev.policies.map((p) =>
                          p.id === policyId ? updatedPolicy : p
                        ),
                      }
                    : prev
                );
                persistPolicy(updatedPolicy);
                showToast('Extracted value confirmed.');
              }}
              onUpdatePolicyField={(policyId, field, value) => {
                const target = state.policies.find((p) => p.id === policyId);
                if (!target) return;
                const updatedPolicy: Policy =
                  field === 'premium'
                    ? { ...target, premium: Number(value) || target.premium }
                    : field === 'dueDate'
                    ? { ...target, dueDate: value, endDate: value, isEstimate: false }
                    : { ...target, holderName: value };
                const auditEntry = makeAudit(
                  state,
                  `Edited ${field}`,
                  policyId,
                  'edit',
                  undefined,
                  value
                );
                setState((prev) =>
                  prev
                    ? {
                        ...prev,
                        policies: prev.policies.map((p) =>
                          p.id === policyId ? updatedPolicy : p
                        ),
                        auditLog: [auditEntry, ...prev.auditLog],
                      }
                    : prev
                );
                if (user) {
                  commitPoliciesAndAuditBatch(user.uid, [updatedPolicy], auditEntry)
                    .then(() => setDbError(null))
                    .catch(reportSaveError);
                }
                showToast(`Updated ${field}.`);
              }}
              onMarkRenewed={handleMarkRenewed}
              onUnlockDocument={(policyId, docId, savePassword) => {
                const target = state.policies.find((p) => p.id === policyId);
                if (!target) return;
                const targetDoc = target.documents.find((d) => d.id === docId);
                const updatedPolicy: Policy = {
                  ...target,
                  documents: target.documents.map((d) =>
                    d.id === docId
                      ? { ...d, unlockedInSession: true, passwordSaved: savePassword }
                      : d
                  ),
                };
                const auditEntry = makeAudit(
                  state,
                  savePassword ? 'Unlocked PDF (password saved)' : 'Unlocked PDF (used once)',
                  `${target.insurer} ${targetDoc?.name || docId}`,
                  'view'
                );
                setState((prev) =>
                  prev
                    ? {
                        ...prev,
                        policies: prev.policies.map((p) =>
                          p.id === policyId ? updatedPolicy : p
                        ),
                        auditLog: [auditEntry, ...prev.auditLog],
                      }
                    : prev
                );
                if (user) {
                  commitPoliciesAndAuditBatch(user.uid, [updatedPolicy], auditEntry)
                    .then(() => setDbError(null))
                    .catch(reportSaveError);
                }
              }}
              onToggleReminderDay={(policyId, day) => {
                const target = state.policies.find((p) => p.id === policyId);
                if (!target) return;
                const exists = target.reminders.daysBefore.includes(day);
                const next = exists
                  ? target.reminders.daysBefore.filter((d) => d !== day)
                  : [...target.reminders.daysBefore, day].sort((a, b) => b - a);
                const updatedPolicy: Policy = {
                  ...target,
                  reminders: { ...target.reminders, daysBefore: next },
                };
                setState((prev) =>
                  prev
                    ? {
                        ...prev,
                        policies: prev.policies.map((p) =>
                          p.id === policyId ? updatedPolicy : p
                        ),
                      }
                    : prev
                );
                persistPolicy(updatedPolicy);
              }}
              onToggleReminderChannel={(policyId, channel) => {
                const target = state.policies.find((p) => p.id === policyId);
                if (!target) return;
                const exists = target.reminders.channels.includes(channel);
                const next = exists
                  ? target.reminders.channels.filter((c) => c !== channel)
                  : [...target.reminders.channels, channel];
                const updatedPolicy: Policy = {
                  ...target,
                  reminders: { ...target.reminders, channels: next },
                };
                setState((prev) =>
                  prev
                    ? {
                        ...prev,
                        policies: prev.policies.map((p) =>
                          p.id === policyId ? updatedPolicy : p
                        ),
                      }
                    : prev
                );
                persistPolicy(updatedPolicy);
              }}
              onRequestCalendarSync={(policy) =>
                setCalendarConfirm({ mode: 'sync', policies: [policy] })
              }
              onRequestCalendarDelete={(policy) =>
                setCalendarConfirm({ mode: 'delete', policies: [policy] })
              }
            />
          ) : activeScreen === 'home' ? (
            <HomeView
              state={state}
              visiblePolicies={visiblePolicies}
              rules={rules}
              pendingScanAddress={pendingScanAddress}
              scanProgress={scanProgress}
              gmailError={gmailError}
              onStartVerifiedScan={() => {
                const target = state.mailboxes.find(
                  (m) => m.address.toLowerCase() === (pendingScanAddress || '').toLowerCase()
                );
                if (target) runLiveGmailScan(target.id);
              }}
              onNavigate={handleNavigate}
              onSelectPolicy={handleSelectPolicy}
              onOpenAddPolicy={() => setAddPolicyOpen(true)}
              onReconnectMailbox={handleReconnectMailbox}
              onLoadDemoData={handleResetDemoData}
              isSeedingDemo={isSeedingDemo}
            />
          ) : activeScreen === 'planner' ? (
            <PlannerView
              state={state}
              visiblePolicies={visiblePolicies}
              onSelectPolicy={handleSelectPolicy}
              onToggleEstimates={(inc) => {
                setState({ ...state, includeEstimatesInTotal: inc });
                persistWorkspacePrefs({ includeEstimatesInTotal: inc });
              }}
              onMarkRenewed={handleMarkRenewed}
              onOpenAddPolicy={() => setAddPolicyOpen(true)}
              onLogExport={(kind) => {
                const auditEntry = makeAudit(state, 'Exported planner', kind, 'export');
                setState((prev) =>
                  prev
                    ? {
                        ...prev,
                        auditLog: [auditEntry, ...prev.auditLog],
                      }
                    : prev
                );
                persistAudit(auditEntry);
                showToast(`Downloaded ${kind}.`);
              }}
              onRequestCalendarSync={(policies) => {
                if (policies.length > 0) {
                  setCalendarConfirm({ mode: 'sync', policies });
                }
              }}
              hasMorePolicies={hasMorePolicies}
              loadingMorePolicies={loadingMorePolicies}
              onLoadMorePolicies={handleLoadMorePolicies}
            />
          ) : activeScreen === 'review' ? (
            <ReviewView
              state={state}
              onResolveReview={handleResolveReview}
              onBulkConfirmHigh={handleBulkConfirmHigh}
            />
          ) : activeScreen === 'missing_cover' ? (
            <MissingCoverView
              state={state}
              rules={rules}
              onUpdateTargets={(targets: CoverageTargets) => {
                setState({ ...state, targets });
                persistWorkspacePrefs({ targets });
              }}
              onResolveRule={(ruleId, kind, note) => {
                const ruleResolutions = {
                  ...state.ruleResolutions,
                  [ruleId]: {
                    ruleId,
                    kind,
                    note,
                    date: new Date().toISOString().slice(0, 10),
                    policyVersionHash: 'v2.4',
                  },
                };
                setState({ ...state, ruleResolutions });
                persistWorkspacePrefs({ ruleResolutions });
                showToast('Rule status updated.');
              }}
              onReopenRule={(ruleId) => {
                const ruleResolutions = { ...state.ruleResolutions };
                delete ruleResolutions[ruleId];
                setState({ ...state, ruleResolutions });
                persistWorkspacePrefs({ ruleResolutions });
              }}
            />
          ) : activeScreen === 'compare' ? (
            <CompareView
              state={state}
              visiblePolicies={visiblePolicies}
              onAddQuote={(quote: Quote) => {
                setState((prev) =>
                  prev ? { ...prev, quotes: [...prev.quotes, quote] } : prev
                );
                persistQuote(quote);
                showToast(`Added ${quote.insurer} quote.`);
              }}
              onDeleteQuote={(quoteId) => {
                setState((prev) =>
                  prev ? { ...prev, quotes: prev.quotes.filter((q) => q.id !== quoteId) } : prev
                );
                removeQuote(quoteId);
              }}
            />
          ) : activeScreen === 'family' ? (
            <FamilyView
              state={state}
              visiblePolicies={visiblePolicies}
              onToggleShareFamily={(policyId) => {
                const target = state.policies.find((p) => p.id === policyId);
                if (!target) return;
                const has = target.sharedWithMemberIds.length > 0;
                const updatedPolicy: Policy = {
                  ...target,
                  sharedWithMemberIds: has ? [] : ['family_shared'],
                };
                const auditEntry = makeAudit(
                  state,
                  has ? 'Stopped family sharing' : 'Shared policy with family',
                  `${target.insurer} — ${target.plan}`,
                  'share'
                );
                setState((prev) =>
                  prev
                    ? {
                        ...prev,
                        policies: prev.policies.map((p) =>
                          p.id === policyId ? updatedPolicy : p
                        ),
                        auditLog: [auditEntry, ...prev.auditLog],
                      }
                    : prev
                );
                if (user) {
                  commitPoliciesAndAuditBatch(user.uid, [updatedPolicy], auditEntry)
                    .then(() => setDbError(null))
                    .catch(reportSaveError);
                }
              }}
              onToggleAssignHelper={(policyId) => {
                const target = state.policies.find((p) => p.id === policyId && p.type === 'motor');
                if (!target) return;
                const nextAssigned = !target.assignedToHelper;
                const updatedPolicy: Policy = {
                  ...target,
                  assignedToHelper: nextAssigned,
                };
                const auditEntry = makeAudit(
                  state,
                  nextAssigned ? 'Assigned vehicle policy to helper' : 'Removed helper access',
                  `${target.insurer} — ${target.plan}`,
                  'share'
                );
                setState((prev) =>
                  prev
                    ? {
                        ...prev,
                        policies: prev.policies.map((p) =>
                          p.id === policyId ? updatedPolicy : p
                        ),
                        auditLog: [auditEntry, ...prev.auditLog],
                      }
                    : prev
                );
                if (user) {
                  commitPoliciesAndAuditBatch(user.uid, [updatedPolicy], auditEntry)
                    .then(() => setDbError(null))
                    .catch(reportSaveError);
                }
              }}
              onToggleVehicleSold={(vehicleId) => {
                const target = state.vehicles.find((v) => v.id === vehicleId);
                if (!target) return;
                const updatedVehicle: Vehicle = {
                  ...target,
                  sold: !target.sold,
                  usedOnPublicRoads: target.sold,
                };
                setState((prev) =>
                  prev
                    ? {
                        ...prev,
                        vehicles: prev.vehicles.map((v) =>
                          v.id === vehicleId ? updatedVehicle : v
                        ),
                      }
                    : prev
                );
                persistVehicle(updatedVehicle);
              }}
              onAddMember={(member: Member) => {
                setState((prev) =>
                  prev ? { ...prev, members: [...prev.members, member] } : prev
                );
                persistMember(member);
              }}
              onAddVehicle={(vehicle: Vehicle) => {
                setState((prev) =>
                  prev ? { ...prev, vehicles: [...prev.vehicles, vehicle] } : prev
                );
                persistVehicle(vehicle);
              }}
            />
          ) : (
            <MailboxesView
              state={state}
              onStartScan={(id) => runLiveGmailScan(id)}
              onReconnectMailbox={handleReconnectMailbox}
              onDisconnectMailbox={handleDisconnectMailbox}
              onConnectGoogleMailbox={handleConnectAnotherMailbox}
              onTogglePrivacyMode={(enabled) => {
                setState({ ...state, lockScreenPrivacy: enabled });
                persistWorkspacePrefs({ lockScreenPrivacy: enabled });
              }}
              onExportAllData={() => {
                exportJsonBackup(state);
                showToast('Downloaded JSON account export.');
              }}
              onOpenOfflineSheet={() => setOfflineSheetOpen(true)}
              onSignOut={handleSignOut}
              onEraseAccount={handleEraseAccount}
              onResetDemoData={handleResetDemoData}
              isSeedingDemo={isSeedingDemo}
              scanProgress={scanProgress}
              loadingAuditLogs={loadingAuditLogs}
              hasMoreAuditLogs={hasMoreAuditLogs}
              onLoadMoreAuditLogs={handleLoadMoreAuditLogs}
            />
          )}
        </main>
      </div>

      <AddPolicyModal
        open={addPolicyOpen}
        members={state.members}
        onClose={() => setAddPolicyOpen(false)}
        onAdd={(policy) => {
          const auditEntry = makeAudit(
            state,
            'Added policy manually / upload',
            `${policy.insurer} ${policy.policyNumber}`,
            'edit'
          );
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  policies: [policy, ...prev.policies],
                  auditLog: [auditEntry, ...prev.auditLog],
                }
              : prev
          );
          if (user) {
            commitPoliciesAndAuditBatch(user.uid, [policy], auditEntry)
              .then(() => setDbError(null))
              .catch(reportSaveError);
          }
          showToast(`Added ${policy.insurer} policy.`);
        }}
      />

      <OfflineSheetModal
        open={offlineSheetOpen}
        policies={visiblePolicies}
        lockScreenPrivacy={state.lockScreenPrivacy}
        onClose={() => setOfflineSheetOpen(false)}
      />

      <CalendarConfirmModal
        request={calendarConfirm}
        busy={calendarBusy}
        onCancel={() => {
          if (!calendarBusy) setCalendarConfirm(null);
        }}
        onConfirm={handleExecuteCalendarConfirm}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-[#101828] text-white text-sm px-4 py-3 rounded-lg shadow-lg max-w-sm"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
