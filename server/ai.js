// Resumo da sessão com IA (Groq, plano gratuito): transcrição de áudio (Whisper) e resumo/separação de falas
// (modelo de texto). Só o servidor fala com a Groq: a chave fica em data/mesa.json e nunca vai para o navegador.
// O plano gratuito tem limite por minuto (≈ 8 mil tokens no gpt-oss-120b); textos grandes vão em partes e,
// ao bater no limite (HTTP 429), espera o tempo que a Groq pede e continua.
'use strict';

const BASE = () => (process.env.TABULA_GROQ_URL || 'https://api.groq.com/openai/v1').replace(/\/$/, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// "7.66s", "1m2.5s", "350ms" → segundos
function parseReset(v) {
  if (!v) return 0;
  let s = 0;
  for (const [, n, u] of String(v).matchAll(/([\d.]+)(ms|m|s|h)/g)) s += Number(n) * ({ ms: 0.001, s: 1, m: 60, h: 3600 }[u]);
  return s;
}
function explain(status, j) {
  const msg = j?.error?.message || '';
  if (status === 401) return 'A Groq recusou a chave. Confira a chave em console.groq.com/keys.';
  if (status === 413) return 'Arquivo grande demais para a Groq (o plano gratuito aceita até 25 MB por parte).';
  if (status === 404 && /model/i.test(msg)) return `A Groq não tem o modelo pedido: ${msg}`;
  return `A Groq respondeu ${status}${msg ? `: ${msg}` : ''}`;
}

async function call(path, { key, json, form, onWait, tries = 8 }) {
  if (!key) throw new Error('Falta a chave da Groq (Mestre → Resumo da sessão)');
  for (let i = 0; ; i++) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 240000);
    let r;
    try {
      r = await fetch(BASE() + path, {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, ...(json ? { 'content-type': 'application/json' } : {}) },
        body: json ? JSON.stringify(json) : form,
        signal: ctl.signal,
      });
    } catch (e) {
      clearTimeout(timer);
      if (i < 2) { await sleep(4000); continue; }
      throw new Error(`Sem conexão com a Groq (${e.name === 'AbortError' ? 'demorou demais' : e.message})`);
    }
    clearTimeout(timer);
    if ((r.status === 429 || r.status >= 500) && i < tries) {
      // limite do plano gratuito: espera o que a Groq pedir
      const wait = Number(r.headers.get('retry-after')) || parseReset(r.headers.get('x-ratelimit-reset-tokens')) || 20;
      onWait?.(Math.ceil(wait));
      await sleep(Math.min(120, wait) * 1000 + 500);
      continue;
    }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(explain(r.status, j));
    return j;
  }
}

async function chat({ key, model, system, user, maxTokens = 1500, onWait }) {
  const j = await call('/chat/completions', {
    key, onWait,
    json: {
      model, temperature: 0.3, max_completion_tokens: maxTokens,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      ...(/gpt-oss/.test(model) ? { reasoning_effort: 'low' } : {}),
    },
  });
  return String(j.choices?.[0]?.message?.content || '').trim();
}

async function transcribe({ key, buf, filename, prompt, onWait }) {
  const form = new FormData();
  form.append('file', new Blob([buf]), filename);
  form.append('model', process.env.TABULA_WHISPER || 'whisper-large-v3');
  form.append('language', 'pt');
  form.append('response_format', 'verbose_json');
  if (prompt) form.append('prompt', prompt.slice(0, 600));
  const j = await call('/audio/transcriptions', { key, form, onWait });
  return {
    text: String(j.text || '').trim(),
    duration: Number(j.duration) || 0,
    segments: (Array.isArray(j.segments) ? j.segments : []).map((s) => ({ start: Number(s.start) || 0, end: Number(s.end) || 0, text: String(s.text || '').trim() })),
  };
}

// Divide um texto longo em partes de até ~size caracteres, sem quebrar linhas
function split(text, size = 11000) {
  const out = [];
  let cur = '';
  for (const line of String(text).split('\n')) {
    if (cur && cur.length + line.length + 1 > size) { out.push(cur); cur = ''; }
    if (line.length > size) { for (let i = 0; i < line.length; i += size) out.push(line.slice(i, i + size)); continue; }
    cur += (cur ? '\n' : '') + line;
  }
  if (cur) out.push(cur);
  return out;
}

