#!/usr/bin/env node
/**
 * Optional AI summary & EU-vs-PL gold-plating comparison generator.
 * Runs ONLY when OPENAI_API_KEY (or compatible endpoint) is provided by the operator.
 * Every generated text is tagged with `aiGenerated: true`, model name, timestamp,
 * and source links — never presented as legal advice.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.resolve(__dirname, '../data/dataset.json');
const OUT_PATH = path.resolve(__dirname, '../data/ai-summaries.json');

const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey) {
  console.log('OPENAI_API_KEY nie ustawiony — pomijam generowanie streszczeń AI (strona użyje opisów urzędowych i redakcyjnych).');
  process.exit(0);
}

const model = process.env.AI_MODEL || 'gpt-4o-mini';
const dataset = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
const existing = fs.existsSync(OUT_PATH) ? JSON.parse(fs.readFileSync(OUT_PATH, 'utf8')) : {};

for (const f of dataset.files) {
  if (existing[f.key]?.sourceHash === JSON.stringify([f.celex, f.sejm.map(s => s.number), f.wplip.map(w => w.num)])) continue;
  const prompt = `Na podstawie WYŁĄCZNIE poniższych oficjalnych opisów przygotuj w języku polskim zwięzłą notatkę JSON {"forBusiness": "2-3 zdania co zmienia się dla firm", "goldPlating": "1-2 zdania czy polski projekt wykracza poza minimum UE lub czego jeszcze brakuje"}. Jeśli brakuje danych, napisz wprost "Brak wystarczających danych w źródłach".
Tytuł: ${f.short}
Opis KE: ${f.hys?.summary || 'brak'}
Opis WPLiP: ${f.wplip.map(w => w.goal).join(' ') || 'brak'}
Opis Sejm: ${f.sejm.map(s => s.desc).join(' ') || 'brak'}`;

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: prompt }] }),
  });
  if (!res.ok) throw new Error(`AI API HTTP ${res.status}`);
  const j = await res.json();
  const parsed = JSON.parse(j.choices[0].message.content);
  existing[f.key] = {
    ...parsed,
    aiGenerated: true,
    model,
    generatedAt: new Date().toISOString(),
    sourceHash: JSON.stringify([f.celex, f.sejm.map(s => s.number), f.wplip.map(w => w.num)]),
  };
}

fs.writeFileSync(OUT_PATH, JSON.stringify(existing, null, 2), 'utf8');
console.log('Zapisano', OUT_PATH);
