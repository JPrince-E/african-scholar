/**
 * Staging Bulk Seeder (Safe: ONLY runs against STAGING_DATABASE_URL)
 * Usage:
 *   STAGING_DATABASE_URL="postgresql://..." ALLOW_STAGING_SEED=true STAGING_COUNT=250000 node src/seeders/seedStagingBulk.js
 */
const { Sequelize } = require('sequelize');
const bcrypt = require('bcryptjs');

const STAGING_DB_URL = process.env.STAGING_DATABASE_URL;
const PROD_DB_URL = process.env.DATABASE_URL;
const TARGET_COUNT = Math.max(100, parseInt(process.env.STAGING_COUNT || '250000', 10));
const BATCH_SIZE = 5000;

if (!STAGING_DB_URL || process.env.ALLOW_STAGING_SEED !== 'true') {
  console.error('Refusing to run: set STAGING_DATABASE_URL and ALLOW_STAGING_SEED=true explicitly.');
  process.exit(1);
}

if (PROD_DB_URL && STAGING_DB_URL.trim() === PROD_DB_URL.trim()) {
  console.error('SAFETY ABORT: STAGING_DATABASE_URL matches DATABASE_URL (Production).');
  process.exit(1);
}

const COUNTRY_UNIVERSITIES = [
  ['Nigeria', ['University of Ibadan', 'University of Lagos', 'Ahmadu Bello University', 'University of Nigeria, Nsukka', 'Obafemi Awolowo University', 'Covenant University']],
  ['South Africa', ['University of Cape Town', 'University of the Witwatersrand', 'Stellenbosch University', 'University of Pretoria', 'University of KwaZulu-Natal', 'Sol Plaatje University']],
  ['Egypt', ['Cairo University', 'Ain Shams University', 'Alexandria University', 'Mansoura University', 'Assiut University']],
  ['Kenya', ['University of Nairobi', 'Kenyatta University', 'Moi University', 'Strathmore University', 'Egerton University']],
  ['Ghana', ['University of Ghana', 'Kwame Nkrumah University of Science & Technology', 'University of Cape Coast', 'Ashesi University']],
  ['Morocco', ['Mohammed V University', 'Cadi Ayyad University', 'Hassan II University of Casablanca']],
  ['Ethiopia', ['Addis Ababa University', 'Jimma University', 'Hawassa University', 'Bahir Dar University']],
  ['Uganda', ['Makerere University', 'Mbarara University of Science and Technology', 'Kyambogo University']],
  ['Tanzania', ['University of Dar es Salaam', 'Sokoine University of Agriculture', 'Muhimbili University']],
  ['Senegal', ['Cheikh Anta Diop University', 'Gaston Berger University']],
  ['Algeria', ['University of Science and Technology Houari Boumediene', 'University of Algiers 1']],
  ['Tunisia', ['University of Tunis El Manar', 'University of Carthage', 'University of Sfax']],
  ['Cameroon', ['University of Yaounde I', 'University of Buea', 'University of Dschang']],
  ['Zimbabwe', ['University of Zimbabwe', 'National University of Science and Technology']],
  ['Zambia', ['University of Zambia', 'Copperbelt University']],
  ['Rwanda', ['University of Rwanda', 'African Leadership University']],
  ['Botswana', ['University of Botswana']],
  ['Namibia', ['University of Namibia']],
  ['Sudan', ['University of Khartoum']],
  ['Ivory Coast', ['Universite Felix Houphouet-Boigny']],
  ['Mali', ['University of Sciences, Techniques and Technologies of Bamako']],
  ['Mozambique', ['Eduardo Mondlane University']],
  ['Angola', ['Agostinho Neto University']],
  ['Madagascar', ['University of Antananarivo']],
  ['Malawi', ['University of Malawi']],
  ['Benin', ['University of Abomey-Calavi']],
  ['Togo', ['University of Lome']],
  ['Burkina Faso', ['Joseph Ki-Zerbo University']],
  ['Niger', ['Abdou Moumouni University']],
  ['Mauritius', ['University of Mauritius']],
  ['Libya', ['University of Tripoli']],
  ['Gabon', ['Omar Bongo University']],
  ['Congo', ['Marien Ngouabi University']],
  ['DR Congo', ['University of Kinshasa']],
  ['Sierra Leone', ['University of Sierra Leone']],
  ['Liberia', ['University of Liberia']],
  ['Gambia', ['University of The Gambia']],
  ['Guinea', ['Gamal Abdel Nasser University of Conakry']],
  ['Chad', ['University of N-Djamena']],
  ['Burundi', ['University of Burundi']],
  ['Lesotho', ['National University of Lesotho']],
  ['Eswatini', ['University of Eswatini']],
  ['Cabo Verde', ['University of Cabo Verde']],
  ['Seychelles', ['University of Seychelles']],
  ['Comoros', ['University of the Comoros']],
  ['Djibouti', ['University of Djibouti']],
  ['Eritrea', ['Asmara College of Health Sciences']],
  ['Somalia', ['Somali National University']],
  ['South Sudan', ['University of Juba']],
  ['Mauritania', ['University of Nouakchott']],
  ['Equatorial Guinea', ['National University of Equatorial Guinea']],
  ['Guinea-Bissau', ['Amilcar Cabral University']],
  ['Central African Republic', ['University of Bangui']],
  ['Sao Tome and Principe', ['University of Sao Tome and Principe']]
];

