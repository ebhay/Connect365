import mongoose, { Schema, Document } from 'mongoose';

export interface ICheckIn extends Document {
  userId: mongoose.Types.ObjectId;
  groupId: mongoose.Types.ObjectId;
  placeId?: mongoose.Types.ObjectId;
  location: {
    latitude: number;
    longitude: number;
  };
  message?: string;
  timestamp: Date;
}

const CheckInSchema: Schema = new Schema({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  groupId: {
    type: Schema.Types.ObjectId,
    ref: 'Group',
    required: true,
    index: true,
  },
  placeId: {
    type: Schema.Types.ObjectId,
    ref: 'Place',
  },
  location: {
    latitude: {
      type: Number,
      required: true,
    },
    longitude: {
      type: Number,
      required: true,
    },
  },
  message: {
    type: String,
    trim: true,
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true,
  },
});

// Compound index for efficient queries
CheckInSchema.index({ userId: 1, groupId: 1, timestamp: -1 });
CheckInSchema.index({ groupId: 1, timestamp: -1 });

export default mongoose.model<ICheckIn>('CheckIn', CheckInSchema);

