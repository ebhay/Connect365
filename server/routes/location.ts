import express, { Response } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth';
import LocationHistory from '../models/LocationHistory';
import User from '../models/User';
import Group from '../models/Group';

const router = express.Router();

// Get location history for a user in a group
router.get('/history/:groupId', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { groupId } = req.params;
    const { startDate, endDate, limit = 100 } = req.query;

    // Verify user is a member of the group
    const group = await Group.findById(groupId);
    if (!group || !group.members.some(m => m.toString() === req.userId)) {
      res.status(403).json({ error: 'You are not a member of this group' });
      return;
    }

    const query: any = {
      groupId,
      userId: req.userId,
    };

    if (startDate || endDate) {
      query.timestamp = {};
      if (startDate) {
        query.timestamp.$gte = new Date(startDate as string);
      }
      if (endDate) {
        query.timestamp.$lte = new Date(endDate as string);
      }
    }

    const history = await LocationHistory.find(query)
      .sort({ timestamp: -1 })
      .limit(parseInt(limit as string))
      .lean();

    res.json({ history });
  } catch (error: any) {
    console.error('Get location history error:', error);
    res.status(500).json({ error: 'Server error fetching location history' });
  }
});

// Get all members' location history for a group (admin only)
router.get('/history/:groupId/all', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { groupId } = req.params;
    const { startDate, endDate, limit = 100 } = req.query;

    // Verify user is admin of the group
    const group = await Group.findById(groupId);
    if (!group) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }

    if (group.adminId.toString() !== req.userId) {
      res.status(403).json({ error: 'Only group admin can view all members history' });
      return;
    }

    const query: any = { groupId };

    if (startDate || endDate) {
      query.timestamp = {};
      if (startDate) {
        query.timestamp.$gte = new Date(startDate as string);
      }
      if (endDate) {
        query.timestamp.$lte = new Date(endDate as string);
      }
    }

    const history = await LocationHistory.find(query)
      .populate('userId', 'name email')
      .sort({ timestamp: -1 })
      .limit(parseInt(limit as string))
      .lean();

    res.json({ history });
  } catch (error: any) {
    console.error('Get all location history error:', error);
    res.status(500).json({ error: 'Server error fetching location history' });
  }
});

// Toggle location sharing
router.post('/sharing/toggle', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { enabled } = req.body;

    if (typeof enabled !== 'boolean') {
      res.status(400).json({ error: 'enabled must be a boolean' });
      return;
    }

    await User.findByIdAndUpdate(req.userId, {
      locationSharingEnabled: enabled,
    });

    res.json({ 
      message: `Location sharing ${enabled ? 'enabled' : 'disabled'}`,
      locationSharingEnabled: enabled,
    });
  } catch (error: any) {
    console.error('Toggle location sharing error:', error);
    res.status(500).json({ error: 'Server error toggling location sharing' });
  }
});

export default router;

