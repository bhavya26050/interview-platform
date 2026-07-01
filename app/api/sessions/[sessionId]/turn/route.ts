import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Session from '@/models/Session';
import Transcript from '@/models/Transcript';
import { verifyToken, getTokenFromHeader } from '@/lib/auth';
import { runInterviewTurn } from '@/lib/engine/graph';
import { InterviewState } from '@/lib/engine/types';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const token = getTokenFromHeader(req.headers.get('authorization'));
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = verifyToken(token);
    await dbConnect();

    const { sessionId } = await params;
    const { userMessage } = await req.json();

    if (!userMessage?.trim()) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    // Load session
    const session = await Session.findOne({ _id: sessionId, userId: payload.userId });
    if (!session) return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    if (session.status !== 'active') {
      return NextResponse.json({ error: 'Session already ended' }, { status: 400 });
    }

    const engineState = session.engineState as InterviewState;
    if (!engineState) {
      return NextResponse.json({ error: 'Engine state not found' }, { status: 500 });
    }

    // Run one turn — this now makes exactly 1 Gemini call
    const result = await runInterviewTurn(engineState, userMessage.trim());

    // Persist updated engine state
    session.engineState = result.newState;
    if (result.isComplete) {
      session.status = 'completed';
      session.endedAt = new Date();
      session.durationSeconds = Math.round(
        (Date.now() - new Date(engineState.startedAt).getTime()) / 1000
      );
    }
    await session.save();

    // Append turns to transcript
    await Transcript.findOneAndUpdate(
      { sessionId: session._id },
      {
        $push: {
          turns: {
            $each: [
              { role: 'candidate', content: userMessage.trim(), timestamp: new Date() },
              { role: 'ai', content: result.aiResponse, timestamp: new Date() },
            ],
          },
        },
      }
    );

    return NextResponse.json({
      aiResponse: result.aiResponse,
      stage: result.stage,
      isComplete: result.isComplete,
    });
  } catch (error) {
    console.error('Turn processing error:', error);
    const errMsg = error instanceof Error ? error.message : 'Unknown error';

    // Return specific Gemini errors to the client
    if (errMsg.includes('auth') || errMsg.includes('API key')) {
      return NextResponse.json({ error: 'AI service authentication failed. Check API key.' }, { status: 502 });
    }
    if (errMsg.includes('quota') || errMsg.includes('exhausted')) {
      return NextResponse.json({ error: 'AI service quota exceeded. Please wait a moment and try again.' }, { status: 429 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
