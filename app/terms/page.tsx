import type { Metadata } from "next";
import Link from "next/link";
import ContentPage from "@/components/ContentPage";
import EmailLink from "@/components/EmailLink";
import { pageMetadata } from "@/lib/page-metadata";

const title = "Terms of Service — Nexora AI Mentor Platform";
const description =
  "Read the terms for using Nexora: account responsibilities, subscription plans, acceptable use, and limits for AI-generated learning content.";

export const metadata: Metadata = pageMetadata({
  title,
  description,
  path: "/terms",
});

export default function TermsPage() {
  return (
    <ContentPage
      eyebrow="Legal"
      title="Terms of Service"
      intro="These terms describe the rules for using Nexora. By creating an account or using the service, you agree to them."
      path="/terms"
    >
      <section>
        <p>Last updated: December 31, 2026</p>
      </section>

      <section>
        <h2>The service</h2>
        <p>
          Nexora is an AI voice learning platform. You can create AI mentors, hold live voice
          sessions, browse the mentor library, and review recaps, transcripts, and quizzes
          saved to your dashboard.
        </p>
      </section>

      <section>
        <h2>Accounts</h2>
        <p>
          Sign-in is provided through Clerk. You are responsible for the activity that happens
          under your account and for keeping access to your sign-in method secure. Contact us
          promptly if you believe your account has been accessed without permission.
        </p>
      </section>

      <section>
        <h2>Plans and billing</h2>
        <p>
          Nexora offers subscription plans such as Basic, Core Learner, and Pro Learner. Plan
          limits — including the number of mentors you can create, monthly conversations, and
          available features — are enforced by the service and described on the{" "}
          <Link href="/#pricing">pricing section</Link>.
        </p>
        <p>
          Paid plans are managed through our subscription provider, Clerk. Prices, billing
          intervals, renewal terms, and cancellation options are shown in the checkout and
          account screens. We may change plans or limits, and we will communicate material
          changes where appropriate.
        </p>
      </section>

      <section>
        <h2>Acceptable use</h2>
        <p>You agree not to:</p>
        <ul>
          <li>Use the service for unlawful, harmful, abusive, or fraudulent purposes.</li>
          <li>Attempt to bypass plan limits, quotas, or access controls.</li>
          <li>Reverse engineer, scrape, or overload the service or its infrastructure.</li>
          <li>Upload malicious code or interfere with other users&apos; use of Nexora.</li>
          <li>Infringe the rights of others, including intellectual property and privacy rights.</li>
        </ul>
      </section>

      <section>
        <h2>AI-generated content</h2>
        <p>
          AI mentors generate responses, recaps, and quizzes automatically. Output can be
          inaccurate, incomplete, or out of date, so verify important information and use your
          own judgment. Nexora is a learning tool and does not provide legal, medical,
          financial, or other professional advice.
        </p>
      </section>

      <section>
        <h2>Your content</h2>
        <p>
          You keep ownership of the content you submit, such as mentor configurations, topics,
          and session interactions. You grant us a limited license to host, process, and
          display that content as needed to operate the service for you.
        </p>
      </section>

      <section>
        <h2>Our content</h2>
        <p>
          The Nexora name, design, software, and site content are owned by Nexora or its
          licensors. We grant you a personal, non-exclusive, non-transferable right to use the
          service in accordance with these terms.
        </p>
      </section>

      <section>
        <h2>Third-party services</h2>
        <p>
          Nexora relies on providers including Clerk, Supabase, Vapi, OpenRouter, and Vercel.
          Your use of features powered by these providers may also be subject to their own
          terms and policies. See our <Link href="/privacy">Privacy Policy</Link> for how data
          is handled.
        </p>
      </section>

      <section>
        <h2>Termination</h2>
        <p>
          You may stop using Nexora at any time. We may suspend or terminate access if these
          terms are violated or if we need to protect the service or other users.
        </p>
      </section>

      <section>
        <h2>Disclaimers and limitation of liability</h2>
        <p>
          The service is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without
          warranties of any kind, to the fullest extent permitted by law. To the extent
          permitted by law, Nexora is not liable for indirect, incidental, special, or
          consequential damages, or for loss of data, profits, or goodwill arising from your
          use of the service. Nothing in these terms limits liability that cannot be limited
          by law.
        </p>
      </section>

      <section>
        <h2>Changes to these terms</h2>
        <p>
          We may update these terms as the product evolves. When we do, we will revise the date
          at the top of this page. Continued use of the service after changes take effect means
          you accept the updated terms.
        </p>
      </section>

      <section>
        <h2>Contact</h2>
        <p>
          Questions about these terms? Email <EmailLink /> or visit the{" "}
          <Link href="/contact">contact page</Link>.
        </p>
      </section>
    </ContentPage>
  );
}
