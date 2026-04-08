const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Pin = require('../models/Pin');
const Board = require('../models/Board');
const ActivityLog = require('../models/ActivityLog');
const { verifyToken } = require('./auth');
const { createNotification } = require('../utils/notifications');

// Helper function to log activity
async function logActivity(type, actor, actorRole, target, targetType, details = {}, req = null) {
    try {
        await ActivityLog.create({
            type,
            actor,
            actorRole,
            target,
            targetType,
            details,
            ipAddress: req?.ip || req?.connection?.remoteAddress,
            userAgent: req?.headers?.['user-agent']
        });
    } catch (error) {
        console.error('Error logging activity:', error);
    }
}

// Middleware to check admin with JWT
const isAdmin = async (req, res, next) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        
        if (!token) {
            return res.status(401).json({ error: 'Unauthorized - No token' });
        }
        
        const jwt = require('jsonwebtoken');
        const JWT_SECRET = process.env.JWT_SECRET;
        
        const decoded = jwt.verify(token, JWT_SECRET);
        
        // Verify user exists in database and still has admin role
        const user = await User.findById(decoded.id);
        if (!user) {
            return res.status(401).json({ error: 'User not found' });
        }
        
        if (user.role !== 'admin') {
            return res.status(403).json({ error: 'Admin access required' });
        }
        
        req.user = decoded;
        next();
    } catch (error) {
        res.status(401).json({ error: 'Invalid or expired token' });
    }
};

