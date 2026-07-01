import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import FeedbackReport from '@/models/FeedbackReport';
import Session from '@/models/Session';
import Transcript from '@/models/Transcript';
import { verifyToken, getTokenFromHeader } from '@/lib/auth';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const token = getTokenFromHeader(req.headers.get('authorization'));
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = verifyToken(token);
    await dbConnect();

    const { sessionId } = await params;

    const [report, session, transcript] = await Promise.all([
      FeedbackReport.findOne({ sessionId, userId: payload.userId }),
      Session.findOne({ _id: sessionId, userId: payload.userId }).select('-engineState'),
      Transcript.findOne({ sessionId }),
    ]);

    if (!session) return NextResponse.json({ error: 'Session not found' }, { status: 404 });

    return NextResponse.json({ report, session, transcript });
  } catch (error) {
    console.error('Get report error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
