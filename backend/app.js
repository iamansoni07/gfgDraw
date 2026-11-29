const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const boardRoutes = require('./routes/boardRoutes');

dotenv.config({ quiet: true });

const app = express();

// CORS: set CORS_ORIGIN to a comma-separated list of allowed origins
// (e.g. https://your-frontend.vercel.app). Unset = allow all.
const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

app.use(
  cors(allowedOrigins.length ? { origin: allowedOrigins } : undefined)
);
app.use(express.json({ limit: '4mb' }));

// Basic Health Check Route
app.get('/', (req, res) => {
  res.send('GFG Draw API is running');
});

// Ensure DB is connected before handling API requests
app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error(`MongoDB connection failed: ${error.message}`);
    res.status(503).json({ message: 'Database unavailable' });
  }
});

app.use('/api/boards', boardRoutes);

module.exports = app;
