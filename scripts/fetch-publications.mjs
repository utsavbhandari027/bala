#!/usr/bin/env node
// Fetches each lab member's most recent journal articles (5 per member, 10 for the PI) and writes
// src/data/publications_auto.json, which the profile pages read.
//
// Source: each person's ORCID iD (links.orcid in src/content/people/*.md). Their ORCID record lists
// the works; OpenAlex fills in author lists, journal names, volumes, and DOIs. People without an
// ORCID get no Journal Articles section on their profile.
// If ORCID fails, that person's previously saved list is kept, so a bad run never empties the site.
//
// Run locally:  npm run pubs        (GitHub Actions also runs it monthly and on every deploy)

import fs from 'node:fs';
import path from 'node:path';
import { load as parseYaml } from 'js-yaml';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PEOPLE_DIR = path.join(ROOT, 'src/content/people');
const OUT = path.join(ROOT, 'src/data/publications_auto.json');
// How many of the most recent journal articles to keep. Profiles show the same number.
const LIMIT = { pi: 10, member: 5 };
const UA = 'bala-lab-website publication list builder (https://github.com/)';

// ---------- helpers ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, { json = true, headers = {} } = {}) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, ...(json ? { Accept: 'application/json' } : {}), ...headers } });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return json ? await res.json() : await res.text();
    } catch (e) {
      if (attempt === 3) throw new Error(`${url}: ${e.message}`);
      await sleep(1500 * attempt);
    }
  }
}
const decode = (s = '') => s
  .replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#39;|&#x27;/g, "'").replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
