import {
  collection,
  deleteDoc,
  doc,
  documentId,
  DocumentSnapshot,
  getCountFromServer,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { app, auth } from './googleAuth';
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
  RuleResolution,
  Vehicle,
} from '../types';

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export const PAGE_SIZES = {
  policies: 25,
  reviewItems: 25,
  quotes: 25,
  auditLogs: 25,
  mailboxes: 20,
  members: 50,
  vehicles: 50,
} as const;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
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

export interface PageResult<T> {
  items: T[];
  lastDoc: DocumentSnapshot | null;
  hasMore: boolean;
}

export interface WorkspaceLoadResult {
  state: AppState;
  demoSeeded: boolean;
  pendingReviewServerCount: number;
  cursors: {
    policies: DocumentSnapshot | null;
    reviewItems: DocumentSnapshot | null;
  };
  hasMore: {
    policies: boolean;
    reviewItems: boolean;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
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

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (client offline).');
      return false;
    }
    // Permission denied on /test/connection is expected and confirms Firestore is reachable!
    return true;
  }
}

// Strip undefined properties recursively (Firestore rejects undefined values).
// Only recurse into plain objects so Firestore FieldValue sentinels (e.g. serverTimestamp()),
// Dates, and Timestamps are preserved intact.
function cleanForFirestore<T>(obj: T): T {
  if (Array.isArray(obj)) {
    return obj.map((item) => cleanForFirestore(item)) as unknown as T;
  }
  if (obj && typeof obj === 'object') {
    const proto = Object.getPrototypeOf(obj);
    if (proto === Object.prototype || proto === null) {
      const out: Record<string, any> = {};
      for (const [k, v] of Object.entries(obj as Record<string, any>)) {
        if (v !== undefined) {
          out[k] = cleanForFirestore(v);
        }
      }
      return out as T;
    }
  }
  return obj;
}

function safeDocId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_.\-@]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

function clampStr(val: string | undefined, max: number): string {
  return (val || '').slice(0, max);
}

function stripMeta<T>(docSnap: DocumentSnapshot): T {
  const data = { ...(docSnap.data() || {}) } as any;
  delete data.ownerId;
  delete data.updatedAt;
  delete data.createdAt;
  return data as T;
}

function isMissingIndexError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('requires an index') || msg.includes('failed-precondition');
}

// Safe payload builders strictly synced with firestore.rules hasOnly whitelists
function buildMailboxPayload(uid: string, mailbox: Mailbox): { id: string; payload: Record<string, any> } {
  const id = safeDocId(mailbox.id);
  const payload: Record<string, any> = {
    ...cleanForFirestore({
      ownerId: uid,
      id,
      address: clampStr(mailbox.address, 254),
      label: clampStr(mailbox.label, 120),
      status: mailbox.status,
      lastScan: clampStr(mailbox.lastScan, 80),
      stoppedSince: mailbox.stoppedSince ? clampStr(mailbox.stoppedSince, 120) : undefined,
      periodStart: clampStr(mailbox.periodStart, 40),
      periodEnd: clampStr(mailbox.periodEnd, 40),
      emailsScanned: Math.max(0, Math.min(1000000, mailbox.emailsScanned || 0)),
      insuranceEmailsFound: Math.max(0, Math.min(100000, mailbox.insuranceEmailsFound || 0)),
      categoryCounts: mailbox.categoryCounts || {},
      scopes: (mailbox.scopes || []).slice(0, 10),
    }),
    updatedAt: serverTimestamp(),
  };
  delete payload.accessToken;
  delete payload.refreshToken;
  return { id, payload };
}

