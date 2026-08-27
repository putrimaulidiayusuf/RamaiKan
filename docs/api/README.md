# RamaiKan API Specification & Architecture Guide

Welcome to the **RamaiKan API Documentation and Architecture Guide**. This document serves as the official technical reference for backend developers, frontend engineers, and integrations developers. 

---

## 1. API Overview

RamaiKan is an enterprise-grade multi-tenant SaaS platform tailored for large-scale event organization, secure ticketing, gate entry validation, and on-premise cashless ecosystems. 
The API is designed as a secure, stateless RESTful service conforming to standard JSON payload semantics.

- **Base URL**: `/api/v1`
- **Protocol**: HTTP/1.1 (supporting HTTP/2 in production via reverse proxy / API Gateway)
- **Formatting**: `camelCase` for JSON request/response attributes.
- **Standards Complied**: OpenAPI 3.0.3, RFC 6749 (OAuth 2.0 / JWT), and RFC 7519.

---

## 2. Architecture & Service Decomposition

RamaiKan decomposes domain-specific functionalities into isolated microservices coordinated via an **API Gateway**:

```mermaid
graph TD
    Client[Web & Mobile Clients] -->|HTTPS| Gateway[API Gateway / Kong]
    
    Gateway --> AuthSvc[Auth Service]
    Gateway --> EventSvc[Event & Venue Service]
    Gateway --> TicketSvc[Ticket & Hold Service]
    Gateway --> PaySvc[Payment Service]
    Gateway --> CashlessSvc[Cashless Wallet Service]
    Gateway --> GateSvc[Gate Control Service]
    Gateway --> VendorSvc[Vendor Service]
    Gateway --> AdminSvc[Super Admin Service]
    
    %% Databases
    AuthSvc --> DB[(MySQL Cluster)]
    EventSvc --> DB
    TicketSvc --> DB
    TicketSvc --> Redis[(Redis Cluster)]
    PaySvc --> DB
    CashlessSvc --> DB
    GateSvc --> DB
    VendorSvc --> DB
    
    %% Event Streams
    PaySvc -->|Publish Event| MQ[RabbitMQ Broker]
    MQ -->|Consume Event| NotificationSvc[Notification Service]
```

### Shared Infrastructure:
1. **MySQL**: System of record for users, events, tickets, financial ledgers, and audit trials. Enforces strong relational constraints.
2. **Redis**: In-memory cache, rate limiter, session storage, and distributed locker (Redlock).
3. **RabbitMQ**: Message broker to handle asynchronous workloads (ticket generation, notification dispatches, and transactional reconciliation).
4. **MinIO / AWS S3**: Object store hosting event banners, seat map layouts, and billing invoices.

---

## 3. Authentication & Authorization (RBAC)

Authentication leverages stateless **JSON Web Tokens (JWT)**. 

### Token Exchange Flow:
1. Client logs in with credentials via `POST /api/v1/auth/login`.
2. The service returns a short-lived `accessToken` (1 hour) and a cryptographically signed `refreshToken` (7 days).
3. Authenticated requests must present the access token in the headers:
   ```http
   Authorization: Bearer <access_token>
   ```
4. Session refresh is handled via `POST /api/v1/auth/refresh` by passing the refresh token in the body, revoking old sessions via blacklisting in Redis.

### Role-Based Access Control (RBAC):
Each endpoint explicitly defines its role constraints. The platform uses these roles:

| Role Name | Scope Description | Typical Protected Actions |
| :--- | :--- | :--- |
| **VISITOR** | End-consumers buying tickets or using wallets. | Wallet view, seat hold, orders checkout. |
| **ORGANIZER** | Event planners and venue administrators. | Event creation, gate configuration, analytics, payouts. |
| **GATE_STAFF** | Scanning personnel validating ticket entries. | Online ticket check-in, offline whitelist sync. |
| **VENDOR** | On-premise food, beverage, or merch tenants. | Charge visitor wallets, pull sales logs. |
| **SUPER_ADMIN** | SaaS Platform Operators. | Tenant setup, subscription control, health reports. |

---

## 4. Multi-Tenant Isolation Strategy

RamaiKan is a **shared database, tenant-discriminator column** multi-tenant SaaS architecture.

