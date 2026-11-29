// Local development entry point. On Vercel, api/index.js is used instead.
const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 5000;

connectDB()
  .catch((error) => {
    console.error(`MongoDB connection failed: ${error.message}`);
  })
  .finally(() => {
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  });
