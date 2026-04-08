const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema({
    type: {
        type: String,
        required: true,
        enum: ['user_created', 'user_deleted', 'user_made_admin', 'pin_created', 'pin_approved', 'pin_rejected', 'pin_deleted', 'comment_hidden', 'comment_deleted', 'comment_violation', 'login', 'logout', 'view_user_profiles', 'export_data']
    },
    actor: {
        type: String,
        required: true
    },
    actorRole: {
        type: String,
        default: 'user'
    },
    target: {
        type: String,
        required: true
    },
    targetType: {
        type: String,
        enum: ['user', 'pin', 'comment', 'system']
    },
    details: {
        type: mongoose.Schema.Types.Mixed
    },
    ipAddress: String,
    userAgent: String
}, {
    timestamps: true
});

// Index for faster queries
activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ actor: 1 });
activityLogSchema.index({ type: 1 });

module.exports = mongoose.model('ActivityLog', activityLogSchema);
