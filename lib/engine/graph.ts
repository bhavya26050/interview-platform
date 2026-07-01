import { generateResponse } from '../gemini';
import {
  InterviewState, TurnResult, PERSONAS, TOPICS,
  ConversationTurn, AnswerScore
} from './types';

// ─── Helper: format conversation history for prompt ────────────────────────
function formatHistory(history: ConversationTurn[]): string {
  return history.slice(-10).map(t =>
    `${t.role === 'ai' ? 'Interviewer' : 'Candidate'}: ${t.content}`
  ).join('\n');
}

// ─── NODE 1: Intro ──────────────────────────────────────────────────────────
export async function introNode(state: InterviewState): Promise<string> {
  const persona = PERSONAS[state.interviewType];
  const interviewLabel = {
    behavioral: 'Behavioral Interview',
    technical: 'Technical Interview',
    system_design: 'System Design Interview',
    hr: 'HR & Culture Fit Interview',
  }[state.interviewType];

  const prompt = `You are ${persona.name}, an expert AI interviewer. Your style: ${persona.style}

You are starting a ${interviewLabel} with ${state.candidateName}, a ${state.experienceLevel}-level candidate applying for a ${state.jobRole} role.

Generate a warm, natural opening statement that:
1. Introduces yourself by name (${persona.name})
2. Briefly explains this will be a ${interviewLabel}
3. Sets expectations (conversational, ~20-30 minutes, feel free to think aloud)
4. Ends with an easy opening question to break the ice and transition into the interview

Keep it to 3-4 sentences total. Sound human, not robotic. Do NOT use bullet points or lists. This will be spoken aloud.`;

  return generateResponse(prompt);
}

// ─── NODE 2: Evaluate Answer ────────────────────────────────────────────────
export async function evaluateAnswerNode(
  state: InterviewState,
  candidateAnswer: string
): Promise<{ score: number; notes: string; reasoning: string }> {
  const lastAiMessage = state.conversationHistory
    .filter(t => t.role === 'ai')
    .slice(-1)[0]?.content || 'Opening question';

  const prompt = `You are evaluating a candidate's interview answer. Be an expert but fair evaluator.

Interview type: ${state.interviewType}
Candidate role: ${state.jobRole} (${state.experienceLevel} level)

Question asked: "${lastAiMessage}"
Candidate's answer: "${candidateAnswer}"

Evaluate this answer on a scale of 1-5:
1 = Very weak: vague, no specifics, completely off-track, or extremely brief (< 20 words)
2 = Weak: some relevant content but missing key details, no specific examples
3 = Adequate: covers the basics but lacks depth or specific examples
4 = Strong: good specifics, clear structure, demonstrates real experience
5 = Excellent: exceptional depth, great examples, shows strong self-awareness

Return ONLY a JSON object with these exact fields:
{
  "score": <number 1-5>,
  "notes": "<10-20 word note about what was good or missing>",
  "reasoning": "<1 sentence explaining the score>"
}`;

  try {
    const raw = await generateResponse(prompt);
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
  } catch {
    // fallback
  }
  return { score: 3, notes: 'Answer evaluated', reasoning: 'Proceeding with interview' };
}

// ─── NODE 3: Generate Follow-Up ─────────────────────────────────────────────
export async function followUpNode(
  state: InterviewState,
  candidateAnswer: string,
  evaluationNotes: string
): Promise<string> {
  const persona = PERSONAS[state.interviewType];
  const history = formatHistory(state.conversationHistory);

  const prompt = `You are ${persona.name}, an expert ${state.interviewType} interviewer. Style: ${persona.style}

Conversation so far:
${history}

Candidate just said: "${candidateAnswer}"
Your evaluation: ${evaluationNotes}

This answer needs a follow-up because it was vague, incomplete, or interesting enough to dig deeper.
Generate ONE sharp, specific follow-up question that:
- References something specific from their answer (don't be generic)
- Asks for more concrete details, impact, or reflection
- Sounds natural and conversational
- Is a single sentence ending in "?"

Do NOT use phrases like "Great answer" or "That's interesting". Jump straight to the question.
This will be spoken aloud, so no bullet points or formatting.`;

  return generateResponse(prompt);
}

