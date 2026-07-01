import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Session from '@/models/Session';
import Transcript from '@/models/Transcript';
import FeedbackReport from '@/models/FeedbackReport';
import { verifyToken, getTokenFromHeader } from '@/lib/auth';
import { feedbackNode, closingNode } from '@/lib/engine/graph';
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

    const session = await Session.findOne({ _id: sessionId, userId: payload.userId });
    if (!session) return NextResponse.json({ error: 'Session not found' }, { status: 404 });

    const engineState = session.engineState as InterviewState;

    // Generate closing message if not already done
    let closingMessage = 'Thank you for the interview! Your feedback report is being generated.';
    if (engineState && engineState.stage !== 'done') {
      closingMessage = await closingNode(engineState);
    }

    // Mark session as completed
    session.status = 'completed';
    session.endedAt = new Date();
    session.durationSeconds = engineState
      ? Math.round((Date.now() - new Date(engineState.startedAt).getTime()) / 1000)
      : 0;

    // Generate feedback report
    if (engineState && engineState.conversationHistory.length > 2) {
      const feedback = await feedbackNode(engineState);
      session.overallScore = feedback.overallScore;
      session.engineState = { ...engineState, stage: 'done' };

      await FeedbackReport.findOneAndUpdate(
        { sessionId: session._id },
        {
          sessionId: session._id,
          userId: payload.userId,
          interviewType: engineState.interviewType,
          ...feedback,
          generatedAt: new Date(),
        },
        { upsert: true, new: true }
      );

      // Append closing to transcript
      await Transcript.findOneAndUpdate(
        { sessionId: session._id },
        { $push: { turns: { role: 'ai', content: closingMessage, timestamp: new Date() } } }
      );
    }

    await session.save();

    return NextResponse.json({
      closingMessage,
      sessionId: session._id.toString(),
    });
  } catch (error) {
    console.error('End session error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
