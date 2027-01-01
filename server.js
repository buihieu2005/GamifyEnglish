import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  generateWithGemini,
  normalizeStyleId,
  synthesizeSceneVector,
} from './server/aiVectorService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.join(__dirname, 'dist');

const firebaseConfigPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));

if (getApps().length === 0) {
  initializeApp({ projectId: firebaseConfig.projectId });
}

const adminAuth = getAuth();

const app = express();
const port = Number(process.env.PORT || 8080);
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.disable('x-powered-by');
app.use(express.json({ limit: '128kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', app: 'GamifyEnglish' });
});

app.get('/api/ai/status', (_req, res) => {
  res.json({
    serverGeminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    model: 'gemini-helium',
  });
});

app.post('/api/ai/generate-vector', async (req, res) => {
  const authHeader = req.get('authorization') || '';
  let verifiedUid = null;

  if (authHeader.startsWith('Bearer ')) {
    const idToken = authHeader.slice(7).trim();
    if (!idToken) {
      res.status(401).json({ error: 'Missing authentication token.' });
      return;
    }
    try {
      const decoded = await adminAuth.verifyIdToken(idToken);
      verifiedUid = decoded.uid;
    } catch {
      res.status(401).json({ error: 'Invalid or expired authentication token.' });
      return;
    }
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const sentence = String(body.sentence || '').trim().slice(0, 300);
  if (!sentence) {
    res.status(400).json({ error: 'Please provide an English sentence first.' });
    return;
  }

  const style = normalizeStyleId(String(body.style || 'flat-editorial'));
  const customTweak = String(body.customTweak || '').trim().slice(0, 200);
  const existingNote = String(body.existingNote || '').trim().slice(0, 400);
  const variation = Number.isFinite(Number(body.variation))
    ? Math.max(0, Math.min(100, Math.trunc(Number(body.variation))))
    : 0;

  const userSuppliedKey = (req.get('x-gemini-api-key') || '').trim();
  const serverKey = (process.env.GEMINI_API_KEY || '').trim();
  const effectiveKey = serverKey || (verifiedUid && userSuppliedKey ? userSuppliedKey : '');

  if (userSuppliedKey && !verifiedUid) {
    res.status(401).json({
      error: 'Please sign in with Google before using a personal Gemini API key.',
    });
    return;
  }

  if (effectiveKey) {
    try {
      const result = await generateWithGemini({
        apiKey: effectiveKey,
        sentence,
        style,
        customTweak,
        existingNote,
      });
      res.json(result);
      return;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gemini vector generation failed.';
      // If user supplied their own key, surface the exact actionable error rather than hiding it.
      if (userSuppliedKey && !serverKey) {
        res.status(502).json({
          error: `Gemini generation failed: ${message}`,
        });
        return;
      }
      console.error('Gemini generation error, falling back to Instant Scene:', message);
    }
  }

  const synthesized = synthesizeSceneVector({
    sentence,
    style,
    customTweak,
    variation,
  });
  res.json(synthesized);
});

app.use(
  express.static(distDir, {
    maxAge: '1h',
    index: false,
  })
);

app.get('*', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

app.listen(port, host, () => {
  console.log(`GamifyEnglish listening at http://localhost:${port}`);
});
