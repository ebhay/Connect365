import mongoose, { Schema, Document } from 'mongoose';

export interface IPlace extends Document {
  groupId: mongoose.Types.ObjectId;
  name: string;
  location: {
    latitude: number;
    longitude: number;
  };
  radius: number; // in meters
  address?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
}

const PlaceSchema: Schema = new Schema({
  groupId: {
    type: Schema.Types.ObjectId,
    ref: 'Group',
    required: true,
    index: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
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
  radius: {
    type: Number,
    required: true,
    default: 100, // 100 meters default radius
    min: 10,
    max: 10000,
  },
  address: {
    type: String,
    trim: true,
  },
  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model<IPlace>('Place', PlaceSchema);

