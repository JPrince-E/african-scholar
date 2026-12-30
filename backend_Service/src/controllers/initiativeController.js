const { sequelize, Award } = require('../models');

let schemaReady = false;

const DEFAULT_INITIATIVES = [
  {
    slug: 'hall-of-fame',
    title: 'African Scholar Hall of Fame',
    subtitle: 'Lifetime continental recognition for pioneering African scholars.',
    is_active: false,
    sort_order: 1
  },
  {
    slug: 'professorial-service-award',
    title: 'Professorial Service Award',
    subtitle: 'Serving or Retired (≥10 years on Professorship) — ₦500,000, Award Letter & Plaque.',
    is_active: true,
    sort_order: 2
  },
  {
    slug: 'research-grant',
    title: 'Research Grant',
    subtitle: 'Direct competitive funding for high-impact African research projects.',
    is_active: false,
    sort_order: 3
  },
  {
    slug: 'travel-grant',
    title: 'Travel Grant',
    subtitle: 'Support for international conferences, symposia, and academic exchanges.',
    is_active: false,
    sort_order: 4
  },
  {
    slug: 'apc-grant',
    title: 'APC Grant',
    subtitle: 'Article Processing Charge support for open-access Q1/Q2 publications.',
    is_active: false,
    sort_order: 5
  },
  {
    slug: 'workshop-grant',
    title: 'Workshop Grant',
    subtitle: 'For organising academic workshops, capacity building & scholarly training.',
    is_active: false,
    sort_order: 6
  }
];

async function ensureServiceAward() {
  const title = 'Professorial Service Award (Serving or Retired)';
  let award = await Award.findOne({ where: { title } });
  if (!award) {
    award = await Award.create({
      category: 'PROFESSORIAL',
      tier: 'CONTINENTAL',
      title,
      country: null,
      description:
        'Honouring distinguished serving or retired Professors with 10 years and above of professorial service.',
      award_value: {
        prize_amount: '₦500,000',
        plaque: 'Official Award Letter & Plaque',
        icon_items: '₦500,000 Cash Award, Official Award Letter & Plaque',
        podcast_interview: 'Featured Laureate Recognition'
      },
      evaluation_index: [
        {
          rule: 'Years of service on full professorship >= 10 years (Serving or Retired)',
          benchmark: '>= 10 Years Service',
          key: 'years_of_service'
        },
        {
          rule: 'Promotion, Notification, Confirmation, VC-signed, or Dean-signed letter attached',
          benchmark: 'Official Letter Attached',
          key: 'official_letter'
        },
        {
          rule: 'University academic leadership & contact person details verified',
          benchmark: 'University Verification',
          key: 'university_verification'
        }
      ],
      year: 2027,
      is_active: true
    });
  }
  return award;
}

