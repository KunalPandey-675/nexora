<div align="center">
  <img src="./public/images/logo.png" alt="Nexora Logo" width="180" />

  <h1>Nexora</h1>
  <p><strong>Voice-Powered AI Learning Platform</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-16-black?logo=next.js&logoColor=white" alt="Next.js" />
    <img src="https://img.shields.io/badge/TypeScript-5-blue?logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-4-38B2AC?logo=tailwind-css&logoColor=white" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?logo=supabase&logoColor=white" alt="Supabase" />
    <img src="https://img.shields.io/badge/Clerk-Auth-6C47FF?logo=clerk&logoColor=white" alt="Clerk" />
    <img src="https://img.shields.io/badge/Vapi_AI-Voice-FF6B6B" alt="Vapi AI" />
  </p>

  <p>
    Master any subject through natural conversation with your own personalized AI tutor — no textbooks, no lectures, just talk and learn.
  </p>
</div>

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Environment Variables](#environment-variables)
  - [Running the App](#running-the-app)
- [Project Structure](#project-structure)
- [Pages & Routes](#pages--routes)
- [Deployment](#deployment)

---

## Overview

**Nexora** is a full-stack AI education platform that lets you create custom voice-powered AI mentors tailored to any subject and teaching style. Instead of passively consuming content, you engage in real, back-and-forth conversations with your mentor — ask questions, get explanations, and learn at your own pace.

Key highlights:

- **Conversational learning** — learn through natural voice dialogue powered by Vapi AI
- **Custom mentors** — configure name, subject, topic, voice, teaching style, and session duration
- **Session tracking** — pick up where you left off with full history
- **Subscription tiers** — Basic, Core Learner and Pro Learner with mentor, conversation and feature limits enforced per plan via Clerk

---

## Features

| Feature | Description |
|---|---|
| **AI Mentor Creation** | Build a personalized AI mentor with a custom name, subject, topic, voice, and teaching style |
| **Voice Sessions** | Have real-time voice conversations with your AI mentor powered by Vapi AI |
| **Mentor Library** | Browse all available mentors and filter by subject and topic |
| **Bookmark Mentors** | Save your favourite mentors for quick access |
| **Session History** | Track recently completed sessions from your dashboard |
| **Subscription Plans** | Free and premium tiers with mentor, conversation and feature limits (see [docs/QUICK_REFERENCE.md](docs/QUICK_REFERENCE.md#subscription-plans)) |
| **User Profiles** | Manage your account, created mentors, and session history |
| **Animated UI** | Smooth page transitions and animated stats powered by Framer Motion |

### Supported Subjects

`Mathematics` · `Language` · `Science` · `History` · `Coding` · `Economics` · `Other`

---

## Tech Stack

### Frontend
| Technology | Purpose |
|---|---|
| [Next.js 16](https://nextjs.org) | Full-stack React framework (App Router) |
| [TypeScript](https://www.typescriptlang.org) | Type-safe JavaScript |
| [Tailwind CSS v4](https://tailwindcss.com) | Utility-first styling |
| [Shadcn UI](https://ui.shadcn.com) + [Radix UI](https://www.radix-ui.com) | Accessible component primitives |
| [Framer Motion](https://www.framer.com/motion) | Animations and transitions |
| [Lottie React](https://github.com/LottieFiles/lottie-react) | Lottie animation support |
| [Lucide React](https://lucide.dev) | Icon library |
| [React Hook Form](https://react-hook-form.com) + [Zod](https://zod.dev) | Form management and validation |
| [Sonner](https://sonner.emilkowal.ski) | Toast notifications |

### Backend & Services
| Technology | Purpose |
|---|---|
| [Supabase](https://supabase.com) | PostgreSQL database and server-side data layer |
| [Clerk](https://clerk.com) | Authentication, user management, and subscription billing |
| [Vapi AI](https://vapi.ai) | Real-time voice AI conversations |

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org) v20.9 or later
- [npm](https://www.npmjs.com) / [yarn](https://yarnpkg.com) / [pnpm](https://pnpm.io)
- A [Supabase](https://supabase.com) project
- A [Clerk](https://clerk.com) application
- A [Vapi AI](https://vapi.ai) account

### Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com/your-username/nexora.git
   cd nexora
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

### Environment Variables

Copy `.env.example` to `.env.local` in the root of the project and fill in the values (see `.env.example` for details on obtaining each key):

```env
# Clerk Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
CLERK_SECRET_KEY=your_clerk_secret_key
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/

# Supabase
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY=your_supabase_publishable_key

# Vapi AI (private server-only key - never prefix with NEXT_PUBLIC_)
VAPI_API_KEY=your_vapi_private_api_key
```

Additional documentation lives in [`docs/`](./docs/README.md).

### Running the App

**Development**

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

**Production build**

```bash
npm run build
npm run start
```

**Lint**

```bash
npm run lint
```

---

## Project Structure

```
nexora/
├── app/                        # Next.js App Router
│   ├── page.tsx                # Landing page
│   ├── layout.tsx              # Root layout
│   ├── globals.css             # Global styles
│   ├── dashboard/              # User dashboard
│   ├── mentor/
│   │   ├── page.tsx            # Mentor library
│   │   ├── [id]/               # Individual mentor session
│   │   └── new-mentor/         # Create a new mentor
│   ├── profile/                # User profile
│   ├── sign-in/                # Clerk-powered auth
│   └── subscriptions/          # Subscription & pricing
├── components/                 # Shared React components
│   ├── ui/                     # Shadcn UI primitives
│   ├── MentorCard.tsx
│   ├── MentorForm.tsx
│   ├── MentorComponent.tsx
│   ├── Navbar.tsx
│   ├── SubjectFilter.tsx
│   └── ...
├── lib/
│   ├── actions/
│   │   ├── mentor.actions.ts   # Mentor/session/bookmark server actions (Supabase)
│   │   └── voice.actions.ts    # Server-side Vapi web call creation
│   ├── supabase.ts             # Supabase client (Clerk access token)
│   ├── vapi.sdk.ts             # Browser Vapi SDK instance (joins server-created calls)
│   ├── validation.ts           # Enums, id validation, input sanitizers
│   ├── rateLimit.ts            # In-memory per-user/IP rate limiting
│   ├── errorLogger.ts          # Logging utility
│   └── utils.ts                # cn helper + Vapi assistant config
├── types/                      # Global TypeScript types
├── public/
│   ├── images/                 # Static images (logo, etc.)
│   └── icons/                  # SVG icons
├── constants/                  # App-wide constants
├── proxy.ts                    # Clerk middleware / protected routes
└── next.config.ts              # Security headers + image config
```

---

## Pages & Routes

| Route | Description | Auth Required |
|---|---|---|
| `/` | Landing page with hero, stats, features, and pricing | No |
| `/dashboard` | Personal dashboard with recent sessions | Yes |
| `/mentor` | Full mentor library with subject/topic filtering | No |
| `/mentor/[id]` | Live voice session with a specific AI mentor | Yes |
| `/mentor/new-mentor` | Create and configure a new AI mentor | Yes |
| `/profile` | View and manage your profile and mentors | Yes |
| `/subscriptions` | View and manage subscription plans | Yes |
| `/sign-in` | Sign in / Sign up (Clerk) | No |

---

## Deployment

The simplest way to deploy Nexora is with [Vercel](https://vercel.com):

1. Push your repository to GitHub
2. Import the project on [vercel.com/new](https://vercel.com/new)
3. Add all environment variables from `.env.local` to the Vercel project settings
4. Deploy

Vercel will automatically handle builds on every push to `main`.

---

<div align="center">
  <p>Built with Next.js · Supabase · Clerk · Vapi AI</p>
</div>
