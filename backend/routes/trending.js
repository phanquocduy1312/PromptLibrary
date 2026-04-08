const express = require('express');
const router = express.Router();
const Pin = require('../models/Pin');

// Get trending pins
router.get('/', async (req, res) => {
    try {
        const { period = '7d' } = req.query;
        
        // Calculate date threshold
        const now = new Date();
        let dateThreshold;
        
        switch (period) {
            case '24h':
                dateThreshold = new Date(now - 24 * 60 * 60 * 1000);
                break;
            case '7d':
                dateThreshold = new Date(now - 7 * 24 * 60 * 60 * 1000);
                break;
            case '30d':
                dateThreshold = new Date(now - 30 * 24 * 60 * 60 * 1000);
                break;
            default:
                dateThreshold = new Date(now - 7 * 24 * 60 * 60 * 1000);
        }
        
        // Aggregate trending score
        const trendingPins = await Pin.aggregate([
            {
                $match: {
                    status: 'approved',
                    createdAt: { $gte: dateThreshold }
                }
            },
            {
                $addFields: {
                    // Calculate trending score: likes * 2 + views + comments * 3
                    trendingScore: {
                        $add: [
                            { $multiply: ['$likes', 2] },
                            '$views',
                            { $multiply: [{ $size: { $ifNull: ['$comments', []] } }, 3] }
                        ]
                    }
                }
            },
            {
                $sort: { trendingScore: -1 }
            },
            {
                $limit: 50
            },
            {
                $lookup: {
                    from: 'boards',
                    localField: 'board',
                    foreignField: '_id',
                    as: 'boardData'
                }
            },
            {
                $unwind: { path: '$boardData', preserveNullAndEmptyArrays: true }
            }
        ]);
        
        res.json(trendingPins);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get hot pins (high engagement in last 24h)
router.get('/hot', async (req, res) => {
    try {
        const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
        
        const hotPins = await Pin.aggregate([
            {
                $match: {
                    status: 'approved',
                    updatedAt: { $gte: yesterday }
                }
            },
            {
                $addFields: {
                    hotScore: {
                        $add: [
                            { $multiply: ['$likes', 3] },
                            { $multiply: ['$views', 0.5] },
                            { $multiply: [{ $size: { $ifNull: ['$comments', []] } }, 5] }
                        ]
                    }
                }
            },
            {
                $match: {
                    hotScore: { $gte: 10 }
                }
            },
            {
                $sort: { hotScore: -1 }
            },
            {
                $limit: 20
            },
            {
                $lookup: {
                    from: 'boards',
                    localField: 'board',
                    foreignField: '_id',
                    as: 'boardData'
                }
            },
            {
                $unwind: { path: '$boardData', preserveNullAndEmptyArrays: true }
            }
        ]);
        
        res.json(hotPins);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
