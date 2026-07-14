# SecureBank

SecureBank is a secure online banking web application built as a bachelor's thesis project. It demonstrates modern authentication and account-security practices — password hashing, JSON Web Tokens, two-factor authentication (TOTP) and facial-recognition login — on top of a full-stack Next.js application.

## Features

- **Secure authentication** with NextAuth (Auth.js) and session handling via signed JWTs (`jose`).
- **Password hashing** using `bcryptjs` — plaintext passwords are never stored.
- **Two-factor authentication (2FA)** using TOTP (`speakeasy`) with QR-code enrolment (`qrcode`) for authenticator apps such as Google Authenticator.
- **Facial-recognition login** powered by `face-api.js` as an additional biometric factor.
- **PostgreSQL database** accessed through the Prisma ORM with the native `pg` adapter.
- **Modern UI** built with the Next.js App Router, React 19 and Tailwind CSS.

## Tech stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript |
| UI | React 19, Tailwind CSS 4 |
| Auth | NextAuth v5, `jose` (JWT), `bcryptjs` |
| 2FA / Biometrics | `speakeasy`, `qrcode`, `face-api.js` |
| Database | PostgreSQL + Prisma ORM |

## Getting started

### Prerequisites

- Node.js 18+ and npm
- A PostgreSQL database

### Installation

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (see below)
cp .env.example .env

# 3. Apply the database schema
npx prisma migrate dev

# 4. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Environment variables

Create a `.env` file in the project root. Example:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/securebank"
AUTH_SECRET="your-random-secret"
```

> **Note:** `.env` is excluded from version control via `.gitignore`. Never commit real credentials.

## Available scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Run the production build |
| `npm run lint` | Run ESLint |

## Project status

This project was developed as a bachelor's thesis and is intended for educational and demonstration purposes.

## License

This project is provided for academic use. See the repository for details.
