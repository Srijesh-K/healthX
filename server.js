const { createServer } = require('http');
const next = require('next');
const { Server } = require('socket.io');
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
const { startEscalationWatcher } = require('./lib/escalation');

// Load environment variables from .env
function loadEnv() {
  const envPath = path.resolve(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
    content.split('\n').forEach(line => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#')) {
        const idx = trimmed.indexOf('=');
        if (idx !== -1) {
          const key = trimmed.slice(0, idx).trim();
          const val = trimmed.slice(idx + 1).trim();
          if (!process.env[key]) {
            process.env[key] = val;
          }
        }
      }
    });
  }
}

loadEnv();

const dev = process.env.NODE_ENV !== 'production';
const port = parseInt(process.env.PORT || '3000', 10);
const app = next({ dev, port });
const handle = app.getRequestHandler();

// Create MySQL pool for the server / escalation watcher
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'hospital_availability',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    handle(req, res);
  });

  const io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    // Staff joining their hospital's private channel
    socket.on('join:hospital', (hospitalId) => {
      if (hospitalId) {
        socket.join(`hospital_${hospitalId}`);
      }
    });

    // Dispatcher joining their private response channel
    socket.on('join:dispatcher', (userId) => {
      if (userId) {
        socket.join(`dispatcher_${userId}`);
      }
    });

    // Universal public/city live updates channel
    socket.on('join:city_feed', () => {
      socket.join('city_feed');
    });

    socket.on('leave:hospital', (hospitalId) => {
      if (hospitalId) {
        socket.leave(`hospital_${hospitalId}`);
      }
    });

    socket.on('disconnect', () => {
      // Clean disconnect
    });
  });

  // Make Socket.io instance globally available for Next.js API route handlers
  global.io = io;

  // Start background escalation watcher
  try {
    startEscalationWatcher(pool);
  } catch (err) {
    console.warn('[Server] Could not start escalation watcher:', err.message);
  }

  httpServer.listen(port, () => {
    console.log(`> HealthX Server running on http://localhost:${port}`);
    console.log(`> Socket.io attached and ready.`);
  });
}).catch((err) => {
  console.error('Error starting server:', err);
  process.exit(1);
});
