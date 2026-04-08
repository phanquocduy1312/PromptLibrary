const mongoose = require('mongoose');

const userProfileSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        unique: true
    },
    username: {
        type: String,
        required: true
    },
    // Bạn là ai?
    userType: {
        type: String,
        required: true,
        enum: ['Học sinh/Sinh viên', 'Giáo viên/Giảng viên', 'Nhà nghiên cứu', 'Developer', 'Designer', 'Marketer', 'Content Creator', 'Doanh nghiệp', 'Khác']
    },
    // Bạn hứng thú gì ở AI?
    aiInterest: {
        type: String,
        required: true,
        trim: true
    },
    // Chuyên môn của bạn là gì?
    expertise: {
        type: String,
        required: true
        // Không dùng enum để linh hoạt với nhiều chuyên ngành
    },
    // Mục đích dùng web là gì?
    purpose: {
        type: String,
        required: true,
        trim: true
    },
    completedAt: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('UserProfile', userProfileSchema);
