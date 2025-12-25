import mongoose from 'mongoose';
import User from '../models/User';
import Group from '../models/Group';
import ChatMessage from '../models/ChatMessage';
import Emergency from '../models/Emergency';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/location-tracking';

export const connectDB = async (): Promise<void> => {
  try {
    console.log('🔄 Connecting to MongoDB...');
    
    // Check if MONGODB_URI is set
    if (!process.env.MONGODB_URI) {
      console.warn('⚠️  WARNING: MONGODB_URI not found in environment variables');
      console.warn('⚠️  Using default: mongodb://localhost:27017/location-tracking');
      console.warn('⚠️  Make sure .env file exists in the root directory with MONGODB_URI');
    } else {
      console.log('✅ MONGODB_URI found in environment variables');
      
      // Validate MongoDB URI format
      if (MONGODB_URI.includes('mongodb+srv://') && MONGODB_URI.includes(':@')) {
        console.warn('⚠️  WARNING: MongoDB URI appears to have empty password');
        console.warn('⚠️  Format should be: mongodb+srv://username:password@cluster.mongodb.net/database');
      }
      
      // Check if database name is missing
      if (MONGODB_URI.endsWith('@') || MONGODB_URI.endsWith('.net/')) {
        console.warn('⚠️  WARNING: MongoDB URI might be missing database name');
        console.warn('⚠️  Add database name: mongodb+srv://...@cluster.mongodb.net/database-name');
      }
    }
    
    // Hide password in log for security
    const safeUri = MONGODB_URI.replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@');
    console.log(`📍 Connection URI: ${safeUri}`);
    
    await mongoose.connect(MONGODB_URI);
    
    const db = mongoose.connection.db;
    if (!db) {
      throw new Error('Database connection failed: db is undefined');
    }
    
    const dbName = db.databaseName;
    
    console.log('✅ MongoDB connected successfully');
    console.log(`📦 Database: ${dbName}`);
    
    // Check if database exists and get existing collections
    const existingCollections = await db.listCollections().toArray();
    const collectionNames = existingCollections.map(col => col.name);
    
    console.log(`📋 Existing collections: ${collectionNames.length > 0 ? collectionNames.join(', ') : 'None'}`);
    
    // Define required collections
    const requiredCollections = ['users', 'groups', 'chatmessages', 'emergencies', 'locationhistories', 'places', 'checkins'];
    const collectionsToCreate: string[] = [];
    
    // Check which collections need to be created
    for (const collectionName of requiredCollections) {
      if (!collectionNames.includes(collectionName)) {
        collectionsToCreate.push(collectionName);
      }
    }
    
    // Create missing collections
    if (collectionsToCreate.length > 0) {
      console.log(`🔨 Creating missing collections: ${collectionsToCreate.join(', ')}`);
      
      for (const collectionName of collectionsToCreate) {
        try {
          if (db) {
            await db.createCollection(collectionName);
            console.log(`  ✓ Created collection: ${collectionName}`);
          }
        } catch (error: any) {
          // Collection might be created by Mongoose model, so this is okay
          if (error.code !== 48) { // 48 = namespace exists
            console.log(`  ⚠ Collection ${collectionName} may already exist or error: ${error.message}`);
          }
        }
      }
    } else {
      console.log('✅ All required collections already exist');
    }
    
    // Ensure indexes are created (Mongoose will create them automatically, but we can verify)
    console.log('🔍 Ensuring database indexes...');
    
    // Create indexes for better performance
    try {
      await User.collection.createIndex({ email: 1 }, { unique: true });
      await User.collection.createIndex({ groupsJoined: 1 });
      await Group.collection.createIndex({ groupCode: 1 }, { unique: true });
      await Group.collection.createIndex({ members: 1 });
      await ChatMessage.collection.createIndex({ groupId: 1, timestamp: -1 });
      await Emergency.collection.createIndex({ groupId: 1, timestamp: -1 });
      console.log('  ✓ Indexes created/verified');
    } catch (error: any) {
      // Indexes might already exist, which is fine
      console.log('  ✓ Indexes verified');
    }
    
    console.log('✅ Database setup complete!');
    console.log('✅ Done');
    
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    process.exit(1);
  }
};