// Get dashboard statistics
router.post('/stats', isAdmin, async (req, res) => {
    try {
        const totalUsers = await User.countDocuments();
        const totalPins = await Pin.countDocuments();
        const totalBoards = await Board.countDocuments();
        const pendingPins = await Pin.countDocuments({ status: 'pending' });
        const approvedPins = await Pin.countDocuments({ status: 'approved' });
        const rejectedPins = await Pin.countDocuments({ status: 'rejected' });
        
        // Get total views and likes
        const pinsData = await Pin.find();
        const totalViews = pinsData.reduce((sum, pin) => sum + (pin.views || 0), 0);
        const totalLikes = pinsData.reduce((sum, pin) => sum + (pin.likes || 0), 0);
        const totalComments = pinsData.reduce((sum, pin) => sum + (pin.comments?.length || 0), 0);
        
        // Recent activity (last 7 days)
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        
        const newUsers = await User.countDocuments({ createdAt: { $gte: sevenDaysAgo } });
        const newPins = await Pin.countDocuments({ createdAt: { $gte: sevenDaysAgo } });
        
        // Top users by prompts
        const topUsers = await Pin.aggregate([
            { $group: { _id: '$user', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 5 }
        ]);
        
        // Top boards by prompts
        const topBoards = await Pin.aggregate([
            { $group: { _id: '$board', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 5 },
            { $lookup: { from: 'boards', localField: '_id', foreignField: '_id', as: 'boardInfo' } }
        ]);
        
        res.json({
            totalUsers,
            totalPins,
            totalBoards,
            pendingPins,
            approvedPins,
            rejectedPins,
            totalViews,
            totalLikes,
            totalComments,
            newUsers,
            newPins,
            topUsers,
            topBoards
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get all users
router.post('/users', isAdmin, async (req, res) => {
    try {
        const users = await User.find()
            .select('-password')
            .sort({ createdAt: -1 })
            .limit(100);
        
        res.json(users);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Delete user
router.post('/users/delete', isAdmin, async (req, res) => {
    try {
        const { userId } = req.body;
        
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        
        // Delete user's pins
        await Pin.deleteMany({ user: userId });
        
        // Delete user
        await User.findByIdAndDelete(userId);
        
        // Log activity
        await logActivity('user_deleted', req.user.username, 'admin', user.username, 'user', { userId, email: user.email }, req);
        
        res.json({ message: 'User deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get all pins
router.post('/pins', isAdmin, async (req, res) => {
    try {
        const { status, page = 1, limit = 20 } = req.body;
        
        let query = {};
        if (status) {
            query.status = status;
        }
        
        const skip = (page - 1) * limit;
        
        const pins = await Pin.find(query)
            .populate('board', 'name icon')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);
        
        const total = await Pin.countDocuments(query);
        
        res.json({
            pins,
            total,
            page,
            totalPages: Math.ceil(total / limit)
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Approve pin
router.post('/pins/approve', isAdmin, async (req, res) => {
    try {
        const { pinId } = req.body;
        
        const pin = await Pin.findByIdAndUpdate(pinId, { 
            status: 'approved',
            rejectionReason: ''
        });
        
        // Log activity
        await logActivity('pin_approved', req.user.username, 'admin', pin.title || pin.prompt.substring(0, 50), 'pin', { pinId, user: pin.user }, req);
        
        // Create notification
        await createNotification({
            recipient: pin.user,
            sender: 'admin',
            type: 'pin_approved',
            targetType: 'pin',
            targetId: pinId,
            message: `Prompt "${pin.title || pin.category}" của bạn đã được duyệt!`
        });
        
        res.json({ message: 'Pin approved successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Reject pin
router.post('/pins/reject', isAdmin, async (req, res) => {
    try {
        const { pinId, reason } = req.body;
        
        const pin = await Pin.findByIdAndUpdate(pinId, { 
            status: 'rejected',
            rejectionReason: reason || 'Không phù hợp với tiêu chuẩn'
        });
        
        // Log activity
        await logActivity('pin_rejected', req.user.username, 'admin', pin.title || pin.prompt.substring(0, 50), 'pin', { pinId, user: pin.user, reason }, req);
        
        // Create notification
        await createNotification({
            recipient: pin.user,
            sender: 'admin',
            type: 'pin_rejected',
            targetType: 'pin',
            targetId: pinId,
            message: `Prompt "${pin.title || pin.category}" của bạn đã bị từ chối. Lý do: ${reason || 'Không phù hợp với tiêu chuẩn'}`
        });
        
        res.json({ message: 'Pin rejected successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Delete pin
router.post('/pins/delete', isAdmin, async (req, res) => {
    try {
        const { pinId } = req.body;
        
        const pin = await Pin.findById(pinId);
        if (!pin) {
            return res.status(404).json({ error: 'Pin not found' });
        }
        
        await Pin.findByIdAndDelete(pinId);
        
        // Log activity
        await logActivity('pin_deleted', req.user.username, 'admin', pin.title || pin.prompt.substring(0, 50), 'pin', { pinId, user: pin.user }, req);
        
        res.json({ message: 'Pin deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Make user admin
router.post('/users/make-admin', isAdmin, async (req, res) => {
    try {
        const { userId } = req.body;
        
        const user = await User.findByIdAndUpdate(userId, { role: 'admin' });
        
        // Log activity
        await logActivity('user_made_admin', req.user.username, 'admin', user.username, 'user', { userId, email: user.email }, req);
        
        res.json({ message: 'User is now admin' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get board statistics (aggregated for performance)
router.post('/board-stats', isAdmin, async (req, res) => {
    try {
        const stats = await Pin.aggregate([
            {
                $group: {
                    _id: '$board',
                    count: { $sum: 1 },
                    totalViews: { $sum: '$views' },
                    totalLikes: { $sum: '$likes' }
                }
            },
            {
                $lookup: {
                    from: 'boards',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'boardInfo'
                }
            }
        ]);
        
        res.json(stats);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get activity logs with pagination
router.post('/activity-logs', isAdmin, async (req, res) => {
    try {
        const { page = 1, limit = 20, type = '', actor = '', search = '' } = req.body;
        
        let query = {};
        
        // Filter by type
        if (type) {
            query.type = type;
        }
        
        // Filter by actor
        if (actor) {
            query.actor = actor;
        }
        
        // Search in target or actor
        if (search) {
            query.$or = [
                { actor: { $regex: search, $options: 'i' } },
                { target: { $regex: search, $options: 'i' } }
            ];
        }
        
        const skip = (page - 1) * limit;
        
        const logs = await ActivityLog.find(query)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);
        
        const total = await ActivityLog.countDocuments(query);
        
        res.json({
            logs,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: total,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get activity log statistics
router.post('/activity-stats', isAdmin, async (req, res) => {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const thisWeek = new Date();
        thisWeek.setDate(thisWeek.getDate() - 7);
        
        const todayCount = await ActivityLog.countDocuments({ createdAt: { $gte: today } });
        const weekCount = await ActivityLog.countDocuments({ createdAt: { $gte: thisWeek } });
        
        // Count by type
        const byType = await ActivityLog.aggregate([
            { $group: { _id: '$type', count: { $sum: 1 } } },
            { $sort: { count: -1 } }
        ]);
        
        // Top actors
        const topActors = await ActivityLog.aggregate([
            { $group: { _id: '$actor', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 5 }
        ]);
        
        res.json({
            todayCount,
            weekCount,
            byType,
            topActors
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get user profiles (onboarding data)
router.post('/user-profiles', isAdmin, async (req, res) => {
    try {
        const UserProfile = require('../models/UserProfile');
        
        const profiles = await UserProfile.find()
            .sort({ completedAt: -1 })
            .lean();
        
        await logActivity(
            'view_user_profiles',
            req.user.username,
            'admin',
            'user_profiles',
            'system',
            { count: profiles.length },
            req
        );
        
        res.json(profiles);
    } catch (error) {
        console.error('Error fetching user profiles:', error);
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;

// ============ COMMENT MANAGEMENT ============

// Get all comments with violations
router.post('/comments/violations', isAdmin, async (req, res) => {
    try {
        const pins = await Pin.find({ 'comments.isViolation': true });
        
        const violations = [];
        pins.forEach(pin => {
            pin.comments.forEach(comment => {
                if (comment.isViolation) {
                    violations.push({
                        commentId: comment._id,
                        pinId: pin._id,
                        pinTitle: pin.title,
                        user: comment.user,
                        text: comment.text,
                        isHidden: comment.isHidden,
                        violationReason: comment.violationReason,
                        reports: comment.reports,
                        createdAt: comment.createdAt
                    });
                }
            });
        });
        
        res.json(violations.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get all reported comments
router.post('/comments/reported', isAdmin, async (req, res) => {
    try {
        const pins = await Pin.find({ 'comments.reports.0': { $exists: true } });
        
        const reported = [];
        pins.forEach(pin => {
            pin.comments.forEach(comment => {
                if (comment.reports && comment.reports.length > 0) {
                    reported.push({
                        commentId: comment._id,
                        pinId: pin._id,
                        pinTitle: pin.title,
                        user: comment.user,
                        text: comment.text,
                        isHidden: comment.isHidden,
                        isViolation: comment.isViolation,
                        violationReason: comment.violationReason,
                        reports: comment.reports,
                        reportCount: comment.reports.length,
                        createdAt: comment.createdAt
                    });
                }
            });
        });
        
        res.json(reported.sort((a, b) => b.reportCount - a.reportCount));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Hide/Unhide comment
router.post('/comments/:pinId/:commentId/toggle-hide', isAdmin, async (req, res) => {
    try {
        const pin = await Pin.findById(req.params.pinId);
        if (!pin) {
            return res.status(404).json({ error: 'Pin not found' });
        }
        
        const comment = pin.comments.id(req.params.commentId);
        if (!comment) {
            return res.status(404).json({ error: 'Comment not found' });
        }
        
        comment.isHidden = !comment.isHidden;
        await pin.save();
        
        res.json({ 
            message: comment.isHidden ? 'Đã ẩn bình luận' : 'Đã hiện bình luận',
            isHidden: comment.isHidden
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Delete comment (admin)
router.delete('/comments/:pinId/:commentId', isAdmin, async (req, res) => {
    try {
        const pin = await Pin.findById(req.params.pinId);
        if (!pin) {
            return res.status(404).json({ error: 'Pin not found' });
        }
        
        const comment = pin.comments.id(req.params.commentId);
        if (!comment) {
            return res.status(404).json({ error: 'Comment not found' });
        }
        
        comment.deleteOne();
        await pin.save();
        
        res.json({ message: 'Đã xóa bình luận' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Toggle comments for a pin
router.post('/pins/:pinId/toggle-comments', isAdmin, async (req, res) => {
    try {
        const pin = await Pin.findById(req.params.pinId);
        if (!pin) {
            return res.status(404).json({ error: 'Pin not found' });
        }
        
        pin.commentsEnabled = !pin.commentsEnabled;
        await pin.save();
        
        res.json({ 
            message: pin.commentsEnabled ? 'Đã bật bình luận' : 'Đã tắt bình luận',
            commentsEnabled: pin.commentsEnabled
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Mark comment as violation
router.post('/comments/:pinId/:commentId/mark-violation', isAdmin, async (req, res) => {
    try {
        const { reason } = req.body;
        const pin = await Pin.findById(req.params.pinId);
        
        if (!pin) {
            return res.status(404).json({ error: 'Pin not found' });
        }
        
        const comment = pin.comments.id(req.params.commentId);
        if (!comment) {
            return res.status(404).json({ error: 'Comment not found' });
        }
        
        comment.isViolation = true;
        comment.violationReason = reason || 'Vi phạm quy định';
        comment.isHidden = true;
        
        await pin.save();
        
        res.json({ message: 'Đã đánh dấu vi phạm' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Clear violation mark
router.post('/comments/:pinId/:commentId/clear-violation', isAdmin, async (req, res) => {
    try {
        const pin = await Pin.findById(req.params.pinId);
        
        if (!pin) {
            return res.status(404).json({ error: 'Pin not found' });
        }
        
        const comment = pin.comments.id(req.params.commentId);
        if (!comment) {
            return res.status(404).json({ error: 'Comment not found' });
        }
        
        comment.isViolation = false;
        comment.violationReason = '';
        comment.isHidden = false;
        comment.reports = [];
        
        await pin.save();
        
        res.json({ message: 'Đã xóa đánh dấu vi phạm' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get all comments with pagination
router.post('/comments/all', isAdmin, async (req, res) => {
    try {
        const { page = 1, limit = 20, search = '', status = 'all' } = req.body;
        
        const pins = await Pin.find().populate('board', 'name');
        
        let allComments = [];
        pins.forEach(pin => {
            pin.comments.forEach(comment => {
                allComments.push({
                    commentId: comment._id,
                    pinId: pin._id,
                    pinTitle: pin.title,
                    user: comment.user,
                    text: comment.text,
                    isHidden: comment.isHidden,
                    isViolation: comment.isViolation,
                    violationReason: comment.violationReason,
                    reports: comment.reports,
                    reportCount: comment.reports?.length || 0,
                    createdAt: comment.createdAt,
                    commentsEnabled: pin.commentsEnabled
                });
            });
        });
        
        // Filter by search
        if (search) {
            const searchLower = search.toLowerCase();
            allComments = allComments.filter(c => 
                c.user.toLowerCase().includes(searchLower) ||
                c.text.toLowerCase().includes(searchLower) ||
                c.pinTitle.toLowerCase().includes(searchLower)
            );
        }
        
        // Filter by status
        if (status !== 'all') {
            if (status === 'visible') {
                allComments = allComments.filter(c => !c.isHidden);
            } else if (status === 'hidden') {
                allComments = allComments.filter(c => c.isHidden);
            } else if (status === 'violation') {
                allComments = allComments.filter(c => c.isViolation);
            }
        }
        
        // Sort by date (newest first)
        allComments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        
        // Pagination
        const total = allComments.length;
        const startIndex = (page - 1) * limit;
        const endIndex = startIndex + limit;
        const paginatedComments = allComments.slice(startIndex, endIndex);
        
        res.json({
            comments: paginatedComments,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: total,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});
