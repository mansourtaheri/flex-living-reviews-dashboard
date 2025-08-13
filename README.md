# Flex Living – Reviews Dashboard

## Overview
A **Next.js 15 (App Router)** application for managing and displaying property reviews.

It includes:
- **Manager Dashboard** at `/dashboard` – Filter, sort, and approve reviews per property.
- **Public Property Page** at `/property/<listingId>` – Displays only approved reviews.
- Mocked **Hostaway** reviews seeded locally with SQLite.

---

## Features
### API Endpoints
- `GET /api/reviews/hostaway` – Fetch all normalized reviews.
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
- Per-property performance summaries with sparklines.

### Property Page
- Displays average rating.
- Lists all approved guest reviews.
- Optional category breakdown.

---

## Project Files

### Required Files
1. Source Code:
   - `/src` Application code
   - `/public` Static assets
   - `/prisma` Database schema, seeds, and migrations
     - `schema.prisma` - Database schema
     - `seed.ts` - Sample data
     - `migrations/` - Database migrations

2. Configuration Files:
   - `package.json` - Project dependencies and scripts
   - `tsconfig.json` - TypeScript configuration
   - `next.config.ts` - Next.js configuration
   - `postcss.config.mjs` - PostCSS configuration
   - `eslint.config.mjs` - ESLint configuration
   - `.gitignore` - Git ignore rules
   - `README.md` - Project documentation


---

## Getting Started

### Prerequisites
- Node.js (latest LTS version recommended)
- npm (comes with Node.js)

### 1. Clone & Install
```bash
git clone < https://github.com/mansourtaheri/flex-living-reviews-dashboard.git >
cd < flex-living-reviews-dashboard >
npm install
```

### 2. Environment Setup
Create a `.env` file in the project root:
```
DATABASE_URL="file:./dev.db"
```

### 3. Database Setup
Initialize the database with sample data:
```bash
npx prisma migrate dev --name init
npx prisma db seed
```

### 4. Start Development Server
```bash
npm run dev
```

### 5. Access the Application
- Dashboard: http://localhost:3000/dashboard
- Example Property Page: http://localhost:3000/property/listing_7453

---

## Tech Stack
- **Frontend:** Next.js 15, TypeScript, TailwindCSS
- **Database:** Prisma + SQLite
- **Validation:** Zod-ready normalization

---

## Notes
- Server runs on port 3000 by default.
- Code changes auto- reload in development.
- SQLite DB is local and resets when re-seeded.
---