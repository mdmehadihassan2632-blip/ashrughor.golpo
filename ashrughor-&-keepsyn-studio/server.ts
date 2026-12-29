import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '15mb' }));

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function splitIntoChunks(text: string, chunkSize = 28000): string[] {
  const chunks: string[] = [];
  let index = 0;
  while (index < text.length) {
    let end = Math.min(index + chunkSize, text.length);
    if (end < text.length) {
      const lastNewline = text.lastIndexOf('\n', end);
      if (lastNewline > index + chunkSize * 0.7) {
        end = lastNewline;
      } else {
        const lastSpace = text.lastIndexOf(' ', end);
        if (lastSpace > index + chunkSize * 0.7) {
          end = lastSpace;
        }
      }
    }
    const piece = text.slice(index, end).trim();
    if (piece.length > 0) chunks.push(piece);
    index = end;
  }
  return chunks;
}

const REVIEW_SCHEMA = {
  type: 'object',
  properties: {
    rating: {
      type: 'integer',
      description: 'Story quality rating from 1 to 5 stars based on emotional depth, originality, tension/twist, and YouTube animation potential.',
    },
    recommendedChannel: {
      type: 'string',
      enum: ['ashrughor', 'keepsyn'],
      description: 'Recommended YouTube channel: ashrughor for Bengali/South Asian emotional narratives, keepsyn for English/global narratives.',
    },
    summary: {
      type: 'string',
      description: 'A crisp 2-3 sentence editorial summary written in the same language as the story (Bengali or English).',
    },
    emotionalHook: {
      type: 'string',
      description: 'One compelling sentence describing the strongest emotional hook or opening scene for an animated YouTube video.',
    },
    genre: {
      type: 'string',
      description: 'Short 1-3 word theme/genre label (e.g., Family Drama, Unrequited Love, Mystery, Redemption, Childhood Memory).',
    },
  },
  required: ['rating', 'recommendedChannel', 'summary', 'emotionalHook', 'genre'],
} as const;

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.post('/api/analyze-story', async (req, res) => {
  try {
    const { title = '', text = '', language = 'en', country = '' } = req.body ?? {};
    const cleanText = typeof text === 'string' ? text.trim() : '';

    if (!cleanText || cleanText.length < 20) {
      res.status(400).json({ error: 'Story text is too short to analyze (minimum 20 characters).' });
      return;
    }

    const ai = getGeminiClient();
    const isLong = cleanText.length > 35000;
    let sourceForFinalReview = cleanText;

    if (isLong) {
      const chunks = splitIntoChunks(cleanText, 28000).slice(0, 18);
      const digests: string[] = [];

      // Process chunks in small batches of 3 to stay responsive and avoid rate spikes
      for (let i = 0; i < chunks.length; i += 3) {
        const batch = chunks.slice(i, i + 3);
        const results = await Promise.all(
          batch.map(async (chunk, offset) => {
            const partNum = i + offset + 1;
            const partInteraction = await ai.interactions.create({
              model: 'gemini-helium',
              system_instruction:
                'You are a story editor reading part of a very long personal life story submitted for YouTube animation. Summarize the key events, characters, emotional arc, tension, and twists in 4-6 concise sentences.',
              input: `Part ${partNum} of ${chunks.length}:\n\n${chunk}`,
              generation_config: { thinking_level: 'low' },
              store: false,
            });
            return `[Part ${partNum}]: ${partInteraction.output_text?.trim() || ''}`;
          })
        );
        digests.push(...results);
      }

      sourceForFinalReview =
        `Note: This is a long story (~${cleanText.split(/\s+/).length} words) summarized across ${chunks.length} sequential sections.\n\n` +
        digests.join('\n\n');
    }

    const finalInteraction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: [
        'You are the lead story producer for Ashrughor & Keepsyn Studio, a dual-brand animated YouTube storytelling studio.',
        'Evaluate the submitted story carefully on four dimensions: (1) Emotional Depth, (2) Originality & Authenticity, (3) Narrative Tension/Twist, (4) Visual Animation Potential.',
        'Assign a realistic 1 to 5 star integer rating (5 = extraordinary viral-worthy emotional arc; 4 = strong compelling story; 3 = solid good draft; 2 = needs heavy editing; 1 = very thin/off-topic).',
        'Choose recommendedChannel: "ashrughor" if the story is written in Bengali (বাংলা) or deeply rooted in Bangladeshi/Bengali culture; "keepsyn" if written in English for a global audience.',
        'Write summary and emotionalHook in natural Bengali if the story is primarily Bengali, otherwise in warm natural English.',
      ].join(' '),
      input: [
        `Title: ${title || '(Untitled)'}`,
        `Detected Language: ${language === 'bn' ? 'Bengali' : 'English'}`,
        `Country: ${country || 'Unknown'}`,
        '',
        'Story Content:',
        sourceForFinalReview,
      ].join('\n'),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: REVIEW_SCHEMA,
      },
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const raw = finalInteraction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'Gemini returned an empty review response. Please try again.' });
      return;
    }

    const parsed = JSON.parse(raw) as {
      rating?: number;
      recommendedChannel?: string;
      summary?: string;
      emotionalHook?: string;
      genre?: string;
    };

    const clampedRating = Math.max(1, Math.min(5, Math.round(Number(parsed.rating) || 3)));
    const channel = parsed.recommendedChannel === 'ashrughor' ? 'ashrughor' : 'keepsyn';

    res.json({
      rating: clampedRating,
      recommendedChannel: channel,
      summary: String(parsed.summary || '').slice(0, 1500),
      emotionalHook: String(parsed.emotionalHook || '').slice(0, 600),
      genre: String(parsed.genre || 'Life Story').slice(0, 80),
      chunkedAnalysis: isLong,
      analyzedAt: new Date().toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to analyze story with Gemini.';
    console.error('Error in /api/analyze-story:', message);
    const status = message.includes('GEMINI_API_KEY') ? 500 : 502;
    res.status(status).json({ error: message });
  }
});

