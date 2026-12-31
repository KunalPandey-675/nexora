import type { Metadata } from "next";
import Link from "next/link";
import ContentPage from "@/components/ContentPage";
import EmailLink from "@/components/EmailLink";
import { pageMetadata } from "@/lib/page-metadata";

const title = "Privacy Policy — How Nexora Handles Your Data";
const description =
  "Read the Nexora privacy policy: what account, mentor, and session data we store, which providers process it, and the choices you have.";

export const metadata: Metadata = pageMetadata({
  title,
  description,
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <ContentPage
      eyebrow="Legal"
      title="Privacy Policy"
      intro="This policy explains what information Nexora collects, how it is used, and the choices available to you."
      path="/privacy"
    >
      <section>
        <p>Last updated: December 31, 2026</p>
      </section>

      <section>
        <h2>Information we collect</h2>
        <ul>
          <li>
            <strong>Account information.</strong> Sign-in is handled by our authentication
            provider, Clerk. This includes your name, email address, profile image, and the
            credentials needed to keep you signed in.
          </li>
          <li>
            <strong>Mentor and learning data.</strong> Mentors you create (name, subject,
            topic, voice, teaching style), sessions, transcripts, recaps, quizzes, bookmarks,
            and your subscription tier are stored in our Supabase database.
          </li>
          <li>
            <strong>Voice sessions.</strong> When you start a session, your microphone audio is
            streamed to our voice AI provider, Vapi, so the conversation can happen in real
            time.
          </li>
          <li>
            <strong>Summaries and quizzes.</strong> Session content may be sent to our AI model
            provider, OpenRouter, to generate recaps and quiz questions.
          </li>
          <li>
            <strong>Usage and performance data.</strong> Our hosting provider, Vercel, collects
            aggregated page-view and performance metrics through Vercel Web Analytics and Speed
            Insights.
          </li>
        </ul>
      </section>

      <section>
        <h2>How we use information</h2>
        <ul>
          <li>To provide the service, including live voice sessions, mentor personalization, and saved progress.</li>
          <li>To generate session recaps, transcripts, quizzes, and learning reports at your request.</li>
          <li>To manage your account, subscription tier, and plan limits.</li>
          <li>To maintain reliability and performance, understand aggregate usage, and improve the product.</li>
          <li>To respond to support requests and protect against misuse or security incidents.</li>
        </ul>
      </section>

      <section>
        <h2>Service providers</h2>
        <p>We rely on the following providers, each of which processes data on our behalf:</p>
        <ul>
          <li><strong>Clerk</strong> — authentication, session management, and subscription billing.</li>
          <li><strong>Supabase</strong> — database hosting for mentors, sessions, and learning data.</li>
          <li><strong>Vapi</strong> — real-time voice conversations.</li>
          <li><strong>OpenRouter</strong> — AI-generated summaries and quizzes.</li>
          <li><strong>Vercel</strong> — application hosting, web analytics, and performance monitoring.</li>
        </ul>
      </section>

      <section>
        <h2>Cookies</h2>
        <p>
          Clerk sets essential cookies to keep you signed in and secure your account. We do not
          use advertising cookies or sell personal information. Vercel Web Analytics and Speed
          Insights measure aggregate traffic and performance rather than building advertising
          profiles.
        </p>
      </section>

      <section>
        <h2>Retention and security</h2>
        <p>
          We keep your account and learning data for as long as your account is active or as
          needed to provide the service. Data is transmitted over HTTPS and access is limited to
          what is needed to operate the product. No method of transmission or storage is
          completely secure, so we cannot guarantee absolute security.
        </p>
      </section>

      <section>
        <h2>Your choices</h2>
        <p>
          You can ask to access, correct, or delete your account information and learning data
          by contacting us. You can also stop using the service at any time. Some data may be
          retained where required by law or to resolve disputes.
        </p>
      </section>

      <section>
        <h2>Children</h2>
        <p>
          Nexora is not directed to children under 13. If you believe a child has created an
          account, contact us and we will take appropriate steps to remove it.
        </p>
      </section>

      <section>
        <h2>Changes to this policy</h2>
        <p>
          We may update this policy as the product changes. When we do, we will revise the date
          at the top of this page. Significant changes will be communicated through the service
          where appropriate.
        </p>
      </section>

      <section>
        <h2>Contact</h2>
        <p>
          Questions about this policy? Email <EmailLink /> or visit the{" "}
          <Link href="/contact">contact page</Link>.
        </p>
      </section>
    </ContentPage>
  );
}