async function ensureInitiativesSchemaAndSeed() {
  if (schemaReady) return;
  const dialect = sequelize.getDialect();

  if (dialect === 'postgres') {
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS initiatives (
        id SERIAL PRIMARY KEY,
        slug VARCHAR(100) UNIQUE NOT NULL,
        title VARCHAR(255) NOT NULL,
        subtitle TEXT NOT NULL,
        badge_text VARCHAR(64),
        is_active BOOLEAN NOT NULL DEFAULT FALSE,
        linked_award_id INTEGER,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
  } else {
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS initiatives (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug VARCHAR(100) UNIQUE NOT NULL,
        title VARCHAR(255) NOT NULL,
        subtitle TEXT NOT NULL,
        badge_text VARCHAR(64),
        is_active INTEGER NOT NULL DEFAULT 0,
        linked_award_id INTEGER,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
  }

  const serviceAward = await ensureServiceAward();

  for (const item of DEFAULT_INITIATIVES) {
    const linkedId = item.slug === 'professorial-service-award' ? serviceAward.id : null;
    if (dialect === 'postgres') {
      await sequelize.query(
        `INSERT INTO initiatives (slug, title, subtitle, is_active, linked_award_id, sort_order)
         VALUES (:slug, :title, :subtitle, :is_active, :linked_award_id, :sort_order)
         ON CONFLICT (slug) DO NOTHING`,
        {
          replacements: {
            slug: item.slug,
            title: item.title,
            subtitle: item.subtitle,
            is_active: item.is_active,
            linked_award_id: linkedId,
            sort_order: item.sort_order
          }
        }
      );
    } else {
      await sequelize.query(
        `INSERT OR IGNORE INTO initiatives (slug, title, subtitle, is_active, linked_award_id, sort_order)
         VALUES (:slug, :title, :subtitle, :is_active, :linked_award_id, :sort_order)`,
        {
          replacements: {
            slug: item.slug,
            title: item.title,
            subtitle: item.subtitle,
            is_active: item.is_active ? 1 : 0,
            linked_award_id: linkedId,
            sort_order: item.sort_order
          }
        }
      );
    }
  }

  await sequelize.query(
    `UPDATE initiatives SET linked_award_id = :awardId WHERE slug = 'professorial-service-award' AND linked_award_id IS NULL`,
    { replacements: { awardId: serviceAward.id } }
  );

  schemaReady = true;
}

exports.ensureInitiativesSchemaAndSeed = ensureInitiativesSchemaAndSeed;

const normalizeRow = (r) => ({
  id: r.id,
  slug: r.slug,
  title: r.title,
  subtitle: r.subtitle,
  badge_text: r.badge_text || null,
  is_active: Boolean(r.is_active),
  linked_award_id: r.linked_award_id || null,
  sort_order: Number(r.sort_order || 0),
  created_at: r.created_at,
  updated_at: r.updated_at
});

exports.listPublicInitiatives = async (req, res) => {
  try {
    await ensureInitiativesSchemaAndSeed();
    const [rows] = await sequelize.query(
      `SELECT * FROM initiatives ORDER BY sort_order ASC, id ASC`
    );
    return res.json({
      success: true,
      initiatives: rows.map(normalizeRow)
    });
  } catch (error) {
    console.error('Error listing initiatives:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.listAdminInitiatives = async (req, res) => {
  try {
    await ensureInitiativesSchemaAndSeed();
    const [rows] = await sequelize.query(
      `SELECT * FROM initiatives ORDER BY sort_order ASC, id ASC`
    );
    return res.json({
      success: true,
      initiatives: rows.map(normalizeRow)
    });
  } catch (error) {
    console.error('Error listing admin initiatives:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateInitiative = async (req, res) => {
  try {
    await ensureInitiativesSchemaAndSeed();
    const { id } = req.params;
    const { title, subtitle, badge_text, is_active, linked_award_id, sort_order } = req.body;

    const [existingRows] = await sequelize.query(
      `SELECT * FROM initiatives WHERE id = :id LIMIT 1`,
      { replacements: { id } }
    );
    if (!existingRows.length) {
      return res.status(404).json({ success: false, message: 'Initiative not found.' });
    }
    const current = existingRows[0];

    const nextActive = typeof is_active === 'boolean' ? is_active : Boolean(current.is_active);
    const nextTitle = typeof title === 'string' && title.trim() ? title.trim() : current.title;
    const nextSubtitle = typeof subtitle === 'string' && subtitle.trim() ? subtitle.trim() : current.subtitle;
    const nextBadge = badge_text !== undefined ? (badge_text ? String(badge_text).trim() : null) : current.badge_text;
    const nextLinkedId = linked_award_id !== undefined ? (linked_award_id ? Number(linked_award_id) : null) : current.linked_award_id;
    const nextOrder = sort_order !== undefined ? Number(sort_order) : Number(current.sort_order || 0);

    const dialect = sequelize.getDialect();
    await sequelize.query(
      `UPDATE initiatives
       SET title = :title,
           subtitle = :subtitle,
           badge_text = :badge_text,
           is_active = :is_active,
           linked_award_id = :linked_award_id,
           sort_order = :sort_order,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = :id`,
      {
        replacements: {
          id,
          title: nextTitle,
          subtitle: nextSubtitle,
          badge_text: nextBadge,
          is_active: dialect === 'postgres' ? nextActive : (nextActive ? 1 : 0),
          linked_award_id: nextLinkedId,
          sort_order: nextOrder
        }
      }
    );

    if (nextLinkedId) {
      await Award.update({ is_active: nextActive }, { where: { id: nextLinkedId } }).catch(() => {});
    }

    const [updatedRows] = await sequelize.query(
      `SELECT * FROM initiatives WHERE id = :id LIMIT 1`,
      { replacements: { id } }
    );

    return res.json({
      success: true,
      message: `Initiative "${nextTitle}" updated (${nextActive ? 'Active' : 'Coming Soon'}).`,
      initiative: normalizeRow(updatedRows[0])
    });
  } catch (error) {
    console.error('Error updating initiative:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.createInitiative = async (req, res) => {
  try {
    await ensureInitiativesSchemaAndSeed();
    const { title, subtitle, is_active = false, linked_award_id = null, sort_order = 99 } = req.body;
    if (!title || !subtitle) {
      return res.status(400).json({ success: false, message: 'Title and subtitle are required.' });
    }
    const slug = String(title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 80) + '-' + Date.now().toString().slice(-4);

    const dialect = sequelize.getDialect();
    await sequelize.query(
      `INSERT INTO initiatives (slug, title, subtitle, is_active, linked_award_id, sort_order)
       VALUES (:slug, :title, :subtitle, :is_active, :linked_award_id, :sort_order)`,
      {
        replacements: {
          slug,
          title: title.trim(),
          subtitle: subtitle.trim(),
          is_active: dialect === 'postgres' ? Boolean(is_active) : (is_active ? 1 : 0),
          linked_award_id: linked_award_id ? Number(linked_award_id) : null,
          sort_order: Number(sort_order || 99)
        }
      }
    );

    const [rows] = await sequelize.query(
      `SELECT * FROM initiatives WHERE slug = :slug LIMIT 1`,
      { replacements: { slug } }
    );

    return res.status(201).json({
      success: true,
      initiative: normalizeRow(rows[0])
    });
  } catch (error) {
    console.error('Error creating initiative:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};
