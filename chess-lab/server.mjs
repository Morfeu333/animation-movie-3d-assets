// chess-lab — servidor estático + proxy multi-LLM (zero dependências, Node 18+)
//
// Rotas:
//   GET  /                 -> public/index.html
//   GET  /api/providers    -> quais provedores têm chave configurada
//   POST /api/advice       -> { fen, pgn, legalMoves, providers[] } -> conselhos em paralelo
//
// As chaves ficam SÓ no servidor (nunca vão para o browser).

import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('.', import.meta.url))
const PUBLIC = join(ROOT, 'public')
const PORT = Number(process.env.PORT || 5173)

// Carrega .env simples (KEY=value) se existir.
try {
  const raw = await readFile(join(ROOT, '.env'), 'utf8')
  for (const line of raw.split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
} catch {}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.hdr': 'application/octet-stream',
}

// ---------------------------------------------------------------- provedores

const PROVIDERS = {
  claude: {
    label: 'Claude',
    envKey: 'ANTHROPIC_API_KEY',
    model: () => process.env.CLAUDE_MODEL || 'claude-opus-5',
    async ask(key, model, system, user) {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model,
          max_tokens: 1200,
          system,
          messages: [{ role: 'user', content: user }],
        }),
      })
      const j = await r.json()
      if (!r.ok) throw new Error(j?.error?.message || `HTTP ${r.status}`)
      return (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n')
    },
  },

  gpt: {
    label: 'GPT',
    envKey: 'OPENAI_API_KEY',
    model: () => process.env.OPENAI_MODEL || 'gpt-4o',
    ask: (key, model, system, user) =>
      openaiCompatible('https://api.openai.com/v1/chat/completions', key, model, system, user),
  },

  gemini: {
    label: 'Gemini',
    envKey: 'GEMINI_API_KEY',
    model: () => process.env.GEMINI_MODEL || 'gemini-2.0-flash',
    async ask(key, model, system, user) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: user }] }],
          generationConfig: { maxOutputTokens: 1200 },
        }),
      })
      const j = await r.json()
      if (!r.ok) throw new Error(j?.error?.message || `HTTP ${r.status}`)
      const parts = j?.candidates?.[0]?.content?.parts || []
      return parts.map((p) => p.text || '').join('\n')
    },
  },

  kimi: {
    label: 'Kimi',
    envKey: 'MOONSHOT_API_KEY',
    model: () => process.env.KIMI_MODEL || 'kimi-k2-0905-preview',
    ask: (key, model, system, user) =>
      openaiCompatible(
        process.env.KIMI_BASE_URL || 'https://api.moonshot.ai/v1/chat/completions',
        key,
        model,
        system,
        user,
      ),
  },
}

async function openaiCompatible(url, key, model, system, user) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      max_tokens: 1200,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  })
  const j = await r.json()
  if (!r.ok) throw new Error(j?.error?.message || `HTTP ${r.status}`)
  return j?.choices?.[0]?.message?.content || ''
}

// ------------------------------------------------------------------- prompts

const SYSTEM = `Você é um treinador de xadrez forte e objetivo. Responde SEMPRE em português do Brasil.

Você recebe a posição em FEN, o histórico em PGN e a lista COMPLETA de lances legais em notação SAN.

Regras:
- Escolha exatamente UM lance da lista de lances legais fornecida. Nunca invente um lance fora dela.
- Responda neste formato exato, sem texto antes ou depois:

LANCE: <SAN>
IDEIA: <uma frase com o plano por trás do lance>
POR QUE: <2 a 4 frases de justificativa concreta: material, estrutura, rei, iniciativa>
ALTERNATIVA: <outro SAN da lista> — <meia frase>
AVALIACAO: <+0.8 / -1.2 / 0.0 em peões, da perspectiva de quem joga>`

function buildUserPrompt({ fen, pgn, legalMoves, turn }) {
  return [
    `FEN: ${fen}`,
    `Lado a jogar: ${turn === 'w' ? 'Brancas' : 'Pretas'}`,
    pgn ? `PGN:\n${pgn}` : 'PGN: (início de partida)',
    `Lances legais (${legalMoves.length}): ${legalMoves.join(' ')}`,
    '',
    'Qual o melhor lance e por quê?',
  ].join('\n')
}

// --------------------------------------------------------------------- rotas

async function handleAdvice(body) {
  const { fen, pgn = '', legalMoves = [], turn = 'w' } = body
  if (!fen || !Array.isArray(legalMoves) || legalMoves.length === 0) {
    throw new Error('Payload inválido: preciso de "fen" e "legalMoves".')
  }

  const wanted =
    Array.isArray(body.providers) && body.providers.length
      ? body.providers.filter((p) => PROVIDERS[p])
      : Object.keys(PROVIDERS)

  const user = buildUserPrompt({ fen, pgn, legalMoves, turn })

  const results = await Promise.all(
    wanted.map(async (id) => {
      const p = PROVIDERS[id]
      const key = process.env[p.envKey]
      const model = p.model()
      if (!key) {
        return { id, label: p.label, model, error: `Faltando ${p.envKey} no .env` }
      }
      const started = Date.now()
      try {
        const text = await p.ask(key, model, SYSTEM, user)
        return { id, label: p.label, model, ms: Date.now() - started, ...parseAdvice(text) }
      } catch (err) {
        return { id, label: p.label, model, ms: Date.now() - started, error: String(err.message || err) }
      }
    }),
  )

  return { results }
}

// Extrai os campos do formato pedido; mantém o texto cru como fallback.
function parseAdvice(text) {
  const field = (name) => {
    const m = text.match(new RegExp(`^${name}:\\s*(.+)$`, 'im'))
    return m ? m[1].trim() : ''
  }
  return {
    raw: text.trim(),
    move: field('LANCE'),
    idea: field('IDEIA'),
    why: field('POR QUE') || field('POR QUÊ'),
    alt: field('ALTERNATIVA'),
    eval: field('AVALIACAO') || field('AVALIAÇÃO'),
  }
}

function providersStatus() {
  return Object.entries(PROVIDERS).map(([id, p]) => ({
    id,
    label: p.label,
    model: p.model(),
    configured: Boolean(process.env[p.envKey]),
    envKey: p.envKey,
  }))
}

// -------------------------------------------------------------------- server

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`)

  try {
    if (url.pathname === '/api/providers') {
      return json(res, 200, { providers: providersStatus() })
    }

    if (url.pathname === '/api/advice' && req.method === 'POST') {
      const body = JSON.parse(await readBody(req) || '{}')
      return json(res, 200, await handleAdvice(body))
    }

    // estático
    let rel = url.pathname === '/' ? '/index.html' : url.pathname
    const file = join(PUBLIC, normalize(rel).replace(/^(\.\.[/\\])+/, ''))
    if (!file.startsWith(PUBLIC)) return json(res, 403, { error: 'forbidden' })

    const data = await readFile(file)
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' })
    res.end(data)
  } catch (err) {
    if (err.code === 'ENOENT') return json(res, 404, { error: 'not found' })
    json(res, 500, { error: String(err.message || err) })
  }
})

function json(res, status, payload) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(payload))
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let out = ''
    req.on('data', (c) => (out += c))
    req.on('end', () => resolve(out))
    req.on('error', reject)
  })
}

server.listen(PORT, () => {
  console.log(`\n  chess-lab  →  http://localhost:${PORT}\n`)
  for (const p of providersStatus()) {
    console.log(`   ${p.configured ? '✓' : '·'} ${p.label.padEnd(7)} ${p.model}${p.configured ? '' : `   (defina ${p.envKey})`}`)
  }
  console.log('')
})
