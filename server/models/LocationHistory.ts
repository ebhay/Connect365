import mongoose, { Schema, Document } from 'mongoose';

export interface ILocationHistory extends Document {
  userId: mongoose.Types.ObjectId;
  groupId: mongoose.Types.ObjectId;
  location: {
    latitude: number;
    longitude: number;
    accuracy?: number;
    heading?: number;
    speed?: number;
  };
  activity?: 'driving' | 'walking' | 'stationary' | 'unknown';
  batteryLevel?: number;
  timestamp: Date;
}

const LocationHistorySchema: Schema = new Schema({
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
  location: {
    latitude: {
      type: Number,
      required: true,
    },
    longitude: {
      type: Number,
      required: true,
    },
    accuracy: {
      type: Number, // in meters
    },
    heading: {
      type: Number, // in degrees (0-360)
    },
    speed: {
      type: Number, // in m/s
    },
  },
  activity: {
    type: String,
    enum: ['driving', 'walking', 'stationary', 'unknown'],
    default: 'unknown',
  },
  batteryLevel: {
    type: Number, // 0-100
    min: 0,
    max: 100,
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true,
  },
});

// Compound index for efficient queries
LocationHistorySchema.index({ userId: 1, groupId: 1, timestamp: -1 });
LocationHistorySchema.index({ groupId: 1, timestamp: -1 });

// TTL index - auto-delete records older than 30 days
LocationHistorySchema.index({ timestamp: 1 }, { expireAfterSeconds: 2592000 });

export default mongoose.model<ILocationHistory>('LocationHistory', LocationHistorySchema);

