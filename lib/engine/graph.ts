import { generateResponse } from '../gemini';
import {
  InterviewState, TurnResult, PERSONAS, TOPICS,
  ConversationTurn, AnswerScore
} from './types';

// ─── Helper: format recent conversation for prompt ───────────────────────────
function formatHistory(history: ConversationTurn[], limit = 8): string {
  return history.slice(-limit).map(t =>
    `${t.role === 'ai' ? 'Interviewer' : 'Candidate'}: ${t.content}`
  ).join('\n');
}

// ─── SINGLE COMBINED TURN NODE ───────────────────────────────────────────────
// This combines evaluation + response into ONE Gemini call to stay within free tier limits.
export async function combinedTurnNode(
  state: InterviewState,
  candidateAnswer: string
): Promise<{
  aiResponse: string;
  score: number;
  notes: string;
  shouldClose: boolean;
  shouldFollowUp: boolean;
}> {
  const persona = PERSONAS[state.interviewType];
  const topics = TOPICS[state.interviewType];
  const history = formatHistory(state.conversationHistory);
  const questionsCount = state.questionsAsked.length;
  const nextTopic = topics[Math.min(state.currentTopicIndex, topics.length - 1)];
  const elapsed = (Date.now() - new Date(state.startedAt).getTime()) / 60000;
  const shouldCloseFlag = questionsCount >= 7 || elapsed >= 28;
  const coveredTopics = state.topicsCovered.join(', ') || 'none yet';

  const prompt = `You are ${persona.name}, an expert ${state.interviewType} interviewer. Style: ${persona.style}

Candidate: ${state.candidateName} | Role: ${state.jobRole} | Level: ${state.experienceLevel}
Interview type: ${state.interviewType}
Questions asked so far: ${questionsCount}
Topics covered: ${coveredTopics}
Next topic to explore: ${nextTopic}
Time elapsed: ~${Math.round(elapsed)} minutes

Recent conversation:
${history}

Candidate just answered: "${candidateAnswer}"

${shouldCloseFlag
    ? `This is the final response. The interview is wrapping up after ${questionsCount} questions.`
    : state.followUpCount >= 2
      ? `Move to the next topic now.`
      : ''
  }

Your task:
1. Internally evaluate their answer (score 1-5):
   1=Very weak/vague, 2=Weak/no examples, 3=Adequate, 4=Strong+specific, 5=Excellent+insightful
2. Decide what to do next:
   - If score <= 2 AND follow-up count is ${state.followUpCount} (max 2 follow-ups): ask ONE specific follow-up
   - If the interview should close (${shouldCloseFlag}): give a warm closing statement
   - Otherwise: transition naturally to the next topic: "${nextTopic}"

Rules for your response:
- Sound completely natural and conversational, like a real human interviewer
- Do NOT say "Great answer!", "Excellent!", or give compliments about their answer quality
- Do NOT use bullet points or lists
- Ask exactly ONE question (unless closing)
- Keep it to 2-3 sentences max
- This will be spoken aloud via text-to-speech

Return ONLY a JSON object with this exact structure:
{
  "score": <1-5>,
  "notes": "<10 word note on answer quality>",
  "shouldFollowUp": <true if score<=2 and follow-up count<2 and not closing>,
  "shouldClose": <${shouldCloseFlag}>,
  "aiResponse": "<your natural interviewer response>"
}`;

  try {
    const raw = await generateResponse(prompt);
    // Extract JSON - handle markdown code blocks too
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        aiResponse: parsed.aiResponse || '',
        score: Math.min(5, Math.max(1, Number(parsed.score) || 3)),
        notes: parsed.notes || 'Answer evaluated',
        shouldClose: Boolean(parsed.shouldClose) || shouldCloseFlag,
        shouldFollowUp: Boolean(parsed.shouldFollowUp) && !shouldCloseFlag,
      };
    }
  } catch (err) {
    console.error('combinedTurnNode parse error:', err);
  }

  // Hard fallback — should rarely happen since gemini.ts now throws on failure
  return {
    aiResponse: "Let's move on. " + (shouldCloseFlag
      ? `Thank you so much for your time, ${state.candidateName}. It was a great conversation. Your feedback report will be ready shortly.`
      : `Tell me about ${nextTopic}.`),
    score: 3,
    notes: 'Fallback evaluation',
    shouldClose: shouldCloseFlag,
    shouldFollowUp: false,
  };
}

