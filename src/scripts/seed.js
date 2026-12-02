require('dns').setServers(['8.8.8.8', '1.1.1.1']);
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Note = require('../models/Note');
const Post = require('../models/Post');

const SAMPLE_USERS = [
  { name: 'Alice Rahman', email: 'alice@example.test', interests: ['chess', 'reading'] },
  { name: 'Bob Karim', email: 'bob@example.test', interests: ['chess', 'hiking', 'music'] },
  { name: 'Carol Ahmed', email: 'carol@example.test', interests: ['cooking', 'travel', 'reading'] },
  { name: 'Dave Hossain', email: 'dave@example.test', interests: ['hiking', 'travel'] },
  { name: 'Erin Sultana', email: 'erin@example.test', interests: ['music', 'cooking', 'chess'] },
];

const DEMO_USER_NOTES = [
  { title: 'Project Kickoff Notes', content: 'Review API indexing plan and aggregation pipeline stages.' },
  { title: 'Reading List', content: 'Designing Data-Intensive Applications, chapters 3 and 7.' },
  { title: 'Weekend Chess Prep', content: 'Practice endgames and review Sicilian Defense lines.' },
];

const ADMIN_NOTES = [
  { title: 'Operations Checklist', content: 'Verify Atlas indexes and serverless connection caching.' },
  { title: 'Release Notes', content: 'JWT auth, RBAC, and paginated endpoints are live.' },
];

const DEMO_USER_POSTS = [
  'Just wrapped up indexing notes by owner and _id descending.',
  'MongoDB $lookup with an inner pipeline keeps post pagination clean.',
  'Reading about B-tree compound indexes today.',
  'Played three rapid chess games this evening.',
  'Always verify query plans with explain("executionStats").',
  'Testing out the new secure notes platform.',
];

function buildSamplePosts(name) {
  return [
    `Hello from ${name}! Excited to try out this platform.`,
    `${name} sharing a quick update on today's interests.`,
  ];
}

async function seed() {
  const mongodbUri = process.env.MONGODB_URI;
  const adminName = process.env.ADMIN_NAME;
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!mongodbUri || !adminName || !adminEmail || !adminPassword) {
    console.error('Missing required env vars: MONGODB_URI, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD');
    process.exit(1);
  }

  const summary = {
    usersCreated: 0,
    usersSkipped: 0,
    notesCreated: 0,
    notesSkippedOwners: 0,
    postsCreated: 0,
    postsSkippedAuthors: 0,
  };

  await mongoose.connect(mongodbUri, { serverSelectionTimeoutMS: 5000 });

  try {
    console.log(`Target database: ${mongoose.connection.name}`);

    // 1. Demo admin
    const normalizedAdminEmail = adminEmail.trim().toLowerCase();
    let adminUser = await User.findOne({ email: normalizedAdminEmail }).lean();
    if (adminUser) {
      console.log('Admin already exists');
      summary.usersSkipped += 1;
    } else {
      const passwordHash = await User.hashPassword(adminPassword);
      adminUser = await User.create({
        name: adminName.trim(),
        email: normalizedAdminEmail,
        passwordHash,
        role: 'admin',
        interests: [],
      });
      summary.usersCreated += 1;
    }

    // 2. Demo user & sample data
    const demoName = process.env.DEMO_USER_NAME;
    const demoEmail = process.env.DEMO_USER_EMAIL;
    const demoPassword = process.env.DEMO_USER_PASSWORD;

    if (!demoName || !demoEmail || !demoPassword) {
      console.log('Skipping demo user and sample data: DEMO_USER_NAME, DEMO_USER_EMAIL, or DEMO_USER_PASSWORD missing');
    } else {
      const normalizedDemoEmail = demoEmail.trim().toLowerCase();
      let demoUser = await User.findOne({ email: normalizedDemoEmail }).lean();
      if (demoUser) {
        summary.usersSkipped += 1;
      } else {
        const passwordHash = await User.hashPassword(demoPassword);
        demoUser = await User.create({
          name: demoName.trim(),
          email: normalizedDemoEmail,
          passwordHash,
          role: 'user',
          interests: ['chess', 'reading'],
        });
        summary.usersCreated += 1;
      }

      // 3. Five sample users
      const sampleUserDocs = [];
      for (const spec of SAMPLE_USERS) {
        let existing = await User.findOne({ email: spec.email }).lean();
        if (existing) {
          summary.usersSkipped += 1;
        } else {
          const passwordHash = await User.hashPassword(demoPassword);
          existing = await User.create({
            name: spec.name,
            email: spec.email,
            passwordHash,
            role: 'user',
            interests: spec.interests,
          });
          summary.usersCreated += 1;
        }
        sampleUserDocs.push(existing);
      }

      // 4. Sample notes (only for owners with none yet)
      const demoHasNotes = await Note.exists({ owner: demoUser._id });
      if (demoHasNotes) {
        summary.notesSkippedOwners += 1;
      } else {
        await Note.insertMany(DEMO_USER_NOTES.map((n) => ({ ...n, owner: demoUser._id })));
        summary.notesCreated += DEMO_USER_NOTES.length;
      }

      const adminHasNotes = await Note.exists({ owner: adminUser._id });
      if (adminHasNotes) {
        summary.notesSkippedOwners += 1;
      } else {
        await Note.insertMany(ADMIN_NOTES.map((n) => ({ ...n, owner: adminUser._id })));
        summary.notesCreated += ADMIN_NOTES.length;
      }

      // 5. Sample posts (only for authors with none yet)
      const demoHasPosts = await Post.exists({ author: demoUser._id });
      if (demoHasPosts) {
        summary.postsSkippedAuthors += 1;
      } else {
        await Post.insertMany(DEMO_USER_POSTS.map((content) => ({ author: demoUser._id, content })));
        summary.postsCreated += DEMO_USER_POSTS.length;
      }

      for (const u of sampleUserDocs) {
        const hasPosts = await Post.exists({ author: u._id });
        if (hasPosts) {
          summary.postsSkippedAuthors += 1;
        } else {
          const posts = buildSamplePosts(u.name);
          await Post.insertMany(posts.map((content) => ({ author: u._id, content })));
          summary.postsCreated += posts.length;
        }
      }
    }

    console.log('Seed summary:', summary);
  } finally {
    await mongoose.disconnect();
  }
}

seed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
