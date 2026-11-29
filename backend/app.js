const dotenv = require('dotenv');

// Loaded before the other modules, which read the environment when imported
// (utils/auth reads AUTH_SECRET).
dotenv.config({ quiet: true });

const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const boardRoutes = require('./routes/boardRoutes');
const { getFile } = require('./controllers/fileController');
const { notFound, errorHandler } = require('./middleware/errors');

const app = express();

// MongoDB rejects documents over 16 MB, so a saved board has to stay below
// that. Vercel Functions also cap request bodies at 4.5 MB, so the limit is
// lower there and oversized saves still get a readable JSON 413.
const JSON_LIMIT = process.env.JSON_LIMIT || (process.env.VERCEL ? '4mb' : '10mb');

// CORS: set CORS_ORIGIN to a comma-separated list of allowed origins
// (e.g. https://your-frontend.vercel.app). Unset = allow all.
const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean);

app.use(cors(allowedOrigins.length ? { origin: allowedOrigins } : undefined));
app.use(express.json({ limit: JSON_LIMIT }));

app.get('/', (req, res) => {
  res.send('GFG Draw API is running');
});

// Ensure the database is connected before handling API requests (on
// serverless hosts each cold start connects here).
app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error(`MongoDB connection failed: ${error.message}`);
    res.status(503).json({ message: 'Database unavailable' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/boards', boardRoutes);
app.get('/api/files/:key', getFile);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
