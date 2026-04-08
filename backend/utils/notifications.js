const Notification = require('../models/Notification');

// Create notification helper
async function createNotification(data) {
    try {
        // Don't send notification to self
        if (data.recipient === data.sender) {
            return null;
        }
        
        const notification = new Notification(data);
        await notification.save();
        return notification;
    } catch (error) {
        console.error('Error creating notification:', error);
        return null;
    }
}

// Batch create notifications
async function createNotifications(notificationsArray) {
    try {
        const validNotifications = notificationsArray.filter(
            n => n.recipient !== n.sender
        );
        
        if (validNotifications.length === 0) {
            return [];
        }
        
        const notifications = await Notification.insertMany(validNotifications);
        return notifications;
    } catch (error) {
        console.error('Error creating notifications:', error);
        return [];
    }
}

module.exports = {
    createNotification,
    createNotifications
};