interface OgVideoMeta {
  title: string;
  description: string;
  image: string;
  channel: string;
}

const ogCache = new Map<string, { meta: OgVideoMeta | null; expiresAt: number }>();

function loadFirebasePublicConfig(): { projectId: string; databaseId: string } | null {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
      projectId?: string;
      firestoreDatabaseId?: string;
    };
    if (!raw.projectId) return null;
    return {
      projectId: raw.projectId,
      databaseId: raw.firestoreDatabaseId || '(default)',
    };
  } catch {
    return null;
  }
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function extractFirestoreString(fields: Record<string, { stringValue?: string }>, key: string): string {
  return fields[key]?.stringValue ? String(fields[key].stringValue).trim() : '';
}

async function fetchVideoOgMeta(slug: string): Promise<OgVideoMeta | null> {
  const clean = slug.trim().slice(0, 128);
  if (!clean || !/^[a-zA-Z0-9_-]+$/.test(clean)) return null;

  const cached = ogCache.get(clean);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.meta;
  }

  const fbCfg = loadFirebasePublicConfig();
  if (!fbCfg) return null;

  const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbCfg.projectId)}/databases/${encodeURIComponent(fbCfg.databaseId)}/documents`;

  const parseFields = (fields?: Record<string, { stringValue?: string; booleanValue?: boolean }>): OgVideoMeta | null => {
    if (!fields) return null;
    if (fields.published?.booleanValue !== true) return null;
    const youtubeId = extractFirestoreString(fields, 'youtubeId');
    if (!/^[a-zA-Z0-9_-]{11}$/.test(youtubeId)) return null;
    const titleBn = extractFirestoreString(fields, 'titleBn');
    const titleEn = extractFirestoreString(fields, 'titleEn');
    const channel = extractFirestoreString(fields, 'channel') === 'keepsyn' ? 'Keepsyn' : 'অশ্রুঘর';
    const title = titleBn && titleEn ? `${titleBn} | ${titleEn}` : titleBn || titleEn || channel;
    const description =
      channel === 'Keepsyn'
        ? `Watch "${title}" on Keepsyn Studio — an animated real-life story episode.`
        : `"${title}" — দর্শকের পাঠানো সত্যি ঘটনা থেকে তৈরি অ্যানিমেটেড পর্ব, অশ্রুঘর স্টুডিও।`;
    return {
      title,
      description,
      image: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
      channel,
    };
  };

  let meta: OgVideoMeta | null = null;
  try {
    // 1. Try querying by slug field
    const qRes = await fetch(`${base}:runQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'publishedVideos' }],
          where: {
            compositeFilter: {
              op: 'AND',
              filters: [
                {
                  fieldFilter: {
                    field: { fieldPath: 'published' },
                    op: 'EQUAL',
                    value: { booleanValue: true },
                  },
                },
                {
                  fieldFilter: {
                    field: { fieldPath: 'slug' },
                    op: 'EQUAL',
                    value: { stringValue: clean },
                  },
                },
              ],
            },
          },
          limit: 1,
        },
      }),
      signal: AbortSignal.timeout(3000),
    });

    if (qRes.ok) {
      const rows = (await qRes.json()) as {
        document?: { fields?: Record<string, { stringValue?: string; booleanValue?: boolean }> };
      }[];
      const hit = rows.find((r) => r.document?.fields)?.document?.fields;
      meta = parseFields(hit);
    }

    // 2. Fallback to direct doc ID lookup
    if (!meta) {
      const dRes = await fetch(`${base}/publishedVideos/${encodeURIComponent(clean)}`, {
        signal: AbortSignal.timeout(3000),
      });
      if (dRes.ok) {
        const docJson = (await dRes.json()) as {
          fields?: Record<string, { stringValue?: string; booleanValue?: boolean }>;
        };
        meta = parseFields(docJson.fields);
      }
    }
  } catch {
    meta = null;
  }

  ogCache.set(clean, { meta, expiresAt: Date.now() + 60_000 });
  return meta;
}

