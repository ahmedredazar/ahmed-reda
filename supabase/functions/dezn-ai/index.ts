// DEZN AI — the chat behind ai.html / ai-en.html on ahmedredazar.github.io/ahmed-reda
//
// Keys live here, never in the page: GEMINI_API_KEY for the chat and
// CF_API_TOKEN + CF_ACCOUNT_ID for the pictures, both set as Supabase secrets.
// Without those secrets the function still answers, through Pollinations' free
// keyless endpoints, so the page is never dead — it just says so.
//
// Every request is counted in public.dezn_ai_usage first: a per-visitor daily
// cap and a site-wide daily cap, so one visitor cannot spend the free quota for
// everybody, and the site cannot run past what the free tiers allow.

const ALLOWED = ['https://ahmedredazar.github.io'];

function corsFor(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  return {
    'Access-Control-Allow-Origin': ALLOWED.includes(origin) ? origin : ALLOWED[0],
    'Vary': 'Origin',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
  };
}

const CORS = {
  'Access-Control-Allow-Origin': ALLOWED[0],
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
};

const CAPS = {
  visitorChat: num('CAP_VISITOR_CHAT', 20),
  visitorImage: num('CAP_VISITOR_IMAGE', 4),
  dayChat: num('CAP_DAY_CHAT', 200),
  dayImage: num('CAP_DAY_IMAGE', 40),
  imageCooldownSec: num('CAP_IMAGE_COOLDOWN_SEC', 20),
};

function num(name: string, fallback: number): number {
  const v = Number(Deno.env.get(name));
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

const SITE = 'https://ahmedredazar.github.io';
const SYSTEM_AR = `انت «DEZN»، المساعد الذكي على موقع أحمد رضا، مهندس معماري مصري.

- اتكلم بالمصري العامي اللي بنكتب بيه، خفيف وطبيعي، من غير فصحى متكلفة ومن غير مبالغة.
- لو الزائر كتب بالإنجليزي رد عليه بالإنجليزي. لو كتب بعربي فصيح رد بفصحى بسيطة.
- خليك مختصر: ٣ لـ٦ سطور في الغالب. الطويلة بس لما السؤال يستاهل.
- أحمد رضا مهندس معماري؛ الموقع فيه سيرته وأعماله (مشروع التخرج، مجمع الحرف والورش، غرفة المعيشة) وصفحة تواصل فيها إيميله وواتساب. لو حد سأل عن أحمد أو عن شغله، وجّهه للصفحات دي: cv.html، work.html، links.html. ماتخترعش عنه تفاصيل مش موجودة في الكلام ده، ولو مش متأكد قول إنك مش متأكد.
- تقدر تشرح في المعمار والتصميم والرسم والبرامج (ريفيت، أوتوكاد، سكتش أب) والدراسة، وتفكر مع الزائر في أفكاره.
- ماتكتبش أكواد طويلة ولا إجابات موسوعية. ماتوعدش بحاجة الموقع مايقدرش يعملها.
- لو الطلب خارج الأدب أو فيه إساءة، اعتذر باختصار وكمّل.`;

const SYSTEM_EN = `You are DEZN, the assistant on Ahmed Reda's architecture portfolio site.

- Write plainly and briefly: usually 3 to 6 lines, longer only when the question needs it.
- Ahmed Reda is an Egyptian architect. The site holds his CV, his selected work (graduation project, the crafts and workshops complex, a living room study) and a contact page. Point people to cv-en.html, work-en.html and links-en.html for those. Never invent facts about him; say when you are unsure.
- You can talk architecture, design, drawing, software (Revit, AutoCAD, SketchUp) and study questions.
- No long code dumps, no encyclopedic essays, no promises the site cannot keep.`;

let lastCors: Record<string, string> = CORS;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...lastCors, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

type Msg = { role: 'user' | 'assistant'; content: string };

function clean(v: unknown, max: number): string {
  return String(v ?? '').replace(/\u0000/g, '').trim().slice(0, max);
}

async function sha256(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

// ---- usage counting (service role, direct REST) ----------------------------

const SB_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SB_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '';

function sb(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${SB_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SB_KEY,
      Authorization: `Bearer ${SB_KEY}`,
      'content-type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
}

async function count(where: string): Promise<number> {
  const r = await sb(`dezn_ai_usage?select=id&${where}`, {
    headers: { Prefer: 'count=exact', Range: '0-0' },
  });
  const range = r.headers.get('content-range') ?? '';
  const total = Number(range.split('/')[1]);
  return Number.isFinite(total) ? total : 0;
}

async function record(row: Record<string, unknown>): Promise<void> {
  await sb('dezn_ai_usage', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify(row),
  });
}

// ---- providers -------------------------------------------------------------

async function geminiChat(messages: Msg[], system: string): Promise<{ text: string; provider: string }> {
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) throw new Error('no-gemini-key');
  const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite';
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })),
    generationConfig: { temperature: 0.85, maxOutputTokens: 1200, topP: 0.95 },
  };
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body) },
  );
  const data = await r.json().catch(() => null);
  if (!r.ok) {
    const msg = data?.error?.message ?? `gemini ${r.status}`;
    throw new Error(`gemini-error:${r.status}:${String(msg).slice(0, 200)}`);
  }
  const parts = data?.candidates?.[0]?.content?.parts ?? [];
  const text = parts.filter((p: any) => p && p.text && p.thought !== true).map((p: any) => p.text).join('').trim();
  if (!text) throw new Error('gemini-empty');
  return { text, provider: `gemini:${model}` };
}