function buildPolicyPayload(uid: string, policy: Policy): { id: string; payload: Record<string, any> } {
  const id = safeDocId(policy.id);
  const payload: Record<string, any> = {
    ...cleanForFirestore({
      ownerId: uid,
      id,
      insurer: clampStr(policy.insurer, 160),
      plan: clampStr(policy.plan, 200),
      policyNumber: clampStr(policy.policyNumber, 120),
      type: policy.type,
      subType: policy.subType,
      holderName: clampStr(policy.holderName, 160),
      holderId: policy.holderId ? clampStr(policy.holderId, 128) : undefined,
      forwardedBy: policy.forwardedBy ? clampStr(policy.forwardedBy, 254) : undefined,
      status: policy.status,
      premium: Math.max(0, Math.min(100000000, Number(policy.premium) || 0)),
      coverAmount: Math.max(0, Math.min(10000000000, Number(policy.coverAmount) || 0)),
      startDate: policy.startDate ? clampStr(policy.startDate, 32) : undefined,
      endDate: policy.endDate ? clampStr(policy.endDate, 32) : undefined,
      dueDate: clampStr(policy.dueDate, 32),
      isEstimate: Boolean(policy.isEstimate),
      estimateReason: policy.estimateReason ? clampStr(policy.estimateReason, 500) : undefined,
      gracePeriodDays: policy.gracePeriodDays !== undefined ? Math.max(0, Math.min(365, policy.gracePeriodDays)) : undefined,
      ncbPercent: policy.ncbPercent !== undefined ? Math.max(0, Math.min(100, policy.ncbPercent)) : undefined,
      ncbDeadlineDate: policy.ncbDeadlineDate ? clampStr(policy.ncbDeadlineDate, 32) : undefined,
      waitingPeriodCompletedYears:
        policy.waitingPeriodCompletedYears !== undefined
          ? Math.max(0, Math.min(100, policy.waitingPeriodCompletedYears))
          : undefined,
      nominee: policy.nominee ? clampStr(policy.nominee, 200) : undefined,
      emergencyPhone: clampStr(policy.emergencyPhone, 60),
      coveredMemberIds: (policy.coveredMemberIds || []).slice(0, 50),
      coveredVehicleId: policy.coveredVehicleId ? clampStr(policy.coveredVehicleId, 128) : undefined,
      sharedWithMemberIds: (policy.sharedWithMemberIds || []).slice(0, 50),
      assignedToHelper: Boolean(policy.assignedToHelper),
      sourceMailboxAddresses: (policy.sourceMailboxAddresses || []).slice(0, 20),
      mergedCount: Math.max(0, Math.min(20, policy.mergedCount || 1)),
      coverSections: policy.coverSections ? policy.coverSections.slice(0, 20) : undefined,
      features: (policy.features || []).slice(0, 50),
      evidence: (policy.evidence || []).slice(0, 50),
      documents: (policy.documents || []).slice(0, 50).map((d) => ({
        ...d,
        // Never persist unlocked state or saved passwords
        unlockedInSession: false,
      })),
      emails: (policy.emails || []).slice(0, 50),
      history: (policy.history || []).slice(0, 50),
      reminders: policy.reminders || {
        daysBefore: [30, 7, 1],
        channels: ['email'],
        stoppedAfterPayment: false,
        healthSwitchReminder60d: false,
      },
      calendarEventId: policy.calendarEventId ? clampStr(policy.calendarEventId, 200) : undefined,
      calendarEventLink: policy.calendarEventLink ? clampStr(policy.calendarEventLink, 500) : undefined,
    }),
    updatedAt: serverTimestamp(),
  };
  return { id, payload };
}

