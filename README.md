# TaskFlow — Task Management Application

A production-ready, full-stack task management application built with **Next.js 15**, **MongoDB**, and **Tailwind CSS**. Features JWT authentication stored in HTTP-only cookies, AES-256 payload encryption, Zod validation, and a clean responsive UI.

---

## Live Demo

- **Live URL**: _[to be updated after deployment]_
- **GitHub Repository**: _[to be updated]_

---

## Tech Stack

| Layer        | Technology                          |
| ------------ | ----------------------------------- |
| Framework    | Next.js 15 (App Router)             |
| Language     | TypeScript                          |
| Database     | MongoDB (Mongoose ODM)              |
| Auth         | JWT (jose) + HTTP-only cookies      |
| Encryption   | AES-256-CBC (Node.js crypto)        |
| Hashing      | bcryptjs (12 salt rounds)           |
| Validation   | Zod                                 |
| Styling      | Tailwind CSS 4                      |
| Deployment   | Vercel + MongoDB Atlas              |

---

## Architecture

```
src/
├── app/                          # Next.js App Router
│   ├── api/                      # REST API routes
│   │   ├── auth/
│   │   │   ├── register/route.ts # POST — User registration
│   │   │   ├── login/route.ts    # POST — User login
│   │   │   ├── logout/route.ts   # POST — User logout
│   │   │   └── me/route.ts       # GET  — Current user
│   │   └── tasks/
│   │       ├── route.ts          # GET (list) / POST (create)
│   │       └── [id]/route.ts     # GET / PUT / DELETE by ID
│   ├── dashboard/                # Protected dashboard page
│   ├── login/                    # Login page
│   ├── register/                 # Registration page
│   └── page.tsx                  # Landing page
├── components/                   # Reusable UI components
│   ├── Navbar.tsx
│   ├── TaskCard.tsx
│   ├── TaskForm.tsx
│   └── Pagination.tsx
├── context/
│   └── AuthContext.tsx            # Client-side auth state
├── lib/                          # Shared utilities
│   ├── db.ts                     # MongoDB connection (singleton)
│   ├── auth.ts                   # JWT sign/verify, cookie helpers
│   ├── encryption.ts             # AES-256-CBC encrypt/decrypt
│   ├── validation.ts             # Zod schemas
│   └── api-response.ts           # Standardized API responses
├── models/                       # Mongoose models
│   ├── User.ts
│   └── Task.ts
└── middleware.ts                  # Route protection middleware
```

### Key Design Decisions

1. **Next.js App Router** — Unified full-stack framework; API routes and pages in one codebase.
2. **HTTP-only cookies** — JWT tokens are never exposed to JavaScript, mitigating XSS.
3. **jose library** — Used in Edge-compatible middleware (jsonwebtoken is Node.js-only).
4. **MongoDB with Mongoose** — Schema validation at DB layer; compound indexes for performance.
5. **AES-256-CBC encryption** — Sensitive response fields (description, email) are encrypted in transit.
6. **Zod validation** — Every input is validated server-side before processing.
7. **Singleton DB connection** — Cached across hot reloads in development.

---

## Security Implementation

| Feature               | Implementation                                              |
| --------------------- | ----------------------------------------------------------- |
| Password hashing      | bcryptjs with 12 salt rounds (pre-save Mongoose hook)       |
| JWT storage           | HTTP-only, Secure, SameSite=Lax cookies (7-day expiry)      |
| Payload encryption    | AES-256-CBC with random IV for description/email fields     |
| Input validation      | Zod schemas on all endpoints; regex sanitization for search |
| Authorization         | Every task query filters by `userId` from JWT               |
| SQL/NoSQL injection   | Mongoose parameterized queries; regex characters escaped    |
| Middleware protection  | Next.js middleware redirects unauthenticated users          |

---

## Setup Instructions

### Prerequisites

- Node.js >= 18
- MongoDB (local or Atlas)
- npm

### Installation

```bash
# Clone the repository
git clone <repo-url>
cd task-manager

# Install dependencies
npm install

# Configure environment variables
cp .env.example .env.local
# Edit .env.local with your values
```

### Environment Variables