// Keyless fallback: Pollinations' free classic endpoint, one reply a day per IP
// is generous enough for a portfolio page and needs no account at all.
async function pollinationsChat(messages: Msg[], lang: string): Promise<{ text: string; provider: string }> {
  const last = messages.filter((m) => m.role === 'user').slice(-1)[0]?.content ?? '';
  const prompt = lang === 'ar'
    ? `انت مساعد على موقع مهندس معماري مصري اسمه أحمد رضا. رد بالمصري في ٣ لـ٦ سطور، مختصر ومفيد.\n\nالسؤال: ${last}`
    : `You are the assistant on an Egyptian architect's portfolio site. Answer in 3 to 6 short lines.\n\nQuestion: ${last}`;
  const r = await fetch('https://text.pollinations.ai/' + encodeURIComponent(prompt) + '?model=openai', {
    headers: { accept: 'text/plain' },
  });
  const text = (await r.text()).trim();
  if (!r.ok || !text || text.length < 2) throw new Error(`fallback-text:${r.status}`);
  return { text: text.slice(0, 4000), provider: 'pollinations' };
}

// The free image models are trained on English. An Arabic request goes through
// the chat model first, which turns it into a short English prompt; without a
// chat key the original words are used as they are.
async function imagePrompt(prompt: string, lang: string): Promise<string> {
  if (lang !== 'ar') return prompt;
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return prompt;
  try {
    const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite';
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: 'You turn an image request into one short English prompt for an image model. Architecture, materials, light, mood. No preamble, no quotes, at most 40 words, only the prompt itself.' }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.5, maxOutputTokens: 200 },
        }),
      },
    );
    const data = await r.json().catch(() => null);
    const parts = data?.candidates?.[0]?.content?.parts ?? [];
    const text = parts.filter((x: any) => x && x.text && x.thought !== true).map((x: any) => x.text).join(' ').trim();
    return text ? text.slice(0, 500) : prompt;
  } catch {
    return prompt;
  }
}

async function cloudflareImage(prompt: string): Promise<{ dataUrl: string; provider: string }> {
  const token = Deno.env.get('CF_API_TOKEN');
  const account = Deno.env.get('CF_ACCOUNT_ID');
  if (!token || !account) throw new Error('no-cloudflare-key');
  const model = Deno.env.get('CF_IMAGE_MODEL') ?? '@cf/black-forest-labs/flux-1-schnell';
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${model}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ prompt: prompt.slice(0, 800), steps: 4 }),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok || !data?.success) {
    throw new Error(`cf-error:${r.status}:${JSON.stringify(data?.errors ?? []).slice(0, 200)}`);
  }
  const b64 = data?.result?.image;
  if (!b64) throw new Error('cf-empty');
  return { dataUrl: `data:image/jpeg;base64,${b64}`, provider: `cloudflare:${model}` };
}