function buildReviewPayload(uid: string, item: ReviewItem): { id: string; payload: Record<string, any> } {
  const id = safeDocId(item.id);
  const payload: Record<string, any> = {
    ...cleanForFirestore({
      ownerId: uid,
      id,
      kind: item.kind,
      title: clampStr(item.title, 240),
      proposedPolicyId: item.proposedPolicyId ? clampStr(item.proposedPolicyId, 128) : undefined,
      proposedAction: clampStr(item.proposedAction, 300),
      insurer: clampStr(item.insurer, 160),
      policyNumber: item.policyNumber ? clampStr(item.policyNumber, 120) : undefined,
      holderDetected: clampStr(item.holderDetected, 160),
      amount: item.amount !== undefined ? Math.max(0, Math.min(100000000, Number(item.amount) || 0)) : undefined,
      dueDate: item.dueDate ? clampStr(item.dueDate, 32) : undefined,
      isEstimate: item.isEstimate,
      estimateReason: item.estimateReason ? clampStr(item.estimateReason, 500) : undefined,
      confidence: item.confidence,
      sourceEmail: item.sourceEmail,
      whyFlagged: clampStr(item.whyFlagged, 1000),
      honestRuleNote: clampStr(item.honestRuleNote, 1000),
      status: item.status,
    }),
    updatedAt: serverTimestamp(),
  };
  return { id, payload };
}

function buildMemberPayload(uid: string, member: Member): { id: string; payload: Record<string, any> } {
  const id = safeDocId(member.id);
  const payload: Record<string, any> = {
    ...cleanForFirestore({
      ownerId: uid,
      id,
      name: clampStr(member.name, 120),
      relationship: clampStr(member.relationship, 80),
      dob: clampStr(member.dob, 32),
      role: member.role,
      email: clampStr(member.email, 254),
      earningAdult: Boolean(member.earningAdult),
      homeOwner: Boolean(member.homeOwner),
      notes: member.notes ? clampStr(member.notes, 500) : undefined,
    }),
    updatedAt: serverTimestamp(),
  };
  return { id, payload };
}

function buildVehiclePayload(uid: string, vehicle: Vehicle): { id: string; payload: Record<string, any> } {
  const id = safeDocId(vehicle.id);
  const payload: Record<string, any> = {
    ...cleanForFirestore({
      ownerId: uid,
      id,
      name: clampStr(vehicle.name, 120),
      registration: clampStr(vehicle.registration, 40),
      type: vehicle.type,
      ownerType: vehicle.ownerType,
      ownerLabel: clampStr(vehicle.ownerLabel, 160),
      purchaseYear: Math.max(1900, Math.min(2100, vehicle.purchaseYear || new Date().getFullYear())),
      usedOnPublicRoads: Boolean(vehicle.usedOnPublicRoads),
      sold: Boolean(vehicle.sold),
      financed: Boolean(vehicle.financed),
    }),
    updatedAt: serverTimestamp(),
  };
  return { id, payload };
}

function buildQuotePayload(uid: string, quote: Quote): { id: string; payload: Record<string, any> } {
  const id = safeDocId(quote.id);
  const payload: Record<string, any> = {
    ...cleanForFirestore({
      ownerId: uid,
      id,
      policyId: clampStr(quote.policyId, 128),
      insurer: clampStr(quote.insurer, 160),
      plan: clampStr(quote.plan, 200),
      sourceKind: quote.sourceKind,
      addedVia: quote.addedVia,
      sourceDate: clampStr(quote.sourceDate, 32),
      sourceLabel: clampStr(quote.sourceLabel, 200),
      validUntil: quote.validUntil ? clampStr(quote.validUntil, 32) : undefined,
      premium: Math.max(0, Math.min(100000000, Number(quote.premium) || 0)),
      coverAmount: Math.max(0, Math.min(10000000000, Number(quote.coverAmount) || 0)),
      roomRentLimit: clampStr(quote.roomRentLimit, 160),
      copay: clampStr(quote.copay, 160),
      waitingPeriod: clampStr(quote.waitingPeriod, 160),
      addOns: (quote.addOns || []).slice(0, 30),
      ageBasis: clampStr(quote.ageBasis, 120),
      cityBasis: clampStr(quote.cityBasis, 120),
      notes: quote.notes ? clampStr(quote.notes, 500) : undefined,
    }),
    updatedAt: serverTimestamp(),
  };
  return { id, payload };
}

