const dotenv = require('dotenv');

// Loaded before the other modules, which read the environment when imported.
dotenv.config();

const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const boardRoutes = require('./routes/boardRoutes');
const { getFile } = require('./controllers/fileController');
const { notFound, errorHandler } = require('./middleware/errors');

const app = express();
// 5000 collides with the macOS AirPlay Receiver.
const PORT = process.env.PORT || 5050;
// MongoDB rejects documents over 16 MB, so a saved board has to stay below that.
const JSON_LIMIT = process.env.JSON_LIMIT || '10mb';

const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors(allowedOrigins.length > 0 ? { origin: allowedOrigins } : undefined));
app.use(express.json({ limit: JSON_LIMIT }));

app.get('/', (req, res) => {
  res.send('GFG Draw API is running');
});

app.use('/api/auth', authRoutes);
app.use('/api/boards', boardRoutes);
app.get('/api/files/:key', getFile);

app.use(notFound);
app.use(errorHandler);

const startServer = async () => {
  await connectDB();

  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

startServer();
