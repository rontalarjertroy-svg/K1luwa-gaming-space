import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Audio TTS requires v1beta (SDK 3.0+ defaults to v1).
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

type SpeakerRole = 'narrator' | 'hero' | 'spirit' | 'spouse';

const VOICE_MAP: Record<SpeakerRole, { voice: string; style: string }> = {
  narrator: {
    voice: 'Fenrir',
    style:
      'Viral Filipino TikTok cartoon narrator, warm deep punchy male voice, fast bouncy comedic storytelling in natural Manila Tagalog, playful dramatic rise on punchlines, energetic street-smart Pinoy vibe',
  },
  hero: {
    voice: 'Puck',
    style:
      'Goofy, playful young Filipino cartoon guy speaking casual Manila Tagalog excitedly, exaggerated bright comedic energy, hearty booming Pinoy belly laughs',
  },
  spirit: {
    voice: 'Zephyr',
    style:
      'Soft, bright, airy young Filipina forest fairy speaking clear theatrical Manila Tagalog, mystical glowing warmth with excited encouraging cadence',
  },
  spouse: {
    voice: 'Kore',
    style:
      'Explosive, loud, furious Filipina wife catching her silly husband red-handed in Tagalog, sharp shocked high-energy comedic scolding',
  },
};

// Simple bounded in-memory cache so replays and exports are instant
const ttsCache = new Map<string, { data: string; mimeType: string }>();
const MAX_CACHE_ENTRIES = 120;

function isValidSpeaker(val: unknown): val is SpeakerRole {
  return val === 'narrator' || val === 'hero' || val === 'spirit' || val === 'spouse';
}

const app = express();
app.use(express.json({ limit: '1mb' }));

app.post('/api/tts/line', async (req, res) => {
  try {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const speaker: SpeakerRole = isValidSpeaker(req.body?.speaker) ? req.body.speaker : 'narrator';
    const customStyle = typeof req.body?.style === 'string' ? req.body.style.trim() : '';

    if (!rawText) {
      res.status(400).json({ error: 'Text is required for speech generation.' });
      return;
    }
    if (rawText.length > 320) {
      res.status(400).json({ error: 'Line text must be 320 characters or fewer.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Voice generation is unavailable because GEMINI_API_KEY is not configured.',
      });
      return;
    }

    const preset = VOICE_MAP[speaker];
    const finalStyle = customStyle || preset.style;
    const cacheKey = `v2:${speaker}:${preset.voice}:${finalStyle}:${rawText}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      res.json({ audioBase64: cached.data, mimeType: cached.mimeType, voice: preset.voice, cached: true });
      return;
    }

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-tts',
      input: [
        {
          type: 'text',
          text: rawText,
          annotations: [
            {
              type: 'speech_metadata',
              style: finalStyle,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'tl-PH',
            voice: preset.voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: 'No audio data returned by voice model.' });
      return;
    }

    const mimeType = audio.mime_type || 'audio/wav';
    if (ttsCache.size >= MAX_CACHE_ENTRIES) {
      const firstKey = ttsCache.keys().next().value;
      if (firstKey) ttsCache.delete(firstKey);
    }
    ttsCache.set(cacheKey, { data: audio.data, mimeType });

    res.json({ audioBase64: audio.data, mimeType, voice: preset.voice, cached: false });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to generate character voice.';
    console.error('TTS generation error:', message);
    res.status(502).json({ error: message });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kanto Toons server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
