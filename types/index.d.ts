// type User = {
//   name: string;
//   email: string;
//   image?: string;
//   accountId: string;
// };

type Mentor = Models.DocumentList<Models.Document> & {
  $id: string;
  name: string;
  subject: Subject;
  topic: string;
  duration: number;
  bookmarked: boolean;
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
  | { ok: true; webCall: VapiWebCallInfo }
  | { ok: false; error: string };

interface MentorComponentProps {
  mentorId: string;
  subject: string;
  topic: string;
  name: string;
  userName: string;
  userImage: string;
  voice: string;
  style: string;
}