const { Notification, NotificationRead, User, ScholarProfile } = require('../models');
const { Op } = require('sequelize');
const emailService = require('../services/emailService');

const VALID_TYPES = ['SUBMISSION', 'REFEREE', 'REVIEW', 'AWARD', 'SPONSOR', 'INFO'];

const formatUserName = (user) => {
  if (user?.profile) {
    return `${user.profile.title || ''} ${user.profile.first_name || ''} ${user.profile.surname || ''}`.trim() || user.email;
  }
  return user?.email || 'Scholar';
};

const dispatchNotificationEmailToUser = async (userId, { title, message, link }) => {
  try {
    const user = await User.findByPk(userId, {
      attributes: ['id', 'email'],
      include: [{ model: ScholarProfile, as: 'profile', attributes: ['title', 'first_name', 'surname'], required: false }]
    });
    if (!user?.email) return;
    await emailService.sendNotificationEmail({
      to: user.email,
      name: formatUserName(user),
      title,
      message,
      link
    });
  } catch (err) {
    console.error('Failed emailing user notification:', err.message);
  }
};

exports.createUserNotification = async ({ userId, title, message, type = 'INFO', link = '/dashboard', sendEmail = false }) => {
  try {
    if (!userId || !title || !message) return null;
    const created = await Notification.create({
      user_id: userId,
      title,
      message,
      type: VALID_TYPES.includes(type) ? type : 'INFO',
      link,
      is_read: false,
      read_by: []
    });
    if (sendEmail) {
      dispatchNotificationEmailToUser(userId, { title, message, link });
    }
    return created;
  } catch (err) {
    console.error('Failed creating user notification:', err.message);
    return null;
  }
};

