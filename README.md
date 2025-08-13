# Flex Living – Reviews Dashboard

## Overview
This is a **Next.js 15 (App Router)** project for managing and displaying property reviews.

It includes:
- **Manager Dashboard** at `/dashboard` – Filter, sort, and approve reviews per property.
- **Public Property Page** at `/property/<listingId>` – Displays only approved reviews.
- Mocked **Hostaway** reviews seeded locally with SQLite.

---

## Features
### API Endpoints
- `GET /api/reviews/hostaway` – All reviews (normalized).
- `POST /api/reviews/approve` – Approve/unapprove a review.
- `GET /api/reviews/approved?listingId=...` – Approved reviews for a single property.

### Dashboard
- Search by listing name, guest name, or review text.
- **Filter by**:
  - Approval status (approved/unapproved)
  - Minimum rating
  - Channel
  - Date range
  - Category
- **Sort by**:
  - Date (newest/oldest first)
  - Rating (highest/lowest first)
- Approve/unapprove reviews with a single click.
- **Per-property filtering and sorting** to focus on individual listings.
- **Spot trends or recurring issues** via category breakdowns and sorting/filtering.
- View per-property performance summaries with sparklines.

### Property Page
- Displays average rating.
- Lists all approved guest reviews.
- Shows category breakdown if available.

---

## Tech Stack
- **Frontend:** Next.js 15, TypeScript, TailwindCSS
- **Database:** Prisma + SQLite
- **Validation:** Zod-ready normalization (kept simple for demo)

---

## Getting Started

### 1. Clone & Install
```bash
git clone <your-repo-url>
cd <your-project-folder>
npm install

### 2. Environment Setup
###Create a .env file in the project root and add:

DATABASE_URL="file:./dev.db"

###3. Database Setup

npx prisma migrate dev --name init
npx prisma db seed

###4.Start Development Server
npm run dev

###Open the app in your browser:

Dashboard: http://localhost:3000/dashboard

Example Property Page: http://localhost:3000/property/<listingId>

###Notes
##If port 3000 is busy, Next.js will choose another (e.g., 3002).