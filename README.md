# Mini Flashcard App (Full-Stack Japanese Study Deck)

A full-stack flashcard web application built for studying Japanese vocabulary (Kanji, Hiragana, Meaning). Features JWT authentication, PostgreSQL persistence, Redis Cache-Aside strategy, decoupled cloud deployment, and automated CI/CD.

## Live Demo
- **Frontend (Vercel):** `https://mini-flashcard-app.vercel.app`
- **Backend API (Render):** `https://mini-flashcard-api.onrender.com`

> *Note: The backend runs on Render's Free Tier, so the first request after inactivity may take 30–50 seconds to wake up.*

---

## System Architecture

```mermaid
flowchart LR
    User([User Browser]) -->|HTTPS| FE[Frontend: Next.js<br/>Hosted on Vercel]
    FE -->|REST API + JWT<br/>CORS Protected| BE[Backend: Express.js<br/>Hosted on Render]
    BE -->|1. Check Cache| Redis[(Upstash Redis<br/>TTL: 60s)]
    BE -->|2. Cache Miss / Write| DB[(Supabase PostgreSQL)]
```

---

## Key Features
- **Authentication & Security:** User registration and login using `bcryptjs` password hashing and stateless **JWT** (`Authorization: Bearer <token>`).
- **Performance Caching (Cache-Aside Pattern):** Reduces database load by caching flashcard decks in **Upstash Redis** for 60 seconds and invalidating the cache automatically when new cards are added.
- **Live Data Source Indicator:** Displays whether the current deck was served from `PostgreSQL Database` or `Redis Cache`.
- **Production CORS Configuration:** Restricted Cross-Origin Resource Sharing strictly to the deployed Vercel domain.
- **Automated CI/CD:** GitHub Actions verifies the Next.js production build on every push/PR to `main`, while Render and Vercel auto-deploy changes on commit.

---

## Tech Stack
| Layer | Technology |
| :--- | :--- |
| **Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS |
| **Backend** | Node.js, Express.js |
| **Database** | PostgreSQL (Supabase) |
| **Caching** | Redis (Upstash) |
| **Auth** | JWT (`jsonwebtoken`), `bcryptjs` |
| **DevOps & Hosting** | Vercel (Frontend), Render (Backend), GitHub Actions (CI) |

---

## Screenshots
### Dashboard & Flashcards
![Dashboard](./docs/dashboard.png)

### Login Page
![Login](./docs/login.png)

---

## Local Setup

### 1. Clone the repository
```bash
git clone [https://github.com/INAnunda/mini-flashcard-app.git](https://github.com/INAnunda/mini-flashcard-app.git)
cd mini-flashcard-app
```

### 2. Backend Setup (`/backend`)
```bash
cd backend
npm install
```
Create `backend/.env`:
```env
PORT=5000
DATABASE_URL=your_supabase_postgresql_url
REDIS_URL=your_upstash_redis_url
JWT_SECRET=your_secret_key
FRONTEND_URL=http://localhost:3000
```
Run the backend server:
```bash
npm run dev
```

### 3. Frontend Setup (Root)
```bash
cd ..
npm install
```
Create `.env.local`:
```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```
Run the frontend:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.



## Demo Account (For Testing)
Since public registration is not yet enabled on the UI, please use the following test account to log in and explore the app:

- **Email:** `ananda@test.com`
- **Password:** `mypassword123`