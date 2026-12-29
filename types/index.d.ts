// type User = {
//   name: string;
//   email: string;
//   image?: string;
//   accountId: string;
// };

interface MentorStats {
  plays: number;
  learners: number;
  avg_rating: number;
  review_count: number;
}

type Mentor = Models.DocumentList<Models.Document> & {
  $id: string;
  name: string;
  subject: Subject;
  topic: string;
  duration: number;
  bookmarked: boolean;
  stats?: MentorStats;
};

interface CreateMentor {
  name: string;
  subject: string;
  topic: string;
  voice: string;
  style: string;
  duration: number;
}

interface GetAllMentors{
  limit?: number;
  page?: number;
  subject?: string | string[];
  topic?: string | string[];
}

interface BuildClient {
  key?: string;
  sessionToken?: string;
}

interface CreateUser {
  email: string;
  name: string;
  image?: string;
  accountId: string;
}

interface SearchParams {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

interface Avatar {
  userName: string;
  width: number;
  height: number;
  className?: string;
}


interface SavedMessage {
  role: "user" | "system" | "assistant";
  content: string;
}

interface VapiWebCallInfo {
  id?: string;
  webCallUrl: string;
  transport?: {
    callToken?: string;
    videoRecordingStartMode?: "client" | "server";
  };
  artifactPlan?: {
    videoRecordingEnabled?: boolean;
  };
  assistant?: {
    voice?: {
      provider?: string;
    };
  };
}

interface VapiWebCallResponse {
  id?: string;
  webCallUrl?: string;
  transport?: {
    callUrl?: string;
    callToken?: string;
    videoRecordingStartMode?: "client" | "server";
  };
  artifactPlan?: {
    videoRecordingEnabled?: boolean;
  };
  assistant?: {
    voice?: {
      provider?: string;
    };
  };
}

type StartMentorSessionResult =
  | { ok: true; webCall: VapiWebCallInfo; sessionId: string; allowance: SessionAllowance }
  | { ok: false; error: string; code?: 'monthly_limit' | 'mentor_limit' };

type SessionActionResult =
  | { ok: true; allowance: SessionAllowance }
  | { ok: false; error: string };

type ActivateSessionResult =
  | { ok: true; expiresAt: string; serverNow: string; durationSeconds: number; allowance: SessionAllowance }
  | { ok: false; error: string };

type SessionAllowance = {
  tier: 'basic' | 'core' | 'pro';
  planName: string;
  unlimited: boolean;
  monthlyLimit: number | null;
  monthlyRemaining: number | null;
  perMentorLimit: number | null;
  perMentorRemaining: number | null;
};

type UsageSummary = {
  tier: 'basic' | 'core' | 'pro';
  planName: string;
  mentorLimit: number | null;
  mentorsUsed: number;
  mentorsRemaining: number | null;
  conversationLimit: number | null;
  conversationsUsed: number;
  conversationsRemaining: number | null;
};

type MentorCapacityInfo = {
  tier: 'basic' | 'core' | 'pro';
  planName: string;
  mentorLimit: number | null;
  mentorsUsed: number;
  remaining: number | null;
  canCreate: boolean;
};

type MonthlyReportResult =
  | { ok: true; data: MonthlyReport }
  | { ok: false; error: string; code?: 'upgrade_required' };

type PerformanceStatsResult =
  | { ok: true; data: PerformanceStats }
  | { ok: false; error: string; code?: 'upgrade_required' };

type MonthlyReport = {
  monthLabel: string;
  conversations: number;
  minutes: number;
  activeDays: number;
  uniqueMentors: number;
  averageMinutes: number;
  topMentor: { name: string; sessions: number } | null;
  averageRating: number | null;
};

type PerformanceStats = {
  totalConversations: number;
  totalMinutes: number;
  activeDaysThisMonth: number;
  currentStreakDays: number;
  mentorsUsed: number;
  sessionsBySubject: { subject: string; sessions: number }[];
  averageRating: number | null;
};

type SessionTranscriptMessage = {
  role: "user" | "assistant";
  content: string;
};

interface SessionSummary {
  overview: string;
  keyPoints: string[];
  terms: { term: string; definition: string }[];
  nextSteps: string[];
}

interface SessionQuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface SessionQuiz {
  questions: SessionQuizQuestion[];
}

type AiResult<T> =
  | { ok: true; data: T; cached: boolean }
  | { ok: false; error: string; code?: 'upgrade_required' };

type SessionTranscriptResult =
  | { ok: true; messages: SessionTranscriptMessage[] }
  | { ok: false; error: string; code?: 'upgrade_required' };

interface PastSessionItem {
  id: string;
  created_at: string;
  duration_seconds: number | null;
  planned_seconds: number | null;
  rating: number | null;
}

interface SessionHistoryItem {
  id: string;
  created_at: string;
  duration_seconds: number | null;
  planned_seconds: number | null;
  status: string;
  rating: number | null;
  hasTranscript: boolean;
  mentor: {
    id: string;
    name: string;
    topic: string;
    subject: string;
    duration: number;
  } | null;
}

interface MentorComponentProps {
  mentorId: string;
  subject: string;
  topic: string;
  name: string;
  userName: string;
  userImage: string;
  voice: string;
  style: string;
  duration: number;
  allowance: SessionAllowance;
}