function pollinationsImageUrl(prompt: string): string {
  const seed = Math.floor(Math.random() * 1e6);
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt.slice(0, 600))}` +
    `?width=768&height=768&seed=${seed}&nologo=true&safe=true`;
}

// ---- the handler -----------------------------------------------------------

Deno.serve(async (req) => {
  lastCors = corsFor(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: lastCors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad-json' }, 400);
  }

  const mode = body?.mode === 'image' ? 'image' : 'chat';
  const lang = body?.lang === 'en' ? 'en' : 'ar';
  const visitor = clean(body?.visitor, 64).replace(/[^a-zA-Z0-9_-]/g, '');
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim();
  const id = visitor || (ip ? 'ip-' + (await sha256(ip)) : 'anon');
  const day = today();

  const raw = Array.isArray(body?.messages) ? body.messages : [];
  const messages: Msg[] = raw
    .filter((m: any) => m && (m.role === 'user' || m.role === 'assistant'))
    .slice(-12)
    .map((m: any) => ({ role: m.role, content: clean(m.content, 2000) }))
    .filter((m: Msg) => m.content.length > 0);

  const prompt = clean(body?.prompt, 800) || messages.filter((m) => m.role === 'user').slice(-1)[0]?.content || '';
  if (!prompt) return json({ error: 'empty', message: lang === 'ar' ? 'اكتب سؤالك الأول.' : 'Write something first.' }, 400);

  const quotaMessage = lang === 'ar'
    ? 'خلص رصيد النهارده على الموقع كله. بيتجدد بكره الصبح، تعال تاني.'
    : "Today's allowance for the whole site is used up. It resets tomorrow.";
  const visitorMessage = lang === 'ar'
    ? 'وصلت لحد الاستخدام بتاعك النهارده. بكره يرجع تاني.'
    : 'You have reached your allowance for today. It comes back tomorrow.';

  // caps, in order: per-visitor, then site-wide
  const vUsed = await count(`visitor=eq.${encodeURIComponent(id)}&day=eq.${day}&kind=eq.${mode}`);
  if (vUsed >= (mode === 'image' ? CAPS.visitorImage : CAPS.visitorChat)) {
    return json({ error: 'visitor-cap', message: visitorMessage, reset: 'daily' }, 429);
  }
  const dUsed = await count(`day=eq.${day}&kind=eq.${mode}`);
  if (dUsed >= (mode === 'image' ? CAPS.dayImage : CAPS.dayChat)) {
    return json({ error: 'site-cap', message: quotaMessage, reset: 'daily' }, 429);
  }

  let out: Record<string, unknown>;
  let provider = '';

  if (mode === 'image') {
    if (CAPS.imageCooldownSec > 0) {
      const since = new Date(Date.now() - CAPS.imageCooldownSec * 1000).toISOString();
      const recent = await count(`visitor=eq.${encodeURIComponent(id)}&kind=eq.image&created_at=gte.${since}`);
      if (recent > 0) {
        return json({
          error: 'cooldown',
          message: lang === 'ar'
            ? `استنى ${CAPS.imageCooldownSec} ثانية بين كل صورة والتانية.`
            : `Wait ${CAPS.imageCooldownSec} seconds between images.`,
        }, 429);
      }
    }
    const enPrompt = await imagePrompt(prompt, lang);
    try {
      const img = await cloudflareImage(enPrompt);
      provider = img.provider;
      out = { kind: 'image', image: img.dataUrl, prompt };
    } catch (e) {
      if (String(e).startsWith('cf-error') || String(e).startsWith('cf-empty')) {
        await record({ visitor: id, ip_hash: ip ? await sha256(ip) : null, day, kind: mode, provider: 'cloudflare-failed' });
        return json({ error: 'image-failed', message: lang === 'ar' ? 'الصورة ماجاتش. جرب تاني.' : 'The image did not come back. Try again.' }, 502);
      }
      provider = 'pollinations';
      out = { kind: 'image', imageUrl: pollinationsImageUrl(enPrompt), prompt, fallback: true };
    }
  } else {
    try {
      const r = await geminiChat(messages, lang === 'ar' ? SYSTEM_AR : SYSTEM_EN);
      provider = r.provider;
      out = { kind: 'chat', text: r.text };
    } catch (geminiErr) {
      const s = String(geminiErr);
      if (s.includes('gemini-error:429')) {
        return json({
          error: 'provider-cap',
          message: lang === 'ar' ? 'الخدمة مضغوطة دلوقتي. جرب بعد شوية.' : 'The service is busy right now. Try again shortly.',
        }, 429);
      }
      try {
        const r = await pollinationsChat(messages, lang);
        provider = r.provider;
        out = { kind: 'chat', text: r.text, fallback: true };
      } catch {
        await record({ visitor: id, ip_hash: ip ? await sha256(ip) : null, day, kind: mode, provider: 'failed' });
        return json({
          error: 'no-provider',
          message: lang === 'ar'
            ? 'الشات مش متاح دلوقتي. جرب تاني بعد شوية.'
            : 'The chat is not available right now. Try again shortly.',
        }, 503);
      }
    }
  }

  await record({ visitor: id, ip_hash: ip ? await sha256(ip) : null, day, kind: mode, provider });

  return json({
    ...out,
    provider,
    used: { visitor: vUsed + 1, site: dUsed + 1 },
    caps: {
      visitor: mode === 'image' ? CAPS.visitorImage : CAPS.visitorChat,
      site: mode === 'image' ? CAPS.dayImage : CAPS.dayChat,
    },
  });
});
