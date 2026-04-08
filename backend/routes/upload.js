const express = require('express');
const router = express.Router();
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const { convertToWebP, getImageInfo, calculateSavings } = require('../utils/webp-converter');

// Configure Cloudinary
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

// Configure Multer for memory storage
const storage = multer.memoryStorage();
const upload = multer({
    storage: storage,
    limits: {
        fileSize: 10 * 1024 * 1024 // 10MB limit (increased for WebP conversion)
    },
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are allowed'));
        }
    }
});

// Upload image with WebP conversion
router.post('/', upload.single('image'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No image file provided' });
        }

        // Get original image info
        const originalInfo = await getImageInfo(req.file.buffer);
        console.log('📸 Original image:', originalInfo);

        // Convert to WebP
        const webpBuffer = await convertToWebP(req.file.buffer, {
            quality: 85,
            maxWidth: 1920,
            maxHeight: 1920
        });

        // Calculate savings
        const savings = calculateSavings(req.file.buffer.length, webpBuffer.length);
        console.log('💾 Compression savings:', savings);

        // Upload WebP to Cloudinary
        const result = await new Promise((resolve, reject) => {
            const uploadStream = cloudinary.uploader.upload_stream(
                {
                    folder: 'promptkeeper',
                    resource_type: 'image',
                    format: 'webp',
                    quality: 'auto:good',
                    fetch_format: 'auto'
                },
                (error, result) => {
                    if (error) reject(error);
                    else resolve(result);
                }
            );
            uploadStream.end(webpBuffer);
        });

        res.json({
            url: result.secure_url,
            publicId: result.public_id,
            format: 'webp',
            originalFormat: originalInfo.format,
            savings: savings,
            width: result.width,
            height: result.height
        });
    } catch (error) {
        console.error('❌ Upload error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Delete image
router.delete('/:publicId', async (req, res) => {
    try {
        const result = await cloudinary.uploader.destroy(req.params.publicId);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
