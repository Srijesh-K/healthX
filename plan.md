# PS:SW-07 — Real-Time Hospital Bed and ICU Availability System
## Build Plan (Next.js)

Stack: Next.js (App Router) + Tailwind, MySQL (database), Socket.io (real-time, via a custom server), JWT (auth), Leaflet (map).

One important tradeoff to know upfront: Next.js API routes run as serverless functions on Vercel, and serverless functions can't hold a persistent WebSocket connection open. So this plan uses a **custom Node server** that boots Next.js and attaches Socket.io to the same HTTP server — one codebase, one process. That means deployment is Render/Railway/a VPS (anywhere that runs a long-lived Node process), not Vercel. If you deploy the frontend-only parts to Vercel later, the socket server still needs to live somewhere that stays running.

No mock data layer at runtime — hospitals are real rows in MySQL, staff log in and update real rows, everything else reads from those rows live. Seed data is only used once to populate hospitals so the demo has something to show; after that every number on screen is driven by an actual update in the DB.

---

## 1. Database — MySQL

Create the DB and run this schema as-is.

```sql
CREATE DATABASE hospital_availability;
USE hospital_availability;

CREATE TABLE hospitals (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  address VARCHAR(255),
  latitude DECIMAL(10, 7) NOT NULL,
  longitude DECIMAL(10, 7) NOT NULL,
  phone VARCHAR(20),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hospital_id INT NULL,               -- NULL for dispatcher/admin accounts
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('hospital_staff', 'dispatcher', 'admin') NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE SET NULL
);

CREATE TABLE resources (
  id INT AUTO_INCREMENT PRIMARY KEY,
  hospital_id INT NOT NULL,
  resource_type ENUM('general_bed', 'icu_bed', 'ventilator', 'ambulance') NOT NULL,
  total_count INT NOT NULL DEFAULT 0,
  available_count INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
  UNIQUE KEY unique_hospital_resource (hospital_id, resource_type)
);

CREATE TABLE resource_update_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  resource_id INT NOT NULL,
  changed_by INT NOT NULL,
  previous_available INT NOT NULL,
  new_available INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (resource_id) REFERENCES resources(id) ON DELETE CASCADE,
  FOREIGN KEY (changed_by) REFERENCES users(id)
);

CREATE TABLE referral_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  requested_by INT NOT NULL,
  patient_note VARCHAR(255),
  resource_type ENUM('general_bed', 'icu_bed', 'ventilator', 'ambulance') NOT NULL,
  criticality ENUM('low', 'medium', 'high', 'critical') NOT NULL DEFAULT 'medium',
  origin_lat DECIMAL(10,7),
  origin_lng DECIMAL(10,7),
  target_hospital_id INT NOT NULL,
  status ENUM('pending', 'accepted', 'rejected', 'expired', 'escalated') NOT NULL DEFAULT 'pending',
  escalation_level INT NOT NULL DEFAULT 0,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  resolved_at TIMESTAMP NULL,
  FOREIGN KEY (requested_by) REFERENCES users(id),
  FOREIGN KEY (target_hospital_id) REFERENCES hospitals(id)
);

CREATE TABLE referral_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  referral_id INT NOT NULL,
  hospital_id INT NOT NULL,
  status ENUM('pending', 'accepted', 'rejected', 'expired') NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (referral_id) REFERENCES referral_requests(id) ON DELETE CASCADE,
  FOREIGN KEY (hospital_id) REFERENCES hospitals(id)
);
```

Every resource update writes to `resource_update_log` — that log is what makes the "real-time" claim demonstrable and auditable, not just a UI animation.

---

## 2. Project structure (Next.js, App Router, custom server)

```
/
  server.js                  # custom Node server: boots Next + attaches Socket.io
  lib/
    db.js                    # mysql2 pool connection
    auth.js                  # JWT sign/verify helpers, requireRole()
    escalation.js            # timeout + auto-escalation logic (setInterval)
    distance.js              # haversine query helper
    socket.js                # socket.io instance getter, shared between server.js and API routes
  app/
    layout.jsx
    page.jsx                 # redirects to /login or /map depending on auth
    login/page.jsx
    dashboard/page.jsx        # hospital staff: update own resource counts
    map/page.jsx               # public/dispatcher: live map, color-coded markers
    search/page.jsx            # dispatcher: nearest-bed search + send referral
    referrals/incoming/page.jsx
    referrals/mine/page.jsx
    admin/page.jsx
    api/
      auth/login/route.js
      auth/register/route.js
      hospitals/route.js
      hospitals/[id]/route.js
      hospitals/nearby/route.js
      resources/[id]/route.js
      referrals/route.js
      referrals/[id]/respond/route.js
      admin/overview/route.js
  components/
    HospitalMarker.jsx
    ResourceCounter.jsx
    ReferralCard.jsx
    ProtectedRoute.jsx
  context/
    AuthContext.jsx
    SocketContext.jsx
  seed/
    seed.js                   # one-time hospital + resource seed script
```

