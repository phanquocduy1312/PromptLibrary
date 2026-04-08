const mongoose = require('mongoose');

const pinSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true
    },
    prompt: {
        type: String,
        required: true
    },
    refHint: {
        type: String,
        default: ''
    },
    image: {
        type: String,
        required: true
    },
    imageOriginal: {
        type: String,
        default: ''
    },
    board: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Board',
        required: true
    },
    tags: [{
        type: String,
        trim: true
    }],
    user: {
        type: String,
        default: 'Anonymous'
    },
    status: {
        type: String,
        enum: ['pending', 'approved', 'rejected'],
        default: 'pending'
    },
    rejectionReason: {
        type: String,
        default: ''
    },
    likes: {
        type: Number,
        default: 0
    },
    likedBy: [{
        type: String,
        trim: true
    }],
    views: {
        type: Number,
        default: 0
    },
    copies: {
        type: Number,
        default: 0
    },
    copiedBy: [{
        user: String,
        copiedAt: {
            type: Date,
            default: Date.now
        }
    }],
    aiModel: {
        type: String,
        enum: ['Midjourney', 'Stable Diffusion', 'DALL-E', 'Leonardo AI', 'Other'],
        default: 'Other'
    },
    commentsEnabled: {
        type: Boolean,
        default: true
    },
    comments: [{
        user: {
            type: String,
            default: 'Anonymous'
        },
        text: {
            type: String,
            required: true
        },
        isHidden: {
            type: Boolean,
            default: false
        },
        isViolation: {
            type: Boolean,
            default: false
        },
        violationReason: {
            type: String,
            default: ''
        },
        reports: [{
            reportedBy: String,
            reason: String,
            createdAt: {
                type: Date,
                default: Date.now
            }
        }],
        createdAt: {
            type: Date,
            default: Date.now
        }
    }]
}, {
    timestamps: true
});

// Index for search
pinSchema.index({ title: 'text', prompt: 'text', tags: 'text' });

// Additional indexes for performance
pinSchema.index({ status: 1, createdAt: -1 }); // Filter by status + sort
pinSchema.index({ user: 1, createdAt: -1 }); // User's pins
pinSchema.index({ board: 1 }); // Board filtering
pinSchema.index({ tags: 1 }); // Tag search
pinSchema.index({ likedBy: 1 }); // Liked pins
pinSchema.index({ savedBy: 1 }); // Saved pins
pinSchema.index({ createdAt: -1 }); // Sort by date

module.exports = mongoose.model('Pin', pinSchema);
