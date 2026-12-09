const sequelize = require('../config/db');
const User = require('./User');
const ScholarProfile = require('./ScholarProfile');
const Award = require('./Award');
const AwardApplication = require('./AwardApplication');
const Sponsor = require('./Sponsor');
const Advertisement = require('./Advertisement');
const RefereeEndorsement = require('./RefereeEndorsement');
const JuryReview = require('./JuryReview');
const Notification = require('./Notification');
const NotificationRead = require('./NotificationRead');

// Relationships
User.hasOne(ScholarProfile, { foreignKey: 'user_id', as: 'profile', onDelete: 'CASCADE' });
ScholarProfile.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

User.hasMany(AwardApplication, { foreignKey: 'user_id', as: 'applications', onDelete: 'CASCADE' });
AwardApplication.belongsTo(User, { foreignKey: 'user_id', as: 'applicant' });

Award.hasMany(AwardApplication, { foreignKey: 'award_id', as: 'applications', onDelete: 'CASCADE' });
AwardApplication.belongsTo(Award, { foreignKey: 'award_id', as: 'award' });

AwardApplication.hasMany(RefereeEndorsement, { foreignKey: 'application_id', as: 'referees', onDelete: 'CASCADE' });
RefereeEndorsement.belongsTo(AwardApplication, { foreignKey: 'application_id', as: 'application' });

AwardApplication.hasMany(JuryReview, { foreignKey: 'application_id', as: 'juryReviews', onDelete: 'CASCADE' });
JuryReview.belongsTo(AwardApplication, { foreignKey: 'application_id', as: 'application' });

User.hasMany(Notification, { foreignKey: 'user_id', as: 'notifications', onDelete: 'CASCADE' });
Notification.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

Notification.hasMany(NotificationRead, { foreignKey: 'notification_id', as: 'reads', onDelete: 'CASCADE' });
NotificationRead.belongsTo(Notification, { foreignKey: 'notification_id', as: 'notification' });
User.hasMany(NotificationRead, { foreignKey: 'user_id', as: 'notificationReads', onDelete: 'CASCADE' });
NotificationRead.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

User.hasMany(Advertisement, { foreignKey: 'user_id', as: 'advertisements', onDelete: 'SET NULL' });
Advertisement.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

module.exports = {
  sequelize,
  User,
  ScholarProfile,
  Award,
  AwardApplication,
  Sponsor,
  Advertisement,
  RefereeEndorsement,
  JuryReview,
  Notification,
  NotificationRead
};

