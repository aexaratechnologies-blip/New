import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { DIALOGUE_CUES } from './src/film/timeline.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ttsCache = new Map<string, Buffer>();
const ttsInFlight = new Map<string, Promise<Buffer | null>>();

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function synthesizeCueAudio(cueId: string): Promise<Buffer | null> {
  const cached = ttsCache.get(cueId);
  if (cached) return cached;

  const inflight = ttsInFlight.get(cueId);
  if (inflight) return inflight;

  const cue = DIALOGUE_CUES.find((c) => c.id === cueId);
  if (!cue) return null;

  const ai = getGeminiClient();
  if (!ai) return null;

  const task = (async () => {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cue.hindiText,
                speechMetadata: {
                  style: cue.voiceStyle,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: cue.voiceName,
              },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) return null;

      const wavBuffer = Buffer.from(base64Audio, 'base64');
      ttsCache.set(cueId, wavBuffer);
      return wavBuffer;
    } catch (err) {
      console.error(`[TTS] Failed for ${cueId}:`, err instanceof Error ? err.message : err);
      return null;
    } finally {
      ttsInFlight.delete(cueId);
    }
  })();

  ttsInFlight.set(cueId, task);
  return task;
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, ttsReady: Boolean(getGeminiClient()) });
  });

  app.get('/api/tts/:cueId', async (req, res) => {
    const { cueId } = req.params;
    const cue = DIALOGUE_CUES.find((c) => c.id === cueId);
    if (!cue) {
      res.status(404).json({ error: 'Unknown dialogue cue' });
      return;
    }

    const wavBuffer = await synthesizeCueAudio(cueId);
    if (!wavBuffer) {
      res.status(503).json({ error: 'Voiceover synthesis unavailable' });
      return;
    }

    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(wavBuffer);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Room No. 309 screening server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
