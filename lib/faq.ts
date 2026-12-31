export interface FaqItem {
  question: string;
  answer: string;
}

// Shared by the visible FAQ section and the FAQPage JSON-LD so both always match.
export const FAQ_ITEMS: FaqItem[] = [
  {
    question: "What is Nexora?",
    answer:
      "Nexora is an AI voice learning platform. You create personal AI mentors and learn any subject through natural conversations instead of passive video or text lessons.",
  },
  {
    question: "How do AI mentors work?",
    answer:
      "Each AI mentor is configured with a subject, area of expertise, and teaching style. During a live voice session it responds to your questions in real time, explains concepts, and adapts to your pace.",
  },
  {
    question: "Can I create my own AI mentor?",
    answer:
      "Yes. After signing in, choose a subject and describe the mentor you want. You can create up to two mentors on the Basic plan, up to five on Core Learner, and as many as you like on Pro Learner.",
  },
  {
    question: "What can I do on each plan?",
    answer:
      "The Basic plan includes two AI mentors, three conversations a month, and session recaps. Core Learner adds unlimited conversations, full transcripts, inline quizzes, and the monthly learning report. Pro Learner unlocks unlimited mentors and the full performance dashboard.",
  },
  {
    question: "What subjects can I learn?",
    answer:
      "Any subject you want to study, from math, science, and coding to languages, interview preparation, and exam review. Browse the mentor library for ready-made AI mentors, or create a custom one for your goals.",
  },
];