Use `mysql2/promise` with a connection pool, shared via `lib/db.js` and imported into every route handler. No ORM needed for a project this size — raw parameterized queries are faster to write correctly and easier to demo/debug live.

```js
// lib/db.js
import mysql from 'mysql2/promise';

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
});

export default pool;
```

```js
// server.js — custom server so Socket.io can attach to the same HTTP server as Next
const { createServer } = require('http');
const next = require('next');
const { Server } = require('socket.io');

const dev = process.env.NODE_ENV !== 'production';
const app = next({ dev });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const httpServer = createServer((req, res) => handle(req, res));
  const io = new Server(httpServer, { cors: { origin: '*' } });

  io.on('connection', (socket) => {
    socket.on('join:hospital', (hospitalId) => socket.join(`hospital_${hospitalId}`));
    socket.on('join:city_feed', () => socket.join('city_feed'));
  });

  global.io = io; // API routes read this to emit events after a DB write

  httpServer.listen(process.env.PORT || 3000, () => {
    console.log('Server running');
  });
});
```

API route handlers use the App Router convention (`export async function GET/POST/PATCH(request)`), and after any DB write that should be live, they call `global.io.to(...).emit(...)` the same way the Express controllers did in the earlier version — the logic doesn't change, only where it lives.

---

## 3. API endpoints

| Method | Route (file) | Role | Purpose |
|---|---|---|---|
| POST | `app/api/auth/register/route.js` | admin only creates hospital_staff/dispatcher | Create account |
| POST | `app/api/auth/login/route.js` | public | Returns JWT |
| GET | `app/api/hospitals/route.js` | any authenticated | List hospitals with current resource snapshot |
| GET | `app/api/hospitals/[id]/route.js` | any authenticated | Single hospital detail |
| GET | `app/api/hospitals/nearby/route.js?lat=&lng=&type=&radius=` | any authenticated | Haversine-sorted nearby hospitals with availability for a resource type |
| PATCH | `app/api/resources/[id]/route.js` | hospital_staff (own hospital only) | Update available_count — writes log row, emits socket event |
| POST | `app/api/referrals/route.js` | dispatcher | Create a referral request to a target hospital |
| PATCH | `app/api/referrals/[id]/respond/route.js` | hospital_staff (target hospital only) | Accept or reject |
| GET | `app/api/referrals/route.js?mine=1` | dispatcher | Track requests they've sent |
| GET | `app/api/referrals/route.js?incoming=1` | hospital_staff | Requests aimed at their hospital |
| GET | `app/api/admin/overview/route.js` | admin | Aggregate city-wide capacity stats |

Nearby-hospital query (real Haversine, not a placeholder):

```sql
SELECT h.*, r.available_count, r.total_count,
  (6371 * ACOS(
    COS(RADIANS(?)) * COS(RADIANS(h.latitude)) *
    COS(RADIANS(h.longitude) - RADIANS(?)) +
    SIN(RADIANS(?)) * SIN(RADIANS(h.latitude))
  )) AS distance_km
FROM hospitals h
JOIN resources r ON r.hospital_id = h.id AND r.resource_type = ?
HAVING distance_km <= ?
ORDER BY distance_km ASC;
```

---

## 4. Real-time layer (Socket.io)

- On connection (from `SocketContext.jsx`, wrapping the app in `app/layout.jsx`), client emits `join:hospital` if staff, and `join:city_feed` for everyone.
- `PATCH app/api/resources/[id]/route.js` → after DB write succeeds → `global.io.to('city_feed').emit('resource:update', payload)`.
- Referral created → `global.io.to('hospital_<target_id>').emit('referral:new', payload)`.
- Referral responded → `global.io.to('dispatcher_<user_id>').emit('referral:status', payload)`.

No polling anywhere in the frontend. Every live number on the map/dashboard comes from a socket event handler updating local state, confirmed against the initial REST fetch on page load. Client connects to the socket server with `io(process.env.NEXT_PUBLIC_SOCKET_URL)` — same origin as the app since server.js serves both.

---

## 5. Auto-escalation (real logic, not simulated)

