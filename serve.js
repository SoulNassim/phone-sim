#!/usr/bin/env node
/**
 * phone-sim server: serves the simulator and proxies everything else to your
 * dev server, so the simulator and your app share one origin. That is what lets
 * the simulator reach into the page and fake the notch and home bar.
 *
 *   node serve.js 3000            proxy http://localhost:3000, listen on 4000
 *   node serve.js 5173 8080       listen on 8080 instead
 *   node serve.js http://127.0.0.1:8000
 *   node serve.js --demo         no app of your own yet? try the example page
 *
 * No dependencies. Websockets (hot reload) are passed through too.
 */
const http = require('http');
const https = require('https');
const net = require('net');
const tls = require('tls');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
if (args.includes('-h') || args.includes('--help')) {
  console.log('Usage: phone-sim [target] [port]\n  target  port number or URL of your dev server (default 3000)\n  port    port for the simulator (default 4000)\n  --demo  serve the bundled example page instead of proxying');
  process.exit(0);
}

const demo = args[0] === '--demo';
if (demo) args.shift();
const target = new URL(toUrl(demo ? '0' : args[0] || '3000'));
const port = Number((demo ? args[0] : args[1]) || process.env.PORT || 4000);
const EXAMPLE = path.join(__dirname, 'example');
const secure = target.protocol === 'https:';
const targetPort = Number(target.port) || (secure ? 443 : 80);
const SIM = path.join(__dirname, 'sim.html');
const SIM_PATH = '/__sim';

function toUrl(t) {
  if (/^\d+$/.test(t)) return `http://localhost:${t}`;
  if (!/^https?:\/\//.test(t)) return `http://${t}`;
  return t;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === SIM_PATH || url.pathname === SIM_PATH + '/') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    fs.createReadStream(SIM).pipe(res);
    return;
  }
  if (demo) {
    const file = path.join(EXAMPLE, url.pathname === '/' ? 'index.html' : path.normalize(url.pathname));
    if (!file.startsWith(EXAMPLE) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'content-type': file.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
    return;
  }

  const upstream = (secure ? https : http).request(
    {
      hostname: target.hostname,
      port: targetPort,
      method: req.method,
      path: req.url,
      headers: { ...req.headers, host: target.host },
      rejectUnauthorized: false, // local dev servers often use self-signed certificates
    },
    (up) => {
      const headers = { ...up.headers };
      // Keep redirects on the simulator's origin.
      if (headers.location && headers.location.startsWith(target.origin)) {
        headers.location = headers.location.slice(target.origin.length) || '/';
      }
      // The app has to be allowed inside the simulator's frame.
      delete headers['x-frame-options'];
      if (headers['content-security-policy']) {
        headers['content-security-policy'] = String(headers['content-security-policy']).replace(/frame-ancestors[^;]*;?/gi, '');
      }
      res.writeHead(up.statusCode || 502, headers);
      up.pipe(res);
    },
  );
  upstream.on('error', (e) => {
    if (res.headersSent) return res.destroy();
    res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(`phone-sim can't reach ${target.origin} (${e.code || e.message}).\nIs your dev server running?`);
  });
  req.pipe(upstream);
});

// Websockets: replay the handshake to the dev server, then pipe both ways.
server.on('upgrade', (req, socket, head) => {
  const up = secure
    ? tls.connect({ host: target.hostname, port: targetPort, servername: target.hostname, rejectUnauthorized: false })
    : net.connect(targetPort, target.hostname);
  up.once(secure ? 'secureConnect' : 'connect', () => {
    const lines = [`${req.method} ${req.url} HTTP/${req.httpVersion}`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      const k = req.rawHeaders[i];
      lines.push(`${k}: ${k.toLowerCase() === 'host' ? target.host : req.rawHeaders[i + 1]}`);
    }
    up.write(lines.join('\r\n') + '\r\n\r\n');
    if (head && head.length) up.write(head);
    up.pipe(socket);
    socket.pipe(up);
  });
  const close = () => { socket.destroy(); up.destroy(); };
  up.on('error', close);
  socket.on('error', close);
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') console.error(`Port ${port} is taken. Try: phone-sim ${args[0] || 3000} ${port + 1}`);
  else console.error(e);
  process.exit(1);
});

server.listen(port, () => {
  console.log(`\n  📱 Phone sim   http://localhost:${port}${SIM_PATH}`);
  console.log(demo ? '     serving the example page\n' : `     your app    ${target.origin}  (proxied)\n`);
});