// The site avoids em-dashes; turn them into a colon (titles) or comma.
const noEmDash = (s = '') => s.replace(/\s*—\s*/g, ': ').replace(/\s+/g, ' ').trim();
const SMALL = new Set(['of', 'and', 'the', 'in', 'on', 'for', 'de', 'da', 'do', 'e', 'em', 'y', 'la', 'des', 'et', 'a', 'an', 'to']);
/** "REVISTA DE AGRICULTURA" / "Chilean journal of agricultural research" -> "Revista de Agricultura" / "Chilean Journal of Agricultural Research" */
const titleCase = (s = '') => (s === s.toUpperCase() || s === s.toLowerCase() || /^[A-Z][a-z]+ [a-z]/.test(s))
  ? s.toLowerCase().split(' ').map((w, i) => (i > 0 && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ')
  : s;
const norm = (s = '') => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const PARTICLES = new Set(['de', 'da', 'do', 'dos', 'das', 'del', 'della', 'di', 'van', 'von', 'der', 'la', 'le', 'du', 'e']);

/** "Junior Eugenio Borkowski" -> "Borkowski, J. E." */
function citeName(full = '') {
  const parts = full.replace(/[.,]/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return full.trim();
  const last = parts.pop();
  const initials = parts.filter((w) => !PARTICLES.has(w.toLowerCase())).map((w) => w[0].toUpperCase() + '.').join(' ');
  return `${last}, ${initials}`;
}
const surnameOf = (personName) => personName.replace(/^Dr\.\s*/, '').split(' (')[0].trim().split(/\s+/).pop();
/** Names in an author list that belong to this person (same surname, same first initial). */
function selfNames(names, personName) {
  const sur = norm(surnameOf(personName));
  const first = norm(personName.replace(/^Dr\.\s*/, ''))[0];
  return names.filter((n) => {
    const [s, rest = ''] = n.split(',');
    return norm(s).endsWith(sur) && norm(rest)[0] === first;
  });
}

// Venues that are not journals (English and Portuguese/Spanish conference words included).
const NOT_JOURNAL = /arxiv|preprint|biorxiv|research ?square|ssrn|thesis|dissertation|patent|conference|proceedings|symposium|congress|abstract|poster|meeting|workshop|annual|jornada|anais|simp[oó]sio|congresso|congreso|semana|encontro|reuni[aã]o/i;

// ---------- OpenAlex ----------
const OA_SELECT = 'id,doi,title,publication_year,type,authorships,primary_location,biblio';
const OA_TYPES = new Set(['article', 'review', 'letter']);
function fromOpenAlex(w, person, orcid) {
  const src = w.primary_location?.source;
  if (!w.title || !OA_TYPES.has(w.type) || (src && src.type && src.type !== 'journal') || NOT_JOURNAL.test(src?.display_name ?? '')) return null;
  const names = (w.authorships ?? []).map((a) => citeName(a.author?.display_name ?? a.raw_author_name ?? ''));
  const bold = new Set(selfNames(names, person.name));
  if (orcid) (w.authorships ?? []).forEach((a, i) => { if (a.author?.orcid?.endsWith(orcid)) bold.add(names[i]); });
  const vol = w.biblio?.volume ? w.biblio.volume + (w.biblio.issue ? `(${w.biblio.issue})` : '') : '';
  return {
    year: w.publication_year,
    title: noEmDash(decode(w.title)),
    authors: names.join(', '),
    venue: titleCase(noEmDash(decode(src?.display_name ?? ''))),
    volume: vol,
    doi: (w.doi ?? '').replace(/^https?:\/\/doi\.org\//, ''),
    bold: [...bold],
  };
}
const oaByDoi = (doi) => get(`https://api.openalex.org/works/doi:${encodeURIComponent(doi)}?select=${OA_SELECT}`);
async function oaByTitle(title, year) {
  const q = `https://api.openalex.org/works?search=${encodeURIComponent(title)}&filter=publication_year:${year}&per-page=5&select=${OA_SELECT}`;
  const r = await get(q);
  return (r?.results ?? []).find((w) => norm(decode(w.title ?? '')) === norm(title)) ?? null;
}

// ---------- ORCID ----------
async function fromOrcid(person, orcid, limit) {
  // The person's own ORCID record is the authority: OpenAlex sometimes links papers by a
  // different author with the same name. OpenAlex's matches are used only when the record lists none.
  const rec = await get(`https://pub.orcid.org/v3.0/${orcid}/works`);
  const listed = (rec?.group ?? []).map((g) => g['work-summary']?.[0])
    .filter((s) => s?.type === 'journal-article')
    .sort((a, b) => +(b['publication-date']?.year?.value ?? 0) - +(a['publication-date']?.year?.value ?? 0))
    .slice(0, limit + 5); // only the newest few need OpenAlex lookups
  const out = [];
  for (const s of listed) {
    const year = +(s['publication-date']?.year?.value ?? 0);
    const title = noEmDash(decode(s.title?.title?.value ?? ''));
    const doi = (s['external-ids']?.['external-id'] ?? []).find((x) => x['external-id-type'] === 'doi')?.['external-id-value'] ?? '';
    // Enrich with OpenAlex (author list, volume). The person listed it as a journal article, so keep it either way.
    const w = (doi ? await oaByDoi(doi).catch(() => null) : null) ?? (title && year ? await oaByTitle(title, year).catch(() => null) : null);
    const p = w && fromOpenAlex({ ...w, type: 'article', primary_location: { ...w.primary_location, source: { ...w.primary_location?.source, type: 'journal' } } }, person, orcid);
    out.push(p ? { ...p, year: year || p.year } : { year, title, authors: '', venue: titleCase(noEmDash(s['journal-title']?.value ?? '')), volume: '', doi, bold: [] });
  }
  if (out.length) return out;
  const oa = await get(`https://api.openalex.org/works?filter=author.orcid:${orcid}&sort=publication_date:desc&per-page=25&select=${OA_SELECT}`);
  for (const w of oa?.results ?? []) { const p = fromOpenAlex(w, person, orcid); if (p) out.push(p); }
  return out;
}

// ---------- main ----------
function dedupe(list, limit) {
  const seen = new Map();
  for (const p of list) {
    const key = p.doi ? 'doi:' + p.doi.toLowerCase() : 't:' + norm(p.title);
    const tkey = 't:' + norm(p.title);
    const prev = seen.get(key) ?? seen.get(tkey);
    if (!prev || (!prev.authors && p.authors)) { seen.set(key, p); seen.set(tkey, p); }
  }
  return [...new Set(seen.values())].filter((p) => p.year && p.title)
    .sort((a, b) => b.year - a.year || a.title.localeCompare(b.title))
    .slice(0, limit);
}

const previous = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { people: {} };
const result = { generated: new Date().toISOString().slice(0, 10), limit: LIMIT, people: {} };
let failures = 0;

for (const file of fs.readdirSync(PEOPLE_DIR).filter((f) => f.endsWith('.md') && !f.startsWith('_')).sort()) {
  const fm = parseYaml(fs.readFileSync(path.join(PEOPLE_DIR, file), 'utf8').split(/^---\s*$/m)[1] ?? '') ?? {};
  if (fm.status === 'draft') continue;
  const slug = fm.slug || file.replace(/\.md$/, '');
  const orcid = String(fm.links?.orcid ?? '').match(/\d{4}-\d{4}-\d{4}-\d{3}[\dX]/)?.[0];
  if (!orcid) continue;
  const person = { name: fm.name ?? slug };
  const limit = fm.category === 'pi' ? LIMIT.pi : LIMIT.member;
  let list = [];
  let ok = true;
  try { list.push(...(await fromOrcid(person, orcid, limit))); }
  catch (e) { ok = false; failures++; console.warn(`  ! ${slug}: ORCID ${orcid} failed: ${e.message}`); }
  list = dedupe(list, limit);
  if (!ok && list.length === 0 && previous.people?.[slug]?.length) {
    list = previous.people[slug];
    console.warn(`  ! ${slug}: kept ${list.length} previously saved article(s)`);
  }
  result.people[slug] = list;
  console.log(`${slug}: ${list.length} most recent journal article(s)`);
}

fs.writeFileSync(OUT, JSON.stringify(result, null, 2) + '\n');
console.log(`Wrote ${path.relative(ROOT, OUT)}${failures ? ` (${failures} source(s) failed; see warnings)` : ''}`);