// ─── NODE 4: Generate Next Question ─────────────────────────────────────────
export async function generateQuestionNode(state: InterviewState): Promise<string> {
  const persona = PERSONAS[state.interviewType];
  const topics = TOPICS[state.interviewType];
  const nextTopic = topics[state.currentTopicIndex] || topics[topics.length - 1];
  const history = formatHistory(state.conversationHistory);
  const coveredTopics = state.topicsCovered.join(', ') || 'none yet';

  const prompt = `You are ${persona.name}, conducting a ${state.interviewType} interview. Style: ${persona.style}

Candidate: ${state.candidateName}, ${state.experienceLevel} level, role: ${state.jobRole}
Topics covered so far: ${coveredTopics}
Next topic to explore: ${nextTopic}

Recent conversation:
${history}

Generate ONE natural, conversational question about: ${nextTopic}

Rules:
- Make it feel like a natural transition from the conversation, not an abrupt jump
- Tailor difficulty to ${state.experienceLevel} level
- For ${state.interviewType} interviews, use the right framing
- Ask exactly ONE question, in one or two sentences
- No preamble like "My next question is..."
- This will be spoken aloud

If this is question ${state.questionsAsked.length + 1} and there have been many questions, 
make it a deeper dive on a topic already mentioned rather than a brand new topic.`;

  return generateResponse(prompt);
}

// ─── NODE 5: Closing ─────────────────────────────────────────────────────────
export async function closingNode(state: InterviewState): Promise<string> {
  const persona = PERSONAS[state.interviewType];
  const questionCount = state.questionsAsked.length;
  const topics = state.topicsCovered.slice(0, 3).join(', ');

  const prompt = `You are ${persona.name}, wrapping up a ${state.interviewType} interview.

The interview covered ${questionCount} questions including topics like: ${topics}
Candidate: ${state.candidateName}

Generate a natural, warm closing statement that:
1. Thanks the candidate genuinely
2. Briefly mentions what was covered
3. Mentions they'll receive detailed feedback
4. Ends the conversation naturally

2-3 sentences maximum. Conversational tone. This will be spoken aloud.`;

  return generateResponse(prompt);
}

// ─── NODE 6: Generate Feedback Report ────────────────────────────────────────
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

  const scoreHistory = state.answerScores.map(s =>
    `Q: "${s.question.slice(0, 60)}..." | Score: ${s.score}/5 | Notes: ${s.notes}`
  ).join('\n');

  const prompt = `You are an expert interview assessor. Analyze this ${state.interviewType} interview transcript and generate a detailed feedback report.

Candidate: ${state.candidateName} | Role: ${state.jobRole} | Level: ${state.experienceLevel}
Interview type: ${state.interviewType}

ANSWER SCORES:
${scoreHistory}

FULL TRANSCRIPT:
${fullTranscript}

Generate a comprehensive feedback report as JSON with EXACTLY this structure:
{
  "overallScore": <number 0-100, scaled from avg score of ${avgScore.toFixed(1)}/5>,
  "categoryScores": {
    "communication": <0-100>,
    "depth": <0-100>,
    "structure": <0-100>,
    "selfAwareness": <0-100>
  },
  "strengths": ["<specific strength with example from transcript>", "<another strength>", "<third strength>"],
  "weaknesses": ["<specific weakness with example>", "<another weakness>"],
  "recommendations": ["<actionable recommendation>", "<another recommendation>", "<third recommendation>"],
  "highlightMoments": [
    {"type": "strong", "quote": "<exact quote from candidate>", "note": "<why this was strong>"},
    {"type": "weak", "quote": "<exact quote from candidate>", "note": "<what could be improved>"}
  ],
  "summary": "<2-3 sentence overall assessment of the candidate's performance>"
}

Be specific, reference actual things said in the interview. Be constructive and honest.`;

  try {
    const raw = await generateResponse(prompt);
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
  } catch (e) {
    console.error('Feedback generation error:', e);
  }

  // Fallback report
  const overallScore = Math.round((avgScore / 5) * 100);
  return {
    overallScore,
    categoryScores: {
      communication: overallScore,
      depth: Math.max(0, overallScore - 10),
      structure: overallScore,
      selfAwareness: Math.max(0, overallScore - 5),
    },
    strengths: ['Engaged throughout the interview', 'Responded to all questions'],
    weaknesses: ['Could provide more specific examples', 'Consider deeper elaboration'],
    recommendations: [
      'Practice the STAR method for behavioral questions',
      'Prepare 2-3 concrete examples from your experience',
      'Review technical fundamentals relevant to the role',
    ],
    highlightMoments: [],
    summary: `${state.candidateName} completed the ${state.interviewType} interview. The session covered ${state.questionsAsked.length} questions.`,
  };
}

