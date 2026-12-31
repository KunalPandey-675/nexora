import MentorForm from '@/components/MentorForm'
import PlanBadge from '@/components/PlanBadge'
import { newMentorPermissions } from '@/lib/actions/mentor.actions'
import { auth } from '@clerk/nextjs/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import React from 'react'
import type { Metadata } from 'next'
import { NOINDEX_ROBOTS } from '@/lib/site'

// Signed-in view; never indexed.
export const metadata: Metadata = {
  title: 'Create an AI Mentor',
  robots: NOINDEX_ROBOTS,
}

const page = async () => {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const capacity = await newMentorPermissions()
  const unlimited = capacity.mentorLimit === null

  return (
    <main className="items-center justify-center min-h-[calc(100vh-200px)]">
      {capacity.canCreate ? (
        <article className="w-full max-w-3xl mx-auto flex flex-col gap-8 animate-fade-in-up">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold max-sm:text-2xl tracking-tight text-text-primary">Create Your AI Mentor</h1>
              <PlanBadge tier={capacity.tier} name={capacity.planName} />
            </div>
            <p className="text-text-secondary text-sm leading-relaxed">
              Design a personalized AI mentor to guide your learning journey. Choose the subject, teaching style, and voice that works best for you.
            </p>
            <p className="text-xs font-medium text-text-tertiary">
              {unlimited
                ? 'Unlimited mentor slots on your plan'
                : `${capacity.mentorsUsed} of ${capacity.mentorLimit} mentor slots used — ${capacity.remaining} remaining`}
            </p>
          </div>
          <div className="rounded-2xl border border-border-subtle bg-surface-raised p-8 max-sm:p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
            <MentorForm />
          </div>
        </article>
      ) : (
        <article className="mentor-limit animate-fade-in-up max-w-2xl mx-auto">
          <div className="cta-badge text-sm font-semibold">Upgrade your plan</div>
          <h1 className="text-4xl max-sm:text-2xl tracking-tight text-text-primary">You&apos;ve Reached Your Limit</h1>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <PlanBadge tier={capacity.tier} name={capacity.planName} />
            <span className="text-sm font-semibold text-text-secondary">
              {capacity.mentorsUsed} of {capacity.mentorLimit} mentors used
            </span>
          </div>
          <p className="text-sm text-text-secondary max-w-lg leading-relaxed">
            You&apos;ve used all {capacity.mentorLimit} mentor slots on {capacity.planName}. Upgrade to create more
            mentors and unlock premium features.
          </p>
          <Link
            href="/subscriptions"
            className="btn-primary w-full max-w-md justify-center py-3 mt-4 transition-all duration-300"
          >
            Upgrade My Plan
          </Link>
        </article>
      )}
    </main>
  )
}

export default page
