# HealthX — Real-Time Hospital Bed and ICU Availability System
**Project ID:** `PS:SW-07`

HealthX is a production-grade municipal emergency bed, ICU, ventilator, and ambulance tracking system with zero runtime mocks, automated referral auto-escalation, live Haversine geospatial proximity routing, and persistent WebSocket event synchronization.

---

## 🌟 Key Features

1. **Persistent WebSocket Synchronization (`Socket.io`)**:
   - Custom Node server (`server.js`) hosts Next.js App Router and attaches Socket.io to the exact same HTTP server.
   - Resource updates directly write to MySQL `resources` and `resource_update_log`, immediately broadcasting to the `city_feed` room.

2. **Automated Patient Referral Escalation (`lib/escalation.js`)**:
   - Background daemon runs every 15 seconds querying for pending referrals whose expiration timestamp has elapsed.
   - Automatically records expired history, computes the next nearest hospital with confirmed capacity via Haversine distance, increments `escalation_level`, and pushes the request to the new facility.

3. **Haversine Geospatial Facility Routing (`/api/hospitals/nearby`)**:
   - Real mathematical Haversine calculations directly executed in SQL to rank nearby facilities with active resource availability.

4. **Auditable Resource Logging**:
   - Every single adjustment to capacity creates a row in `resource_update_log`, recording timestamp, staff ID, previous count, and new count.

5. **Interactive Mapping & Color Coding (`/map`)**:
   - Leaflet-powered GIS map with dynamic status markers:
     - 🟢 **Green**: &gt; 30% available capacity (Optimal)
     - 🟡 **Amber**: 10% – 30% available capacity (Constrained)
     - 🔴 **Red**: &lt; 10% available capacity (Critical Shortage)

---

## 📦 Tech Stack

- **Framework:** Next.js 14 (App Router) + React 18
- **Styling:** Tailwind CSS + Lucide Icons
- **Server:** Node.js HTTP Server + Socket.io 4.8
- **Database:** MySQL with `hos_` table prefixes (`hos_hospitals`, `hos_users`, `hos_resources`, `hos_resource_update_log`, `hos_referral_requests`, `hos_referral_history`)
- **Authentication:** JWT (JSON Web Tokens) + `bcryptjs`
- **Mapping:** Leaflet GIS (dynamic client import with SSR disabled)

---

## 🚀 Getting Started

### 1. Configure Environment Variables
Verify or edit `.env`:
```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=YOUR_MYSQL_PASSWORD
DB_NAME=hospital_availability
JWT_SECRET=super_secret_jwt_key_healthx_2026_secure_key
PORT=3000
NEXT_PUBLIC_SOCKET_URL=http://localhost:3000
```

### 2. Initialize and Seed the Database
- **Option A (Default Sample Data):**
  ```bash
  npm run seed
  ```
- **Option B (Fetch Real Hospitals Worldwide via OpenStreetMap):**
  ```bash
  # Import real hospitals in Bengaluru (or any city)
  npm run import:hospitals -- --city "Bengaluru" --limit 25

  # Import real hospitals for other cities (e.g. Mumbai, Delhi, London, New York)
  npm run import:hospitals -- --city "Mumbai" --limit 30
  ```

### 3. Real-Time EHR / Hospital HIS Webhook API
External Hospital Information Systems (HIS / EHR / HL7 FHIR) can automatically sync live bed occupancy in real-time by sending a POST request to:
```http
POST /api/webhooks/bed-sync
Headers:
  x-api-key: healthx_ehr_live_sync_key_2026
  Content-Type: application/json

Payload:
{
  "hospital_id": 1,
  "resources": [
    { "type": "icu_bed", "available": 8, "total": 25 },
    { "type": "general_bed", "available": 45, "total": 120 },
    { "type": "ventilator", "available": 3, "total": 15 },
    { "type": "ambulance", "available": 4, "total": 8 }
  ],
  "source": "EPIC_EHR_AUTOMATED_SYNC"
}
```

### 4. Start the Application
Run the custom Next.js + Socket.io server:
```bash
npm run dev
```
Open your browser at [http://localhost:3000](http://localhost:3000).

---

## 🔑 Pre-Seeded Demo Accounts

| Role | Email | Password | Scope / Hospital |
|---|---|---|---|
| **Hospital Staff** | `staff1@healthx.org` | `password123` | Metro General Hospital |
| **Hospital Staff** | `staff2@healthx.org` | `password123` | Apollo Trauma & Multi-Specialty |
| **Emergency Dispatcher** | `dispatcher@healthx.org` | `dispatch123` | Central Emergency Dispatch |
| **System Administrator** | `admin@healthx.org` | `admin123` | City-wide Oversight & Provisioning |

*(Staff accounts `staff1@healthx.org` through `staff10@healthx.org` exist for all 10 seeded hospitals).*

---

## 🎬 How to Demo End-to-End

### Demo 1: Zero-Polling Live Resource Updates
1. Open **Browser Window A** and log in as `staff1@healthx.org` (`/dashboard`).
2. Open **Browser Window B** in Incognito or separate browser and visit `/map`.
3. In Window A, increment or decrement the available ICU Beds or Ventilators.
4. **Result:** Window B updates instantly on the live map and sidebar without refreshing.

### Demo 2: Emergency Referral & Live Acceptance
1. In Window B, log in as `dispatcher@healthx.org` and go to `/search`.
2. Search for nearest ICU beds and click **"Initiate Referral"** targeting *Metro General Hospital* (1-minute timeout).
3. In Window A (Staff 1), notice the **red alert notification toast** and incoming referral card appear instantly.
4. Click **"Accept & Reserve Bed"** in Window A.
5. **Result:** Dispatcher tracker (`/referrals/mine`) updates to "Accepted", and Metro General's available count automatically decrements by 1 with an audit log created!

### Demo 3: Auto-Escalation Timeout
1. Dispatcher sends a referral with a 1-minute timeout to a facility.
2. Let the timer expire without accepting.
3. **Result:** The escalation background daemon (`lib/escalation.js`) logs the timeout in `referral_history`, finds the next nearest hospital with available capacity, increments `escalation_level`, and pushes the request to the new hospital's queue in real time.
