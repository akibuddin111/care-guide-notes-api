const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const connectDB = require('./config/db');
const asyncHandler = require('./utils/asyncHandler');
const apiRoutes = require('./routes');
const errorHandler = require('./middleware/error');

const app = express();

// Trust Vercel's proxy so req.ip and rate limiting read client IPs accurately
app.set('trust proxy', 1);

app.use(helmet());

const allowedOrigins = env.corsOrigin
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const corsOptions = {
  origin(origin, callback) {
    // Allow non-browser clients (curl, server-to-server) with no Origin header
    if (!origin) {
      return callback(null, true);
    }
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    if (env.nodeEnv !== 'production' && /^http:\/\/localhost(:\d+)?$/.test(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
};

app.use(cors(corsOptions));
app.use(express.json());

// Reuse cached Mongoose connection on every serverless invocation
app.use(
  asyncHandler(async (req, res, next) => {
    await connectDB();
    next();
  })
);

app.use('/api', apiRoutes);

app.use(errorHandler);

module.exports = app;
