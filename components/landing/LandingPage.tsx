import type { CSSProperties } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  BookPlus,
  Users,
  MessageSquare,
  TrendingUp,
  Sparkles,
  Zap,
  Brain,
  Target,
  ArrowRight,
} from "lucide-react";
import StatCounter from "@/components/landing/StatCounter";
import LazyPricingTable from "@/components/landing/LazyPricingTable";
import ScrollReveal from "@/components/landing/ScrollReveal";
import YouTubeFacade from "@/components/YouTubeFacade";
import { FAQ_ITEMS } from "@/lib/faq";

// Stagger helper for [data-reveal] items: each item animates in a bit after the previous one.
const revealDelay = (index: number, step = 80): CSSProperties =>
  ({ "--reveal-delay": `${index * step}ms` }) as CSSProperties;

const STATS = [
  { icon: Users, value: 500, suffix: "+", label: "Active Learners" },
  { icon: MessageSquare, value: 2000, suffix: "+", label: "Conversations" },
  { icon: TrendingUp, value: 95, suffix: "%", label: "Success Rate" },
  { icon: Brain, value: 200, suffix: "+", label: "AI Mentors" },
];

const FEATURES = [
  {
    icon: Zap,
    title: "Natural conversations, not lectures",
    description:
      "No scripts or rigid formats. Just speak your mind and get instant, intelligent responses from your AI mentor.",
  },
  {
    icon: Target,
    title: "Your AI mentor, your rules",
    description:
      "Design mentors with specific expertise, teaching styles, and personalities that match the way you learn.",
  },
  {
    icon: Brain,
    title: "Learning you can measure",
    description:
      "Track progress, review past conversations, and see your knowledge grow with detailed insights on your dashboard.",
  },
];

const STEPS = [
  {
    title: "Create your AI mentor",
    description:
      "Pick a subject, describe the expertise you need, and set the teaching style. Your mentor is ready in minutes.",
  },
  {
    title: "Talk in natural conversations",
    description:
      "Join a live voice session and learn by talking. Ask follow-up questions, work through examples, and go at your own pace.",
  },
  {
    title: "Review and keep learning",
    description:
      "After each session, review the recap, transcript, and quiz on your dashboard to lock in what you learned.",
  },
];

const PLANS = [
  {
    name: "Basic Plan",
    summary:
      "For getting started: 2 AI mentors, 3 conversations per month, and session recaps for every call.",
  },
  {
    name: "Core Learner",
    summary:
      "For regular learners: up to 5 AI mentors, unlimited conversations, full transcripts, inline quizzes, and a monthly learning report.",
  },
  {
    name: "Pro Learner",
    summary:
      "For unlimited learning: unlimited AI mentors, everything in Core Learner, and the full performance dashboard.",
  },
];

