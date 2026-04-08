const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const compression = require('compression');
const session = require('express-session');
const passport = require('./config/passport');
require('dotenv').config();

const app = express();

// Compression middleware - Compress all responses
app.use(compression({
    level: 6, // Compression level (0-9)
    threshold: 1024, // Only compress responses > 1KB
    filter: (req, res) => {
        if (req.headers['x-no-compression']) {
            return false;
        }
        return compression.filter(req, res);
    }
}));

// Middleware
// CORS configuration - allow all origins in development
const isDevelopment = process.env.NODE_ENV !== 'production';

if (isDevelopment) {
    // Development: Allow all origins
    app.use(cors({
        origin: true,
        credentials: true
    }));
} else {
    // Production: Whitelist specific origins
    const allowedOrigins = process.env.ALLOWED_ORIGINS 
        ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
        : [];

    console.log('🔒 CORS Production Mode');
    console.log('📋 Allowed Origins:', allowedOrigins);

    app.use(cors({
        origin: function(origin, callback) {
            console.log('🌐 Request from origin:', origin);
            
            // Allow requests with no origin (mobile apps, Postman, etc.)
            if (!origin) {
                console.log('✅ No origin - allowed');
                return callback(null, true);
            }
            
            if (allowedOrigins.indexOf(origin) === -1) {
                console.log('❌ Origin not allowed:', origin);
                const msg = 'The CORS policy for this site does not allow access from the specified Origin.';
                return callback(new Error(msg), false);
            }
            
            console.log('✅ Origin allowed:', origin);
            return callback(null, true);
        },
        credentials: true
    }));
}

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Session configuration for Passport
app.use(session({
    secret: process.env.JWT_SECRET || 'your-session-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: process.env.NODE_ENV === 'production',
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// Initialize Passport
app.use(passport.initialize());
app.use(passport.session());

// Caching middleware for static responses
app.use((req, res, next) => {
    // Cache static API responses
    if (req.method === 'GET') {
        // Cache boards for 5 minutes
        if (req.path === '/api/boards') {
            res.set('Cache-Control', 'public, max-age=300');
        }
        // Cache pins for 1 minute
        else if (req.path.startsWith('/api/pins')) {
            res.set('Cache-Control', 'public, max-age=60');
        }
        // Cache user profiles for 5 minutes
        else if (req.path.includes('/api/auth/profile')) {
            res.set('Cache-Control', 'public, max-age=300');
        }
    }
    next();
});

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/promptkeeper')
.then(() => console.log('✅ MongoDB connected'))
.catch(err => console.error('❌ MongoDB connection error:', err));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/pins', require('./routes/pins'));
app.use('/api/boards', require('./routes/boards'));
app.use('/api/upload', require('./routes/upload'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/trending', require('./routes/trending'));

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'OK', message: 'PromptKeeper API is running' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
});
