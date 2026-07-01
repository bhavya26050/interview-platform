import mongoose, { Schema, Document } from 'mongoose';

export interface IHighlightMoment {
  type: 'strong' | 'weak';
  quote: string;
  note: string;
}

export interface ICategoryScores {
  communication: number;
  depth: number;
  structure: number;
  selfAwareness: number;
}

export interface IFeedbackReport extends Document {
  sessionId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  overallScore: number;
  categoryScores: ICategoryScores;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  highlightMoments: IHighlightMoment[];
  summary: string;
  interviewType: string;
  generatedAt: Date;
}

const FeedbackReportSchema = new Schema<IFeedbackReport>({
  sessionId: { type: Schema.Types.ObjectId, ref: 'Session', required: true, unique: true, index: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  overallScore: { type: Number, required: true, min: 0, max: 100 },
  categoryScores: {
    communication: { type: Number, required: true },
    depth: { type: Number, required: true },
    structure: { type: Number, required: true },
    selfAwareness: { type: Number, required: true },
  },
  strengths: [{ type: String }],
  weaknesses: [{ type: String }],
  recommendations: [{ type: String }],
  highlightMoments: [{
    type: { type: String, enum: ['strong', 'weak'] },
    quote: { type: String },
    note: { type: String },
  }],
  summary: { type: String },
  interviewType: { type: String },
  generatedAt: { type: Date, default: Date.now },
});

export default mongoose.models.FeedbackReport || mongoose.model<IFeedbackReport>('FeedbackReport', FeedbackReportSchema);