const FIRST_NAMES = ['Babajide', 'Nkechi', 'Kwame', 'Amina', 'Tariq', 'Wanjiku', 'Chinedu', 'Fatou', 'Youssef', 'Thabo', 'Zainab', 'Kofi', 'Lydia', 'Samuel', 'Miriam', 'Ibrahim', 'Grace', 'Daniel', 'Sonia', 'Musa'];
const SURNAMES = ['Adebayo', 'Okafor', 'Mensah', 'Diallo', 'Mwangi', 'VanDerMerwe', 'Hassan', 'Banda', 'Ndlovu', 'Traore', 'Osei', 'Mbeki', 'Kone', 'Bello', 'Kamau', 'Touray', 'Zuma', 'Suleiman', 'Asante', 'Ndiaye'];
const DISCIPLINES = [
  'Public Health & Epidemiology',
  'Computer Science & AI',
  'Agricultural Biotechnology',
  'Renewable Energy & Engineering',
  'Molecular Biology & Genomics',
  'Development Economics',
  'Climate & Environmental Science',
  'Materials Chemistry'
];
const TITLES = ['Full Prof', 'Associate Prof', 'Assistant Prof', 'Dr'];

async function seed() {
  const isLocal = STAGING_DB_URL.includes('localhost') || STAGING_DB_URL.includes('127.0.0.1') || STAGING_DB_URL.includes('.railway.internal');
  const sequelize = new Sequelize(STAGING_DB_URL, {
    dialect: 'postgres',
    logging: false,
    dialectOptions: isLocal ? {} : { ssl: { require: true, rejectUnauthorized: false } }
  });

  await sequelize.authenticate();
  console.log('Connected to Staging PostgreSQL. Ensuring schema...');

  // Sync models via existing sequelize instance pointed at STAGING_DB_URL
  process.env.DATABASE_URL = STAGING_DB_URL;
  const models = require('../models');
  await models.sequelize.sync({ alter: false });

  const passwordHash = await bcrypt.hash('StagingPass123!', 8);
  const nowIso = new Date().toISOString();
  const expiryIso = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();

  const startMs = Date.now();
  let inserted = 0;

  for (let offset = 0; offset < TARGET_COUNT; offset += BATCH_SIZE) {
    const size = Math.min(BATCH_SIZE, TARGET_COUNT - offset);
    const userValues = [];
    const userReplacements = [];

    for (let i = 0; i < size; i += 1) {
      const idx = offset + i + 1;
      userValues.push('(?, ?, \'SCHOLAR\', \'/default-avatar.svg\', true, ?, ?)');
      userReplacements.push(`staging.scholar.${idx}@panafricanscholars.test`, passwordHash, nowIso, nowIso);
    }

    const insertedUsers = await sequelize.query(
      `INSERT INTO users (email, password_hash, role, avatar_url, is_verified, created_at, updated_at)
       VALUES ${userValues.join(',')}
       ON CONFLICT (email) DO NOTHING
       RETURNING id, email`,
      { replacements: userReplacements, type: Sequelize.QueryTypes.SELECT }
    );

    if (insertedUsers.length === 0) {
      continue;
    }

    const profileValues = [];
    const profileReplacements = [];

    for (let i = 0; i < insertedUsers.length; i += 1) {
      const u = insertedUsers[i];
      const n = offset + i;
      const [country, unis] = COUNTRY_UNIVERSITIES[n % COUNTRY_UNIVERSITIES.length];
      const uni = unis[n % unis.length];
      const title = TITLES[n % TITLES.length];
      const degree = n % 7 === 0 ? 'DSc' : 'PhD';
      const firstName = FIRST_NAMES[n % FIRST_NAMES.length];
      const surname = SURNAMES[(n * 3) % SURNAMES.length];
      const discipline = DISCIPLINES[n % DISCIPLINES.length];
      const citations = title === 'Full Prof' ? 800 + ((n * 97) % 45000) : 120 + ((n * 53) % 6000);
      const pubs = 10 + ((n * 11) % 220);
      const hIndex = Math.max(4, Math.min(95, Math.floor(Math.sqrt(citations) / 2)));
      const phdSup = title === 'Dr' ? (n % 4) : 2 + (n % 22);
      const mscSup = 4 + (n % 40);
      const patents = n % 5 === 0 ? 1 + (n % 6) : 0;

      profileValues.push('(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
      profileReplacements.push(
        u.id,
        title,
        degree,
        firstName,
        surname,
        n % 2 === 0 ? 'Male' : 'Female',
        'Married',
        u.email,
        country,
        country,
        'Academic City',
        uni,
        discipline,
        citations,
        pubs,
        hIndex,
        Math.round(hIndex * 1.4),
        phdSup,
        mscSup,
        patents,
        'Senior researcher advancing pan-African scholarship.',
        true,
        nowIso,
        expiryIso,
        nowIso,
        nowIso
      );
    }

    await sequelize.query(
      `INSERT INTO scholar_profiles (
        user_id, title, highest_degree, first_name, surname, gender, marital_status,
        official_email, nationality, country, city, university_name, discipline,
        citations_count, publications_count, google_h_index, google_i10_index,
        phd_count, msc_count, patents_count, bio, fee_paid,
        trial_started_at, trial_expires_at, created_at, updated_at
      ) VALUES ${profileValues.join(',')}`,
      { replacements: profileReplacements }
    );

    inserted += insertedUsers.length;
    if (inserted % 25000 === 0 || offset + size >= TARGET_COUNT) {
      const elapsedSec = ((Date.now() - startMs) / 1000).toFixed(1);
      console.log(`Seeded ${inserted.toLocaleString()} / ${TARGET_COUNT.toLocaleString()} scholars (${elapsedSec}s)...`);
    }
  }

  // Ensure directory & ranking indexes exist on Staging
  const indexes = [
    'CREATE INDEX IF NOT EXISTS idx_scholar_profiles_citations ON scholar_profiles (citations_count DESC)',
    'CREATE INDEX IF NOT EXISTS idx_scholar_profiles_hindex ON scholar_profiles (google_h_index DESC)',
    'CREATE INDEX IF NOT EXISTS idx_scholar_profiles_pubs ON scholar_profiles (publications_count DESC)',
    'CREATE INDEX IF NOT EXISTS idx_scholar_profiles_country ON scholar_profiles (country)',
    'CREATE INDEX IF NOT EXISTS idx_scholar_profiles_university ON scholar_profiles (university_name)'
  ];
  for (const sql of indexes) {
    await sequelize.query(sql);
  }

  console.log(`Staging bulk seed complete: ${inserted.toLocaleString()} scholars ready.`);
  await sequelize.close();
}

seed().catch((err) => {
  console.error('Staging bulk seed failed:', err);
  process.exit(1);
});
