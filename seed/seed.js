const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

// Basic .env parser if running via standalone node
function loadEnv() {
  const envPath = path.resolve(__dirname, '../.env');
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
    content.split('\n').forEach(line => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#')) {
        const idx = trimmed.indexOf('=');
        if (idx !== -1) {
          const key = trimmed.slice(0, idx).trim();
          const val = trimmed.slice(idx + 1).trim();
          if (!process.env[key]) {
            process.env[key] = val;
          }
        }
      }
    });
  }
}

loadEnv();

const dbHost = process.env.DB_HOST || '127.0.0.1';
const dbPort = parseInt(process.env.DB_PORT || '3306', 10);
const dbUser = process.env.DB_USER || 'root';
const dbPassword = process.env.DB_PASSWORD || '';
const dbName = process.env.DB_NAME || 'hospital_availability';

const hospitalsData = [
  {
    name: 'Metro General Hospital',
    address: '104 Healthcare Boulevard, Central District',
    latitude: 12.9716,
    longitude: 77.5946,
    phone: '+91 80 2200 1001',
    resources: [
      { type: 'general_bed', total: 120, available: 42 },
      { type: 'icu_bed', total: 30, available: 8 },
      { type: 'ventilator', total: 18, available: 5 },
      { type: 'ambulance', total: 10, available: 4 },
    ]
  },
  {
    name: 'Apollo Trauma & Multi-Specialty Centre',
    address: '45 Emergency Ring Road, South Sector',
    latitude: 12.9352,
    longitude: 77.6245,
    phone: '+91 80 2200 1002',
    resources: [
      { type: 'general_bed', total: 150, available: 18 },
      { type: 'icu_bed', total: 40, available: 3 },
      { type: 'ventilator', total: 25, available: 2 },
      { type: 'ambulance', total: 12, available: 6 },
    ]
  },
  {
    name: 'St. Jude Apex Memorial Hospital',
    address: '77 Cross Parkway, West End',
    latitude: 12.9904,
    longitude: 77.5531,
    phone: '+91 80 2200 1003',
    resources: [
      { type: 'general_bed', total: 90, available: 60 },
      { type: 'icu_bed', total: 20, available: 11 },
      { type: 'ventilator', total: 12, available: 7 },
      { type: 'ambulance', total: 8, available: 5 },
    ]
  },
  {
    name: 'Fortis Emergency & Critical Care',
    address: '15 Bannerghatta Highway, North Extension',
    latitude: 12.8984,
    longitude: 77.5986,
    phone: '+91 80 2200 1004',
    resources: [
      { type: 'general_bed', total: 110, available: 12 },
      { type: 'icu_bed', total: 28, available: 2 },
      { type: 'ventilator', total: 15, available: 1 },
      { type: 'ambulance', total: 6, available: 1 },
    ]
  },
  {
    name: 'City Care Community Hospital',
    address: '89 Indiranagar 100ft Road, East Zone',
    latitude: 12.9784,
    longitude: 77.6408,
    phone: '+91 80 2200 1005',
    resources: [
      { type: 'general_bed', total: 80, available: 35 },
      { type: 'icu_bed', total: 15, available: 6 },
      { type: 'ventilator', total: 8, available: 4 },
      { type: 'ambulance', total: 5, available: 3 },
    ]
  },
  {
    name: 'Manipal Super Specialty Hospital',
    address: '98 HAL Old Airport Road',
    latitude: 12.9582,
    longitude: 77.6547,
    phone: '+91 80 2200 1006',
    resources: [
      { type: 'general_bed', total: 200, available: 75 },
      { type: 'icu_bed', total: 50, available: 14 },
      { type: 'ventilator', total: 30, available: 9 },
      { type: 'ambulance', total: 15, available: 8 },
    ]
  },
  {
    name: 'Victoria Public Hospital',
    address: 'Fort Road, Near City Market',
    latitude: 12.9634,
    longitude: 77.5756,
    phone: '+91 80 2200 1007',
    resources: [
      { type: 'general_bed', total: 250, available: 15 },
      { type: 'icu_bed', total: 45, available: 1 },
      { type: 'ventilator', total: 20, available: 0 },
      { type: 'ambulance', total: 14, available: 2 },
    ]
  },
  {
    name: 'Columbia Asia Medical Center',
    address: '26/4 Brigade Gateway, Malleshwaram',
    latitude: 13.0118,
    longitude: 77.5550,
    phone: '+91 80 2200 1008',
    resources: [
      { type: 'general_bed', total: 100, available: 52 },
      { type: 'icu_bed', total: 24, available: 9 },
      { type: 'ventilator', total: 14, available: 6 },
      { type: 'ambulance', total: 7, available: 4 },
    ]
  },
  {
    name: 'Narayana Health City Hospital',
    address: '258/A Hosur Road, Electronic City',
    latitude: 12.8229,
    longitude: 77.6896,
    phone: '+91 80 2200 1009',
    resources: [
      { type: 'general_bed', total: 300, available: 110 },
      { type: 'icu_bed', total: 60, available: 22 },
      { type: 'ventilator', total: 35, available: 16 },
      { type: 'ambulance', total: 20, available: 11 },
    ]
  },
  {
    name: 'Aster CMI Hospital',
    address: 'No. 43/42 NH 44, Sahakar Nagar, Hebbal',
    latitude: 13.0573,
    longitude: 77.5927,
    phone: '+91 80 2200 1010',
    resources: [
      { type: 'general_bed', total: 140, available: 48 },
      { type: 'icu_bed', total: 32, available: 10 },
      { type: 'ventilator', total: 16, available: 6 },
      { type: 'ambulance', total: 9, available: 5 },
    ]
  }
];

