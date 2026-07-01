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
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
