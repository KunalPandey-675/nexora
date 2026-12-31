import type { Metadata } from "next";
import Link from "next/link";
import ContentPage from "@/components/ContentPage";
import EmailLink from "@/components/EmailLink";
import { pageMetadata } from "@/lib/page-metadata";

const title = "Contact Nexora — Support & Questions";
const description =
  "Get in touch with the Nexora team for help with AI mentors, subscriptions, or feedback. Find the right resource or email us directly.";

export const metadata: Metadata = pageMetadata({
  title,
  description,
  path: "/contact",
});

export default function ContactPage() {
  return (
    <ContentPage
      eyebrow="Contact"
      title="Contact Nexora"
      intro="Questions about AI mentors, your account, or plans? Here is the fastest way to reach us."
      path="/contact"
    >
      <section>
        <h2>Email us</h2>
        <p>
          Write to <EmailLink /> for support, feedback, partnership enquiries, or anything else.
        </p>
        <p>Based in San Francisco, CA.</p>
      </section>

      <section>
        <h2>Find answers faster</h2>
        <ul>
          <li>
            <Link href="/#faq">Frequently asked questions</Link> — how AI mentors work, what
            each plan includes, and which subjects you can learn.
          </li>
          <li>
            <Link href="/#pricing">Pricing and plans</Link> — compare the Basic, Core Learner,
            and Pro Learner plans.
          </li>
          <li>
            <Link href="/mentor">Mentor library</Link> — browse ready-made AI mentors.
          </li>
          <li>
            <Link href="/dashboard">Dashboard</Link> — review recent sessions and your
            learning report.
          </li>
        </ul>
      </section>

      <section>
        <h2>Account and billing</h2>
        <p>
          Sign in to manage your subscription and plan from your account. If something is not
          working as expected, email us with a short description of the issue and we will look
          into it.
        </p>
      </section>
    </ContentPage>
  );
}
