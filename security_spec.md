# Security Specification — ISLOM OTA POS

## 1. Data Invariants
1. Every document across `waiters`, `categories`, `dishes`, `orders`, `orders/*/history`, `expenses`, `auditLogs`, `settings`, and `terminalInvites` MUST carry `cafeId == "islom_ota"`.
2. Root Admin identity is bound to verified Firebase Auth email (`islomovhusen001@gmail.com` with `email_verified == true`) or explicit `/admins/{uid}` registry; client-supplied claims are never trusted.
3. Waiters and non-admin staff can only read cafe menu/waiter/order documents if they hold a valid `/staffAccess/{uid}` link created via a verified active `/terminalInvites/{inviteCode}`.
4. Only Admins can create, edit, or delete `dishes`, `categories`, `expenses`, `waiters` (except a waiter's one-time first password setup), `settings/cafe`, `settings/security`, and `terminalInvites`.
5. Waiters can only create `orders` with `status == "Yangi"`, `paymentStatus == "To'lanmagan"`, `paymentMethod == "None"`, `createdByUid == request.auth.uid`, valid active `waiterId` (`exists` + `!isBlocked` + `isActive`), and `createdAt == request.time`.
6. Once an order reaches a terminal status (`"To'landi"` or `"Bekor qilindi"`), non-admin users cannot modify it.
7. Click and Payme orders cannot be auto-marked `"To'landi"` without Admin confirmation (`paymentStatus == "Kutilmoqda"`).
8. Passwords are never stored in plaintext; only salted `scrypt` hashes (`passwordHash`, `passwordSalt`) verified server-side.
9. All `createdAt` and `updatedAt` timestamps must equal `request.time`.
10. Every document ID path variable is validated via `isValidId()` (`^[a-zA-Z0-9_-]+$`, `<= 128`).

## 2. The "Dirty Dozen" Payloads (Rejected with PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: User with `email == "islomovhusen001@gmail.com"` and `email_verified == false` attempts to write to `/dishes/d1`.
2. **Waiter Price Tampering**: Non-admin waiter attempts `update` on `/dishes/d1` with `{ price: 1000 }`.
3. **Ghost Field Injection (Shadow Update)**: Admin attempts `create` on `/dishes/d1` with an extra shadow field `{ isVerified: true }`.
4. **Path ID Poisoning**: User attempts `create` at `/dishes/` with 200-char invalid ID containing spaces/slashes.
5. **Fake Timestamp Forgery**: Waiter submits `/orders/o1` with backdated `createdAt: Timestamp(2020-01-01)`.
6. **Privilege Escalation**: Non-admin user attempts `create` at `/admins/{uid}` to grant themselves admin privileges.
7. **Waiter Password Overwrite**: Non-admin attempts to overwrite `passwordHash` on a waiter whose `passwordSet == true`.
8. **Blocked Waiter Order Creation**: Order creation referencing a `waiterId` where `isBlocked == true`.
9. **Click/Payme Auto-Paid Bypass**: Non-admin attempts to create an order directly with `status: "To'landi"` or `paymentStatus: "To'landi"`.
10. **Terminal State Mutation**: Non-admin attempts to update an order whose existing `status == "To'landi"`.
11. **Unbounded Array Bomb**: Order payload with `items` array containing 100 items (`> 50` max bound).
12. **Blanket Unauthenticated List**: Unauthenticated or unauthorized user runs `list` on `/orders` or `/expenses`.
