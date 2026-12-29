import RecentlyCompleted from "@/components/RecentlyCompleted"
import RecentlyCreated from "@/components/RecentlyCreated"
import RecentSessions from "@/components/RecentSessions"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { getBookmarkedMentors, getBookmarkedMentorIds, getUserMentors, getUserSessions, getUserPlan } from "@/lib/actions/mentor.actions"
import { currentUser } from "@clerk/nextjs/server"
import { BookAudio, CircleCheckBig, Sparkles } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { redirect } from "next/navigation"
import { Suspense } from "react"
import { DashboardSectionSkeleton } from "@/components/skeletons"

async function ProfileContent() {
  const user = await currentUser()
  if (!user) redirect('/sign-in')

  const [mentors, sessionHistory, bookmarkedMentors, bookmarkedIds, plan] = await Promise.all([
    getUserMentors(),
    getUserSessions(100),
    getBookmarkedMentors(),
    getBookmarkedMentorIds(),
    getUserPlan(),
  ])

  const completedCount = sessionHistory.filter(
    (session) => session.status === 'completed' || session.status === 'legacy'
  ).length

  return (
    <>
      <section className="flex justify-between gap-6 max-sm:flex-col items-center animate-fade-in-up">
        <div className="flex gap-4 items-center">
          <Image 
            src={user.imageUrl} 
            alt={user.firstName!} 
            width={96} 
            height={96} 
            className="rounded-2xl shadow-[0_2px_8px_rgba(0,0,0,0.06)] border border-border-subtle" 
          />
          <div className="flex flex-col gap-1">
            <h1 className="font-bold text-2xl tracking-tight text-text-primary">
              {user.firstName} {user.lastName}
            </h1>
            <p className="text-sm text-text-tertiary">
              {user.emailAddresses[0].emailAddress}
            </p>
            <div className="flex items-center gap-2 mt-1">
              <Badge
                variant={plan.name === 'Pro Learner' ? 'default' : 'secondary'}
                className={plan.name === 'Pro Learner' ? 'bg-cta-gold text-black border-0' : ''}
              >
                {plan.name === 'Pro Learner' && <Sparkles size={10} />}
                {plan.name}
              </Badge>
              {!plan.isFinal && (
                <Link
                  href="/subscriptions"
                  className="text-xs font-medium text-accent-blue hover:underline underline-offset-2 transition-colors"
                >
                  Upgrade plan
                </Link>
              )}
            </div>
          </div>
        </div>
        <div className="flex gap-3">
          <div className="border border-border-subtle rounded-2xl p-4 gap-2 flex flex-col h-fit bg-surface-raised shadow-[0_1px_3px_rgba(0,0,0,0.04)] min-w-30">
            <div className="flex gap-2 items-center text-accent-blue">
              <CircleCheckBig size={16} />
              <p className="text-xl font-bold text-text-primary">{completedCount}</p>
            </div>
            <div className="text-xs text-text-tertiary font-medium">Completed</div>
          </div>
          <div className="border border-border-subtle rounded-2xl p-4 gap-2 flex flex-col h-fit bg-surface-raised shadow-[0_1px_3px_rgba(0,0,0,0.04)] min-w-30">
            <div className="flex gap-2 items-center text-cta-gold">
              <BookAudio size={16} />
              <p className="text-xl font-bold text-text-primary">{mentors.length}</p>
            </div>
            <div className="text-xs text-text-tertiary font-medium">Mentors</div>
          </div>
        </div>
      </section>
      <Accordion type="multiple" className="animate-fade-in-up animate-delay-200">
        <AccordionItem value="recent" className="border-border-subtle">
          <AccordionTrigger className="text-xl font-semibold text-text-primary hover:no-underline">Recent Sessions</AccordionTrigger>
          <AccordionContent>
            <RecentSessions sessions={sessionHistory} limit={10} />
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="mentors" className="border-border-subtle">
          <AccordionTrigger className="text-xl font-semibold text-text-primary hover:no-underline">My Mentors {`(${mentors.length})`}</AccordionTrigger>
          <AccordionContent>
            <RecentlyCompleted mentors={mentors} />
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="bookmarks" className="border-border-subtle">
          <AccordionTrigger className="text-xl font-semibold text-text-primary hover:no-underline">Bookmarked Mentors {`(${bookmarkedMentors.length})`}</AccordionTrigger>
          <AccordionContent>
            <RecentlyCreated mentors={bookmarkedMentors as Mentor[]} bookmarkedIds={bookmarkedIds} />
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </>
  )
}

const Profile = async () => {
  return (
    <main className='lg:w-3/4'>
      <Suspense fallback={<DashboardSectionSkeleton />}>
        <ProfileContent />
      </Suspense>
    </main>
  )
}

export default Profile