// ─── NODE: Intro (called once at session start) ──────────────────────────────
export async function introNode(state: InterviewState): Promise<string> {
  const persona = PERSONAS[state.interviewType];
  const interviewLabel = {
    behavioral: 'Behavioral Interview',
    technical: 'Technical Interview',
    system_design: 'System Design Interview',
    hr: 'HR & Culture Fit Interview',
  }[state.interviewType];

  const prompt = `You are ${persona.name}, an expert AI interviewer. Style: ${persona.style}

You are starting a ${interviewLabel} with ${state.candidateName}, a ${state.experienceLevel}-level candidate applying for a ${state.jobRole} role.

Generate a warm, natural opening that:
1. Introduces yourself by name (${persona.name})
2. Mentions this is a ${interviewLabel}
3. Sets a relaxed tone (conversational, ~20-30 min, think aloud)
4. Ends with a simple icebreaker question to get started

Keep it to 3-4 sentences. Sound like a real person, not a script. No bullet points. This will be spoken aloud.`;

  return generateResponse(prompt);
}

// ─── NODE: Feedback (called once at session end) ─────────────────────────────
export async function feedbackNode(state: InterviewState): Promise<{
  overallScore: number;
  categoryScores: { communication: number; depth: number; structure: number; selfAwareness: number };
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  highlightMoments: { type: 'strong' | 'weak'; quote: string; note: string }[];
  summary: string;
}> {
  const fullTranscript = state.conversationHistory
    .map(t => `${t.role === 'ai' ? 'Interviewer' : 'Candidate'}: ${t.content}`)
    .join('\n\n');

  const avgScore = state.answerScores.length > 0
    ? state.answerScores.reduce((sum, s) => sum + s.score, 0) / state.answerScores.length
    : 3;

  const prompt = `You are an expert interview coach. Analyze this ${state.interviewType} interview transcript and give detailed, honest, specific feedback.

Candidate: ${state.candidateName} | Role: ${state.jobRole} | Level: ${state.experienceLevel}
Average answer score: ${avgScore.toFixed(1)}/5

TRANSCRIPT:
${fullTranscript.slice(0, 6000)}

Generate a comprehensive feedback report as JSON:
{
  "overallScore": <0-100, proportional to avg score of ${avgScore.toFixed(1)}/5>,
  "categoryScores": {
    "communication": <0-100>,
    "depth": <0-100>,
    "structure": <0-100>,
    "selfAwareness": <0-100>
  },
  "strengths": ["<specific strength referencing actual answer>", "<another>", "<third>"],
  "weaknesses": ["<specific weakness with example>", "<another>"],
  "recommendations": ["<actionable recommendation>", "<another>", "<third>"],
  "highlightMoments": [
    {"type": "strong", "quote": "<exact candidate quote>", "note": "<why strong>"},
    {"type": "weak", "quote": "<exact candidate quote>", "note": "<what to improve>"}
  ],
  "summary": "<2-3 sentence honest assessment>"
}

Be specific. Reference what was actually said. Be constructive.`;

  try {
    const raw = await generateResponse(prompt);
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) return JSON.parse(jsonMatch[0]);
  } catch (e) {
    console.error('Feedback generation error:', e);
  }

  const overallScore = Math.round((avgScore / 5) * 100);
  return {
    overallScore,
    categoryScores: {
      communication: overallScore,
      depth: Math.max(0, overallScore - 10),
      structure: overallScore,
      selfAwareness: Math.max(0, overallScore - 5),
    },
    strengths: ['Engaged throughout the interview', 'Responded to all questions posed'],
    weaknesses: ['Could provide more concrete examples', 'Answers could be more structured'],
    recommendations: [
      'Practice the STAR method for behavioral questions',
      'Prepare 2-3 specific examples from past experience',
      'Focus on quantifying impact in your answers',
    ],
    highlightMoments: [],
    summary: `${state.candidateName} completed the ${state.interviewType} interview covering ${state.questionsAsked.length} questions.`,
  };
}

// ─── CLOSING NODE ─────────────────────────────────────────────────────────────
export async function closingNode(state: InterviewState): Promise<string> {
  const persona = PERSONAS[state.interviewType];
  const prompt = `You are ${persona.name}, wrapping up a ${state.interviewType} interview with ${state.candidateName}.
The interview covered ${state.questionsAsked.length} questions.

Generate a warm, genuine closing. 2-3 sentences: thank them, mention their detailed feedback report is coming, wish them well.
Sound like a real person. No bullet points. Spoken aloud.`;

  return generateResponse(prompt);
}