function buildAuditPayload(uid: string, entry: AuditEntry): { id: string; payload: Record<string, any> } {
  const id = safeDocId(entry.id);
  const payload: Record<string, any> = {
    ...cleanForFirestore({
      ownerId: uid,
      id,
      timestamp: clampStr(entry.timestamp, 80),
      who: clampStr(entry.who, 120),
      role: entry.role,
      action: clampStr(entry.action, 240),
      target: clampStr(entry.target, 240),
      oldValue: entry.oldValue ? clampStr(entry.oldValue, 500) : undefined,
      newValue: entry.newValue ? clampStr(entry.newValue, 500) : undefined,
      category: entry.category,
    }),
    createdAt: serverTimestamp(),
  };
  return { id, payload };
}

// Execute batched Firestore operations in safe 450-operation chunks (below the 500-op hard limit)
type BatchOp =
  | { type: 'set'; ref: ReturnType<typeof doc>; data: Record<string, any> }
  | { type: 'update'; ref: ReturnType<typeof doc>; data: Record<string, any> }
  | { type: 'delete'; ref: ReturnType<typeof doc> };

async function commitOpsInChunks(ops: BatchOp[]): Promise<void> {
  const CHUNK_SIZE = 450;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const op of chunk) {
      if (op.type === 'set') batch.set(op.ref, op.data);
      else if (op.type === 'update') batch.update(op.ref, op.data);
      else batch.delete(op.ref);
    }
    await batch.commit();
  }
}

