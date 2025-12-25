import { Server as SocketIOServer } from 'socket.io';
import { AuthenticatedSocket } from '../middleware/socketAuth';
import User from '../models/User';
import Group from '../models/Group';
import ChatMessage from '../models/ChatMessage';
import Emergency from '../models/Emergency';
import LocationHistory from '../models/LocationHistory';
import Place from '../models/Place';
import CheckIn from '../models/CheckIn';

// In-memory storage for online users and location throttling
const onlineUsers = new Map<string, { 
  socketId: string; 
  userId: string; 
  lastLocationUpdate: number;
  lastLocation?: { 
    latitude: number; 
    longitude: number;
    accuracy?: number;
    heading?: number;
    speed?: number;
  };
  lastDbSave?: number;
  lastHistorySave?: number;
  activity?: 'driving' | 'walking' | 'stationary' | 'unknown';
  batteryLevel?: number;
}>();
const locationThrottle = new Map<string, number>(); // userId -> last broadcast time
const THROTTLE_INTERVAL = 3000; // 3 seconds
const DB_SAVE_INTERVAL = 30000; // Save to DB every 30 seconds
const LOCATION_HISTORY_INTERVAL = 60000; // Save to history every 60 seconds

// Helper function to calculate distance between two coordinates (Haversine formula)
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000; // Earth's radius in meters
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // Distance in meters
}

