require('dns').setServers(['8.8.8.8', '1.1.1.1']);
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

async function seed() {
  const mongodbUri = process.env.MONGODB_URI;
  const adminName = process.env.ADMIN_NAME;
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!mongodbUri || !adminName || !adminEmail || !adminPassword) {
    console.error('Missing required env vars: MONGODB_URI, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD');
    process.exit(1);
  }

  const normalizedEmail = adminEmail.trim().toLowerCase();

  await mongoose.connect(mongodbUri, { serverSelectionTimeoutMS: 5000 });

  try {
    const existing = await User.findOne({ email: normalizedEmail }).lean();
    if (existing) {
      console.log('Admin already exists');
      return;
    }

    const passwordHash = await User.hashPassword(adminPassword);
    await User.create({
      name: adminName.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'admin',
      interests: [],
    });

    console.log(`Admin user created for ${normalizedEmail}`);
  } finally {
    await mongoose.disconnect();
  }
}

seed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
