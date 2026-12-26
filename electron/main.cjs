const { app, BrowserWindow, shell } = require('electron');
const express = require('express');
const path = require('node:path');

const appServer = express();
const webRoot = path.resolve(__dirname, '../dist');

appServer.use('/api', (_request, response) => {
  response.status(503).json({
    error: 'The BTG Online API server is not configured for this desktop build.',
  });
});
appServer.use(express.static(webRoot));
appServer.get('*', (_request, response) => {
  response.sendFile(path.join(webRoot, 'index.html'));
});

let server;

function createWindow(port) {
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  const appOrigin = `http://127.0.0.1:${port}`;

  window.webContents.on('will-navigate', (event, url) => {
    if (new URL(url).origin !== appOrigin) {
      event.preventDefault();
      void shell.openExternal(url);
    }
  });
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (new URL(url).origin !== appOrigin) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });
  void window.loadURL(appOrigin);
}

app.whenReady().then(() => {
  server = appServer.listen(0, '127.0.0.1', () => {
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Could not determine the local web server port.');
    }
    createWindow(address.port);
  });
  server.on('error', (error) => {
    console.error('Failed to start the local app server:', error);
    app.quit();
  });
});

app.on('before-quit', () => {
  server?.close();
});
