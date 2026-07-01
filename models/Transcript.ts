import mongoose, { Schema, Document } from 'mongoose';

export interface ITurn {
  role: 'ai' | 'candidate';
  content: string;
  timestamp: Date;
  score?: number;
  notes?: string;
}

export interface ITranscript extends Document {
  sessionId: mongoose.Types.ObjectId;
  turns: ITurn[];
}

const TurnSchema = new Schema<ITurn>({
  role: { type: String, enum: ['ai', 'candidate'], required: true },
  content: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
  score: { type: Number, min: 1, max: 5 },
  notes: { type: String },
});

const TranscriptSchema = new Schema<ITranscript>({
  sessionId: { type: Schema.Types.ObjectId, ref: 'Session', required: true, unique: true, index: true },
  turns: [TurnSchema],
});

export default mongoose.models.Transcript || mongoose.model<ITranscript>('Transcript', TranscriptSchema);
