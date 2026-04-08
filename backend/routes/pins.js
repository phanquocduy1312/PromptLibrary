const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const Pin = require('../models/Pin');
const Board = require('../models/Board');
const User = require('../models/User');
const { createNotification } = require('../utils/notifications');
const { convertToWebP, getImageInfo, calculateSavings } = require('../utils/webp-converter');

// Get top 10 most liked pins
router.get('/top/liked', async (req, res) => {
    try {
        const pins = await Pin.find({ status: 'approved' })
            .populate('board', 'name icon')
            .sort({ likes: -1 })
            .limit(10);
        
        res.json(pins);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get top 10 most viewed pins
router.get('/top/viewed', async (req, res) => {
    try {
        const pins = await Pin.find({ status: 'approved' })
            .populate('board', 'name icon')
            .sort({ views: -1 })
            .limit(10);
        
        res.json(pins);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get trending pins (this week)
router.get('/trending', async (req, res) => {
    try {
        const oneWeekAgo = new Date();
        oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
        
        const pins = await Pin.find({ 
            status: 'approved',
            createdAt: { $gte: oneWeekAgo }
        })
        .populate('board', 'name icon')
        .sort({ likes: -1, views: -1 })
        .limit(10);
        
        res.json(pins);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get all pins
router.get('/', async (req, res) => {
    try {
        const { search, board } = req.query;
        let query = { status: 'approved' }; // Only show approved pins

        if (search) {
            query.$text = { $search: search };
        }
        if (board) {
            query.board = board;
        }

        const pins = await Pin.find(query)
            .populate('board', 'name icon')
            .sort({ createdAt: -1 })
            .limit(parseInt(req.query.limit) || 1000);

        res.json(pins);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get single pin
router.get('/:id', async (req, res) => {
    try {
        const pin = await Pin.findById(req.params.id)
            .populate('board', 'name icon description');
        if (!pin) {
            return res.status(404).json({ error: 'Pin not found' });
        }
        
        // Increment views
        pin.views += 1;
        await pin.save();

        res.json(pin);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Create new pin with validation
router.post('/', [
    body('title').trim().isLength({ min: 1, max: 200 }).escape().withMessage('Title must be 1-200 characters'),
    body('prompt').trim().isLength({ min: 1, max: 5000 }).withMessage('Prompt must be 1-5000 characters'),
    body('user').trim().escape(),
    body('board').notEmpty().withMessage('Board is required')
], async (req, res) => {
    try {
        // Validate input
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ error: 'Dữ liệu không hợp lệ', details: errors.array() });
        }

        const { title, prompt, refHint, image, board, tags, category, user } = req.body;

        // Validate board exists
        const boardExists = await Board.findById(board);
        if (!boardExists) {
            return res.status(404).json({ error: 'Board không tồn tại' });
        }

        // Check for duplicate pin (same title + prompt by same user)
        const duplicate = await Pin.findOne({ 
            title: title.trim(), 
            prompt: prompt.trim(), 
            user: user 
        });
        if (duplicate) {
            return res.status(400).json({ error: 'Prompt này đã tồn tại' });
        }

        // Process image: Convert to WebP for optimization
        let processedImage = image;
        let imageWebP = null;
        
        if (image && image.startsWith('data:image/')) {
            try {
                // Extract base64 data
                const base64Data = image.split(',')[1];
                const imageBuffer = Buffer.from(base64Data, 'base64');
                
                // Get original image info
                const originalInfo = await getImageInfo(imageBuffer);
                console.log('📸 Original image:', originalInfo);
                
                // Convert to WebP
                const webpBuffer = await convertToWebP(imageBuffer, {
                    quality: 85,
                    maxWidth: 1920,
                    maxHeight: 1920
                });
                
                // Convert WebP buffer back to base64
                imageWebP = `data:image/webp;base64,${webpBuffer.toString('base64')}`;
                
                // Calculate savings
                const savings = calculateSavings(imageBuffer.length, webpBuffer.length);
                console.log('💾 WebP conversion savings:', savings);
                
                // Use WebP as primary image
                processedImage = imageWebP;
            } catch (error) {
                console.error('⚠️ WebP conversion failed, using original:', error.message);
                // If conversion fails, use original image
            }
        }

        const pin = new Pin({
            title: title.trim(),
            prompt: prompt.trim(),
            refHint: refHint ? refHint.trim() : '',
            image: processedImage, // Use WebP optimized image
            imageOriginal: image, // Keep original as fallback
            board,
            tags: tags || [],
            user: user || 'Anonymous',
            status: 'pending' // Set to pending by default
        });

        await pin.save();

        // Update board pin count
        boardExists.pinCount = (boardExists.pinCount || 0) + 1;
        await boardExists.save();

        res.status(201).json(pin);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Update pin
router.put('/:id', async (req, res) => {
    try {
        const { username } = req.body;
        const pin = await Pin.findById(req.params.id);
        
        if (!pin) {
            return res.status(404).json({ error: 'Pin not found' });
        }

        // Check ownership (case-insensitive)
        if (pin.user.toLowerCase() !== username.toLowerCase()) {
            return res.status(403).json({ error: 'Bạn không có quyền chỉnh sửa prompt này' });
        }

        // Track if content changed
        const contentChanged = 
            pin.title !== req.body.title ||
            pin.prompt !== req.body.prompt ||
            (req.body.board && pin.board.toString() !== req.body.board);

        // Update fields
        const allowedFields = ['title', 'prompt', 'refHint', 'tags', 'board'];
        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) {
                pin[field] = req.body[field];
            }
        });

        // If board changed, validate
        if (req.body.board && req.body.board !== pin.board.toString()) {
            const newBoard = await Board.findById(req.body.board);
            if (!newBoard) {
                return res.status(404).json({ error: 'Board không tồn tại' });
            }
        }

        // Only reset status if content changed
        if (contentChanged) {
            pin.status = 'pending';
            pin.rejectionReason = undefined;
        }

        await pin.save();
        res.json(pin);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Delete pin
router.delete('/:id', async (req, res) => {
    try {
        const { username } = req.query;
        const pin = await Pin.findById(req.params.id);
        
        if (!pin) {
            return res.status(404).json({ error: 'Pin not found' });
        }

        // Check ownership (case-insensitive)
        if (pin.user.toLowerCase() !== username.toLowerCase()) {
            return res.status(403).json({ error: 'Bạn không có quyền xóa prompt này' });
        }

        // Update board pin count (check board exists)
        const board = await Board.findById(pin.board);
        if (board && board.pinCount > 0) {
            board.pinCount = Math.max(0, board.pinCount - 1);
            await board.save();
        }

        await pin.deleteOne();
        res.json({ message: 'Pin deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Like pin
router.post('/:id/like', async (req, res) => {
    try {
        const { username } = req.body;
        
        if (!username) {
            return res.status(400).json({ error: 'Username is required' });
        }

        const pin = await Pin.findById(req.params.id);
        if (!pin) {
            return res.status(404).json({ error: 'Pin not found' });
        }

        // Check if user already liked
        const wasLiked = pin.likedBy.includes(username);
        
        if (wasLiked) {
            // Unlike
            pin.likedBy = pin.likedBy.filter(u => u !== username);
            pin.likes = Math.max(0, pin.likes - 1);
        } else {
            // Like
            pin.likedBy.push(username);
            pin.likes += 1;
            
            // Create notification
            await createNotification({
                recipient: pin.user,
                sender: username,
                type: 'like',
                targetType: 'pin',
                targetId: pin._id.toString(),
                message: `${username} đã thích prompt "${pin.title}" của bạn`
            });
        }

        await pin.save();

        res.json({ 
            likes: pin.likes,
            isLiked: pin.likedBy.includes(username)
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Copy prompt tracking
router.post('/:id/copy', async (req, res) => {
    try {
        const { username } = req.body;
        
        const pin = await Pin.findById(req.params.id);
        if (!pin) {
            return res.status(404).json({ error: 'Pin not found' });
        }

        // Increment copy count
        pin.copies = (pin.copies || 0) + 1;
        
        // Track who copied (optional, for analytics)
        if (!pin.copiedBy) {
            pin.copiedBy = [];
        }
        pin.copiedBy.push({
            user: username || 'anonymous',
            copiedAt: new Date()
        });

        await pin.save();

        res.json({ 
            copies: pin.copies,
            message: 'Copy tracked successfully'
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Add comment with validation
router.post('/:id/comments', [
    body('text').trim().isLength({ min: 1, max: 500 }).withMessage('Comment must be 1-500 characters'),
    body('user').trim().escape()
], async (req, res) => {
    try {
        // Validate input
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ error: 'Bình luận không hợp lệ' });
        }

        const { text, user } = req.body;
        
        // Double-check text is not empty after trim
        if (!text.trim()) {
            return res.status(400).json({ error: 'Bình luận không được để trống' });
        }

        const pin = await Pin.findById(req.params.id);
        if (!pin) {
            return res.status(404).json({ error: 'Pin not found' });
        }

        // Check if comments are enabled
        if (!pin.commentsEnabled) {
            return res.status(403).json({ error: 'Bình luận đã bị tắt cho prompt này' });
        }

        // Auto-detect violations
        const { isViolation, reason } = detectViolation(text.trim());

        pin.comments.push({
            user: user || 'Anonymous',
            text: text.trim(),
            isHidden: isViolation, // Auto-hide if violation detected
            isViolation: isViolation,
            violationReason: reason,
            createdAt: new Date()
        });

        await pin.save();
        
        // Create notification
        const newComment = pin.comments[pin.comments.length - 1];
        await createNotification({
            recipient: pin.user,
            sender: user || 'Anonymous',
            type: 'comment',
            targetType: 'pin',
            targetId: pin._id.toString(),
            message: `${user || 'Anonymous'} đã bình luận về prompt "${pin.title}" của bạn`,
            metadata: { commentId: newComment._id.toString() }
        });
        
        res.status(201).json({
            message: 'Đã thêm bình luận',
            comment: newComment,
            totalComments: pin.comments.length
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Auto-detect violation function
function detectViolation(text) {
    const lowerText = text.toLowerCase();
    
    // Spam detection - repeated characters
    if (/(.)\1{4,}/.test(text)) {
        return { isViolation: true, reason: 'Spam - Ký tự lặp lại' };
    }
    
    // Spam detection - too many links
    const linkCount = (text.match(/https?:\/\//g) || []).length;
    if (linkCount > 2) {
        return { isViolation: true, reason: 'Spam - Quá nhiều link' };
    }
    
    // Inappropriate words (Vietnamese)
    const inappropriateWords = [
        'đụ', 'địt', 'lồn', 'cặc', 'buồi', 'chó', 'súc vật', 'ngu', 'đần', 'khốn',
        'fuck', 'shit', 'bitch', 'ass', 'damn', 'cunt', 'dick'
    ];
    
    for (const word of inappropriateWords) {
        if (lowerText.includes(word)) {
            return { isViolation: true, reason: 'Ngôn từ không phù hợp' };
        }
    }
    
    // All caps spam
    if (text.length > 20 && text === text.toUpperCase()) {
        return { isViolation: true, reason: 'Spam - Viết hoa toàn bộ' };
    }
    
    return { isViolation: false, reason: '' };
}

// Get comments with batch user query (fix N+1)
router.get('/:id/comments', async (req, res) => {
    try {
        const pin = await Pin.findById(req.params.id);
        if (!pin) {
            return res.status(404).json({ error: 'Pin not found' });
        }

        // Filter out hidden comments for regular users
        const { showHidden } = req.query;
        let comments = pin.comments;
        
        if (showHidden !== 'true') {
            comments = comments.filter(c => !c.isHidden);
        }

        // Batch query all users at once (fix N+1 query)
        const usernames = [...new Set(comments.map(c => c.user))];
        const users = await User.find({ username: { $in: usernames } });
        
        // Create user map for O(1) lookup
        const userMap = {};
        users.forEach(u => {
            userMap[u.username] = {
                avatar: u.avatar || `https://api.dicebear.com/7.x/notionists/svg?seed=${u.username}&backgroundColor=e9e9e9`,
                displayName: u.displayName || u.username
            };
        });

        // Enrich comments with user data
        const enrichedComments = comments.map(comment => ({
            _id: comment._id,
            text: comment.text,
            user: comment.user,
            isHidden: comment.isHidden,
            isViolation: comment.isViolation,
            violationReason: comment.violationReason,
            reports: comment.reports,
            createdAt: comment.createdAt,
            userData: userMap[comment.user] || {
                avatar: `https://api.dicebear.com/7.x/notionists/svg?seed=${comment.user}&backgroundColor=e9e9e9`,
                displayName: comment.user
            }
        }));

        res.json({
            commentsEnabled: pin.commentsEnabled,
            comments: enrichedComments
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Check if user liked pin
router.get('/:id/liked', async (req, res) => {
    try {
        const { username } = req.query;
        
        if (!username) {
            return res.json({ isLiked: false });
        }

        const pin = await Pin.findById(req.params.id);
        if (!pin) {
            return res.status(404).json({ error: 'Pin not found' });
        }

        res.json({ isLiked: pin.likedBy.includes(username) });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get pins liked by user
router.get('/liked/user/:username', async (req, res) => {
    try {
        const pins = await Pin.find({ likedBy: req.params.username })
            .populate('board', 'name icon')
            .sort({ createdAt: -1 });

        res.json(pins);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get all pins by user (including pending/rejected) - for profile page
router.get('/user/:username/all', async (req, res) => {
    try {
        const pins = await Pin.find({ user: req.params.username })
            .populate('board', 'name icon')
            .sort({ createdAt: -1 });

        res.json(pins);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Delete comment
router.delete('/:id/comments/:commentId', async (req, res) => {
    try {
        const { username } = req.query;
        const pin = await Pin.findById(req.params.id);
        
        if (!pin) {
            return res.status(404).json({ error: 'Pin not found' });
        }

        const comment = pin.comments.id(req.params.commentId);
        if (!comment) {
            return res.status(404).json({ error: 'Comment not found' });
        }

        // Check ownership (case-insensitive)
        if (comment.user.toLowerCase() !== username.toLowerCase()) {
            return res.status(403).json({ error: 'Bạn không có quyền xóa comment này' });
        }

        comment.deleteOne();
        await pin.save();

        res.json({ message: 'Comment deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;

// Report comment
router.post('/:id/comments/:commentId/report', async (req, res) => {
    try {
        const { username, reason } = req.body;
        
        if (!username || !reason) {
            return res.status(400).json({ error: 'Username and reason are required' });
        }
        
        const pin = await Pin.findById(req.params.id);
        if (!pin) {
            return res.status(404).json({ error: 'Pin not found' });
        }
        
        const comment = pin.comments.id(req.params.commentId);
        if (!comment) {
            return res.status(404).json({ error: 'Comment not found' });
        }
        
        // Check if user already reported
        const alreadyReported = comment.reports.some(r => r.reportedBy === username);
        if (alreadyReported) {
            return res.status(400).json({ error: 'Bạn đã báo cáo bình luận này rồi' });
        }
        
        comment.reports.push({
            reportedBy: username,
            reason: reason,
            createdAt: new Date()
        });
        
        // Auto-hide if too many reports
        if (comment.reports.length >= 3) {
            comment.isHidden = true;
            comment.isViolation = true;
            comment.violationReason = 'Nhiều báo cáo từ người dùng';
        }
        
        await pin.save();
        
        res.json({ message: 'Đã báo cáo bình luận' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});
