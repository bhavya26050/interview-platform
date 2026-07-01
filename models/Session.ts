import mongoose, { Schema, Document } from 'mongoose';

export type InterviewType = 'behavioral' | 'technical' | 'system_design' | 'hr';
export type SessionStatus = 'active' | 'completed' | 'abandoned';

export interface ISession extends Document {
  userId: mongoose.Types.ObjectId;
  interviewType: InterviewType;
  jobRole: string;
  experienceLevel: 'junior' | 'mid' | 'senior';
  status: SessionStatus;
  startedAt: Date;
  endedAt?: Date;
  durationSeconds?: number;
  overallScore?: number;
  // Persisted engine state
  engineState?: object;
}

const SessionSchema = new Schema<ISession>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  interviewType: { type: String, enum: ['behavioral', 'technical', 'system_design', 'hr'], required: true },
  jobRole: { type: String, required: true },
  experienceLevel: { type: String, enum: ['junior', 'mid', 'senior'], required: true },
  status: { type: String, enum: ['active', 'completed', 'abandoned'], default: 'active' },
  startedAt: { type: Date, default: Date.now },
  endedAt: { type: Date },
  durationSeconds: { type: Number },
  overallScore: { type: Number },
  engineState: { type: Schema.Types.Mixed },
});

export default mongoose.models.Session || mongoose.model<ISession>('Session', SessionSchema);
