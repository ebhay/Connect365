import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  groupsJoined: mongoose.Types.ObjectId[];
  online: boolean;
  lastSeen: Date;
  lastLocation?: {
    latitude: number;
    longitude: number;
    accuracy?: number;
    heading?: number;
    speed?: number;
    timestamp?: Date;
  };
  activity?: 'driving' | 'walking' | 'stationary' | 'unknown';
  batteryLevel?: number;
  locationSharingEnabled: boolean;
  createdAt: Date;
}

const UserSchema: Schema = new Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  passwordHash: {
    type: String,
    required: true,
  },
  groupsJoined: [{
    type: Schema.Types.ObjectId,
    ref: 'Group',
  }],
  online: {
    type: Boolean,
    default: false,
  },
  lastSeen: {
    type: Date,
    default: Date.now,
  },
  lastLocation: {
    latitude: {
      type: Number,
    },
    longitude: {
      type: Number,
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
    timestamp: {
      type: Date,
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
  locationSharingEnabled: {
    type: Boolean,
    default: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model<IUser>('User', UserSchema);


