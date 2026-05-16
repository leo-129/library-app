

const express = require('express');//server tool kit
const cors = require('cors');
require('dotenv').config();//access the .env file for locally running the app

const { initDB } = require('./src/db');
const bookRoutes = require('./src/routes/books');
//----initialization---
const app = express();


app.use(cors());
app.use(express.json());

//health endpoint 
app.get('/health', (req, res) => {
  res.json({ status: 'UP', service: 'library-backend', timestamp: new Date() });
});

app.use('/api/books', bookRoutes);


app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use((err, req, res, next) => {
  console.error('[ERROR]', err.message);
  res.status(500).json({ error: 'Internal server error', details: err.message });
});


const PORT = process.env.PORT || 3001; // CF

(async () => {
  try {
    await initDB();
    app.listen(PORT, () => {
      console.log(`[library-backend] Listening on port ${PORT}`);
    });
  } catch (err) {
    console.error('[FATAL] Failed to start server:', err.message);
    process.exit(1);
  }
})();
