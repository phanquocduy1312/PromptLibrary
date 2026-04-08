const sharp = require('sharp');
const path = require('path');
const fs = require('fs').promises;

/**
 * Convert image to WebP format
 * @param {Buffer} imageBuffer - Image buffer
 * @param {Object} options - Conversion options
 * @returns {Promise<Buffer>} WebP buffer
 */
async function convertToWebP(imageBuffer, options = {}) {
    const {
        quality = 85,
        maxWidth = 1920,
        maxHeight = 1920,
        lossless = false
    } = options;

    try {
        const image = sharp(imageBuffer);
        const metadata = await image.metadata();

        // Resize if needed
        let resized = image;
        if (metadata.width > maxWidth || metadata.height > maxHeight) {
            resized = image.resize(maxWidth, maxHeight, {
                fit: 'inside',
                withoutEnlargement: true
            });
        }

        // Convert to WebP
        const webpBuffer = await resized
            .webp({
                quality: quality,
                lossless: lossless,
                effort: 6 // 0-6, higher = better compression but slower
            })
            .toBuffer();

        return webpBuffer;
    } catch (error) {
        console.error('Error converting to WebP:', error);
        throw error;
    }
}

/**
 * Convert image and create multiple sizes
 * @param {Buffer} imageBuffer - Original image buffer
 * @returns {Promise<Object>} Object with different sizes
 */
async function createResponsiveWebP(imageBuffer) {
    try {
        const sizes = {
            thumbnail: { width: 400, quality: 80 },
            medium: { width: 800, quality: 85 },
            large: { width: 1920, quality: 85 }
        };

        const results = {};

        for (const [name, config] of Object.entries(sizes)) {
            const resized = await sharp(imageBuffer)
                .resize(config.width, null, {
                    fit: 'inside',
                    withoutEnlargement: true
                })
                .webp({ quality: config.quality })
                .toBuffer();

            results[name] = resized;
        }

        return results;
    } catch (error) {
        console.error('Error creating responsive WebP:', error);
        throw error;
    }
}

/**
 * Get image info
 * @param {Buffer} imageBuffer - Image buffer
 * @returns {Promise<Object>} Image metadata
 */
async function getImageInfo(imageBuffer) {
    try {
        const metadata = await sharp(imageBuffer).metadata();
        return {
            format: metadata.format,
            width: metadata.width,
            height: metadata.height,
            size: imageBuffer.length,
            hasAlpha: metadata.hasAlpha
        };
    } catch (error) {
        console.error('Error getting image info:', error);
        throw error;
    }
}

/**
 * Calculate compression savings
 * @param {number} originalSize - Original file size
 * @param {number} webpSize - WebP file size
 * @returns {Object} Savings info
 */
function calculateSavings(originalSize, webpSize) {
    const saved = originalSize - webpSize;
    const percentage = ((saved / originalSize) * 100).toFixed(2);
    
    return {
        originalSize: formatBytes(originalSize),
        webpSize: formatBytes(webpSize),
        saved: formatBytes(saved),
        percentage: `${percentage}%`
    };
}

/**
 * Format bytes to human readable
 * @param {number} bytes - Bytes
 * @returns {string} Formatted string
 */
function formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

module.exports = {
    convertToWebP,
    createResponsiveWebP,
    getImageInfo,
    calculateSavings,
    formatBytes
};
