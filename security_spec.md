# Amrit Kailash Firestore Security Specification

## 1. Data Invariants

1. **Admin Authority**: Only a verified Firebase Auth user with `email == "sameerupadhyay0180@gmail.com"` and `email_verified == true` may modify `plantConfig`, `products`, `offers`, any user's profile other than their own, or order payment/fulfillment fields.
2. **PII Isolation**: `/users/{userId}` (containing `email`, `mobile`, `deliveryLocation`) is strictly readable only by the owning user (`uid == userId`) or the verified admin. No blanket `isSignedIn()` reads or lists are permitted.
3. **Order Ownership & Query Enforcement**: `/orders/{orderId}` `get` is limited to `resource.data.customerId == request.auth.uid || isAdmin()`. `list` queries MUST enforce `isAdmin() || (isSignedIn() && resource.data.customerId == request.auth.uid)`.
4. **Financial Integrity on Create**: Customers creating an order must set `orderStatus == "pending"`, `paymentStatus == "unpaid"`, `amountPaid == 0`, `balanceDue == totalAmount`, `totalAmount >= 0`, `createdAt == request.time`, `updatedAt == request.time`.
5. **Immutable Identity & Timestamps**: `customerId`, `id`, `orderCode`, and `createdAt` cannot change on update. `updatedAt` must always equal `request.time`.
6. **Terminal State Locking**: Once an order reaches `delivered` or `cancelled`, non-admin customers cannot update it further. Customers may only cancel their own `pending` orders.
7. **Strict Keys & Bounds**: Every document enforces exact `hasAll` and `hasOnly` keys on create, `affectedKeys().hasOnly(...)` on update, `isValidId()` on path variables, `.size()` bounds on every string and array, and item array shape validation.

## 2. The "Dirty Dozen" Attack Payloads

1. **Email Spoofing Admin**: Unverified user claiming `email: "sameerupadhyay0180@gmail.com"`, `email_verified: false` attempts to update `/plantConfig/main`. Must be DENIED.
2. **Shadow Field Injection on Profile**: Customer creates `/users/{uid}` with extra field `isAdmin: true` or `role: "admin"`. Must be DENIED by `hasOnly(...)`.
3. **Cross-Tenant PII Read**: Authenticated Customer B calls `get /users/{customerA}` or `list /users`. Must be DENIED.
4. **Blanket Order Scraping**: Authenticated Customer B calls `list /orders` without matching `customerId`. Must be DENIED.
5. **Forgetting `amountPaid: 0` on Order Create**: Customer creates an order with `paymentStatus: "paid"` and `amountPaid: 500`. Must be DENIED.
6. **Order Identity Spoofing**: Customer A creates an order with `customerId: "customer-B"`. Must be DENIED.
7. **Timestamp Forgery**: Customer creates an order with client-supplied `createdAt: "2020-01-01"`. Must be DENIED by `== request.time`.
8. **Customer Marking Order Delivered/Paid**: Customer updates their order with `{ paymentStatus: "paid", amountPaid: 500 }`. Must be DENIED.
9. **Terminal State Reopen**: Customer attempts to change a `delivered` order back to `pending` or `cancelled`. Must be DENIED.
10. **ID Poisoning**: Attacker writes to `/orders/` with a 500-character document ID containing invalid characters (`../../`). Must be DENIED by `isValidId()`.
11. **Value Poisoning**: Customer updates `mobile` on `/users/{uid}` with a 2KB string or invalid characters. Must be DENIED by `isValidUserProfile()`.
12. **Array Exhaustion**: Customer creates an order with 50 items or invalid `qty: -5`. Must be DENIED by `items.size() <= 10` and `qty > 0`.
