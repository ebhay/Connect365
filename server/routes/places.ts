import express, { Response } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth';
import Place from '../models/Place';
import CheckIn from '../models/CheckIn';
import Group from '../models/Group';

const router = express.Router();

// Create a place (geofence)
router.post('/', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { groupId, name, latitude, longitude, radius = 100, address } = req.body;

    if (!groupId || !name || !latitude || !longitude) {
      res.status(400).json({ error: 'groupId, name, latitude, and longitude are required' });
      return;
    }

    // Verify user is a member of the group
    const group = await Group.findById(groupId);
    if (!group || !group.members.some(m => m.toString() === req.userId)) {
      res.status(403).json({ error: 'You are not a member of this group' });
      return;
    }

    const place = new Place({
      groupId,
      name,
      location: { latitude, longitude },
      radius: radius || 100,
      address,
      createdBy: req.userId,
    });

    await place.save();

    res.status(201).json({ place });
  } catch (error: any) {
    console.error('Create place error:', error);
    res.status(500).json({ error: 'Server error creating place' });
  }
});

// Get all places for a group
router.get('/group/:groupId', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { groupId } = req.params;

    // Verify user is a member of the group
    const group = await Group.findById(groupId);
    if (!group || !group.members.some(m => m.toString() === req.userId)) {
      res.status(403).json({ error: 'You are not a member of this group' });
      return;
    }

    const places = await Place.find({ groupId })
      .populate('createdBy', 'name')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ places });
  } catch (error: any) {
    console.error('Get places error:', error);
    res.status(500).json({ error: 'Server error fetching places' });
  }
});

// Delete a place
router.delete('/:placeId', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { placeId } = req.params;

    const place = await Place.findById(placeId);
    if (!place) {
      res.status(404).json({ error: 'Place not found' });
      return;
    }

    // Verify user is the creator or group admin
    const group = await Group.findById(place.groupId);
    if (!group) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }

    const isCreator = place.createdBy.toString() === req.userId;
    const isAdmin = group.adminId.toString() === req.userId;

    if (!isCreator && !isAdmin) {
      res.status(403).json({ error: 'You do not have permission to delete this place' });
      return;
    }

    await Place.findByIdAndDelete(placeId);

    res.json({ message: 'Place deleted successfully' });
  } catch (error: any) {
    console.error('Delete place error:', error);
    res.status(500).json({ error: 'Server error deleting place' });
  }
});

// Check in at a location
router.post('/checkin', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { groupId, latitude, longitude, placeId, message } = req.body;

    if (!groupId || !latitude || !longitude) {
      res.status(400).json({ error: 'groupId, latitude, and longitude are required' });
      return;
    }

    // Verify user is a member of the group
    const group = await Group.findById(groupId);
    if (!group || !group.members.some(m => m.toString() === req.userId)) {
      res.status(403).json({ error: 'You are not a member of this group' });
      return;
    }

    const checkIn = new CheckIn({
      userId: req.userId,
      groupId,
      placeId,
      location: { latitude, longitude },
      message,
    });

    await checkIn.save();

    // Populate user info for broadcast
    const populatedCheckIn = await CheckIn.findById(checkIn._id)
      .populate('userId', 'name')
      .populate('placeId', 'name')
      .lean();

    res.status(201).json({ checkIn: populatedCheckIn });
  } catch (error: any) {
    console.error('Check in error:', error);
    res.status(500).json({ error: 'Server error creating check-in' });
  }
});

// Get check-ins for a group
router.get('/checkin/group/:groupId', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { groupId } = req.params;
    const { limit = 50 } = req.query;

    // Verify user is a member of the group
    const group = await Group.findById(groupId);
    if (!group || !group.members.some(m => m.toString() === req.userId)) {
      res.status(403).json({ error: 'You are not a member of this group' });
      return;
    }

    const checkIns = await CheckIn.find({ groupId })
      .populate('userId', 'name email')
      .populate('placeId', 'name')
      .sort({ timestamp: -1 })
      .limit(parseInt(limit as string))
      .lean();

    res.json({ checkIns });
  } catch (error: any) {
    console.error('Get check-ins error:', error);
    res.status(500).json({ error: 'Server error fetching check-ins' });
  }
});

export default router;