function injectOgMeta(html: string, meta: OgVideoMeta, shareUrl: string): string {
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeImage = escapeHtmlAttr(meta.image);
  const safeUrl = escapeHtmlAttr(shareUrl);

  let updated = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle} — ${escapeHtmlAttr(meta.channel)}</title>`);
  const ogBlock = [
    `<meta name="description" content="${safeDesc}" />`,
    `<meta property="og:type" content="video.other" />`,
    `<meta property="og:title" content="${safeTitle}" />`,
    `<meta property="og:description" content="${safeDesc}" />`,
    `<meta property="og:image" content="${safeImage}" />`,
    `<meta property="og:url" content="${safeUrl}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${safeTitle}" />`,
    `<meta name="twitter:description" content="${safeDesc}" />`,
    `<meta name="twitter:image" content="${safeImage}" />`,
  ].join('\n    ');

  // Strip previous duplicate meta tags before inserting fresh OG tags
  updated = updated
    .replace(/<meta\s+name="description"[^>]*>/gi, '')
    .replace(/<meta\s+property="og:(?:title|description|image|url|type)"[^>]*>/gi, '')
    .replace(/<meta\s+name="twitter:(?:card|title|description|image)"[^>]*>/gi, '');

  return updated.replace('</head>', `    ${ogBlock}\n  </head>`);
}

function getRequestOrigin(req: express.Request): string {
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');
  const hasDist = fs.existsSync(path.join(distPath, 'index.html'));

  if (!isProd || !hasDist) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.get('/watch/:slug', async (req, res, next) => {
      try {
        const slug = String(req.params.slug || '');
        const templatePath = path.resolve(__dirname, 'index.html');
        let html = fs.readFileSync(templatePath, 'utf8');
        html = await vite.transformIndexHtml(req.originalUrl, html);
        const meta = await fetchVideoOgMeta(slug);
        if (meta) {
          html = injectOgMeta(html, meta, `${getRequestOrigin(req)}/watch/${encodeURIComponent(slug)}`);
        }
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').end(html);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    app.use(
      '/assets',
      express.static(path.join(distPath, 'assets'), {
        maxAge: '1y',
        immutable: true,
      })
    );
    app.use(
      '/src/assets',
      express.static(path.join(distPath, 'src/assets'), {
        maxAge: '30d',
      })
    );
    app.use(
      express.static(distPath, {
        index: false,
        maxAge: '1h',
      })
    );
    app.get('/watch/:slug', async (req, res) => {
      const slug = String(req.params.slug || '');
      const indexPath = path.join(distPath, 'index.html');
      try {
        let html = fs.readFileSync(indexPath, 'utf8');
        const meta = await fetchVideoOgMeta(slug);
        if (meta) {
          html = injectOgMeta(html, meta, `${getRequestOrigin(req)}/watch/${encodeURIComponent(slug)}`);
        }
        res.setHeader('Cache-Control', 'no-cache');
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').end(html);
      } catch {
        res.sendFile(indexPath);
      }
    });
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ashrughor & Keepsyn Studio server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
