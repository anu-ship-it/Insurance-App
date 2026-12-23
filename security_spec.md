# PolicyDesk Firestore Security Specification

## 1. Data Invariants
- All user data lives strictly under `/users/{userId}` and its subcollections (`mailboxes`, `policies`, `reviewItems`, `members`, `vehicles`, `quotes`, `auditLogs`).
- Every read (`get`, `list`) and write (`create`, `update`, `delete`) requires `request.auth != null`, `request.auth.token.email_verified == true`, and `request.auth.uid == userId`.
- Every document stores `ownerId == request.auth.uid`; `ownerId` is immutable on update.
- No OAuth access tokens, refresh tokens, or PDF passwords are ever stored in Firestore.
- `auditLogs` entries are append-only (no `update` allowed; `delete` allowed only for owner account erasure).
- Every string field enforces a `.size()` limit, IDs match `^[a-zA-Z0-9_.\-@]+$` / safe bounded pattern, and timestamps require `request.time`.

## 2. Dirty Dozen Negative Test Payloads (must return PERMISSION_DENIED)
1. Unauthenticated read of `/users/u1/policies/p1`.
2. Signed-in user `u2` reading `/users/u1/policies/p1` (PII isolation).
3. Signed-in user `u1` with `email_verified == false` writing `/users/u1/policies/p1`.
4. User `u1` creating `/users/u1/policies/p1` with `ownerId: "u2"` (identity spoofing).
5. User `u1` updating `/users/u1/policies/p1` to change `ownerId` to `"u2"`.
6. Shadow field attack: creating `/users/u1` with unexpected field `isAdmin: true`.
7. Resource poisoning: creating `/users/u1/policies/{longId}` with ID > 128 chars.
8. String poisoning: creating `/users/u1/policies/p1` with `insurer` length 5000.
9. Client-spoofed timestamp: `createdAt: "2020-01-01"` instead of `request.time`.
10. Token storage injection: creating `/users/u1/mailboxes/m1` containing `accessToken` or `refreshToken`.
11. Audit log tampering: updating an existing `/users/u1/auditLogs/a1` document.
12. Cross-user list query: `u2` listing `/users/u1/policies`.
