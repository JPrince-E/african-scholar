const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const NotificationRead = sequelize.define('NotificationRead', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true
  },
  notification_id: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  user_id: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  read_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  }
}, {
  timestamps: false,
  underscored: true,
  tableName: 'notification_reads',
  indexes: [
    {
      unique: true,
      fields: ['notification_id', 'user_id']
    }
  ]
});

module.exports = NotificationRead;
