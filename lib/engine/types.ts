// Interview engine types
export type InterviewStage = 'intro' | 'questioning' | 'follow_up' | 'closing' | 'done';
export type InterviewType = 'behavioral' | 'technical' | 'system_design' | 'hr';
export type ExperienceLevel = 'junior' | 'mid' | 'senior';

export interface ConversationTurn {
  role: 'ai' | 'candidate';
  content: string;
  timestamp: string;
}

export interface AnswerScore {
  question: string;
  answer: string;
  score: number; // 1-5
  notes: string;
}

export interface InterviewState {
  sessionId: string;
  userId: string;

  // Candidate context
  candidateName: string;
  jobRole: string;
  experienceLevel: ExperienceLevel;
  interviewType: InterviewType;

  // Conversation tracking
  stage: InterviewStage;
  conversationHistory: ConversationTurn[];

  // Progress
  questionsAsked: string[];
  topicsCovered: string[];
  currentTopicIndex: number;
  followUpCount: number;
  totalQuestionsTarget: number;

  // Scoring
  answerScores: AnswerScore[];

  // Session metadata
  startedAt: string;
  lastActivity: string;
  totalTurns: number;
}

export interface TurnResult {
  aiResponse: string;
  newState: InterviewState;
  isComplete: boolean;
  stage: InterviewStage;
}

// Type-specific personas
export const PERSONAS: Record<InterviewType, { name: string; style: string }> = {
  behavioral: {
    name: 'Alex',
    style: 'collaborative and empathetic, but probes for specifics. Focused on STAR structure (Situation, Task, Action, Result).',
  },
  technical: {
    name: 'Sam',
    style: 'direct and technical, digs into implementation details. Asks about tradeoffs, complexity, and real-world constraints.',
  },
  system_design: {
    name: 'Jordan',
    style: 'curious and architectural, asks about scale, bottlenecks, and design tradeoffs. Pushes on assumptions.',
  },
  hr: {
    name: 'Riley',
    style: 'warm but probing, explores values, motivation, and cultural fit. Asks situational judgment questions.',
  },
};

// Topics per interview type
export const TOPICS: Record<InterviewType, string[]> = {
  behavioral: [
    'a challenging project or situation you navigated',
    'a time you showed leadership or initiative',
    'a conflict with a teammate and how you resolved it',
    'a failure or mistake and what you learned',
    'a time you had to prioritize under pressure',
    'your proudest professional accomplishment',
    'a time you had to learn something quickly',
  ],
  technical: [
    'your experience with the core tech stack for this role',
    'a technically challenging problem you solved',
    'how you approach debugging complex issues',
    'your understanding of system performance and optimization',
    'your approach to code quality and testing',
    'your experience with databases and data modeling',
    'how you stay current with technology changes',
  ],
  system_design: [
    'designing a URL shortener at scale',
    'designing a real-time messaging system',
    'designing a news feed or recommendation engine',
    'database sharding and horizontal scaling strategies',
    'caching strategies and cache invalidation',
    'microservices vs monolith tradeoffs',
    'handling distributed system failures gracefully',
  ],
  hr: [
    'why you are interested in this role and company',
    'your ideal work environment and team dynamics',
    'how you handle feedback and criticism',
    'your career goals for the next 3-5 years',
    'what motivates you professionally',
    'a situation where you had to navigate ambiguity',
    'how you balance quality with speed in your work',
  ],
};