// ─── ROUTING LOGIC ───────────────────────────────────────────────────────────
export function shouldFollowUp(score: number, followUpCount: number, totalQuestions: number): boolean {
  // Follow up if: score is weak AND we haven't already followed up twice on this Q AND not near end
  return score <= 2 && followUpCount < 2 && totalQuestions < 7;
}

export function shouldClose(questionsAsked: number, startedAt: string): boolean {
  const elapsed = Date.now() - new Date(startedAt).getTime();
  const minutesElapsed = elapsed / 60000;
  return questionsAsked >= 7 || minutesElapsed >= 28;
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
    // Candidate responded to intro, move to first question
    const evaluation = await evaluateAnswerNode(newState, candidateMessage);
    const question = await generateQuestionNode(newState);

    const newScore: AnswerScore = {
      question: state.conversationHistory[state.conversationHistory.length - 1]?.content || 'Opening',
      answer: candidateMessage,
      score: evaluation.score,
      notes: evaluation.notes,
    };

    newState = {
      ...newState,
      stage: 'questioning',
      questionsAsked: [...state.questionsAsked, question],
      topicsCovered: [...state.topicsCovered, topics[0]],
      currentTopicIndex: 1,
      followUpCount: 0,
      answerScores: [...newState.answerScores, newScore],
    };
    aiResponse = question;
    nextStage = 'questioning';
  }

  // ── STAGE: QUESTIONING ──
  else if (state.stage === 'questioning' || state.stage === 'follow_up') {
    // Evaluate the answer
    const evaluation = await evaluateAnswerNode(newState, candidateMessage);
    const lastQuestion = state.questionsAsked[state.questionsAsked.length - 1] || 'Question';

    const newScore: AnswerScore = {
      question: lastQuestion,
      answer: candidateMessage,
      score: evaluation.score,
      notes: evaluation.notes,
    };

    newState = {
      ...newState,
      answerScores: [...newState.answerScores, newScore],
    };

    // Check if we should close
    if (shouldClose(state.questionsAsked.length, state.startedAt)) {
      aiResponse = await closingNode(newState);
      newState = { ...newState, stage: 'closing' };
      nextStage = 'closing';
    }
    // Check if we should follow up
    else if (shouldFollowUp(evaluation.score, state.followUpCount, state.questionsAsked.length)) {
      aiResponse = await followUpNode(newState, candidateMessage, evaluation.notes);
      newState = {
        ...newState,
        stage: 'follow_up',
        followUpCount: state.followUpCount + 1,
        questionsAsked: [...state.questionsAsked, aiResponse],
      };
      nextStage = 'follow_up';
    }
    // Move to next question
    else {
      const nextIndex = state.currentTopicIndex < topics.length ? state.currentTopicIndex : state.currentTopicIndex - 1;
      const nextQuestion = await generateQuestionNode({
        ...newState,
        currentTopicIndex: nextIndex,
      });
      newState = {
        ...newState,
        stage: 'questioning',
        currentTopicIndex: Math.min(state.currentTopicIndex + 1, topics.length - 1),
        followUpCount: 0,
        questionsAsked: [...state.questionsAsked, nextQuestion],
        topicsCovered: state.currentTopicIndex < topics.length
          ? [...state.topicsCovered, topics[state.currentTopicIndex]]
          : state.topicsCovered,
      };
      aiResponse = nextQuestion;
      nextStage = 'questioning';
    }
  }

  // ── STAGE: CLOSING ──
  else if (state.stage === 'closing') {
    // Candidate said something in closing — wrap up and mark done
    aiResponse = "Thank you so much for your time today. It was a pleasure speaking with you. Your detailed feedback report is being generated now — good luck!";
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

  return {
    aiResponse,
    newState: finalState,
    isComplete,
    stage: nextStage,
  };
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
