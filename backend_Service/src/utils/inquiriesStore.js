const { sequelize } = require('../models');

let inquiriesTableReady = false;

async function ensureInquiriesTable() {
  if (inquiriesTableReady) return;
  const dialect = sequelize.getDialect();
  if (dialect === 'postgres') {
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS inquiries (
        id SERIAL PRIMARY KEY,
        type VARCHAR(32) NOT NULL DEFAULT 'CONTACT',
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        organization VARCHAR(255),
        subject VARCHAR(255),
        message TEXT NOT NULL,
        status VARCHAR(32) NOT NULL DEFAULT 'NEW',
        admin_notes TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
  } else {
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS inquiries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type VARCHAR(32) NOT NULL DEFAULT 'CONTACT',
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        organization VARCHAR(255),
        subject VARCHAR(255),
        message TEXT NOT NULL,
        status VARCHAR(32) NOT NULL DEFAULT 'NEW',
        admin_notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
  }
  inquiriesTableReady = true;
}

async function saveInquiry({ type = 'CONTACT', name, email, organization = null, subject = null, message }) {
  try {
    await ensureInquiriesTable();
    await sequelize.query(
      `INSERT INTO inquiries (type, name, email, organization, subject, message, status)
       VALUES (:type, :name, :email, :organization, :subject, :message, 'NEW')`,
      {
        replacements: {
          type,
          name: String(name || '').slice(0, 255),
          email: String(email || '').slice(0, 255),
          organization: organization ? String(organization).slice(0, 255) : null,
          subject: subject ? String(subject).slice(0, 255) : null,
          message: String(message || '')
        }
      }
    );
  } catch (err) {
    console.warn('saveInquiry warning:', err.message);
  }
}

module.exports = {
  ensureInquiriesTable,
  saveInquiry
};
