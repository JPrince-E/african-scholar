const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const User = sequelize.define('User', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: {
      isEmail: true
    }
  },
  password_hash: {
    type: DataTypes.STRING,
    allowNull: false
  },
  role: {
    type: DataTypes.ENUM('SUPER_ADMIN', 'REVIEWER', 'SCHOLAR', 'PARTNER'),
    defaultValue: 'SCHOLAR'
  },
  avatar_url: {
    type: DataTypes.TEXT,
    allowNull: true,
    defaultValue: '/default-avatar.svg'
  },
  is_verified: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  token_version: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0
  },
  normalized_email: {
    type: DataTypes.STRING,
    allowNull: true
  }
}, {
  timestamps: true,
  underscored: true,
  tableName: 'users'
});

module.exports = User;
