# Swiggy Campus – SplitCart

**Food for Thought Challenge 2.0 (Phase 2 Interactive Prototype)**

> **Your cravings. Your budget. One group order.**

SplitCart enables college students on the same campus to combine small ₹40–₹60 meals into a single consolidated food order—unlocking restaurant minimum-order thresholds and saving delivery charges while ensuring **every student pays strictly for their own items**.

---

## Core User Journey

1. **Landing Page** — Swiggy Campus branding, concise value proposition, live ₹50 + ₹40 + ₹35 + ₹45 = ₹170 SplitCart breakdown, 3-step guide, and instant CTAs (`Create a Group` / `Join a Group`).
2. **Campus Dashboard** — Browse active campus group orders with real food photography, target progress bars, participant stacks, live countdown timers, pickup location filters, and quick join/create actions.
3. **Create Group** — Pick from 6 campus-favorite restaurants, browse full menus with food photos & ₹25–₹80 pricing, add your starter items, configure target amount & common campus pickup point, and generate a shareable 6-character invite code & link (`?code=XXX`).
4. **Join Group & Live Group Cart Room** — Join via invite code or dashboard, see all participants and their individual subtotals, add/remove your personal items with real-time group total updates, switch student profiles to test multi-student ordering, or leave a group cleanly.
5. **Individual Checkout** — Strict payment isolation: each student sees **only their own items and payable amount** (never asked to pay for the group). Supports simulated UPI and demo card payments with realistic loading states, receipts, and a live side panel showing every participant's payment status.
6. **Group Order Confirmation & Simulated Delivery Tracking** — Displays combined group value, minimum target status, individual payment receipts for all participants, consolidated order confirmation with a 4-digit Pickup OTP, simulated 4-stage campus delivery timeline, rider card, and common campus pickup location details.

---

## Architecture & Swiggy MCP Readiness

- **Frontend Stack**: React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide React
- **State & Persistence**: React Context (`src/context/SplitCartContext.tsx`) with `localStorage` persistence (`swiggy_campus_splitcart_groups_v1`) and 1-second live countdown timers
- **Pure Cart Calculations**: Tested math engine (`src/utils/calculations.ts` + Vitest unit tests in `src/utils/calculations.test.ts`)
- **Swiggy MCP Integration Layer**: `src/services/swiggyAdapter.ts` defines `ISwiggyCommerceProvider`, isolating restaurant search, menus, group cart synchronization, simulated payment verification, and consolidated order dispatch behind a clean adapter contract ready to swap in a live Swiggy MCP server in future phases.

> **Disclaimer**: Payments, delivery partners, and order tracking in this prototype are fully simulated for demonstration purposes and are not connected to Swiggy's live production systems.

---

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### Scripts

- `npm run dev` — Start local development server
- `npm run build` — Type-check (`tsc -b`) and create production build
- `npm test` — Run Vitest calculation unit tests
- `npm run preview` — Preview production build locally
