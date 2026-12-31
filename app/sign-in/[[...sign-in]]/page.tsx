import { SignIn } from '@clerk/nextjs'
import type { Metadata } from 'next'
import { NOINDEX_ROBOTS } from '@/lib/site'

export const metadata: Metadata = {
    title: 'Sign In',
    robots: NOINDEX_ROBOTS,
}

export default function Page() {
    return <main className='flex justify-center items-center'>

        <SignIn />
    </main>
}
