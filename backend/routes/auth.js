const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const rateLimit = require('express-rate-limit');
const passport = require('passport');
const User = require('../models/User');
const UserProfile = require('../models/UserProfile');
const { createNotification } = require('../utils/notifications');

// Rate limiter for auth endpoints (disabled in development)
const isDevelopment = process.env.NODE_ENV !== 'production';

const authLimiter = isDevelopment 
    ? (req, res, next) => next() // No limit in development
    : rateLimit({
        windowMs: 15 * 60 * 1000, // 15 minutes
        max: 100, // 100 requests in production
        message: { error: 'Bạn đã thử quá nhiều lần. Vui lòng đợi 15 phút và thử lại nhé! 😊' },
        standardHeaders: true,
        legacyHeaders: false,
        handler: (req, res) => {
            res.status(429).json({
                error: 'Bạn đã thử quá nhiều lần. Vui lòng đợi 15 phút và thử lại nhé! 😊',
                retryAfter: '15 phút'
            });
        }
    });

// JWT Secret (MUST be in .env for production)
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = '7d';

// Validate JWT_SECRET exists
if (!JWT_SECRET || JWT_SECRET === 'your-secret-key-change-in-production') {
    console.error('❌ CRITICAL: JWT_SECRET not set in .env file!');
    console.error('Please set a secure JWT_SECRET in your .env file');
    process.exit(1); // Exit if JWT_SECRET not properly configured
}

// Generate JWT Token
const generateToken = (user) => {
    return jwt.sign(
        { 
            id: user._id, 
            username: user.username,
            role: user.role 
        },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
    );
};

// Middleware to verify JWT
const verifyToken = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
        return res.status(401).json({ error: 'Token không hợp lệ' });
    }
    
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        return res.status(401).json({ error: 'Token hết hạn hoặc không hợp lệ' });
    }
};

// Register
router.post('/register', authLimiter, [
    body('email').isEmail().normalizeEmail().withMessage('Email không hợp lệ'),
    body('displayName').trim().isLength({ min: 2 }).withMessage('Tên hiển thị phải có ít nhất 2 ký tự'),
    body('password').isLength({ min: 6 }).withMessage('Mật khẩu phải có ít nhất 6 ký tự')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ error: errors.array()[0].msg || 'Dữ liệu không hợp lệ' });
        }

        const { email, password, displayName } = req.body;

        // Email is required
        if (!email) {
            return res.status(400).json({ error: 'Email là bắt buộc' });
        }

        // Check if email already exists
        const existingEmail = await User.findOne({ email: email.toLowerCase() });
        if (existingEmail) {
            return res.status(400).json({ error: 'Email đã được sử dụng' });
        }

        // Generate unique username from email
        let username = email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '');
        let usernameExists = await User.findOne({ username });
        let counter = 1;
        
        // If username exists, append number until unique
        while (usernameExists) {
            username = `${email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '')}${counter}`;
            usernameExists = await User.findOne({ username });
            counter++;
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create user
        const user = new User({
            username: username,
            email: email.toLowerCase(),
            password: hashedPassword,
            displayName: displayName,
            avatar: `https://api.dicebear.com/7.x/notionists/svg?seed=${username}&backgroundColor=e9e9e9`
        });

        await user.save();

        // Generate JWT token
        const token = generateToken(user);

        // Return user without password + token
        const userResponse = {
            id: user._id,
            username: user.username,
            email: user.email,
            displayName: user.displayName,
            avatar: user.avatar,
            bio: user.bio,
            role: user.role || 'user',
            followers: user.followers,
            following: user.following,
            onboardingCompleted: user.onboardingCompleted || false,
            token
        };

        res.status(201).json(userResponse);
    } catch (error) {
        console.error('Register error:', error);
        res.status(400).json({ error: error.message || 'Đăng ký thất bại' });
    }
});