// ─── MAIN GRAPH RUNNER ───────────────────────────────────────────────────────
export async function runInterviewTurn(
  state: InterviewState,
  candidateMessage: string
): Promise<TurnResult> {
  const topics = TOPICS[state.interviewType];

  // Add candidate message to history
  const updatedHistory: ConversationTurn[] = [
    ...state.conversationHistory,
    { role: 'candidate', content: candidateMessage, timestamp: new Date().toISOString() },
  ];

  let newState: InterviewState = {
    ...state,
    conversationHistory: updatedHistory,
    totalTurns: state.totalTurns + 1,
    lastActivity: new Date().toISOString(),
  };

  let aiResponse = '';
  let isComplete = false;
  let nextStage = state.stage;

  // ── STAGE: INTRO ──
  if (state.stage === 'intro') {
    // Candidate responded to opening — run combined turn to get first real question
    const result = await combinedTurnNode(newState, candidateMessage);
    aiResponse = result.aiResponse;

    const newScore: AnswerScore = {
      question: state.conversationHistory.slice(-1)[0]?.content || 'Opening',
      answer: candidateMessage,
      score: result.score,
      notes: result.notes,
    };

    newState = {
      ...newState,
      stage: result.shouldClose ? 'closing' : 'questioning',
      questionsAsked: [...state.questionsAsked, aiResponse],
      topicsCovered: [...state.topicsCovered, topics[0]],
      currentTopicIndex: 1,
      followUpCount: 0,
      answerScores: [...newState.answerScores, newScore],
    };
    nextStage = newState.stage;
  }

  // ── STAGE: QUESTIONING or FOLLOW_UP ──
  else if (state.stage === 'questioning' || state.stage === 'follow_up') {
    const result = await combinedTurnNode(newState, candidateMessage);
    aiResponse = result.aiResponse;

    const lastQuestion = state.questionsAsked[state.questionsAsked.length - 1] || 'Question';
    const newScore: AnswerScore = {
      question: lastQuestion,
      answer: candidateMessage,
      score: result.score,
      notes: result.notes,
    };

    newState = { ...newState, answerScores: [...newState.answerScores, newScore] };

    if (result.shouldClose) {
      newState = { ...newState, stage: 'closing' };
      nextStage = 'closing';
    } else if (result.shouldFollowUp) {
      newState = {
        ...newState,
        stage: 'follow_up',
        followUpCount: state.followUpCount + 1,
        questionsAsked: [...state.questionsAsked, aiResponse],
      };
      nextStage = 'follow_up';
    } else {
      const nextIndex = Math.min(state.currentTopicIndex + 1, topics.length - 1);
      newState = {
        ...newState,
        stage: 'questioning',
        currentTopicIndex: nextIndex,
        followUpCount: 0,
        questionsAsked: [...state.questionsAsked, aiResponse],
        topicsCovered: state.currentTopicIndex < topics.length
          ? [...state.topicsCovered, topics[state.currentTopicIndex]]
          : state.topicsCovered,
      };
      nextStage = 'questioning';
    }
  }

  // ── STAGE: CLOSING ──
  else if (state.stage === 'closing') {
    aiResponse = `Thank you so much for your time today, ${state.candidateName}. It was a genuine pleasure speaking with you. Your detailed feedback report is being generated now — good luck with your search!`;
    newState = { ...newState, stage: 'done' };
    nextStage = 'done';
    isComplete = true;
  }

  // Add AI response to history
  const finalState: InterviewState = {
    ...newState,
    conversationHistory: [
      ...newState.conversationHistory,
      { role: 'ai', content: aiResponse, timestamp: new Date().toISOString() },
    ],
  };

  return { aiResponse, newState: finalState, isComplete, stage: nextStage };
}

// ─── CREATE INITIAL STATE ────────────────────────────────────────────────────
export async function createInitialState(params: {
  sessionId: string;
  userId: string;
  candidateName: string;
  jobRole: string;
  experienceLevel: 'junior' | 'mid' | 'senior';
  interviewType: 'behavioral' | 'technical' | 'system_design' | 'hr';
}): Promise<{ state: InterviewState; openingMessage: string }> {
  const initialState: InterviewState = {
    ...params,
    stage: 'intro',
    conversationHistory: [],
    questionsAsked: [],
    topicsCovered: [],
    currentTopicIndex: 0,
    followUpCount: 0,
    totalQuestionsTarget: 7,
    answerScores: [],
    startedAt: new Date().toISOString(),
    lastActivity: new Date().toISOString(),
    totalTurns: 0,
  };

  const openingMessage = await introNode(initialState);

  const stateWithOpening: InterviewState = {
    ...initialState,
    conversationHistory: [
      { role: 'ai', content: openingMessage, timestamp: new Date().toISOString() },
    ],
  };

  return { state: stateWithOpening, openingMessage };
}