`lib/escalation.js` exports a `startEscalationWatcher()` function, called once from `server.js` after `app.prepare()`. It runs a `setInterval` (every 15s) that queries:

```sql
SELECT * FROM referral_requests
WHERE status = 'pending' AND expires_at <= NOW();
```

For each expired row:
1. Mark it `expired`, insert into `referral_history`.
2. Run the nearby-hospital query again, excluding hospitals already tried (join against `referral_history` for this referral_id).
3. Create a new `referral_requests` row with `escalation_level + 1`, targeting the next-nearest hospital, set new `expires_at`.
4. Emit `referral:new` to that hospital's room.
5. If no hospital left within radius, mark `escalated` with a final `no_hospital_available` note and notify the dispatcher.

This is a real timer against real timestamps in MySQL — during the demo, set the timeout to something short (e.g. 60 seconds) so escalation is visible without waiting.

---

## 6. Frontend pages (already listed under `app/` above)

Each page is a client component (`'use client'`) where it needs interactivity/sockets, wrapped by `ProtectedRoute.jsx` for role gating. Leaflet needs `next/dynamic` with `ssr: false` since it touches `window` — import the map component that way in `app/map/page.jsx`.

`components/ResourceCounter.jsx` — the +/- control on the staff dashboard, calls the PATCH route, applies an optimistic local update, then reconciles against the socket event that comes back so it never drifts from the DB.

Marker color logic (real thresholds, computed from actual `available_count / total_count`):
- green: > 30% available
- amber: 10–30%
- red: < 10% or 0

---

## 7. Auth

- Passwords hashed with `bcrypt` (never plaintext, never reversible).
- JWT signed with `JWT_SECRET`, 8-hour expiry, payload = `{ id, role, hospital_id }`.
- `lib/auth.js` exports `verifyToken(request)` (reads the `Authorization` header, verifies, returns the payload or throws) and `requireRole(payload, ['hospital_staff'])`. Every route handler in `app/api/**/route.js` calls these at the top before touching the DB. Ownership check (`payload.hospital_id === resource.hospital_id`) prevents a staff account from editing another hospital's numbers.

---

## 8. Seed script (one-time, not a runtime mock)

`seed/seed.js` inserts 10–15 real hospital rows (name, real lat/lng of local hospitals for your city so the map looks legitimate) with starting resource counts, and one admin + one staff account per hospital. Run once with `node seed/seed.js`. After that, every change comes from an actual PATCH request through the UI — nothing is faked at render time.

---

## 9. Environment setup

```
# .env (single app, single server)
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=hospital_availability
JWT_SECRET=<random 32+ char string>
PORT=3000
NEXT_PUBLIC_SOCKET_URL=http://localhost:3000
```

`package.json` scripts point at the custom server instead of the default Next CLI:
```json
"scripts": {
  "dev": "node server.js",
  "build": "next build",
  "start": "NODE_ENV=production node server.js"
}
```

---

## 10. Build order

1. MySQL schema + seed script — verify data with a raw query before writing any API.
2. `server.js` custom server boots Next + Socket.io — confirm `npm run dev` serves the default Next page before adding routes.
3. Auth (`register`/`login` route handlers, `lib/auth.js`) — test with Postman/curl.
4. Hospitals + resources GET route handlers — confirm real data returns correctly.
5. Resource PATCH route handler + update log — confirm DB row changes.
6. Socket events wired through `global.io` — confirm two browser tabs sync on a PATCH, no refresh.
7. Frontend: login → dashboard → resource counter (full round trip working before touching the map).
8. Map view with live markers (`next/dynamic`, `ssr: false`).
9. Search + nearest-hospital query.
10. Referral create/respond flow, tested end-to-end with two logged-in staff accounts.
11. Escalation watcher — test with a short timeout to confirm it actually re-targets a second hospital.
12. Admin overview aggregation.
13. Deploy: MySQL on Railway/PlanetScale-compatible host, whole Next.js app (custom server) on Render or Railway — **not Vercel**, since Vercel won't keep `server.js` and Socket.io alive as a persistent process. Confirm the deployed socket connection works before demo day.

---

## 11. Definition of "done" for the demo

- Two browser windows logged in as different hospitals — updating a bed count in one reflects instantly in the other's map, with zero manual refresh.
- A referral sent from the dispatcher view shows up in real time on the target hospital's incoming queue.
- Letting a referral time out (short timeout set for demo) visibly creates a new request at the next hospital, provable by showing the `referral_history` rows.
- Every number shown on screen can be traced back to a row in MySQL — nothing is hardcoded in the frontend.