// Generic paginated query helper with deterministic documentId() tie-breaker and
// safe fallback if a composite index from firestore.indexes.json has not been deployed yet.
async function fetchOrderedPage<T>(
  uid: string,
  subName: string,
  orderField: string,
  direction: 'asc' | 'desc',
  pageSize: number,
  cursor: DocumentSnapshot | null,
  fallbackSort?: (a: T, b: T) => number
): Promise<PageResult<T>> {
  const subPath = `users/${uid}/${subName}`;
  const colRef = collection(db, 'users', uid, subName);
  try {
    const constraints: any[] = [
      where('ownerId', '==', uid),
      orderBy(orderField, direction),
      orderBy(documentId(), direction),
    ];
    if (cursor) constraints.push(startAfter(cursor));
    constraints.push(limit(pageSize + 1));

    const snap = await getDocs(query(colRef, ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    return {
      items: docs.map((d) => stripMeta<T>(d)),
      lastDoc: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore,
    };
  } catch (err) {
    if (isMissingIndexError(err) && !cursor) {
      // Fallback until composite indexes in firestore.indexes.json are deployed in Console
      try {
        const snap = await getDocs(
          query(colRef, where('ownerId', '==', uid), limit(pageSize))
        );
        const items = snap.docs.map((d) => stripMeta<T>(d));
        if (fallbackSort) items.sort(fallbackSort);
        return { items, lastDoc: null, hasMore: false };
      } catch (innerErr) {
        handleFirestoreError(innerErr, OperationType.LIST, subPath);
      }
    }
    handleFirestoreError(err, OperationType.LIST, subPath);
  }
}

export async function loadMorePolicies(
  uid: string,
  cursor: DocumentSnapshot | null,
  pageSize = PAGE_SIZES.policies
): Promise<PageResult<Policy>> {
  return fetchOrderedPage<Policy>(
    uid,
    'policies',
    'dueDate',
    'asc',
    pageSize,
    cursor,
    (a, b) => (a.dueDate || '').localeCompare(b.dueDate || '')
  );
}

export async function loadMoreReviewItems(
  uid: string,
  cursor: DocumentSnapshot | null,
  pageSize = PAGE_SIZES.reviewItems
): Promise<PageResult<ReviewItem>> {
  return fetchOrderedPage<ReviewItem>(
    uid,
    'reviewItems',
    'updatedAt',
    'desc',
    pageSize,
    cursor
  );
}

// Lazy-loaded only when the user opens Mailboxes & privacy (saves reads on startup!)
export async function loadAuditLogsPage(
  uid: string,
  cursor: DocumentSnapshot | null = null,
  pageSize = PAGE_SIZES.auditLogs
): Promise<PageResult<AuditEntry>> {
  return fetchOrderedPage<AuditEntry>(
    uid,
    'auditLogs',
    'createdAt',
    'desc',
    pageSize,
    cursor,
    (a, b) => (b.timestamp || '').localeCompare(a.timestamp || '')
  );
}

export async function getPendingReviewCount(uid: string): Promise<number> {
  try {
    const q = query(
      collection(db, 'users', uid, 'reviewItems'),
      where('ownerId', '==', uid),
      where('status', '==', 'pending')
    );
    const snap = await getCountFromServer(q);
    return snap.data().count;
  } catch {
    return 0;
  }
}

export async function loadWorkspaceFromFirestore(user: User): Promise<WorkspaceLoadResult> {
  const uid = user.uid;
  const email = user.email || 'connected@gmail.com';
  const userPath = `users/${uid}`;

  try {
    const wsRef = doc(db, 'users', uid);
    const wsSnap = await getDoc(wsRef);

    let demoSeeded = false;
    let base: AppState = {
      role: 'owner',
      language: 'en',
      largeText: false,
      lockScreenPrivacy: false,
      includeEstimatesInTotal: false,
      simulateEmptyState: false,
      targets: {
        healthCoverTarget: 1500000,
        lifeCoverTarget: 15000000,
      },
      ruleResolutions: {},
      members: [],
      vehicles: [],
      mailboxes: [],
      policies: [],
      reviewItems: [],
      quotes: [],
      auditLog: [], // Lazy-loaded when user opens Mailboxes & privacy
    };

    if (wsSnap.exists()) {
      const d = wsSnap.data();
      demoSeeded = Boolean(d.demoSeeded);
      base = {
        ...base,
        role: d.role || 'owner',
        language: d.language === 'hi' ? 'hi' : 'en',
        largeText: Boolean(d.largeText),
        lockScreenPrivacy: Boolean(d.lockScreenPrivacy),
        includeEstimatesInTotal: Boolean(d.includeEstimatesInTotal),
        targets: {
          healthCoverTarget: typeof d.healthCoverTarget === 'number' ? d.healthCoverTarget : 1500000,
          lifeCoverTarget: typeof d.lifeCoverTarget === 'number' ? d.lifeCoverTarget : 15000000,
        },
        ruleResolutions:
          d.ruleResolutions && typeof d.ruleResolutions === 'object' ? d.ruleResolutions : {},
      };
    } else {
      await setDoc(wsRef, {
        ownerId: uid,
        email: clampStr(email, 254),
        displayName: clampStr(user.displayName || email.split('@')[0], 120),
        role: 'owner',
        language: 'en',
        largeText: false,
        lockScreenPrivacy: false,
        includeEstimatesInTotal: false,
        healthCoverTarget: 1500000,
        lifeCoverTarget: 15000000,
        ruleResolutions: {},
        demoSeeded: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const loadBounded = async <T,>(subName: string, maxDocs: number): Promise<T[]> => {
      const subPath = `users/${uid}/${subName}`;
      try {
        const snap = await getDocs(
          query(collection(db, 'users', uid, subName), where('ownerId', '==', uid), limit(maxDocs))
        );
        return snap.docs.map((d) => stripMeta<T>(d));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, subPath);
      }
    };

    const [mailboxes, policyPage, reviewPage, members, vehicles, quotes, pendingCount] =
      await Promise.all([
        loadBounded<Mailbox>('mailboxes', PAGE_SIZES.mailboxes),
        loadMorePolicies(uid, null, PAGE_SIZES.policies),
        loadMoreReviewItems(uid, null, PAGE_SIZES.reviewItems),
        loadBounded<Member>('members', PAGE_SIZES.members),
        loadBounded<Vehicle>('vehicles', PAGE_SIZES.vehicles),
        loadBounded<Quote>('quotes', PAGE_SIZES.quotes),
        getPendingReviewCount(uid),
      ]);

    return {
      state: {
        ...base,
        mailboxes,
        policies: policyPage.items,
        reviewItems: reviewPage.items,
        members,
        vehicles,
        quotes,
        auditLog: [],
      },
      demoSeeded,
      pendingReviewServerCount: pendingCount,
      cursors: {
        policies: policyPage.lastDoc,
        reviewItems: reviewPage.lastDoc,
      },
      hasMore: {
        policies: policyPage.hasMore,
        reviewItems: reviewPage.hasMore,
      },
    };
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('{"error":')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.GET, userPath);
  }
}

export interface WorkspacePrefPatch {
  displayName?: string;
  role?: Role;
  language?: Language;
  largeText?: boolean;
  lockScreenPrivacy?: boolean;
  includeEstimatesInTotal?: boolean;
  targets?: CoverageTargets;
  ruleResolutions?: Record<string, RuleResolution>;
}

// Uses targeted updateDoc so we never waste a getDoc read before preference updates!
export async function updateWorkspacePrefs(
  uid: string,
  patch: WorkspacePrefPatch
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const data: Record<string, any> = { updatedAt: serverTimestamp() };
    if (patch.displayName !== undefined) data.displayName = clampStr(patch.displayName, 120);
    if (patch.role !== undefined) data.role = patch.role;
    if (patch.language !== undefined) data.language = patch.language;
    if (patch.largeText !== undefined) data.largeText = patch.largeText;
    if (patch.lockScreenPrivacy !== undefined) data.lockScreenPrivacy = patch.lockScreenPrivacy;
    if (patch.includeEstimatesInTotal !== undefined) {
      data.includeEstimatesInTotal = patch.includeEstimatesInTotal;
    }
    if (patch.targets !== undefined) {
      data.healthCoverTarget = Math.max(0, Math.min(1000000000, patch.targets.healthCoverTarget));
      data.lifeCoverTarget = Math.max(0, Math.min(1000000000, patch.targets.lifeCoverTarget));
    }
    if (patch.ruleResolutions !== undefined) {
      data.ruleResolutions = cleanForFirestore(patch.ruleResolutions);
    }
    await updateDoc(doc(db, 'users', uid), data);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveMailbox(uid: string, mailbox: Mailbox): Promise<void> {
  const { id, payload } = buildMailboxPayload(uid, mailbox);
  const path = `users/${uid}/mailboxes/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'mailboxes', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function savePolicy(uid: string, policy: Policy): Promise<void> {
  const { id, payload } = buildPolicyPayload(uid, policy);
  const path = `users/${uid}/policies/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'policies', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveReviewItem(uid: string, item: ReviewItem): Promise<void> {
  const { id, payload } = buildReviewPayload(uid, item);
  const path = `users/${uid}/reviewItems/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'reviewItems', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveMember(uid: string, member: Member): Promise<void> {
  const { id, payload } = buildMemberPayload(uid, member);
  const path = `users/${uid}/members/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'members', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveVehicle(uid: string, vehicle: Vehicle): Promise<void> {
  const { id, payload } = buildVehiclePayload(uid, vehicle);
  const path = `users/${uid}/vehicles/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'vehicles', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveQuote(uid: string, quote: Quote): Promise<void> {
  const { id, payload } = buildQuotePayload(uid, quote);
  const path = `users/${uid}/quotes/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'quotes', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteQuoteDoc(uid: string, quoteId: string): Promise<void> {
  const id = safeDocId(quoteId);
  const path = `users/${uid}/quotes/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'quotes', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveAuditEntry(uid: string, entry: AuditEntry): Promise<void> {
  const { id, payload } = buildAuditPayload(uid, entry);
  const path = `users/${uid}/auditLogs/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'auditLogs', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// ---- Atomic Batched Multi-Document Writes ----

export async function commitScanResultsBatch(
  uid: string,
  mailbox: Mailbox | undefined,
  newReviews: ReviewItem[],
  auditEntry: AuditEntry
): Promise<void> {
  try {
    const ops: BatchOp[] = [];
    if (mailbox) {
      const built = buildMailboxPayload(uid, mailbox);
      ops.push({ type: 'set', ref: doc(db, 'users', uid, 'mailboxes', built.id), data: built.payload });
    }
    for (const rv of newReviews) {
      const built = buildReviewPayload(uid, rv);
      ops.push({ type: 'set', ref: doc(db, 'users', uid, 'reviewItems', built.id), data: built.payload });
    }
    const aud = buildAuditPayload(uid, auditEntry);
    ops.push({ type: 'set', ref: doc(db, 'users', uid, 'auditLogs', aud.id), data: aud.payload });
    await commitOpsInChunks(ops);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/batch_scan`);
  }
}

export async function commitReviewResolutionBatch(
  uid: string,
  updatedReview: ReviewItem,
  policyToPersist: Policy | null,
  auditEntry: AuditEntry
): Promise<void> {
  try {
    const ops: BatchOp[] = [];
    if (policyToPersist) {
      const built = buildPolicyPayload(uid, policyToPersist);
      ops.push({ type: 'set', ref: doc(db, 'users', uid, 'policies', built.id), data: built.payload });
    }
    const rv = buildReviewPayload(uid, updatedReview);
    ops.push({ type: 'set', ref: doc(db, 'users', uid, 'reviewItems', rv.id), data: rv.payload });
    const aud = buildAuditPayload(uid, auditEntry);
    ops.push({ type: 'set', ref: doc(db, 'users', uid, 'auditLogs', aud.id), data: aud.payload });
    await commitOpsInChunks(ops);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/batch_review`);
  }
}

export async function commitBulkReviewResolutionBatch(
  uid: string,
  updatedReviews: ReviewItem[],
  policiesToPersist: Policy[],
  auditEntry: AuditEntry
): Promise<void> {
  try {
    const ops: BatchOp[] = [];
    for (const p of policiesToPersist) {
      const built = buildPolicyPayload(uid, p);
      ops.push({ type: 'set', ref: doc(db, 'users', uid, 'policies', built.id), data: built.payload });
    }
    for (const item of updatedReviews) {
      const rv = buildReviewPayload(uid, item);
      ops.push({ type: 'set', ref: doc(db, 'users', uid, 'reviewItems', rv.id), data: rv.payload });
    }
    const aud = buildAuditPayload(uid, auditEntry);
    ops.push({ type: 'set', ref: doc(db, 'users', uid, 'auditLogs', aud.id), data: aud.payload });
    await commitOpsInChunks(ops);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/batch_review_bulk`);
  }
}

export async function commitPoliciesAndAuditBatch(
  uid: string,
  policies: Policy[],
  auditEntry: AuditEntry
): Promise<void> {
  try {
    const ops: BatchOp[] = policies.map((p) => {
      const built = buildPolicyPayload(uid, p);
      return { type: 'set', ref: doc(db, 'users', uid, 'policies', built.id), data: built.payload };
    });
    const aud = buildAuditPayload(uid, auditEntry);
    ops.push({ type: 'set', ref: doc(db, 'users', uid, 'auditLogs', aud.id), data: aud.payload });
    await commitOpsInChunks(ops);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/batch_policies`);
  }
}

export async function commitMailboxAndAuditBatch(
  uid: string,
  mailbox: Mailbox,
  auditEntry: AuditEntry
): Promise<void> {
  try {
    const mb = buildMailboxPayload(uid, mailbox);
    const aud = buildAuditPayload(uid, auditEntry);
    await commitOpsInChunks([
      { type: 'set', ref: doc(db, 'users', uid, 'mailboxes', mb.id), data: mb.payload },
      { type: 'set', ref: doc(db, 'users', uid, 'auditLogs', aud.id), data: aud.payload },
    ]);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/batch_mailbox`);
  }
}

async function deleteAllUserSubcollections(uid: string): Promise<void> {
  const subcollections = [
    'mailboxes',
    'policies',
    'reviewItems',
    'members',
    'vehicles',
    'quotes',
    'auditLogs',
  ];
  const ops: BatchOp[] = [];
  for (const sub of subcollections) {
    const colRef = collection(db, 'users', uid, sub);
    let snap = await getDocs(query(colRef, where('ownerId', '==', uid), limit(250)));
    while (!snap.empty) {
      for (const d of snap.docs) {
        ops.push({ type: 'delete', ref: d.ref });
      }
      if (snap.docs.length < 250) break;
      const last = snap.docs[snap.docs.length - 1];
      snap = await getDocs(
        query(colRef, where('ownerId', '==', uid), startAfter(last), limit(250))
      );
    }
  }
  if (ops.length > 0) {
    await commitOpsInChunks(ops);
  }
}

// Seeds the full Sharma family demo dataset atomically and marks demoSeeded: true.
// When resetExisting is true, clears old docs first so immutable auditLogs can be re-created cleanly.
export async function seedDemoWorkspaceBatch(
  user: User,
  demoState: AppState,
  resetExisting = false
): Promise<void> {
  const uid = user.uid;
  try {
    if (resetExisting) {
      await deleteAllUserSubcollections(uid);
    }

    const ops: BatchOp[] = [];
    for (const m of demoState.members) {
      const built = buildMemberPayload(uid, m);
      ops.push({ type: 'set', ref: doc(db, 'users', uid, 'members', built.id), data: built.payload });
    }
    for (const v of demoState.vehicles) {
      const built = buildVehiclePayload(uid, v);
      ops.push({ type: 'set', ref: doc(db, 'users', uid, 'vehicles', built.id), data: built.payload });
    }
    for (const mb of demoState.mailboxes) {
      const built = buildMailboxPayload(uid, mb);
      ops.push({ type: 'set', ref: doc(db, 'users', uid, 'mailboxes', built.id), data: built.payload });
    }
    for (const p of demoState.policies) {
      const built = buildPolicyPayload(uid, p);
      ops.push({ type: 'set', ref: doc(db, 'users', uid, 'policies', built.id), data: built.payload });
    }
    for (const rv of demoState.reviewItems) {
      const built = buildReviewPayload(uid, rv);
      ops.push({ type: 'set', ref: doc(db, 'users', uid, 'reviewItems', built.id), data: built.payload });
    }
    for (const q of demoState.quotes) {
      const built = buildQuotePayload(uid, q);
      ops.push({ type: 'set', ref: doc(db, 'users', uid, 'quotes', built.id), data: built.payload });
    }
    for (const aud of demoState.auditLog) {
      const built = buildAuditPayload(uid, aud);
      ops.push({ type: 'set', ref: doc(db, 'users', uid, 'auditLogs', built.id), data: built.payload });
    }

    // Mark workspace sentinel flag and apply demo targets
    ops.push({
      type: 'update',
      ref: doc(db, 'users', uid),
      data: {
        role: demoState.role,
        healthCoverTarget: demoState.targets.healthCoverTarget,
        lifeCoverTarget: demoState.targets.lifeCoverTarget,
        ruleResolutions: cleanForFirestore(demoState.ruleResolutions || {}),
        demoSeeded: true,
        demoSeededAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      },
    });

    await commitOpsInChunks(ops);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/seed_demo`);
  }
}

export async function eraseWorkspaceFromFirestore(uid: string): Promise<void> {
  try {
    await deleteAllUserSubcollections(uid);
    await deleteDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }
}
