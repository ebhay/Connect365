import mongoose, { Schema, Document } from 'mongoose';

export interface IGroup extends Document {
  groupName: string;
  adminId: mongoose.Types.ObjectId;
  groupCode: string;
  members: mongoose.Types.ObjectId[];
  createdAt: Date;
}

const GroupSchema: Schema = new Schema({
  groupName: {
    type: String,
    required: true,
    trim: true,
  },
  adminId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  groupCode: {
    type: String,
    required: true,
    unique: true,
    length: 7,
  },
  members: [{
    type: Schema.Types.ObjectId,
    ref: 'User',
  }],
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Generate unique 7-digit group code
GroupSchema.statics.generateGroupCode = async function(): Promise<string> {
  let code: string;
  let exists: boolean;
  
  do {
    code = Math.floor(1000000 + Math.random() * 9000000).toString();
    exists = await this.findOne({ groupCode: code });
  } while (exists);
  
  return code;
};

export default mongoose.model<IGroup>('Group', GroupSchema);


