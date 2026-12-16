# EXPIRY TRACKER Security Specification (Phase 0)

## 1. Data Invariants
1. Every document lives under `/users/{userId}` and is strictly accessible only when `request.auth != null`, `request.auth.token.email_verified == true`, and `request.auth.uid == userId`.
2. Every subcollection document (`products`, `notifications`, `consumptionHistory`) enforces the Master Gate (`exists(/databases/$(database)/documents/users/$(userId))`) and binds `userId == request.auth.uid`.
3. `createdAt` and `updatedAt` are server timestamps validated with `request.time`; `createdAt`, `id`, and `userId` are immutable after creation.
4. Terminal states lock records against updates: `Product.status == 'Consumed'` cannot be transitioned back or edited; `NotificationItem.status in ['Responded', 'Cancelled']` cannot be mutated.
5. `ConsumptionRecord` entries are append-only audit logs (`update: false`).
6. Base64 image blobs are forbidden in Firestore (`imageUrl.size() <= 300`).
7. All arrays (`reminderIntervals`) are bounded (`size() >= 1 && size() <= 10`).

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated read/write to `/users/{userId}/products/{productId}`.
2. Authenticated user reading/listing another user's `/users/{otherUid}/products`.
3. Spoofed `email_verified: false` JWT attempting to create `/users/{userId}`.
4. Ghost field injection (`isAdmin: true`) during `UserProfile` create/update.
5. Identity spoofing: `Product.userId` set to another UID on create.
6. Client-forged timestamp (`createdAt` != `request.time`) on `Product` create.
7. Oversized ID poisoning (200-char document ID or invalid characters like `$bad/id`).
8. Oversized string DoS (`name` > 120 chars or base64 `imageUrl` > 300 chars).
9. Mutating immutable `createdAt` or `userId` on `Product` update.
10. State reversal: updating a `Consumed` product back to `Active`.
11. Unbounded `reminderIntervals` array (> 10 elements or non-number first element).
12. Modifying a `Responded` notification or updating an append-only `ConsumptionRecord`.
