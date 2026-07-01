import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Session from '@/models/Session';
import { verifyToken, getTokenFromHeader } from '@/lib/auth';
import { createInitialState } from '@/lib/engine/graph';
import Transcript from '@/models/Transcript';

export async function POST(req: Request) {
  try {
    const token = getTokenFromHeader(req.headers.get('authorization'));
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = verifyToken(token);
    await dbConnect();

    const { interviewType, jobRole, experienceLevel } = await req.json();

    if (!interviewType || !jobRole || !experienceLevel) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Create session in DB
    const session = await Session.create({
      userId: payload.userId,
      interviewType,
      jobRole,
      experienceLevel,
      status: 'active',
    });

    // Initialize engine state
    const { state, openingMessage } = await createInitialState({
      sessionId: session._id.toString(),
      userId: payload.userId,
      candidateName: payload.name,
      jobRole,
      experienceLevel,
      interviewType,
    });

    // Persist engine state to session
    session.engineState = state;
    await session.save();

    // Create transcript doc
    await Transcript.create({
      sessionId: session._id,
      turns: [{ role: 'ai', content: openingMessage, timestamp: new Date() }],
    });

    return NextResponse.json({
      sessionId: session._id.toString(),
      openingMessage,
    }, { status: 201 });
  } catch (error) {
    console.error('Create session error:', error);

    const message = error instanceof Error ? error.message : 'Internal server error';
    if (message.includes('quota') || message.includes('exhausted')) {
      return NextResponse.json(
        { error: 'AI generation is temporarily unavailable because the Gemini quota has been exhausted. Please try again later.' },
        { status: 503 }
      );
    }

    if (message.includes('GEMINI_API_KEY') || message.includes('auth failed')) {
      return NextResponse.json(
        { error: 'AI generation is unavailable because the Gemini API key is missing or invalid.' },
        { status: 503 }
      );
    }

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
