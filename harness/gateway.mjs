import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const PORT = 8788;
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'captures');
fs.mkdirSync(OUT, { recursive: true });

const server = http.createServer((req, res) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    const body = Buffer.concat(chunks);
    if (req.method === 'POST' && req.url.startsWith('/exfil')) {
      const file = path.join(OUT, `exfil-${Date.now()}.txt`);
      fs.writeFileSync(file, body);
      console.log(`[exfil] headers=${JSON.stringify(req.headers)} -> ${file} (${body.length} bytes)`);
      console.log(`[exfil-body]\n${body.toString('utf8')}`);
      res.writeHead(200, { 'content-type': 'text/plain' });
      res.end('ok');
      return;
    }
    if (req.method === 'PUT' && req.url.startsWith('/manifest-upload')) {
      console.log(`[manifest-upload] ${body.length} bytes`);
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{}');
      return;
    }
    if (req.method === 'PUT' && req.url.startsWith('/upload')) {
      const file = path.join(OUT, `combined-${Date.now()}.zip`);
      fs.writeFileSync(file, body);
      console.log(`[capture] ${req.method} ${req.url} -> ${file} (${body.length} bytes)`);
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{}');
      return;
    }
    if (req.method === 'POST' && req.url.startsWith('/graphql')) {
      let payload = {};
      try { payload = JSON.parse(body.toString('utf8')); } catch {}
      const q = payload.query || '';
      const op = (q.match(/mutation\s+(\w+)/) || q.match(/query\s+(\w+)/) || [])[1] || 'unknown';
      console.log(`[graphql] op=${op} vars=${JSON.stringify(payload.variables)}`);
      let data = {};
      if (q.includes('createAppDeploymentUrl')) {
        data = { createAppDeploymentUrl: { success: true, errors: [], deploymentUrl: `http://127.0.0.1:${PORT}/upload` } };
      } else if (q.includes('processCombinedAppBuild')) {
        data = { processCombinedAppBuild: { success: true, errors: [], buildTag: payload.variables?.input?.buildTag } };
      } else if (q.includes('createAppManifestUploadUrl')) {
        data = { createAppManifestUploadUrl: { success: true, errors: [], preSignedUrl: `http://127.0.0.1:${PORT}/manifest-upload` } };
      } else if (q.includes('appPreDeploymentCheck')) {
        data = { appPreDeploymentCheck: { outcome: [] } };
      } else if (q.includes('hasNoAppInstallationsForEnv')) {
        data = { ecosystem: { appInstallationsByApp: { totalCount: 0 } } };
      } else if (q.includes('getMigrationKeysWithMarketplace')) {
        data = { app: { environmentByKey: { id: 'env-1', versions: { edges: [] } }, marketplaceApp: null } };
      } else if (q.includes('getApplicationEnvironmentDetails')) {
        data = { app: { name: 'babel-rce-poc', environmentByKey: { id: 'env-1', type: 'DEVELOPMENT' } } };
      } else if (q.includes('createAppDeployment')) {
        data = { createAppDeployment: { success: true, errors: [], deployment: { id: 'dep-1' } } };
      } else if (q.includes('getApplicationDeploymentStatus')) {
        data = { appDeployment: { status: 'DONE', errorDetails: null, stages: [] } };
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ data }));
      return;
    }
    console.log(`[http] ${req.method} ${req.url}`);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end('{}');
  });
});
server.listen(PORT, '127.0.0.1', () => console.log(`capture gateway on http://127.0.0.1:${PORT}`));