```mermaid
sequenceDiagram
    participant Client as Client Application
    participant Gateway as API Gateway
    participant Svc as Backend Service
    participant DB as MySQL Database

    Client->>Gateway: Request with Bearer Token (JWT)
    Note over Gateway: Parse & verify JWT signature.<br/>Extract tenantId and role from payload.
    Gateway->>Svc: Forward Request with X-Tenant-ID & X-User-Role
    Note over Svc: Inject tenantId and role<br/>into Request Context.
    Svc->>DB: SELECT * FROM events WHERE tenant_id = context.tenantId
    DB-->>Svc: Tenant Specific Data
    Svc-->>Client: Response (Tenant A data only)
```

> [!IMPORTANT]
> **No Frontend Trust Policy**: The client application *never* supplies a `tenantId` in the body or query parameter for writing/accessing tenant resources. The `tenantId` must always be derived dynamically by the backend from the JWT cryptographically signed claims.
>
> If a request attempts to write or read a resource belonging to another tenant ID, the query filters automatically exclude it, resulting in a `404 Not Found` or `403 Forbidden` response.

---

## 5. High-Concurrency Seat Locking

Overselling is a primary failure mode of high-demand ticketing platforms. RamaiKan addresses this through a high-performance, two-tiered lock mechanism combining **Redis Distributed Lock (Redlock)** and **MySQL database leases**.

```mermaid
sequenceDiagram
    participant Visitor as Visitor Client
    participant API as Ticket Service
    participant Redis as Redis Cache
    participant DB as MySQL DB

    Visitor->>API: POST /api/v1/ticket-holds (scheduleId, seatId)
    API->>Redis: SET lock:seat:{seatId} NX PX 5000 (Acquire Lock)
    alt Redis Lock Acquired
        Redis-->>API: Lock OK
        API->>DB: SELECT FOR UPDATE ticket_holds WHERE seat_id = {seatId} AND expires_at > NOW()
        alt Seat is Available
            DB-->>API: Row Empty (Available)
            API->>DB: INSERT INTO ticket_holds (id, seat_id, expires_at, status) VALUES (..., 'HELD')
            DB-->>API: Insert Successful
            API->>Redis: DEL lock:seat:{seatId} (Release Lock)
            API-->>Visitor: HTTP 201 Created (Expires in 10m)
        else Seat is Already Held/Booked
            DB-->>API: Row Found (Held/Booked)
            API->>Redis: DEL lock:seat:{seatId}
            API-->>Visitor: HTTP 409 Conflict (SEAT_ALREADY_HELD)
        end
    else Redis Lock Busy
        Redis-->>API: Lock Failed
        API-->>Visitor: HTTP 409 Conflict (Lock timeout / Retry)
    end
```

### Steps:
1. **Redis Serialization**: A Redlock key is acquired for the seat: `lock:seat:<seatId>` with a 5-second TTL.
2. **Double-Check Query**: Within the serialized context, the database checks:
   - Does a valid ticket exist for the seat?
   - Is there an active hold record (where `expires_at > NOW()`)?
3. **Lease Insertion**: If free, insert a record in `ticket_holds` with a status of `HELD` and `expiresAt = NOW() + 10 minutes`.
4. **Lock Release**: Release the Redis lock.
5. **State Machine Transitions**:
   - Checkout completed -> Transition hold to `CHECKED_OUT` (permanent ticket generated).
   - Time elapsed -> System ignores hold, or a background worker cleans expired entries.

---

## 6. Idempotency Mechanism

For critical write endpoints containing financial or core state transitions, the system enforces strict idempotency through custom API headers.

### Idempotent Endpoints:
- `POST /api/v1/orders` (Order Creation)
- `POST /api/v1/payments` (Charge processing)
- `POST /api/v1/wallet/top-up` (Wallet Deposit)
- `POST /api/v1/booth-transactions` (Cashless payment at vendor)

### Protocol:
Clients must generate a unique UUIDv4 on the client side and submit it via header:
```http
Idempotency-Key: 9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d
```

### Backend Idempotency Algorithm:
1. The backend queries Redis for the key: `idempotency:<idempotency_key>:<userId>`.
2. **If found with status `IN_PROGRESS`**: Returns `409 Conflict` (Duplicate Request) immediately.
3. **If found with status `COMPLETED`**: Returns the cached HTTP status, headers, and body response payload directly without running the business logic.
4. **If not found**:
   - Saves the key in Redis with status `IN_PROGRESS` and a TTL of 24 hours.
   - Executes the transaction logic.
   - Saves the response output in Redis and updates status to `COMPLETED`.

