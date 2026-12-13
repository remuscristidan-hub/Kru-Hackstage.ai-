#!/usr/bin/env node
// Exportul conversațiilor cu Claude Code din build, ca un singur fișier .md pentru predare
// (emailul organizatorilor: „an export of your AI conversation history … Remove any passwords or API keys”).
// Fiecare om îl rulează pe laptopul lui, din rădăcina repo-ului:
//
//   node scripts/ai/export-conversations.mjs --name andrei
//
// Citește transcrierile din ~/.claude/projects/<folderul repo-ului>/*.jsonl și scrie
// ~/Desktop/kru-ai-conversations-<name>.md. Fișierul NU intră în repo (are conversații întregi).
//
// Ce intră: mesajele omului, textul răspunsurilor lui Claude și câte un rând pentru fiecare unealtă
// folosită (ce a făcut, nu ce a citit). Ce nu intră: rezultatele uneltelor (fișiere, ieșiri de
// comenzi, date din bază), „gândurile” modelului, blocurile <system-reminder> și sub-agenții
// (cu --subagents intră și ei).
//
// Ce se scoate din text: valorile din .env.local (chei Supabase, cheia AI, PIN-uri), cheile și
// token-urile după formă (JWT, sb_secret_, sb_publishable_, sk-…, ghp_…, AKIA…, Bearer …),
// parolele scrise ca `password: …`, emailurile, numerele de telefon, cookie-urile de sesiune și
// calea către folderul tău de acasă. Recitește fișierul înainte să-l urci: scriptul prinde formele
// cunoscute, nu orice. Numele de adăugat la redactare: --redact "Nume Prenume,alt.nume".
//
// Opțiuni: --name <cine> · --out <fișier.md> · --since 2026-12-12 · --subagents
//          --project <folderul cu .jsonl> (implicit, cel al repo-ului din care rulezi)

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'

// ---------------------------------------------------------------- argumente
const args = process.argv.slice(2)
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i === -1 ? fallback : args[i + 1]
}
const flag = (name) => args.includes(`--${name}`)
const HOME = homedir()
const repo = process.cwd()
const who = (opt('name', '') || 'team').toLowerCase().replace(/[^a-z0-9._-]/g, '')
const since = Date.parse(opt('since', '2026-12-12'))
// Claude Code își ține transcrierile într-un folder cu numele căii repo-ului, cu tot ce nu e literă sau cifră înlocuit cu „-”
const project = opt('project', join(HOME, '.claude', 'projects', repo.replace(/[^a-zA-Z0-9]/g, '-')))
const out = opt('out', join(HOME, 'Desktop', `kru-ai-conversations-${who}.md`))
const extraNames = (opt('redact', '') || '').split(',').map((s) => s.trim()).filter(Boolean)

if (!existsSync(project)) {
  console.error(`Nu găsesc transcrierile în ${project}.\nRulează din rădăcina repo-ului sau dă calea cu --project.`)
  process.exit(1)
}

// ---------------------------------------------------------------- redactarea
// valorile din .env.local (doar cele de cel puțin 6 caractere, ca să nu înlocuiască „1” sau „true”)
const envSecrets = []
const envFile = join(repo, '.env.local')
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (!m) continue
    const value = m[2].replace(/^["']|["']$/g, '')
    if (value.length >= 6) envSecrets.push([value, m[1]])
  }
  envSecrets.sort((a, b) => b[0].length - a[0].length)
}
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const PATTERNS = [
  [/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, '[jwt]'],
  [/\bsb_(?:secret|publishable)_[A-Za-z0-9_-]{8,}/g, '[supabase-key]'],
  [/\bsk-[A-Za-z0-9_-]{16,}/g, '[api-key]'],
  [/\b(?:ghp|gho|ghu|ghs|github_pat)_[A-Za-z0-9_]{16,}/g, '[github-token]'],
  [/\bAKIA[0-9A-Z]{16}\b/g, '[aws-key]'],
  [/\bxox[abposr]-[A-Za-z0-9-]{10,}/g, '[slack-token]'],
  [/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{16,}/gi, '$1 [token]'],
  [/(sb-[a-z0-9]+-auth-token(?:\.\d+)?=)[^;\s"']+/gi, '$1[cookie]'],
  [/((?:password|passwd|parola|parolă|secret|api[_-]?key|token|pin)["']?\s*[:=]\s*["']?)[^\s"',;)]{4,}/gi, '$1[redacted]'],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]'],
  [/(?<!\d)(?:\+?40|0)7\d{2}[ .-]?\d{3}[ .-]?\d{3}(?!\d)/g, '[phone]'],
  // șiruri lungi care arată a cheie (hex sau base64 fără spații); UUID-urile au cratime, deci rămân
  [/\b[A-Fa-f0-9]{40,}\b/g, '[hex]'],
  [/\b[A-Za-z0-9+/]{48,}={0,2}(?![A-Za-z0-9+/])/g, '[blob]'],
]

let redactions = 0
function redact(text) {
  let s = text
  for (const [value, key] of envSecrets) {
    if (s.includes(value)) {
      const parts = s.split(value)
      redactions += parts.length - 1
      s = parts.join(`[${key}]`)
    }
  }
  for (const name of extraNames) {
    s = s.replace(new RegExp(escapeRe(name), 'gi'), () => (redactions++, '[name]'))
  }
  for (const [re, repl] of PATTERNS) {
    s = s.replace(re, (...m) => {
      redactions++
      return typeof repl === 'string' ? repl.replace(/\$(\d)/g, (_, i) => m[Number(i)] ?? '') : repl
    })
  }
  s = s.split(HOME).join('~')
  return s
}

// ---------------------------------------------------------------- citirea transcrierilor
const clean = (text) =>
  text
    .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '')
    .replace(/<(local-command-stdout|local-command-stderr|command-message|command-args|bash-stdout|bash-stderr)>[\s\S]*?<\/\1>/g, '')
    .replace(/<command-name>([\s\S]*?)<\/command-name>/g, '$1')
    .replace(/<bash-input>([\s\S]*?)<\/bash-input>/g, '$ $1')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

