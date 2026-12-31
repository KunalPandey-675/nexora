import type { Metadata } from "next";
import Link from "next/link";
import ContentPage from "@/components/ContentPage";
import { pageMetadata } from "@/lib/page-metadata";

const title = "About Nexora — AI Voice Learning Platform";
const description =
  "Learn what Nexora is, how our AI voice mentors work, and the principles behind conversational learning built for real understanding.";

export const metadata: Metadata = pageMetadata({
  title,
  description,
  path: "/about",
});

export default function AboutPage() {
  return (
    <ContentPage
      eyebrow="About"
      title="About Nexora"
      intro="Nexora is an AI voice learning platform built around a simple idea: people learn better when they talk things through."
      path="/about"
    >
      <section>
        <h2>What we are building</h2>
        <p>
          Nexora lets you create personal AI mentors and learn any subject through natural
          voice conversations. Instead of watching a lecture or reading a textbook, you ask
          questions out loud, work through examples, and get explanations in the moment.
        </p>
        <p>
          Every mentor is shaped around a subject, an area of expertise, and a teaching
          style. Whether you are revising calculus, preparing for an interview, or practising
          a new language, the conversation adapts to how you learn.
        </p>
      </section>

      <section>
        <h2>How learning works on Nexora</h2>
        <ul>
          <li>Create an AI mentor for the subject and style you need.</li>
          <li>Talk in a live voice session and ask follow-up questions at your own pace.</li>
          <li>Review recaps, transcripts, and quizzes saved to your dashboard after each session.</li>
          <li>Browse the <Link href="/mentor">AI mentor library</Link> for ready-made mentors.</li>
        </ul>
      </section>

      <section>
        <h2>What guides us</h2>
        <ul>
          <li>
            <strong>Conversation over content.</strong> Passive material is easy to skim and
            easy to forget. Talking through a topic is how understanding sticks.
          </li>
          <li>
            <strong>Mentors that fit the learner.</strong> There is no single best way to
            explain an idea, so mentors can be tailored to a pace, tone, and level of depth.
          </li>
          <li>
            <strong>Progress you can see.</strong> Sessions are saved so you can revisit
            explanations, track progress on your dashboard, and keep building on what you
            already know.
          </li>
        </ul>
      </section>

      <section>
        <h2>Get started</h2>
        <p>
          <Link href="/mentor/new-mentor">Create your own AI mentor</Link>, explore the{" "}
          <Link href="/mentor">mentor library</Link>, or see{" "}
          <Link href="/#pricing">pricing and plans</Link>. Questions?{" "}
          <Link href="/contact">Contact us</Link>.
        </p>
      </section>
    </ContentPage>
  );
}