export const setupSocketHandlers = (io: SocketIOServer): void => {
  io.on('connection', async (socket: AuthenticatedSocket) => {
    const userId = socket.userId!;
    const user = socket.user!;

    console.log(`✅ User connected: ${user.name} (${userId})`);

    // Mark user as online in memory
    onlineUsers.set(userId, {
      socketId: socket.id,
      userId,
      lastLocationUpdate: 0,
      lastLocation: undefined,
      lastHistorySave: 0,
    });

    // Update user online status in DB
    await User.findByIdAndUpdate(userId, { online: true });

    // Get user's groups and join socket rooms
    const userDoc = await User.findById(userId).populate('groupsJoined');
    if (userDoc && userDoc.groupsJoined.length > 0) {
      const groups = await Group.find({
        _id: { $in: userDoc.groupsJoined },
      });

      groups.forEach(group => {
        socket.join(`group:${group._id}`);
        console.log(`📍 User ${user.name} joined room: group:${group._id}`);
        
        // Notify group members of new online user
        socket.to(`group:${group._id}`).emit('user-online', {
          userId,
          userName: user.name,
          groupId: group._id.toString(),
        });
      });
    }

    // Send initial user data
    socket.emit('connected', {
      userId,
      userName: user.name,
      groups: userDoc?.groupsJoined || [],
    });

    // Location update handler with throttling and enhanced features
    socket.on('location-update', async (data: { 
      latitude: number; 
      longitude: number; 
      groupId: string;
      accuracy?: number;
      heading?: number;
      speed?: number;
      activity?: 'driving' | 'walking' | 'stationary' | 'unknown';
      batteryLevel?: number;
    }) => {
      try {
        const { latitude, longitude, groupId, accuracy, heading, speed, activity, batteryLevel } = data;

        // Validate coordinates
        if (!latitude || !longitude || !groupId) {
          return;
        }

        // Validate coordinate ranges
        if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
          console.error(`Invalid coordinates: ${latitude}, ${longitude}`);
          return;
        }

        // Verify user is a member of the group
        const group = await Group.findById(groupId);
        if (!group || !group.members.some(m => m.toString() === userId)) {
          return;
        }

        // Check if user has location sharing enabled
        const userDoc = await User.findById(userId);
        if (!userDoc || !userDoc.locationSharingEnabled) {
          return;
        }

        // Throttle location updates
        const now = Date.now();
        const lastUpdate = locationThrottle.get(userId) || 0;
        
        if (now - lastUpdate < THROTTLE_INTERVAL) {
          return; // Ignore excessive updates
        }

        locationThrottle.set(userId, now);

        // Detect activity if not provided
        let detectedActivity = activity || 'unknown';
        if (!activity && speed !== undefined) {
          if (speed > 5) { // > 5 m/s (~18 km/h)
            detectedActivity = 'driving';
          } else if (speed > 1) { // > 1 m/s (~3.6 km/h)
            detectedActivity = 'walking';
          } else {
            detectedActivity = 'stationary';
          }
        }

        // Update in-memory location
        const userData = onlineUsers.get(userId);
        if (userData) {
          userData.lastLocationUpdate = now;
          userData.lastLocation = { 
            latitude, 
            longitude,
            accuracy,
            heading,
            speed,
          };
          userData.activity = detectedActivity;
          userData.batteryLevel = batteryLevel;

          // Save to DB periodically (every 30 seconds)
          const lastDbSave = userData.lastDbSave || 0;
          if (now - lastDbSave >= DB_SAVE_INTERVAL) {
            await User.findByIdAndUpdate(userId, {
              lastLocation: { 
                latitude, 
                longitude,
                accuracy,
                heading,
                speed,
                timestamp: new Date(),
              },
              activity: detectedActivity,
              batteryLevel: batteryLevel,
            });
            userData.lastDbSave = now;
          }

          // Save to location history periodically (every 60 seconds)
          const lastHistorySave = userData.lastHistorySave || 0;
          if (now - lastHistorySave >= LOCATION_HISTORY_INTERVAL) {
            try {
              await LocationHistory.create({
                userId,
                groupId,
                location: { latitude, longitude, accuracy, heading, speed },
                activity: detectedActivity,
                batteryLevel: batteryLevel,
                timestamp: new Date(),
              });
              userData.lastHistorySave = now;
            } catch (historyError) {
              console.error('Error saving location history:', historyError);
            }
          }
        }

        // Check for geofencing (places)
        try {
          const places = await Place.find({ groupId });
          for (const place of places) {
            const distance = calculateDistance(
              latitude,
              longitude,
              place.location.latitude,
              place.location.longitude
            );
            
            if (distance <= place.radius) {
              // User entered a place - notify group
              io.to(`group:${groupId}`).emit('place-arrival', {
                userId,
                userName: user.name,
                placeId: place._id.toString(),
                placeName: place.name,
                groupId,
                timestamp: new Date(),
              });
            }
          }
        } catch (geofenceError) {
          console.error('Geofencing error:', geofenceError);
        }

        // Broadcast to ALL group members (including sender)
        const locationUpdateData = {
          userId,
          userName: user.name,
          latitude,
          longitude,
          accuracy,
          heading,
          speed,
          activity: detectedActivity,
          batteryLevel: batteryLevel,
          groupId,
          timestamp: new Date(),
        };
        
        console.log(`📍 Broadcasting location update from ${user.name} (${userId}) to group ${groupId}`);
        io.to(`group:${groupId}`).emit('location-update', locationUpdateData);
      } catch (error) {
        console.error('Location update error:', error);
      }
    });

    // Chat message handler
    socket.on('chat-message', async (data: { groupId: string; message: string }) => {
      try {
        const { groupId, message } = data;

        if (!groupId || !message || message.trim().length === 0) {
          return;
        }

        // Verify user is a member of the group
        const group = await Group.findById(groupId);
        if (!group || !group.members.some(m => m.toString() === userId)) {
          return;
        }

        // Save message
        const chatMessage = new ChatMessage({
          groupId,
          userId,
          userName: user.name,
          message: message.trim(),
          timestamp: new Date(),
        });

        await chatMessage.save();

        // Get total message count for this group
        const messageCount = await ChatMessage.countDocuments({ groupId });

        // Keep only last 10 messages
        if (messageCount > 10) {
          const messagesToDelete = await ChatMessage.find({ groupId })
            .sort({ timestamp: 1 })
            .limit(messageCount - 10)
            .select('_id');
          
          await ChatMessage.deleteMany({
            _id: { $in: messagesToDelete.map(m => m._id) },
          });
        }

        // Broadcast to ALL group members (including sender) - use io.to() to include sender
        const chatMessageData = {
          id: chatMessage._id.toString(),
          userId,
          userName: user.name,
          message: chatMessage.message,
          timestamp: chatMessage.timestamp,
          groupId,
        };
        
        console.log(`💬 Broadcasting chat message from ${user.name} (${userId}) to group ${groupId}:`, chatMessageData);
        io.to(`group:${groupId}`).emit('chat-message', chatMessageData);
      } catch (error) {
        console.error('Chat message error:', error);
      }
    });

    // Emergency handler
    socket.on('emergency', async (data: { groupId: string; message?: string }) => {
      try {
        const { groupId, message } = data;

        if (!groupId) {
          console.log('❌ Emergency: groupId missing');
          return;
        }

        // Verify user is a member of the group
        const group = await Group.findById(groupId);
        if (!group || !group.members.some(m => m.toString() === userId)) {
          console.log(`❌ Emergency: User ${userId} is not a member of group ${groupId}`);
          return;
        }

        // Get user's last known location - prioritize in-memory (most recent)
        const userData = onlineUsers.get(userId);
        let location = userData?.lastLocation;

        // Fallback to database if no in-memory location
        if (!location) {
          const userDoc = await User.findById(userId);
          location = userDoc?.lastLocation;
        }

        if (!location) {
          console.log(`❌ Emergency: No location available for user ${userId}`);
          socket.emit('emergency-error', { message: 'Location not available. Please enable location services.' });
          return;
        }

        console.log(`🚨 Emergency alert from ${user.name} (${userId}) in group ${groupId}`);

        // Save emergency event
        const emergency = new Emergency({
          userId,
          groupId,
          location,
          message: message?.trim(),
          timestamp: new Date(),
        });

        await emergency.save();

        // Broadcast to ALL group members (including sender) - use io.to() to include sender
        const emergencyData = {
          userId,
          userName: user.name,
          groupId,
          location,
          message: message?.trim() || 'Emergency situation',
          timestamp: emergency.timestamp,
        };

        console.log(`📢 Broadcasting emergency to group ${groupId}:`, emergencyData);
        io.to(`group:${groupId}`).emit('emergency', emergencyData);
      } catch (error) {
        console.error('❌ Emergency error:', error);
        socket.emit('emergency-error', { message: 'Failed to send emergency alert' });
      }
    });

    // Request group members' locations
    socket.on('request-locations', async (data: { groupId: string }) => {
      try {
        const { groupId } = data;

        const group = await Group.findById(groupId).populate('members', 'name email online lastSeen lastLocation');
        if (!group || !group.members.some(m => (m as any)._id.toString() === userId)) {
          console.log(`❌ User ${userId} is not a member of group ${groupId}`);
          return;
        }

        console.log(`📍 Requesting locations for group ${groupId}, members: ${group.members.length}`);

        // Send current locations of all group members
        // Prioritize in-memory locations for online users, fallback to database locations
        const locations = group.members.map((member: any) => {
          const memberId = member._id.toString();
          const onlineUserData = onlineUsers.get(memberId);
          
          // Use in-memory location if available (most recent), otherwise use database location
          const location = onlineUserData?.lastLocation || member.lastLocation;
          
          console.log(`  - Member ${member.name} (${memberId}): online=${!!onlineUserData}, hasLocation=${!!location}`);
          
          return {
            userId: memberId,
            userName: member.name,
            online: member.online || !!onlineUserData, // User is online if in memory map
            lastSeen: member.lastSeen,
            location: location, // Can be undefined if user has no location yet
          };
        });

        console.log(`✅ Sending ${locations.length} locations for group ${groupId}`);
        socket.emit('locations-response', {
          groupId,
          locations,
        });
      } catch (error) {
        console.error('Request locations error:', error);
      }
    });

    // Disconnect handler
    socket.on('disconnect', async () => {
      console.log(`❌ User disconnected: ${user.name} (${userId})`);

      // Get user's last known location from in-memory
      const userData = onlineUsers.get(userId);
      const lastLocation = userData?.lastLocation;

      // Update user offline status, lastSeen, and persist last location
      const updateData: any = {
        online: false,
        lastSeen: new Date(),
      };

      if (lastLocation) {
        updateData.lastLocation = lastLocation;
      }

      await User.findByIdAndUpdate(userId, updateData);

      // Remove from in-memory storage
      onlineUsers.delete(userId);
      locationThrottle.delete(userId);

      // Notify all groups user was in - fetch user doc again to get current groups
      const disconnectedUserDoc = await User.findById(userId).populate('groupsJoined');
      if (disconnectedUserDoc && disconnectedUserDoc.groupsJoined.length > 0) {
        const groups = await Group.find({
          _id: { $in: disconnectedUserDoc.groupsJoined },
        });

        groups.forEach(group => {
          socket.to(`group:${group._id}`).emit('user-offline', {
            userId,
            userName: user.name,
            groupId: group._id.toString(),
            lastSeen: new Date(),
          });
        });
      }
    });
  });
};