// un rând scurt pentru o unealtă: numele și ce a făcut (descrierea, comanda scurtată sau fișierul)
function toolLine(block) {
  const input = block.input ?? {}
  const what =
    input.description ??
    input.file_path ??
    input.path ??
    input.url ??
    input.query ??
    input.skill ??
    input.pattern ??
    (typeof input.command === 'string' ? input.command.split('\n')[0].slice(0, 120) : '') ??
    ''
  const name = (block.name ?? 'tool').replace(/^mcp__[^_]+(?:_[^_]+)*?__/, 'mcp:')
  return `- \`${name}\`${what ? ` ${String(what).replace(/\s+/g, ' ').slice(0, 160)}` : ''}`
}

function readSession(file) {
  const turns = []
  let title = null
  let first = null
  let last = null
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue
    let o
    try {
      o = JSON.parse(line)
    } catch {
      continue
    }
    if (o.type === 'custom-title' && o.customTitle) title = o.customTitle
    if (o.type !== 'user' && o.type !== 'assistant') continue
    if (o.isMeta) continue
    const t = Date.parse(o.timestamp ?? '')
    if (!Number.isNaN(t)) {
      first ??= t
      last = t
    }
    const content = o.message?.content
    if (o.type === 'user') {
      // rezultatele uneltelor vin ca mesaje „user”: nu intră
      const text = typeof content === 'string' ? content : (content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('\n')
      const c = clean(text ?? '')
      if (c) turns.push({ role: 'user', text: c, t })
    } else {
      for (const b of content ?? []) {
        if (b.type === 'text' && b.text?.trim()) turns.push({ role: 'claude', text: b.text.trim(), t })
        else if (b.type === 'tool_use') turns.push({ role: 'tool', text: toolLine(b), t })
      }
    }
  }
  return { file, title, first, last, turns }
}

const files = readdirSync(project)
  .filter((f) => f.endsWith('.jsonl'))
  .map((f) => join(project, f))
if (flag('subagents')) {
  for (const dir of readdirSync(project)) {
    const sub = join(project, dir, 'subagents')
    if (existsSync(sub) && statSync(sub).isDirectory())
      for (const f of readdirSync(sub)) if (f.endsWith('.jsonl')) files.push(join(sub, f))
  }
}

const sessions = files
  .map(readSession)
  .filter((s) => s.first && s.first >= since && s.turns.some((t) => t.role === 'user'))
  .sort((a, b) => a.first - b.first)

// ---------------------------------------------------------------- scrierea .md
const fmt = (t) =>
  new Intl.DateTimeFormat('ro-RO', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Bucharest' }).format(t)
const firstLine = (s) => s.turns.find((t) => t.role === 'user')?.text.split('\n')[0].slice(0, 90) ?? 'Sesiune'

let md = `# kru · conversațiile AI din build (${who})\n\n`
md += `Exportat cu \`scripts/ai/export-conversations.mjs\` pe ${fmt(Date.now())}. Claude Code (Anthropic), Hackstage 2026.\n\n`
md += `Conține mesajele omului, răspunsurile lui Claude și uneltele folosite (câte un rând). Rezultatele uneltelor, `
md += `„gândurile” modelului și contextul automat nu sunt incluse. Cheile, parolele, emailurile și alte date personale `
md += `au fost înlocuite cu [etichete].\n\n`
md += `## Cuprins\n\n`
sessions.forEach((s, i) => {
  md += `${i + 1}. ${redact(s.title ?? firstLine(s)).replace(/\n/g, ' ')} (${fmt(s.first)})\n`
})
for (const [i, s] of sessions.entries()) {
  md += `\n---\n\n## ${i + 1}. ${redact(s.title ?? firstLine(s)).replace(/\n/g, ' ')}\n\n`
  md += `*${fmt(s.first)} – ${fmt(s.last)} · ${basename(s.file, '.jsonl').slice(0, 8)}*\n\n`
  let tools = []
  const flush = () => {
    if (tools.length) md += `${tools.join('\n')}\n\n`
    tools = []
  }
  for (const turn of s.turns) {
    if (turn.role === 'tool') {
      tools.push(redact(turn.text))
      continue
    }
    flush()
    md += turn.role === 'user' ? `**${who === 'team' ? 'Om' : who}:**\n\n` : `**Claude:**\n\n`
    md += `${redact(turn.text)}\n\n`
  }
  flush()
}

writeFileSync(out, md)
const userTurns = sessions.reduce((n, s) => n + s.turns.filter((t) => t.role === 'user').length, 0)
console.log(`${sessions.length} sesiuni, ${userTurns} mesaje, ${redactions} înlocuiri → ${out.replace(HOME, '~')} (${Math.round(md.length / 1024)} KB)`)
console.log('Recitește fișierul înainte să-l urci: caută numele, parolele sau orice nu vrei să fie public.')
