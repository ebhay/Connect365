import express, { Response } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth';
import ChatMessage from '../models/ChatMessage';
import Group from '../models/Group';

const router = express.Router();

// Get last 10 messages for a group
router.get('/:groupId', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { groupId } = req.params;

    // Verify user is a member of the group
    const group = await Group.findById(groupId);
    if (!group) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }

    const isMember = group.members.some(memberId => memberId.toString() === req.userId);
    if (!isMember) {
      res.status(403).json({ error: 'You are not a member of this group' });
      return;
    }

    // Get last 10 messages
    const messages = await ChatMessage.find({ groupId })
      .populate('userId', 'name email')
      .sort({ timestamp: -1 })
      .limit(10)
      .lean();

    res.json({ messages: messages.reverse() });
  } catch (error: any) {
    console.error('Get chat messages error:', error);
    res.status(500).json({ error: 'Server error fetching messages' });
  }
});

export default router;


