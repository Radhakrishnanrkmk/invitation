# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Admin Authority Isolation**: Only verified, authorized administrators (`/admins/{uid}` or bootstrapped admin emails `smitsmit0012@gmail.com` / `madhan@gmail.com` with `email_verified == true`) may create, update, or delete wedding drafts, published invitations, version snapshots, or media metadata.
2. **Draft Confidentiality**: Unauthenticated guests and non-admin users can read only `/public_wedding_site/{docId}` via `get` (not `list`), never `/wedding_cms/{docId}`, `/wedding_cms/{docId}/versions/{versionId}`, `/admins/{uid}`, or `/media_assets/{assetId}`.
3. **Immutable Ownership & Version Snapshots**: `uid` and `createdAt` on `/admins/{uid}` are immutable after creation; published version snapshots in `/wedding_cms/{docId}/versions/{versionId}` cannot be modified (`allow update: if false`).
4. **Master Gate Relational Integrity**: Subcollection `/wedding_cms/{docId}/versions/{versionId}` enforces parent existence (`exists(...)` on reads, `existsAfter(...)` on writes).
5. **Server Timestamp Enforcement**: All `createdAt` and `updatedAt` timestamps must strictly equal `request.time`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Shadow Field Injection on Admin Create**: `{ uid, email, role: 'super_admin', createdAt, updatedAt, isRoot: true }` -> Blocked by `hasOnly(...)`.
2. **Privilege Escalation by Non-Admin User**: Non-admin authenticated user creates `/admins/{otherUid}` with `role: 'super_admin'` -> Blocked by `isBootstrappedAdmin()` / `isAdmin()`.
3. **Email Spoofing Without Verification**: User with `email: 'smitsmit0012@gmail.com'` and `email_verified: false` reads or writes `/wedding_cms/primary` -> Blocked by `request.auth.token.email_verified == true`.
4. **Guest Draft Read Leak**: Unauthenticated guest runs `getDoc(doc(db, 'wedding_cms', 'primary'))` -> Blocked by `isAdmin()`.
5. **Public Site Collection Scraping**: Guest runs `getDocs(collection(db, 'public_wedding_site'))` -> Blocked by `allow list: if false`.
6. **Unauthorized Public Site Overwrite**: Signed-in non-admin writes `/public_wedding_site/primary` -> Blocked by `isAdmin()`.
7. **Timestamp Forgery on Publish**: Admin writes `updatedAt: new Date('2020-01-01')` instead of `serverTimestamp()` -> Blocked by `incoming().updatedAt == request.time`.
8. **ID Poisoning / Resource Exhaustion**: Writing to `/public_wedding_site/` with a 1,500-character or `$invalid!` document ID -> Blocked by `isValidId(docId)`.
9. **UID Spoofing on CMS Draft Save**: Admin writes `updatedBy: 'some_other_uid'` -> Blocked by `incoming().updatedBy == request.auth.uid`.
10. **Immutable Version Tampering**: Admin attempts `updateDoc` on `/wedding_cms/primary/versions/v1` -> Blocked by `allow update: if false`.
11. **Orphaned Version Creation**: Creating `/wedding_cms/nonexistent/versions/v1` without parent `wedding_cms/nonexistent` existing in batch -> Blocked by `existsAfter(...)`.
12. **Media Size / Type Poisoning**: Admin creates `/media_assets/m1` with `size: -5` or `url` exceeding 500 chars -> Blocked by `isValidMediaAsset()`.
