const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        minlength: 3
    },
    email: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        lowercase: true
    },
    phone: {
        type: String,
        unique: true,
        sparse: true, // Allows null values to be non-unique
        trim: true
    },
    password: {
        type: String,
        required: true,
        minlength: 6
    },
    googleId: {
        type: String,
        unique: true,
        sparse: true // Allows null values to be non-unique
    },
    displayName: {
        type: String,
        default: ''
    },
    bio: {
        type: String,
        default: ''
    },
    avatar: {
        type: String,
        default: ''
    },
    role: {
        type: String,
        enum: ['user', 'admin'],
        default: 'user'
    },
    followers: [{
        type: String,
        trim: true
    }],
    following: [{
        type: String,
        trim: true
    }],
    savedPins: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Pin'
    }],
    onboardingCompleted: {
        type: Boolean,
        default: false
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('User', userSchema);
