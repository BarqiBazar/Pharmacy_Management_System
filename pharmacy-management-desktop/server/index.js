/**
 * @module ServerSetup
 * @version 1.0.1
 * 
 * @description
 * This module sets up and manages the server for the application. It determines the base path 
 * depending on the environment (Electron or standalone), loads environment variables, adjusts 
 * require paths for production, and sets up routes, middleware, and server lifecycle methods.
 */

const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');
const macaddress = require('macaddress');

let electronApp;
try {
  const electron = require('electron');
  electronApp = electron.app || electron.remote.app;
} catch (e) {
  console.log('Electron app not available, running in standalone mode');
}

const basePath = electronApp && electronApp.isPackaged
  ? path.join(process.resourcesPath, 'app', 'server')
  : __dirname;

const envPath = path.join(basePath, '.env');
console.log(`Loading .env file from: ${envPath}`);
if (fs.existsSync(envPath)) {
  require('dotenv').config({ path: envPath });
  console.log('.env file loaded successfully');
} else {
  console.log('.env file not found, using default environment variables');
}

const requireFromBase = (modulePath) => {
  return require(path.join(basePath, modulePath));
};

const express = require('express');
const http = require('http');
const { authenticateToken } = requireFromBase('./middlewares/auth');
const { requirePermission } = requireFromBase('./middlewares/guard');
const { writeQueue } = requireFromBase('./middlewares/writeQueue');
const { setupDesignDocs } = requireFromBase('./utils/setupDesignDocs');
const app = express();

const PORT = process.env.PORT || 8888;
let server;

const killProcessOnPort = (port) => {
  try {
    // Get the PID of the process using the port
    const result = execSync(`netstat -ano | findstr :${port}`).toString().trim();
    const lines = result.split('\n');
    if (lines.length > 0) {
      const pid = lines[0].trim().split(/\s+/).pop();
      console.log(`Killing process on port ${port} (PID: ${pid})`);

      // Kill the process by PID
      execSync(`taskkill /PID ${pid} /F`);
      console.log(`Process on port ${port} killed successfully`);
    }
  } catch (error) {
    if (error.message.includes('findstr')) {
      console.log(`No process running on port ${port}`);
    } else {
      console.error(`Error killing process on port ${port}: ${error.message}`);
    }
  }
};

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ limit: '5mb', extended: true }));
app.use(authenticateToken);
app.use(requirePermission);
app.use(writeQueue);

app.get('/', (req, res) => {
  console.log(req.user.permissions);
  res.json({ message: 'Hello world' });
});

// get mac for client
app.get('/get-mac', (req, res) => {
  macaddress.one((err, mac) => {
    if (err) {
      console.error("Error fetching MAC address:", err);
      return res.status(500).json({ message: "Unable to retrieve MAC address" });
    }

    res.status(200).json({ macAddress: mac });
  });
});

const routes = [
  './routes/staff.routes',
  './routes/admin.routes',
  './routes/appointment.routes',
  './routes/category.routes',
  './routes/product.routes',
  './routes/patient.routes',
  './routes/settings.routes',
  './routes/distributor.routes',
  './routes/transaction.routes',
  './routes/expense.routes',
  './routes/expensecategory.routes',
  './routes/stock.routes',
  './routes/stockHistory.routes',
  './routes/procedure.routes',
  './routes/reports.routes',
  './routes/disease.routes',
  './routes/doctor.routes',
  './routes/backup.routes',
  './routes/cloudSync.routes',
];

routes.forEach(route => app.use('/', requireFromBase(route)));

async function startServer() {
  console.log('Starting server...');

  try {
    console.log('Setting up design docs...');
    await setupDesignDocs();
    console.log('Design docs setup complete');

    // Start the local backup scheduler (auto daily/weekly/monthly backups).
    try {
      const { startScheduler } = requireFromBase('./utils/backup');
      startScheduler();
    } catch (e) {
      console.error(`Failed to start backup scheduler: ${e.message}`);
    }

    server = http.createServer(app);
    return new Promise((resolve, reject) => {
      server.listen(PORT, () => {
        console.log(`Server is running on http://localhost:${PORT}`);
        resolve();
      });
      server.on('error', (error) => {
        console.error(`Server failed to start: ${error.message}`);
        reject(error);
      });
    });
  } catch (error) {
    console.error(`Error starting server: ${error.message}`);
    console.error(error.stack);
    throw error;
  }
}

function stopServer(killProcess = false) {
  return new Promise((resolve, reject) => {
    if (server) {
      console.log('Shutting down server...');
      server.close((err) => {
        if (err) {
          console.error(`Error closing server: ${err.message}`);
          reject(err);
        } else {
          console.log('Server shut down successfully');
          if (killProcess) {
            killProcessOnPort(PORT);
          }
          resolve();
        }
      });
    } else {
      console.log('No server instance to stop');
      resolve();
    }
  });
}

module.exports = { startServer, stopServer };