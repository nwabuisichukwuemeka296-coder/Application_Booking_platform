import bcrypt from 'bcrypt';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getPool, withTransaction } from '../config/db.js';
import { initializeDatabase } from './init.js';

const __filename = fileURLToPath(import.meta.url);

function formatFutureDate(daysAhead) {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export async function seedDatabase() {
  await initializeDatabase();

  const existingUsers = await getPool().query('SELECT COUNT(*) AS total FROM users');
  if (existingUsers[0][0].total > 0) {
    console.log('Database already contains data. Skipping seed.');
    return;
  }

  const demoPasswordHash = await bcrypt.hash('Password123!', 10);

  await withTransaction(async (conn) => {
    const [cust1] = await conn.execute(
      `INSERT INTO users (full_name, email, password_hash, role, phone, avatar_color)
       VALUES (?, ?, ?, 'customer', ?, ?)`,
      ['Amara Okafor', 'amara@example.com', demoPasswordHash, '+234 803 555 0101', '#2563eb']
    );
    const [cust2] = await conn.execute(
      `INSERT INTO users (full_name, email, password_hash, role, phone, avatar_color)
       VALUES (?, ?, ?, 'customer', ?, ?)`,
      ['Daniel Mensah', 'daniel@example.com', demoPasswordHash, '+234 809 555 0144', '#7c3aed']
    );

    const providersData = [
      {
        user: ['Dr. Chinedu Eze', 'chinedu.tutor@example.com', '+234 802 111 2200', '#0d9488'],
        profile: {
          business_name: 'Eze STEM & Coding Academy',
          category: 'Tutor',
          headline: 'Senior Mathematics, Python & Exam Prep Specialist',
          bio: '10+ years coaching university applicants, SAT/WAEC candidates, and career switchers in calculus, algorithms, and full-stack fundamentals with structured weekly milestones.',
          location: 'Lagos • Victoria Island / Online',
          service_mode: 'both',
          experience_years: 10,
          hourly_rate: 45.0,
        },
        services: [
          ['1-on-1 Calculus & Algebra Intensive', 'Diagnostic review, problem-solving drills, and take-home worksheet.', 60, 45.0],
          ['Full-Stack JavaScript & SQL Coaching', 'Hands-on debugging, architecture review, and project guidance.', 90, 70.0],
          ['Quick Exam Concept Review', 'Focused 30-minute Q&A before tests or interviews.', 30, 25.0],
        ],
        availability: [
          [1, '09:00:00', '17:00:00'],
          [2, '09:00:00', '17:00:00'],
          [3, '10:00:00', '18:00:00'],
          [4, '09:00:00', '17:00:00'],
          [5, '09:00:00', '15:00:00'],
        ],
      },
      {
        user: ['Marcus Adeyemi', 'marcus.cuts@example.com', '+234 805 222 3311', '#1e293b'],
        profile: {
          business_name: 'Crown & Blade Grooming Studio',
          category: 'Barber',
          headline: 'Master Barber • Precision Fades, Beard Sculpting & Hot Towel Care',
          bio: 'Boutique grooming experience tailored to busy professionals. Clean sterilized tools, zero wait-time appointments, and personalized styling consultations.',
          location: 'Abuja • Wuse II Studio',
          service_mode: 'in_person',
          experience_years: 7,
          hourly_rate: 30.0,
        },
        services: [
          ['Executive Fade & Beard Sculpt', 'Precision skin/taper fade, razor line-up, and nourishing beard oil finish.', 45, 30.0],
          ['Signature Hot Towel Shave', 'Essential oil steam towel, straight-razor shave, and soothing balm.', 30, 22.0],
          ['Full Grooming Reset Package', 'Haircut, beard detailing, facial scrub, and scalp massage.', 60, 45.0],
        ],
        availability: [
          [2, '09:00:00', '19:00:00'],
          [3, '09:00:00', '19:00:00'],
          [4, '09:00:00', '19:00:00'],
          [5, '09:00:00', '20:00:00'],
          [6, '08:00:00', '18:00:00'],
        ],
      },
      {
        user: ['Zainab Bello', 'zainab.lens@example.com', '+234 807 333 4422', '#db2777'],
        profile: {
          business_name: 'Lumina Frame Photography',
          category: 'Photographer',
          headline: 'Editorial Portraits, Brand Headshots & Lifestyle Sessions',
          bio: 'Natural-light and studio portrait photographer helping founders, creatives, and families capture timeless, high-resolution imagery with fast 48-hour gallery delivery.',
          location: 'Lagos • Lekki Phase 1',
          service_mode: 'in_person',
          experience_years: 6,
          hourly_rate: 85.0,
        },
        services: [
          ['Executive LinkedIn & Brand Headshots', '45-minute studio session with 8 retouched high-res portraits.', 45, 85.0],
          ['Creative Lifestyle Portrait Session', '90-minute outdoor or studio shoot with 20 edited photos.', 90, 150.0],
          ['Product & Lookbook Mini Shoot', 'Focused 60-minute commercial shoot for small brands.', 60, 120.0],
        ],
        availability: [
          [1, '10:00:00', '17:00:00'],
          [3, '10:00:00', '17:00:00'],
          [5, '10:00:00', '18:00:00'],
          [6, '09:00:00', '17:00:00'],
        ],
      },
      {
        user: ['Tobi Balogun', 'tobi.fit@example.com', '+234 808 444 5533', '#ea580c'],
        profile: {
          business_name: 'Apex Form Personal Training',
          category: 'Fitness',
          headline: 'Certified Strength Coach & Mobility Specialist',
          bio: 'Evidence-based strength, posture correction, and conditioning programs customized for beginners and athletes—available in-gym or live via video.',
          location: 'Port Harcourt / Online',
          service_mode: 'both',
          experience_years: 5,
          hourly_rate: 40.0,
        },
        services: [
          ['1-on-1 Strength & Mobility Session', 'Custom warm-up, coached lifting/bodyweight circuit, and cooldown.', 60, 40.0],
          ['Fitness Assessment & 4-Week Plan', 'Movement screen, body-goal roadmap, and custom weekly splits.', 45, 55.0],
        ],
        availability: [
          [1, '07:00:00', '13:00:00'],
          [2, '07:00:00', '13:00:00'],
          [4, '07:00:00', '13:00:00'],
          [6, '08:00:00', '14:00:00'],
        ],
      },
      {
        user: ['Ngozi Nwosu', 'ngozi.design@example.com', '+234 806 555 6644', '#4f46e5'],
        profile: {
          business_name: 'Northstar Product & Career Studio',
          category: 'Consultant',
          headline: 'UI/UX Portfolio Reviews, Product Strategy & Mock Interviews',
          bio: 'Former lead product designer helping designers and junior developers sharpen portfolios, case studies, and interview storytelling.',
          location: 'Remote Worldwide',
          service_mode: 'online',
          experience_years: 8,
          hourly_rate: 65.0,
        },
        services: [
          ['Portfolio & Case Study Deep Dive', 'Live critique with actionable annotations and layout improvements.', 60, 65.0],
          ['Mock Product / Frontend Interview', 'Realistic 45-minute interview simulation plus structured feedback.', 45, 55.0],
        ],
        availability: [
          [1, '12:00:00', '19:00:00'],
          [2, '12:00:00', '19:00:00'],
          [3, '12:00:00', '19:00:00'],
          [4, '12:00:00', '19:00:00'],
        ],
      },
    ];

    const createdProviders = [];

    for (const item of providersData) {
      const [fullName, email, phone, avatarColor] = item.user;
      const [userRes] = await conn.execute(
        `INSERT INTO users (full_name, email, password_hash, role, phone, avatar_color)
         VALUES (?, ?, ?, 'provider', ?, ?)`,
        [fullName, email, demoPasswordHash, phone, avatarColor]
      );

      const p = item.profile;
      const [profRes] = await conn.execute(
        `INSERT INTO provider_profiles
         (user_id, business_name, category, headline, bio, location, service_mode, experience_years, hourly_rate, is_verified)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
        [
          userRes.insertId,
          p.business_name,
          p.category,
          p.headline,
          p.bio,
          p.location,
          p.service_mode,
          p.experience_years,
          p.hourly_rate,
        ]
      );

      const serviceIds = [];
      for (const [title, description, duration, price] of item.services) {
        const [svcRes] = await conn.execute(
          `INSERT INTO services (provider_id, title, description, duration_minutes, price, is_active)
           VALUES (?, ?, ?, ?, ?, TRUE)`,
          [profRes.insertId, title, description, duration, price]
        );
        serviceIds.push({ id: svcRes.insertId, duration, price });
      }

      for (const [dayOfWeek, startTime, endTime] of item.availability) {
        await conn.execute(
          `INSERT INTO availability_slots (provider_id, day_of_week, start_time, end_time, is_active)
           VALUES (?, ?, ?, ?, TRUE)`,
          [profRes.insertId, dayOfWeek, startTime, endTime]
        );
      }

      createdProviders.push({
        providerId: profRes.insertId,
        serviceIds,
      });
    }

    await conn.execute(
      `INSERT INTO appointments
       (customer_id, provider_id, service_id, appointment_date, start_time, end_time, total_price, status, customer_notes)
       VALUES
       (?, ?, ?, ?, '10:00:00', '11:00:00', ?, 'confirmed', 'Focusing on derivatives and integration by parts.'),
       (?, ?, ?, ?, '14:00:00', '14:45:00', ?, 'pending', 'Need clean mid-fade before Friday presentation.'),
       (?, ?, ?, ?, '11:00:00', '11:45:00', ?, 'completed', 'LinkedIn headshot session, thank you.'),
       (?, ?, ?, ?, '15:00:00', '16:00:00', ?, 'cancelled', 'Rescheduling to next week due to travel.')`,
      [
        cust1.insertId,
        createdProviders[0].providerId,
        createdProviders[0].serviceIds[0].id,
        formatFutureDate(2),
        createdProviders[0].serviceIds[0].price,

        cust1.insertId,
        createdProviders[1].providerId,
        createdProviders[1].serviceIds[0].id,
        formatFutureDate(3),
        createdProviders[1].serviceIds[0].price,

        cust2.insertId,
        createdProviders[2].providerId,
        createdProviders[2].serviceIds[0].id,
        formatFutureDate(-4),
        createdProviders[2].serviceIds[0].price,

        cust1.insertId,
        createdProviders[4].providerId,
        createdProviders[4].serviceIds[0].id,
        formatFutureDate(-2),
        createdProviders[4].serviceIds[0].price,
      ]
    );
  });

  console.log('Database seeded successfully with demo customers, providers, services, availability, and appointments.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Database seed failed:', err.message);
      process.exit(1);
    });
}