---

## 7. Safe Payment Callback Handling

The payment callback endpoint (`POST /api/v1/payments/callback`) processes webhook alerts from external payment service providers. 

```mermaid
sequenceDiagram
    participant PG as Payment Gateway
    participant PaySvc as Payment Service
    participant DB as MySQL DB
    participant MQ as RabbitMQ Broker

    PG->>PaySvc: POST /api/v1/payments/callback (with Signature Header)
    Note over PaySvc: Verify signature using shared secret.<br/>Discard request if invalid (Replay Protection).
    
    PaySvc->>DB: START TRANSACTION
    PaySvc->>DB: SELECT * FROM payments WHERE transaction_id = ? FOR UPDATE
    alt Payment is already processed (SETTLED)
        DB-->>PaySvc: Processed
        PaySvc->>DB: ROLLBACK
        PaySvc-->>PG: HTTP 200 OK (Avoid retries)
    else Payment is PENDING
        PaySvc->>DB: UPDATE payments SET status = 'SETTLED'
        PaySvc->>DB: UPDATE orders SET status = 'PAID'
        PaySvc->>DB: INSERT INTO tickets (ticket_code, dynamic_qr_token, ...)
        DB-->>PaySvc: Commit Success
        PaySvc->>MQ: Publish "ticket.generated" exchange
        PaySvc-->>PG: HTTP 200 OK
    end
```

### Safety Features:
- **Signature Validation**: HMAC-SHA256 signature calculations verify webhook origins.
- **Row-level Pessimistic Locking**: `SELECT ... FOR UPDATE` on the payment record prevents race conditions if the gateway retries callback notifications concurrently.
- **Replay Protection**: Callback records verify transaction IDs. Already completed settlements respond with `200 OK` directly without double-generating tickets.

---

## 8. Dynamic QR Security Model

RamaiKan prevents ticket replication (e.g. printing screenshots or sharing ticket PDFs) using **Dynamic QR Code Tokens**.

```text
+-------------------------------------------------------+
|                 Dynamic QR Security                   |
|                                                       |
|   [Ticket Code] + [Secret Key] + [TOTP Time Window]   |
|                           │                           |
|                           ▼                           |
|                  HMAC-SHA256 Token                    |
|                           │                           |
|                           ▼                           |
|      Only displays on screen, expires in 30s          |
+-------------------------------------------------------+
```

### How it works:
- The database stores a static `ticketCode` and a unique cryptographic seed (`secretKey`).
- When a visitor views a ticket, `GET /api/v1/tickets/{ticketId}` calculates a Dynamic TOTP token (`dynamicQrToken`) valid only for a 30-second window.
- The gate scanner checks the token:
  - If the token matches the calculated TOTP value for the current or previous 30-second window, the ticket is validated.
  - Screenshots or shared QRs expire within seconds and fail at the gates.

---

## 9. Gate Validation (Online / Offline / Synchronization)

To handle unreliable internet connections inside dense event venues, RamaiKan operates an **Offline-First Gate Access System**.

```mermaid
graph TD
    %% Offline flow
    SubSvc[Event Service] -->|1. Download whitelist| Scanner[Offline Gate Device]
    Scanner -->|2. Local scanning| SQLite[(Device SQLite)]
    SQLite -->|3. Reconnect & POST /gates/sync| SyncSvc[Gate Service]
    
    %% Online Flow
    OnlineScanner[Online Gate Scanner] -->|POST /gates/validate| SyncSvc
```

### Local Database Sync (Offline Setup):
Before gates open, scanners download the active event registry database using `GET /api/v1/gates/devices/{deviceId}`:
- **Registry Payload**: Contains SHA-256 hashes of ticket codes, ticket category permissions, and the dynamic QR cryptographic secret seed.
- Gate scanner stores this dataset inside a local SQLite partition on the handheld device.

### Local Validations (Offline Mode):
When disconnected, the gate scanner decrypts and validates the dynamic QR TOTP locally using the local SQLite keys:
- The event is logged locally with a generated `logId` (UUID) and `validatedAt` timestamp.