async function seed() {
  console.log(`Connecting to MySQL at ${dbHost}:${dbPort} as ${dbUser}...`);
  
  let connection;
  try {
    connection = await mysql.createConnection({
      host: dbHost,
      port: dbPort,
      user: dbUser,
      password: dbPassword,
      multipleStatements: true,
    });
  } catch (err) {
    console.error('Failed to connect to MySQL server:', err.message);
    process.exit(1);
  }

  try {
    console.log(`Initializing database '${dbName}'...`);
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\`;`);
    await connection.query(`USE \`${dbName}\`;`);

    const schemaPath = path.resolve(__dirname, 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    await connection.query(schemaSql);
    console.log('Database schema created/verified with hos_ prefix.');

    // Clear existing data in reverse order for clean seed
    await connection.query('SET FOREIGN_KEY_CHECKS = 0;');
    await connection.query('TRUNCATE TABLE hos_referral_history;');
    await connection.query('TRUNCATE TABLE hos_referral_requests;');
    await connection.query('TRUNCATE TABLE hos_resource_update_log;');
    await connection.query('TRUNCATE TABLE hos_resources;');
    await connection.query('TRUNCATE TABLE hos_users;');
    await connection.query('TRUNCATE TABLE hos_hospitals;');
    await connection.query('SET FOREIGN_KEY_CHECKS = 1;');

    const passwordHash = await bcrypt.hash('password123', 10);
    const adminPasswordHash = await bcrypt.hash('admin123', 10);
    const dispatchPasswordHash = await bcrypt.hash('dispatch123', 10);

    // Create Admin and Dispatcher accounts
    const [adminResult] = await connection.query(
      `INSERT INTO hos_users (hospital_id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)`,
      [null, 'System Administrator', 'admin@healthx.org', adminPasswordHash, 'admin']
    );
    const adminUserId = adminResult.insertId;

    await connection.query(
      `INSERT INTO hos_users (hospital_id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)`,
      [null, 'Central Dispatcher 1', 'dispatcher@healthx.org', dispatchPasswordHash, 'dispatcher']
    );

    console.log('Created Admin (admin@healthx.org / admin123) and Dispatcher (dispatcher@healthx.org / dispatch123)');

    // Seed Hospitals, Resources, and Staff accounts
    for (let i = 0; i < hospitalsData.length; i++) {
      const h = hospitalsData[i];
      const [hResult] = await connection.query(
        `INSERT INTO hos_hospitals (name, address, latitude, longitude, phone) VALUES (?, ?, ?, ?, ?)`,
        [h.name, h.address, h.latitude, h.longitude, h.phone]
      );
      const hospitalId = hResult.insertId;

      // Staff user for this hospital
      const staffEmail = `staff${i + 1}@healthx.org`;
      const staffName = `${h.name.split(' ')[0]} Staff`;
      const [staffResult] = await connection.query(
        `INSERT INTO hos_users (hospital_id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)`,
        [hospitalId, staffName, staffEmail, passwordHash, 'hospital_staff']
      );
      const staffUserId = staffResult.insertId;

      // Insert resources and log initial entry
      for (const r of h.resources) {
        const [resResult] = await connection.query(
          `INSERT INTO hos_resources (hospital_id, resource_type, total_count, available_count) VALUES (?, ?, ?, ?)`,
          [hospitalId, r.type, r.total, r.available]
        );
        const resourceId = resResult.insertId;

        await connection.query(
          `INSERT INTO hos_resource_update_log (resource_id, changed_by, previous_available, new_available) VALUES (?, ?, ?, ?)`,
          [resourceId, staffUserId, 0, r.available]
        );
      }

      console.log(`✓ Hospital seeded: "${h.name}" (Staff: ${staffEmail} / password123)`);
    }

    console.log('\n=============================================');
    console.log('Seeding completed successfully!');
    console.log('Credentials:');
    console.log('- Admin: admin@healthx.org / admin123');
    console.log('- Dispatcher: dispatcher@healthx.org / dispatch123');
    console.log('- Staff: staff1@healthx.org ... staff10@healthx.org / password123');
    console.log('=============================================\n');

  } catch (err) {
    console.error('Error during seeding:', err);
  } finally {
    await connection.end();
  }
}

seed();
