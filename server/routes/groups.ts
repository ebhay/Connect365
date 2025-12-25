import express, { Response } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth';
import Group from '../models/Group';
import User from '../models/User';

const router = express.Router();

// Create a new group
router.post('/create', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { groupName } = req.body;

    if (!groupName || groupName.trim().length === 0) {
      res.status(400).json({ error: 'Group name is required' });
      return;
    }

    const groupCode = await (Group as any).generateGroupCode();
    
    const group = new Group({
      groupName: groupName.trim(),
      adminId: req.userId,
      groupCode,
      members: [req.userId],
    });

    await group.save();

    // Add group to user's groupsJoined
    await User.findByIdAndUpdate(req.userId, {
      $addToSet: { groupsJoined: group._id },
    });

    res.status(201).json({
      group: {
        id: group._id,
        groupName: group.groupName,
        groupCode: group.groupCode,
        adminId: group.adminId,
        members: group.members,
        createdAt: group.createdAt,
      },
    });
  } catch (error: any) {
    console.error('Create group error:', error);
    res.status(500).json({ error: 'Server error creating group' });
  }
});

// Join a group by code
router.post('/join', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { groupCode } = req.body;

    if (!groupCode || groupCode.length !== 7) {
      res.status(400).json({ error: 'Valid 7-digit group code is required' });
      return;
    }

    const group = await Group.findOne({ groupCode });
    if (!group) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }

    // Check if user is already a member
    if (group.members.some(memberId => memberId.toString() === req.userId)) {
      res.status(400).json({ error: 'You are already a member of this group' });
      return;
    }

    // Add user to group
    group.members.push(req.userId as any);
    await group.save();

    // Add group to user's groupsJoined
    await User.findByIdAndUpdate(req.userId, {
      $addToSet: { groupsJoined: group._id },
    });

    res.json({
      group: {
        id: group._id,
        groupName: group.groupName,
        groupCode: group.groupCode,
        adminId: group.adminId,
        members: group.members,
        createdAt: group.createdAt,
      },
    });
  } catch (error: any) {
    console.error('Join group error:', error);
    res.status(500).json({ error: 'Server error joining group' });
  }
});

// Get user's groups
router.get('/my-groups', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.userId).populate('groupsJoined');
    
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const groups = await Group.find({
      _id: { $in: user.groupsJoined },
    }).populate('members', 'name email online lastSeen lastLocation');

    res.json({ groups });
  } catch (error: any) {
    console.error('Get groups error:', error);
    res.status(500).json({ error: 'Server error fetching groups' });
  }
});

// Get group details with members
router.get('/:groupId', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { groupId } = req.params;

    const group = await Group.findById(groupId).populate('members', 'name email online lastSeen lastLocation');
    
    if (!group) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }

    // Check if user is a member
    const isMember = group.members.some(member => 
      (member as any)._id.toString() === req.userId
    );

    if (!isMember) {
      res.status(403).json({ error: 'You are not a member of this group' });
      return;
    }

    res.json({ group });
  } catch (error: any) {
    console.error('Get group error:', error);
    res.status(500).json({ error: 'Server error fetching group' });
  }
});

export default router;