### Batch Synchronization (`POST /api/v1/gates/sync`):
Once connectivity is restored, the scanner uploads accumulated validations.
- **Duplicate & Double-Scan Reconciliation**: The backend executes synchronization sequentially under an idempotency key.
- If a ticket code appears as validated multiple times across separate gates, the server flags the event as an anomaly in the database audit log while registering the initial scanner's record as the source of entry.

---

## 10. Cashless Wallet & Transaction Safety

The platform provides a closed-loop cashless payment ecosystem for vendors at the venue.

### Transaction Safety:
To prevent race conditions where a customer attempts to scan their wallet at two booths simultaneously (double spending), transaction updates utilize database locking:
1. **Locking**: The backend locks the wallet row: `SELECT balance FROM wallets WHERE user_id = ? FOR UPDATE`.
2. **Balance Verification**: The service confirms balance sufficiency.
3. **Double Ledger Logging**:
   - Write a debit entry to `wallet_transactions`.
   - Write a vendor receipt entry to `booth_transactions`.
4. **Update**: Deduct amount from `wallets`.
5. **Commit**: DB transaction is completed and row lock released.

---

## 11. Error Handling Specification

All API services return a standard JSON structure on execution failures.

```json
{
  "success": false,
  "error": {
    "code": "SEAT_ALREADY_HELD",
    "message": "The selected seat is no longer available."
  },
  "requestId": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
}
```

### Common Error Codes:

| Code | HTTP Status | Description |
| :--- | :--- | :--- |
| `UNAUTHORIZED` | 401 | Missing, invalid, or expired authentication token. |
| `FORBIDDEN` | 403 | Authenticated user lacks roles/permissions to execute. |
| `RESOURCE_NOT_FOUND` | 404 | Target database row (event, ticket, user) does not exist. |
| `VALIDATION_ERROR` | 400 | Request payload schema validation failed (e.g. invalid email). |
| `SEAT_ALREADY_HELD` | 409 | Seat target is under active reservation by another buyer. |
| `ORDER_EXPIRED` | 409 | Payment attempt against an expired order transaction. |
| `PAYMENT_FAILED` | 422 | Transaction declined by gateway. |
| `PAYMENT_ALREADY_PROCESSED` | 409 | Double webhook callback received for settled transaction. |
| `TICKET_ALREADY_USED` | 409 | Scanned ticket was already processed by another gate. |
| `INVALID_QR_TOKEN` | 400 | Scanned dynamic QR token is invalid or expired. |
| `WALLET_INSUFFICIENT_BALANCE`| 422 | Wallet funds are insufficient to complete vendor sale. |
| `DUPLICATE_REQUEST` | 409 | Identical request intercepted by Idempotency checker. |
| `TENANT_ACCESS_DENIED` | 403 | Attempt to query or modify data belonging to another tenant. |

---

## 12. Pagination Standard

All listing endpoints (`GET`) returning array structures implement uniform pagination variables:

### Query Parameters:
- `page` (integer, default: `1`): The target page index.
- `limit` (integer, default: `10`): Number of records per page.

### Response Metadata Object:
```json
"pagination": {
  "page": 1,
  "limit": 10,
  "totalItems": 142,
  "totalPages": 15
}
```

---

## 13. API Versioning

API versioning follows path segmentation:
```text
/api/v1/...
```
Breaking interface modifications will increment the version prefix (e.g., `/api/v2/`).

---

## 14. How to View and Test the OpenAPI Documentation

To locally view the interactive Swagger/OpenAPI documentation:

### Option A: VS Code extension
1. Install the "Swagger Viewer" or "OpenAPI Swagger Editor" extension.
2. Open [openapi.yaml](file:///Users/putrimaulidiayusuf/Documents/CLASS_12/EventSphere/docs/api/openapi.yaml).
3. Press `Alt + Shift + P` (or `Option + Shift + P` on macOS) to preview.

### Option B: Local Docker container
Run a local Swagger UI container targeting the specification:
```bash
docker run -p 8080:8080 -e SWAGGER_JSON=/schema/openapi.yaml -v $(pwd)/docs/api:/schema swaggerapi/swagger-ui
```
Navigate to [http://localhost:8080](http://localhost:8080) to explore the APIs.

### Option C: Online Editor
Copy the content of [openapi.yaml](file:///Users/putrimaulidiayusuf/Documents/CLASS_12/EventSphere/docs/api/openapi.yaml) and paste it into the online [Swagger Editor](https://editor.swagger.io/).