// Login
router.post('/login', authLimiter, [
    body('identifier').trim().notEmpty(), // email or phone
    body('password').notEmpty()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ error: 'Dữ liệu không hợp lệ' });
        }

        const { identifier, password } = req.body;

        // Find user by email or phone
        const user = await User.findOne({
            $or: [
                { email: identifier.toLowerCase() },
                { phone: identifier }
            ]
        });
        
        if (!user) {
            return res.status(401).json({ error: 'Email/Số điện thoại hoặc mật khẩu không đúng' });
        }

        // Check password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ error: 'Email/Số điện thoại hoặc mật khẩu không đúng' });
        }

        // Generate JWT token
        const token = generateToken(user);

        // Check if profile is completed
        const userProfile = await UserProfile.findOne({ username: user.username });
        const profileCompleted = !!userProfile;

        // Return user without password + token
        const userResponse = {
            id: user._id,
            username: user.username,
            email: user.email,
            phone: user.phone,
            displayName: user.displayName,
            avatar: user.avatar,
            bio: user.bio,
            role: user.role || 'user',
            followers: user.followers,
            following: user.following,
            onboardingCompleted: user.onboardingCompleted || false,
            profileCompleted,
            token
        };

        res.json(userResponse);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get user profile
router.get('/profile/:username', async (req, res) => {
    try {
        const user = await User.findOne({ username: req.params.username });
        if (!user) {
            return res.status(404).json({ error: 'Không tìm thấy người dùng' });
        }

        const userResponse = {
            id: user._id,
            username: user.username,
            email: user.email,
            displayName: user.displayName,
            avatar: user.avatar,
            bio: user.bio,
            role: user.role || 'user',
            followers: user.followers,
            following: user.following
        };

        res.json(userResponse);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Get user profile by username (alias for /profile/:username)
router.get('/user/:username', async (req, res) => {
    try {
        const user = await User.findOne({ username: req.params.username });
        if (!user) {
            return res.status(404).json({ error: 'Không tìm thấy người dùng' });
        }

        const userResponse = {
            id: user._id,
            username: user.username,
            email: user.email,
            displayName: user.displayName,
            avatar: user.avatar,
            bio: user.bio,
            role: user.role || 'user',
            followers: user.followers,
            following: user.following
        };

        res.json(userResponse);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Update profile
router.put('/profile', verifyToken, async (req, res) => {
    try {
        // Get username from JWT token, NOT from request body
        const username = req.user.username;
        const { displayName, bio, email, avatar, interests, onboardingCompleted, userType, aiInterest, expertise, purpose } = req.body;

        const user = await User.findOne({ username });
        if (!user) {
            return res.status(404).json({ error: 'Không tìm thấy người dùng' });
        }

        if (displayName) user.displayName = displayName;
        if (bio !== undefined) user.bio = bio; // Allow empty string
        if (email) user.email = email;
        if (avatar) user.avatar = avatar;
        if (onboardingCompleted !== undefined) user.onboardingCompleted = onboardingCompleted;

        await user.save();

        // If onboarding data is provided, save to UserProfile
        if (userType || aiInterest || expertise || purpose) {
            let userProfile = await UserProfile.findOne({ username: user.username });
            
            if (userProfile) {
                // Update existing profile
                if (userType) userProfile.userType = userType;
                if (aiInterest) userProfile.aiInterest = aiInterest;
                if (expertise) userProfile.expertise = expertise;
                if (purpose) userProfile.purpose = purpose;
                userProfile.completedAt = new Date();
            } else {
                // Create new profile
                userProfile = new UserProfile({
                    userId: user._id,
                    username: user.username,
                    userType: userType || 'Khác',
                    aiInterest: aiInterest || '',
                    expertise: expertise || 'Khác',
                    purpose: purpose || ''
                });
            }
            
            await userProfile.save();
        }

        const userResponse = {
            id: user._id,
            username: user.username,
            email: user.email,
            displayName: user.displayName,
            avatar: user.avatar,
            bio: user.bio,
            followers: user.followers,
            following: user.following,
            onboardingCompleted: user.onboardingCompleted
        };

        res.json(userResponse);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Change password
router.put('/change-password', verifyToken, async (req, res) => {
    try {
        // Get username from JWT token, NOT from request body
        const username = req.user.username;
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({ error: 'Vui lòng nhập đầy đủ thông tin' });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 6 ký tự' });
        }

        const user = await User.findOne({ username });
        if (!user) {
            return res.status(404).json({ error: 'Không tìm thấy người dùng' });
        }

        // Check current password
        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
            return res.status(401).json({ error: 'Mật khẩu hiện tại không đúng' });
        }

        // Hash new password
        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(newPassword, salt);

        await user.save();

        res.json({ message: 'Đã đổi mật khẩu thành công' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Follow user
router.post('/follow/:username', verifyToken, async (req, res) => {
    try {
        // Get current username from JWT token
        const currentUsername = req.user.username;
        const targetUsername = req.params.username;

        if (currentUsername === targetUsername) {
            return res.status(400).json({ error: 'Không thể follow chính mình' });
        }

        const currentUser = await User.findOne({ username: currentUsername });
        const targetUser = await User.findOne({ username: targetUsername });

        if (!currentUser || !targetUser) {
            return res.status(404).json({ error: 'Không tìm thấy người dùng' });
        }

        // Check if already following
        if (currentUser.following.includes(targetUsername)) {
            return res.status(400).json({ error: 'Đã follow người dùng này' });
        }

        // Add to following/followers
        currentUser.following.push(targetUsername);
        targetUser.followers.push(currentUsername);

        await currentUser.save();
        await targetUser.save();

        // Create notification
        await createNotification({
            recipient: targetUsername,
            sender: currentUsername,
            type: 'follow',
            targetType: 'user',
            targetId: targetUser._id.toString(),
            message: `${currentUsername} đã theo dõi bạn`
        });

        res.json({ 
            message: 'Đã follow thành công',
            followers: targetUser.followers.length,
            following: currentUser.following.length
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Unfollow user
router.post('/unfollow/:username', verifyToken, async (req, res) => {
    try {
        // Get current username from JWT token
        const currentUsername = req.user.username;
        const targetUsername = req.params.username;

        const currentUser = await User.findOne({ username: currentUsername });
        const targetUser = await User.findOne({ username: targetUsername });

        if (!currentUser || !targetUser) {
            return res.status(404).json({ error: 'Không tìm thấy người dùng' });
        }

        // Remove from following/followers
        currentUser.following = currentUser.following.filter(u => u !== targetUsername);
        targetUser.followers = targetUser.followers.filter(u => u !== currentUsername);

        await currentUser.save();
        await targetUser.save();

        res.json({ 
            message: 'Đã unfollow thành công',
            followers: targetUser.followers.length,
            following: currentUser.following.length
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Check if following
router.get('/following/:username', async (req, res) => {
    try {
        const { currentUsername } = req.query;
        const targetUsername = req.params.username;

        const currentUser = await User.findOne({ username: currentUsername });
        if (!currentUser) {
            return res.status(404).json({ error: 'Không tìm thấy người dùng' });
        }

        const isFollowing = currentUser.following.includes(targetUsername);
        res.json({ isFollowing });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Save pin
router.post('/save-pin/:pinId', verifyToken, async (req, res) => {
    try {
        // Get username from JWT token
        const username = req.user.username;
        const pinId = req.params.pinId;

        const user = await User.findOne({ username });
        if (!user) {
            return res.status(404).json({ error: 'Không tìm thấy người dùng' });
        }

        // Check if already saved
        if (user.savedPins.includes(pinId)) {
            return res.status(400).json({ error: 'Đã lưu prompt này rồi' });
        }

        user.savedPins.push(pinId);
        await user.save();

        res.json({ message: 'Đã lưu prompt', savedCount: user.savedPins.length });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Unsave pin
router.post('/unsave-pin/:pinId', verifyToken, async (req, res) => {
    try {
        // Get username from JWT token
        const username = req.user.username;
        const pinId = req.params.pinId;

        const user = await User.findOne({ username });
        if (!user) {
            return res.status(404).json({ error: 'Không tìm thấy người dùng' });
        }

        user.savedPins = user.savedPins.filter(id => id.toString() !== pinId);
        await user.save();

        res.json({ message: 'Đã bỏ lưu prompt', savedCount: user.savedPins.length });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get saved pins
router.get('/saved-pins/:username', async (req, res) => {
    try {
        const user = await User.findOne({ username: req.params.username }).populate('savedPins');
        if (!user) {
            return res.status(404).json({ error: 'Không tìm thấy người dùng' });
        }

        res.json(user.savedPins);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Check if pin is saved
router.get('/saved-pin/:pinId', async (req, res) => {
    try {
        const { username } = req.query;
        
        if (!username) {
            return res.json({ isSaved: false });
        }

        const user = await User.findOne({ username });
        if (!user) {
            return res.json({ isSaved: false });
        }

        const isSaved = user.savedPins.some(id => id.toString() === req.params.pinId);
        res.json({ isSaved });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Complete profile (onboarding)
router.post('/complete-profile', verifyToken, async (req, res) => {
    try {
        const username = req.user.username;
        const { userType, aiInterest, expertise, purpose } = req.body;

        // Validate required fields
        if (!userType || !aiInterest || !expertise || !purpose) {
            return res.status(400).json({ error: 'Vui lòng điền đầy đủ thông tin' });
        }

        const user = await User.findOne({ username });
        if (!user) {
            return res.status(404).json({ error: 'Không tìm thấy người dùng' });
        }

        // Check if profile already exists
        let userProfile = await UserProfile.findOne({ username: user.username });
        
        if (userProfile) {
            // Update existing profile
            userProfile.userType = userType;
            userProfile.aiInterest = aiInterest;
            userProfile.expertise = expertise;
            userProfile.purpose = purpose;
            userProfile.completedAt = new Date();
        } else {
            // Create new profile
            userProfile = new UserProfile({
                userId: user._id,
                username: user.username,
                userType,
                aiInterest,
                expertise,
                purpose
            });
        }

        await userProfile.save();

        res.json({ 
            message: 'Hoàn thiện hồ sơ thành công',
            profile: userProfile
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Check profile status
router.get('/profile-status/:username', async (req, res) => {
    try {
        const user = await User.findOne({ username: req.params.username });
        if (!user) {
            return res.status(404).json({ error: 'Không tìm thấy người dùng' });
        }

        const userProfile = await UserProfile.findOne({ username: user.username });
        const profileCompleted = !!userProfile;

        res.json({ profileCompleted });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Google OAuth Routes
router.get('/google',
    passport.authenticate('google', { scope: ['profile', 'email'] })
);

router.get('/google/callback',
    passport.authenticate('google', { 
        failureRedirect: `${process.env.FRONTEND_URL}/login?error=google_auth_failed`,
        session: true
    }),
    (req, res) => {
        try {
            // Generate JWT token for the user
            const token = generateToken(req.user);
            
            // Redirect to frontend with token and user info
            const redirectUrl = req.user.onboardingCompleted 
                ? `${process.env.FRONTEND_URL}/auth/callback?token=${token}&onboarding=false`
                : `${process.env.FRONTEND_URL}/auth/callback?token=${token}&onboarding=true`;
            
            res.redirect(redirectUrl);
        } catch (error) {
            console.error('Google callback error:', error);
            res.redirect(`${process.env.FRONTEND_URL}/login?error=callback_failed`);
        }
    }
);

// Google OAuth success endpoint (called by frontend after redirect)
router.get('/google/success', verifyToken, async (req, res) => {
    try {
        const user = await User.findOne({ username: req.user.username });
        if (!user) {
            return res.status(404).json({ error: 'Không tìm thấy người dùng' });
        }

        const userProfile = await UserProfile.findOne({ username: user.username });
        const profileCompleted = !!userProfile;

        const userResponse = {
            id: user._id,
            username: user.username,
            email: user.email,
            displayName: user.displayName,
            avatar: user.avatar,
            bio: user.bio,
            role: user.role || 'user',
            followers: user.followers,
            following: user.following,
            onboardingCompleted: user.onboardingCompleted || false,
            profileCompleted,
            token: req.headers.authorization?.split(' ')[1]
        };

        res.json(userResponse);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
module.exports.verifyToken = verifyToken;
