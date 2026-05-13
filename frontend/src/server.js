

const express = require('express');
const axios = require('axios');
const path = require('path');
require('dotenv').config();

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// ── Read backend URL from VCAP_SERVICES (User Provided Service) ───────────
function getBackendURL() {
  if (process.env.VCAP_SERVICES) {
    console.log('[frontend] Parsing backend URL from VCAP_SERVICES...');
    const vcap = JSON.parse(process.env.VCAP_SERVICES);

    // User Provided Service is under "user-provided" key
    const userProvided = vcap['user-provided'];
    if (userProvided && userProvided.length > 0) {
      const backendConfig = userProvided.find(s => s.name === 'backend-config');
      if (backendConfig && backendConfig.credentials && backendConfig.credentials.backend_url) {
        const url = backendConfig.credentials.backend_url;
        console.log(`[frontend] Backend URL from UPS: ${url}`);
        return url;
      }
    }
    throw new Error('Could not find "backend-config" User Provided Service in VCAP_SERVICES');
  }

  // ── Locally if i want to access instead of vcap─────────────────────────────────────────
  const localUrl = process.env.BACKEND_URL || 'http://localhost:3001';
  console.log(`[frontend] Local mode — using BACKEND_URL: ${localUrl}`);
  return localUrl;
}

const BACKEND_URL = getBackendURL();

// ── Expose backend URL to the frontend HTML (injected via /config endpoint)
app.get('/config', (req, res) => {
  res.json({ backendConfigured: true, timestamp: new Date() });
});

// ── Proxy routes (server-side calls to backend) ───────────────────────────
// These avoid CORS issues by routing through the frontend server.

app.get('/proxy/books', async (req, res) => {
  try {
    const { search } = req.query;
    const url = search ? `${BACKEND_URL}/api/books?search=${encodeURIComponent(search)}` : `${BACKEND_URL}/api/books`;
    const { data } = await axios.get(url);
    res.json(data);
  } catch (err) {
    res.status(err.response?.status || 500).json({ success: false, error: err.message });
  }
});

app.get('/proxy/books/:id', async (req, res) => {
  try {
    const { data } = await axios.get(`${BACKEND_URL}/api/books/${req.params.id}`);
    res.json(data);
  } catch (err) {
    res.status(err.response?.status || 500).json({ success: false, error: err.message });
  }
});

app.post('/proxy/books', async (req, res) => {
  try {
    const { data } = await axios.post(`${BACKEND_URL}/api/books`, req.body);
    res.status(201).json(data);
  } catch (err) {
    res.status(err.response?.status || 500).json({ success: false, error: err.response?.data?.error || err.message });
  }
});

app.put('/proxy/books/:id', async (req, res) => {
  try {
    const { data } = await axios.put(`${BACKEND_URL}/api/books/${req.params.id}`, req.body);
    res.json(data);
  } catch (err) {
    res.status(err.response?.status || 500).json({ success: false, error: err.response?.data?.error || err.message });
  }
});

app.delete('/proxy/books/:id', async (req, res) => {
  try {
    const { data } = await axios.delete(`${BACKEND_URL}/api/books/${req.params.id}`);
    res.json(data);
  } catch (err) {
    res.status(err.response?.status || 500).json({ success: false, error: err.message });
  }
});

// ── Serve index.html for all other routes ─────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// ── Start ──────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000; // CF provides PORT via env variable

app.listen(PORT, () => {
  console.log(`[library-frontend] Listening on port ${PORT}`);
  console.log(`[library-frontend] Backend URL: ${BACKEND_URL}`);
});
