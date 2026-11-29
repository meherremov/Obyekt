# Security Specification & Payload-First TDD (`Patrul Qeyd`)

## 1. Data Invariants
1. **Admin-Only Mutation Invariant**: Only the authenticated administrator with verified Google email `sabirismayil01@gmail.com` (`request.auth.token.email == 'sabirismayil01@gmail.com' && request.auth.token.email_verified == true`) may create, update, or delete records in `savedLocations`, `dispatches`, or `meta`.
2. **Read-Only Visitor Invariant**: Unauthenticated visitors and non-admin signed-in users can read (`get`, `list`) `savedLocations`, `dispatches`, and `meta`, and are strictly denied all writes.
3. **ID & Schema Integrity Invariant**: Document IDs must match `^[a-zA-Z0-9_\\-]+$` (`1..128` chars), document `id` field must match the path ID, required fields must exist, no undeclared ghost fields are permitted (`hasOnly`), and every string and `phones` array has bounded length.
4. **Temporal Integrity Invariant**: `createdAt` and `updatedAt` must equal `request.time` on creation; `createdAt` and `id` are immutable on update and `updatedAt == request.time`.
5. **Terminal State Locking**: Once a `DispatchEntry` reaches `status == 'completed'`, non-admin writes are impossible (already enforced by admin gate), and updates preserve `createdAt` and `id`.

## 2. "Dirty Dozen" Attack Payloads (Expected: `PERMISSION_DENIED`)
1. **Unauthenticated Create on `savedLocations`**: Unauthenticated client attempts `setDoc(doc(db, 'savedLocations', 'loc-1'), validPayload)` -> Denied (`!isAdmin()`).
2. **Non-Admin User Create on `savedLocations`**: Signed-in user `other@gmail.com` (`email_verified: true`) attempts `setDoc` -> Denied (`email != 'sabirismayil01@gmail.com'`).
3. **Unverified Admin Email Spoof**: User with `email: 'sabirismayil01@gmail.com'` and `email_verified: false` attempts `setDoc` -> Denied (`email_verified == true` check fails).
4. **Non-Admin Delete on `dispatches`**: Signed-in non-admin attempts `deleteDoc(doc(db, 'dispatches', 'd-1'))` -> Denied.
5. **Non-Admin Update on `dispatches`**: Signed-in non-admin attempts `updateDoc(doc(db, 'dispatches', 'd-1'), { status: 'completed' })` -> Denied.
6. **Shadow/Ghost Field Injection**: Admin attempts `setDoc` with extra field `{ isRoot: true }` -> Denied by `keys().hasOnly(...)`.
7. **ID Poisoning / Path Mismatch**: Admin attempts `setDoc(doc(db, 'savedLocations', 'loc-1'), { id: 'loc-2', ... })` -> Denied (`incoming().id == locationId`).
8. **Oversized String DoS**: Admin attempts `setDoc` with 2000-char `area` string -> Denied (`data.area.size() <= 240`).
9. **Unbounded Array / Invalid Element Type**: Admin attempts `setDoc` with `phones: [12345]` or 20 phone entries -> Denied (`phones.size() <= 10` and `phones[0] is string`).
10. **Invalid Coordinate Bounds**: Admin attempts `setDoc` with `coordinates: { lat: 999, lng: 49.8 }` -> Denied (`lat >= -90 && lat <= 90`).
11. **Timestamp Forgery / Backdating**: Admin attempts `setDoc` with client-forged `createdAt: Timestamp(2020-01-01)` instead of `request.time` -> Denied (`incoming().createdAt == request.time`).
12. **Immutable Field Mutation**: Admin attempts `updateDoc` changing `createdAt` or `id` -> Denied (`incoming().createdAt == existing().createdAt && incoming().id == existing().id`).