const LandingPage = () => {
  return (
    <main className="min-h-screen p-0! max-w-none! gap-0!">
      <ScrollReveal />

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-28 pb-24 bg-surface">
        {/* Subtle mesh gradient background */}
        <div className="absolute inset-0">
          <div className="absolute top-0 left-1/4 w-125 h-125 bg-accent-blue/4 rounded-full blur-[100px]" />
          <div className="absolute bottom-0 right-1/4 w-150 h-150 bg-cta-gold/5 rounded-full blur-[120px]" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-200 h-100 bg-accent-blue/2 rounded-full blur-[80px]" />
        </div>

        <div className="container mx-auto px-6 relative z-10">
          <div className="max-w-3xl mx-auto text-center">
            <div>
              <Badge className="mb-8 px-4 py-2 text-xs font-medium border-accent-blue/20 bg-accent-blue/6 text-accent-blue tracking-wide uppercase" variant="outline">
                <span className="w-1.5 h-1.5 rounded-full bg-accent-blue mr-2 inline-block animate-pulse" />
                AI Voice Learning Platform
              </Badge>
            </div>

            <h1 className="text-5xl md:text-6xl lg:text-[4.25rem] font-bold mb-6 tracking-tight leading-[1.1] text-text-primary">
              Master anything with{" "}
              <span className="relative inline-block">
                <span className="relative z-10 bg-linear-to-r from-text-primary via-accent-blue to-text-primary bg-clip-text">Nexora</span>
                <span className="hero-underline absolute -bottom-1 left-0 h-0.75 w-full bg-linear-to-r from-cta-gold/60 to-cta-gold/20 rounded-full" />
              </span>
            </h1>

            <p className="text-lg md:text-xl text-text-secondary mb-10 max-w-xl mx-auto leading-relaxed">
              Learn through natural conversation with your AI voice mentor. Nexora adapts
              to your pace and makes learning feel effortless.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
              <Link href="/mentor/new-mentor">
                <Button size="lg" className="bg-cta text-white hover:bg-cta/90 shadow-[0_2px_8px_rgba(26,26,46,0.15)] hover:shadow-[0_4px_16px_rgba(26,26,46,0.2)] transition-all duration-300 group rounded-xl px-6">
                  <BookPlus className="mr-2 h-4 w-4 transition-transform duration-300 group-hover:rotate-12" />
                  Create Your Mentor
                  <ArrowRight className="ml-1 h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
                </Button>
              </Link>
              <Link href="#how-it-works">
                <Button size="lg" variant="outline" className="border-border-default text-text-secondary hover:text-text-primary hover:bg-surface-sunken hover:border-border-default transition-all duration-300 rounded-xl px-6">
                  See How It Works
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-20 bg-surface-raised border-y border-border-subtle">
        <div className="container mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 max-w-4xl mx-auto">
            {STATS.map((stat, index) => (
              <div
                key={stat.label}
                data-reveal="true"
                style={revealDelay(index)}
                className="text-center"
              >
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-surface-sunken mb-4 border border-border-subtle transition-transform duration-200 hover:scale-105">
                  <stat.icon className="w-5 h-5 text-accent-blue" />
                </div>
                <StatCounter value={stat.value} suffix={stat.suffix} />
                <p className="text-text-tertiary text-sm font-medium">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24 bg-surface">
        <div className="container mx-auto px-6">
          <div data-reveal="true" className="max-w-2xl mx-auto text-center mb-16">
            <p className="text-accent-blue text-sm font-semibold tracking-wide uppercase mb-3">Features</p>
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-text-primary tracking-tight">
              AI mentors built for natural conversations
            </h2>
            <p className="text-lg text-text-secondary">
              No more boring lectures. Learn through natural conversations that actually stick.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-5 max-w-5xl mx-auto">
            {FEATURES.map((feature, index) => (
              <div
                key={feature.title}
                data-reveal="true"
                style={revealDelay(index)}
                className="relative p-7 rounded-2xl bg-surface-raised border border-border-subtle overflow-hidden group hover:border-border-default transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)]"
              >
                <div className="absolute top-0 right-0 w-24 h-24 bg-accent-blue/3 rounded-full -mr-12 -mt-12 group-hover:bg-accent-blue/6 transition-colors duration-500" />
                <div className="w-11 h-11 rounded-xl bg-cta flex items-center justify-center mb-5 shadow-[0_2px_8px_rgba(26,26,46,0.12)]">
                  <feature.icon className="w-5 h-5 text-cta-gold" />
                </div>
                <h3 className="text-lg font-semibold mb-2 text-text-primary">{feature.title}</h3>
                <p className="text-text-secondary text-sm leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* What is an AI mentor Section */}
      <section className="py-24 bg-surface-raised border-y border-border-subtle">
        <div className="container mx-auto px-6">
          <div data-reveal="true" className="max-w-3xl mx-auto">
            <p className="text-accent-blue text-sm font-semibold tracking-wide uppercase mb-3">AI mentors</p>
            <h2 className="text-3xl md:text-4xl font-bold mb-6 text-text-primary tracking-tight">
              What is an AI mentor?
            </h2>
            <div className="space-y-5 text-lg text-text-secondary leading-relaxed">
              <p>
                An AI mentor is a personal tutor you can talk to out loud. Instead of scrolling
                through static lessons, you open a voice session and work through a subject in
                natural conversation: asking questions, testing ideas, and getting explanations
                in the moment.
              </p>
              <p>
                On Nexora, every AI mentor is built around a subject and a teaching style. Create
                a mentor for calculus, interview prep, or Spanish conversation, then shape how it
                explains, challenges, and encourages you.
              </p>
              <p>
                Because each session is saved to your dashboard, learning does not stop when the
                call ends. You get recap notes, transcripts, and quizzes that turn natural
                conversations into knowledge you keep.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-24 bg-surface">
        <div className="container mx-auto px-6">
          <div data-reveal="true" className="max-w-2xl mx-auto text-center mb-16">
            <p className="text-accent-blue text-sm font-semibold tracking-wide uppercase mb-3">How it works</p>
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-text-primary tracking-tight">
              How voice learning works
            </h2>
            <p className="text-lg text-text-secondary">
              Three steps from a question to a conversation you actually remember.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-5 max-w-5xl mx-auto">
            {STEPS.map((step, index) => (
              <div
                key={step.title}
                data-reveal="true"
                style={revealDelay(index)}
                className="relative p-7 rounded-2xl bg-surface-raised border border-border-subtle transition-all duration-300 hover:-translate-y-1 hover:border-border-default hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)]"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-cta text-cta-gold text-sm font-semibold mb-5">
                  {index + 1}
                </span>
                <h3 className="text-lg font-semibold mb-2 text-text-primary">{step.title}</h3>
                <p className="text-text-secondary text-sm leading-relaxed">{step.description}</p>
              </div>
            ))}
          </div>

          <div className="max-w-4xl mx-auto mt-16">
            <div data-reveal="true" className="text-center mb-8">
              <h3 className="text-2xl md:text-3xl font-bold mb-3 text-text-primary tracking-tight">
                See Nexora in action
              </h3>
              <p className="text-lg text-text-secondary">
                Watch how Nexora turns conversations into learning moments.
              </p>
            </div>
            <div data-reveal="true" className="relative rounded-2xl overflow-hidden shadow-[0_8px_40px_rgba(0,0,0,0.08)] border border-border-subtle">
              <div className="aspect-video bg-cta/5">
                <YouTubeFacade videoId="omT-vgCuxd4" title="How Nexora Works" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-24 bg-surface-raised border-y border-border-subtle">
        <div className="container mx-auto px-6">
          <div data-reveal="true" className="max-w-2xl mx-auto text-center mb-12">
            <p className="text-accent-blue text-sm font-semibold tracking-wide uppercase mb-3">Pricing</p>
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-text-primary tracking-tight">
              Simple, transparent AI mentor pricing
            </h2>
            <p className="text-lg text-text-secondary">
              Start free. Upgrade when you need more.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-5 max-w-5xl mx-auto mb-10">
            {PLANS.map((plan, index) => (
              <div
                key={plan.name}
                data-reveal="true"
                style={revealDelay(index)}
                className="rounded-2xl border border-border-subtle bg-surface p-6 transition-all duration-300 hover:-translate-y-1 hover:border-border-default hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)]"
              >
                <h3 className="text-lg font-semibold mb-2 text-text-primary">{plan.name}</h3>
                <p className="text-sm leading-relaxed text-text-secondary">{plan.summary}</p>
              </div>
            ))}
          </div>

          <div data-reveal="true">
            <LazyPricingTable />
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="py-24 bg-surface">
        <div className="container mx-auto px-6">
          <div data-reveal="true" className="max-w-2xl mx-auto text-center mb-14">
            <p className="text-accent-blue text-sm font-semibold tracking-wide uppercase mb-3">FAQ</p>
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-text-primary tracking-tight">
              Frequently asked questions
            </h2>
            <p className="text-lg text-text-secondary">
              Everything you need to know about learning with Nexora&apos;s AI mentors.
            </p>
          </div>

          <div className="max-w-3xl mx-auto space-y-4">
            {FAQ_ITEMS.map((item, index) => (
              <div
                key={item.question}
                data-reveal="true"
                style={revealDelay(index, 60)}
                className="rounded-2xl border border-border-subtle bg-surface-raised p-6 transition-colors duration-300 hover:border-border-default"
              >
                <h3 className="text-lg font-semibold mb-2 text-text-primary">{item.question}</h3>
                <p className="text-text-secondary text-sm leading-relaxed">{item.answer}</p>
              </div>
            ))}
          </div>

          <p className="text-center mt-8 text-sm text-text-secondary">
            Looking for a ready-made mentor?{" "}
            <Link href="/mentor" className="font-semibold text-accent-blue hover:underline">
              Browse the AI mentor library
            </Link>
          </p>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="py-24 bg-surface-raised border-t border-border-subtle">
        <div className="container mx-auto px-6">
          <div data-reveal="true" className="relative max-w-4xl mx-auto rounded-3xl overflow-hidden">
            {/* Refined gradient background */}
            <div className="absolute inset-0 bg-linear-to-br from-[#1a1a2e] via-[#1e1e3a] to-[#1a1a2e]">
              <div className="absolute top-1/3 left-1/4 w-64 h-64 bg-accent-blue/10 rounded-full blur-[80px]" />
              <div className="absolute bottom-1/3 right-1/4 w-80 h-80 bg-cta-gold/8 rounded-full blur-[100px]" />
            </div>

            <div className="relative z-10 px-8 py-16 md:px-16 md:py-20 text-center">
              <div>
                <Badge className="mb-6 px-3.5 py-1.5 bg-cta-gold/15 text-cta-gold border-cta-gold/20 text-xs tracking-wide" variant="outline">
                  <Sparkles className="w-3.5 h-3.5 mr-1.5 inline" />
                  Start Learning Today
                </Badge>
              </div>

              <h2 className="text-3xl md:text-4xl font-bold mb-5 text-white tracking-tight">
                Ready to start learning?
              </h2>

              <p className="text-base md:text-lg mb-8 text-white/60 max-w-lg mx-auto">
                Create your first AI mentor in minutes. No credit card required.
              </p>

              <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
                <Link href="/mentor/new-mentor">
                  <Button size="lg" className="bg-cta-gold text-cta hover:bg-cta-gold/90 shadow-[0_2px_12px_rgba(212,168,83,0.25)] font-semibold rounded-xl px-6 transition-all duration-300 hover:shadow-[0_4px_20px_rgba(212,168,83,0.35)]">
                    <BookPlus className="mr-2 h-4 w-4" />
                    Create Your First Mentor
                  </Button>
                </Link>
                <Link href="/dashboard">
                  <Button size="lg" variant="outline" className="bg-white/6 text-white/80 border-white/12 hover:bg-white/10 hover:text-white hover:border-white/20 backdrop-blur-sm rounded-xl px-6 transition-all duration-300">
                    Explore Dashboard
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};

export default LandingPage;