// Tira marcação de Markdown que o modelo às vezes põe (o compêndio e o diário mostram texto puro)
const plain = (s) => String(s || '').replace(/^#{1,6}\s*/gm, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^\s*[-*]\s+/gm, '• ').trim();

const SYSTEM = 'Você é o escriba de uma mesa de RPG de mesa. Escreve em português do Brasil, com clareza e sem inventar fatos: '
  + 'só usa o que está no texto recebido. Não usa Markdown (nada de #, ** ou tabelas); títulos ficam numa linha só, e tópicos começam com "• ".';

function tableInfo({ campaign, gm, players }) {
  return `Campanha: ${campaign}. Mestre: ${gm || 'o mestre'}. `
    + (players.length ? `Jogadores e personagens: ${players.map((p) => `${p.name}${p.chars.length ? ` (${p.chars.join(', ')})` : ''}`).join('; ')}.` : '');
}

// Resumo: uma chamada se couber; senão, anotações por parte e depois o resumo das anotações
async function recap({ key, model, text, info, onStep, onWait }) {
  const parts = split(text, 11000);
  const final = (material, kind) => chat({
    key, model, onWait, maxTokens: 1800, system: SYSTEM,
    user: `${tableInfo(info)}\n\nAbaixo está ${kind} da sessão de hoje. Escreva o resumo da sessão com estas seções, nesta ordem:\n`
      + 'RESUMO — dois a quatro parágrafos em prosa, no passado, contando a sessão como uma história.\n'
      + 'ACONTECIMENTOS — tópicos em ordem: decisões, combates (quem enfrentou quem e como terminou), descobertas.\n'
      + 'PERSONAGENS E NPCS — quem apareceu e o que fez ou revelou.\n'
      + 'ITENS E RECOMPENSAS — só se houver.\n'
      + 'GANCHOS PARA A PRÓXIMA SESSÃO — pendências, mistérios, promessas.\n'
      + 'Ignore conversa fora do jogo e combinações de horário. Não invente nada que não esteja no texto.\n\n'
      + `---\n${material}`,
  });
  if (parts.length === 1) { onStep?.(1, 1); return plain(await final(parts[0], 'o registro (chat, rolagens e/ou transcrição)')); }
  const notes = [];
  for (let i = 0; i < parts.length; i++) {
    onStep?.(i + 1, parts.length + 1);
    notes.push(await chat({
      key, model, onWait, maxTokens: 700, system: SYSTEM,
      user: `${tableInfo(info)}\n\nTrecho ${i + 1} de ${parts.length} do registro da sessão (chat, rolagens e/ou transcrição). `
        + 'Anote em tópicos curtos e factuais o que aconteceu no jogo: decisões, combates e resultados, descobertas, NPCs e lugares '
        + '(com nome), itens obtidos, ganchos, falas marcantes. Ignore conversa fora do jogo. Não invente.\n\n---\n' + parts[i],
    }));
  }
  onStep?.(parts.length + 1, parts.length + 1);
  return plain(await final(notes.map((n, i) => `Parte ${i + 1}:\n${n}`).join('\n\n'), 'as anotações, parte por parte,'));
}

// Transcrição separada por quem fala (o Whisper não identifica vozes: o modelo deduz pelo contexto)
async function separate({ key, model, text, info, onStep, onWait }) {
  const parts = split(text, 7000);
  const out = [];
  for (let i = 0; i < parts.length; i++) {
    onStep?.(i + 1, parts.length);
    out.push(await chat({
      key, model, onWait, maxTokens: 3500, system: SYSTEM,
      user: `${tableInfo(info)}\n\nTrecho ${i + 1} de ${parts.length} da transcrição automática de uma sessão gravada com um microfone `
        + 'na mesa, sem identificação de quem fala. Reescreva como diálogo, uma fala por linha, no formato "Nome: fala". '
        + 'Atribua cada fala a quem provavelmente falou: o mestre narra e fala pelos NPCs (escreva "Mestre (como Fulano)" quando der); '
        + 'jogadores falam por seus personagens. Quando não der para saber, use "Alguém". Corrija só nomes claramente mal transcritos. '
        + 'Não resuma, não pule falas e não acrescente nada.\n\n---\n' + parts[i],
    }));
  }
  return out.map(plain).join('\n');
}

module.exports = { chat, transcribe, recap, separate, split, parseReset, BASE };