exports.getNotifications = async (req, res) => {
  try {
    const userId = req.user.id;

    const notifications = await Notification.findAll({
      where: {
        [Op.or]: [{ user_id: userId }, { user_id: null }]
      },
      order: [['createdAt', 'DESC']],
      limit: 25
    });

    const broadcastIds = notifications
      .filter((n) => n.user_id === null)
      .map((n) => n.id);

    let readBroadcastIds = new Set();
    if (broadcastIds.length > 0) {
      const readRows = await NotificationRead.findAll({
        where: {
          user_id: userId,
          notification_id: { [Op.in]: broadcastIds }
        },
        attributes: ['notification_id']
      });
      readBroadcastIds = new Set(readRows.map((r) => r.notification_id));
    }

    const formatted = notifications.map((n) => {
      const item = n.toJSON ? n.toJSON() : { ...n };
      let legacyRead = false;
      if (Array.isArray(item.read_by)) {
        legacyRead = item.read_by.includes(userId);
      } else if (typeof item.read_by === 'string') {
        try {
          const parsed = JSON.parse(item.read_by);
          legacyRead = Array.isArray(parsed) && parsed.includes(userId);
        } catch (_) {
          legacyRead = false;
        }
      }

      const isReadForUser = item.user_id !== null
        ? Boolean(item.is_read)
        : (readBroadcastIds.has(item.id) || legacyRead);

      const { read_by: _omitted, ...safeItem } = item;
      return {
        ...safeItem,
        is_read: isReadForUser
      };
    });

    const unreadCount = formatted.filter((n) => !n.is_read).length;

    return res.json({
      success: true,
      unreadCount,
      notifications: formatted
    });
  } catch (error) {
    console.error('Notifications fetch error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.markAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const notification = await Notification.findByPk(id);

    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    if (notification.user_id !== null) {
      if (notification.user_id !== userId) {
        return res.status(403).json({ success: false, message: 'Unauthorized to access this notification' });
      }
      if (!notification.is_read) {
        notification.is_read = true;
        await notification.save();
      }
    } else {
      await NotificationRead.findOrCreate({
        where: { notification_id: notification.id, user_id: userId },
        defaults: { read_at: new Date() }
      });
    }

    const { read_by: _omitted, ...safeNotification } = notification.toJSON
      ? notification.toJSON()
      : notification;

    return res.json({
      success: true,
      message: 'Notification marked as read',
      notification: {
        ...safeNotification,
        is_read: true
      }
    });
  } catch (error) {
    console.error('Error in markAsRead:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.markAllAsRead = async (req, res) => {
  try {
    const userId = req.user.id;

    await Notification.update(
      { is_read: true },
      { where: { user_id: userId, is_read: false } }
    );

    const broadcasts = await Notification.findAll({
      where: { user_id: null },
      attributes: ['id']
    });

    if (broadcasts.length > 0) {
      await NotificationRead.bulkCreate(
        broadcasts.map((b) => ({
          notification_id: b.id,
          user_id: userId,
          read_at: new Date()
        })),
        { ignoreDuplicates: true }
      );
    }

    return res.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    console.error('Error in markAllAsRead:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Admin Controller Endpoints
exports.createNotification = async (req, res) => {
  try {
    const { title, message, type, link, target_user_id } = req.body;
    if (!title || !title.trim() || !message || !message.trim()) {
      return res.status(400).json({ success: false, message: 'Title and message are required.' });
    }

    let resolvedUserId = null;
    if (target_user_id !== null && target_user_id !== undefined && String(target_user_id).trim() !== '') {
      const parsedId = Number(target_user_id);
      if (!Number.isInteger(parsedId) || parsedId <= 0) {
        return res.status(400).json({ success: false, message: 'Invalid target user ID.' });
      }
      const targetUser = await User.findByPk(parsedId, { attributes: ['id'] });
      if (!targetUser) {
        return res.status(404).json({ success: false, message: 'Target user not found.' });
      }
      resolvedUserId = parsedId;
    }

    const resolvedTitle = title.trim();
    const resolvedMessage = message.trim();
    const resolvedLink = link && link.trim() ? link.trim() : '/dashboard';

    const newNotification = await Notification.create({
      user_id: resolvedUserId,
      title: resolvedTitle,
      message: resolvedMessage,
      type: VALID_TYPES.includes(type) ? type : 'INFO',
      link: resolvedLink,
      is_read: false,
      read_by: []
    });

    if (resolvedUserId) {
      dispatchNotificationEmailToUser(resolvedUserId, {
        title: resolvedTitle,
        message: resolvedMessage,
        link: resolvedLink
      });
    } else {
      // Broadcast announcement: email registered scholars asynchronously in small batches
      (async () => {
        try {
          const users = await User.findAll({
            where: { role: 'SCHOLAR' },
            attributes: ['id', 'email'],
            include: [{ model: ScholarProfile, as: 'profile', attributes: ['title', 'first_name', 'surname'], required: false }]
          });
          const batchSize = 10;
          for (let i = 0; i < users.length; i += batchSize) {
            const batch = users.slice(i, i + batchSize);
            await Promise.allSettled(
              batch
                .filter((u) => u.email)
                .map((u) =>
                  emailService.sendNotificationEmail({
                    to: u.email,
                    name: formatUserName(u),
                    title: resolvedTitle,
                    message: resolvedMessage,
                    link: resolvedLink
                  })
                )
            );
          }
        } catch (err) {
          console.error('Broadcast notification email error:', err.message);
        }
      })();
    }

    res.status(201).json({
      success: true,
      message: resolvedUserId
        ? 'Notification published and emailed to the scholar.'
        : 'Notification published and queued for email delivery.',
      notification: newNotification
    });
  } catch (error) {
    console.error('Admin create notification error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAllNotificationsAdmin = async (req, res) => {
  try {
    const notifications = await Notification.findAll({
      order: [['createdAt', 'DESC']],
      limit: 50
    });

    res.json({
      success: true,
      notifications
    });
  } catch (error) {
    console.error('Admin fetch notifications error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;
    const notification = await Notification.findByPk(id);
    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    await notification.destroy();
    res.json({ success: true, message: 'Notification deleted successfully' });
  } catch (error) {
    console.error('Admin delete notification error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
