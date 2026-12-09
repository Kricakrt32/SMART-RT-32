# Security Specification — WEB SMART RT 32

## 1. Data Invariants
1. **Identity & Role Integrity**: Users cannot self-assign `role: "pengurus"` during registration in `/users/{userId}` or write to `/admins/{userId}` unless they are already an authenticated verified admin (`isAdmin()`).
2. **PII Isolation**: Sensitive PII (`email`, `whatsappNumber`, `fullAddress`) lives strictly in `/users/{userId}/private/info` and is readable/writable only by `isOwner(userId)` or `isAdmin()`. Public `/users/{userId}` contains zero PII.
3. **Immutability & Temporal Integrity**: `createdAt`, owner/author UIDs (`uid`, `authorUid`, `reporterUid`, `recordedByUid`, `createdByUid`) are immutable after creation. All `createdAt` and `updatedAt` timestamps must match `request.time`.
4. **Dues Payment & Terminal State Locking**: Citizens can only create `dues_payments` with `uid == request.auth.uid`, `amount > 0`, and initial `status == "pending"`. Once `status` becomes `"verified"` or `"rejected"`, citizens cannot mutate the payment; only `isAdmin()` can verify/reject.
5. **Financial Ledger Authority**: Only `isAdmin()` can create, update, or delete `cash_transactions`, `announcements`, `activities`, and `emergency_contacts`.
6. **Atomic Voting & One-Vote-Per-Citizen**: Citizens may only create `/polls/{pollId}/votes/{request.auth.uid}` when the parent poll exists, `status == "aktif"`, and the vote doc does not already exist, atomically incrementing `totalVotes` on `/polls/{pollId}` in the same batch.
7. **Master Gate for Subcollections**: `/forum_posts/{postId}/replies/{replyId}` requires parent `/forum_posts/{postId}` to exist and have `status != "ditutup"`.
8. **Strict Key & Size Bounds**: Every collection uses `keys().hasAll(...) && keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, `isValidId()` on document IDs, and bounded `.size()` on every string and list.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Privilege Escalation (User Profile)**: Non-admin creates `/users/{uid}` with `role: "pengurus"`.
2. **Admin Table Spoof**: Non-admin creates `/admins/{uid}` to grant themselves admin rights.
3. **PII Cross-User Read**: Citizen A reads `/users/{citizenB}/private/info`.
4. **Shadow Field Injection**: Citizen creates a `dues_payments` doc with extra ghost field `isAutoVerified: true`.
5. **Payment Status Bypass**: Citizen creates a `dues_payments` doc with `status: "verified"` directly.
6. **Payment Amount Manipulation**: Citizen updates their `pending` payment to `amount: -50000` or mutates a `verified` payment.
7. **Timestamp Forgery**: Citizen creates a `complaints` doc with backdated `createdAt` not equal to `request.time`.
8. **Identity Spoofing**: Citizen A creates a `forum_posts` doc with `authorUid: "citizenB"`.
9. **Unauthorized Financial Write**: Non-admin citizen tries to create or delete a `cash_transactions` entry.
10. **Double Voting / Impersonation**: Citizen A tries to write `/polls/{pollId}/votes/{citizenB}` or increment `totalVotes` without creating a matching vote doc.
11. **ID Poisoning**: Client attempts to create `/complaints/very_long_id_over_128_chars_or_invalid$$chars`.
12. **Blanket Unscoped List**: Unauthenticated or unauthorized user attempts to list `dues_payments` or `guestbook_entries` belonging to another user.