| Variable             | Description                                      |
| -------------------- | ------------------------------------------------ |
| `MONGODB_URI`        | MongoDB connection string                        |
| `JWT_SECRET`         | Secret key for JWT signing (min 32 characters)   |
| `ENCRYPTION_KEY`     | 64-char hex string for AES-256 encryption        |
| `NEXT_PUBLIC_APP_URL`| Application URL                                  |
| `NODE_ENV`           | `development` or `production`                    |

### Generate Encryption Key

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Build for Production

```bash
npm run build
npm start
```

---

## API Documentation

All responses follow this structure:

```json
// Success
{
  "success": true,
  "data": { ... },
  "meta": { ... }
}

// Error
{
  "success": false,
  "error": "Error message",
  "details": [...]
}
```

### Authentication Endpoints

#### POST `/api/auth/register`

Register a new user.

**Request:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "SecurePass1"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "507f1f77bcf86cd799439011",
      "name": "John Doe",
      "email": "<AES-encrypted>",
      "createdAt": "2026-02-26T10:00:00.000Z"
    }
  }
}
```

#### POST `/api/auth/login`

Authenticate a user.

**Request:**
```json
{
  "email": "john@example.com",
  "password": "SecurePass1"
}
```

**Response (200):** Same structure as register. Sets `auth_token` HTTP-only cookie.

#### POST `/api/auth/logout`

Clears the authentication cookie.

**Response (200):**
```json
{
  "success": true,
  "data": { "message": "Logged out successfully" }
}
```

#### GET `/api/auth/me`

Get currently authenticated user.

**Response (200):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "507f1f77bcf86cd799439011",
      "name": "John Doe",
      "email": "john@example.com",
      "createdAt": "2026-02-26T10:00:00.000Z"
    }
  }
}
```

### Task Endpoints (All require authentication)

#### GET `/api/tasks`

List tasks with pagination, filtering, and search.

**Query Parameters:**

| Param     | Type   | Default     | Description                                |
| --------- | ------ | ----------- | ------------------------------------------ |
| page      | number | 1           | Page number                                |
| limit     | number | 10          | Items per page (1-100)                     |
| status    | string | —           | Filter: `todo`, `in-progress`, or `done`   |
| search    | string | —           | Search by title (case-insensitive)         |
| sortBy    | string | `createdAt` | Sort field: `createdAt`, `title`, `status` |
| sortOrder | string | `desc`      | Sort direction: `asc` or `desc`            |

**Example:** `GET /api/tasks?page=1&limit=10&status=todo&search=deploy`

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "507f1f77bcf86cd799439011",
      "title": "Deploy application",
      "description": "<AES-encrypted>",
      "status": "todo",
      "createdAt": "2026-02-26T10:00:00.000Z",
      "updatedAt": "2026-02-26T10:00:00.000Z"
    }
  ],
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 25,
      "totalPages": 3,
      "hasNext": true,
      "hasPrev": false
    }
  }
}
```

#### POST `/api/tasks`

Create a new task.

**Request:**
```json
{
  "title": "Deploy application",
  "description": "Deploy to Vercel with environment variables",
  "status": "todo"
}
```

**Response (201):** Returns the created task with encrypted description.

#### GET `/api/tasks/:id`

Get a single task by ID.

**Response (200):** Returns a single task object.

#### PUT `/api/tasks/:id`

Update a task. All fields are optional.

**Request:**
```json
{
  "title": "Updated title",
  "status": "done"
}
```

**Response (200):** Returns the updated task.

#### DELETE `/api/tasks/:id`

Delete a task.

**Response (200):**
```json
{
  "success": true,
  "data": { "message": "Task deleted successfully" }
}
```

### Error Responses

| Status | Meaning                                |
| ------ | -------------------------------------- |
| 400    | Bad request / Invalid input            |
| 401    | Not authenticated                      |
| 404    | Resource not found                     |
| 409    | Conflict (e.g., email already exists)  |
| 422    | Validation error                       |
| 500    | Internal server error                  |

---

## Deployment (Vercel)

1. Push code to GitHub
2. Import project in [Vercel](https://vercel.com)
3. Set environment variables in Vercel dashboard
4. Deploy — Vercel auto-detects Next.js

### MongoDB Atlas Setup

1. Create a free cluster at [mongodb.com/atlas](https://www.mongodb.com/atlas)
2. Create a database user
3. Whitelist `0.0.0.0/0` for Vercel's dynamic IPs
4. Get the connection string and set as `MONGODB_URI`

---

## License

MIT
