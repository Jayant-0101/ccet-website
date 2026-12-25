#!/usr/bin/env node
/**
 * Standalone zero-dependency knowledge snapshot builder for the CCET Help Assistant.
 * Fetches all live ccet.ac.in/api/*.php endpoints (including paginated notices and
 * dynamic student council years), merges curated PDF excerpts, and writes
 * public/knowledge/ccet-snapshot.json.
 *
 * Usage:
 *   node scripts/build-knowledge.mjs
 *
 * Can also be scheduled via GitHub Actions or cron so GitHub Pages previews
 * always stay fresh with every backend/database update.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'public', 'knowledge', 'ccet-snapshot.json');
const PDF_EXCERPTS_FILE = path.join(ROOT, 'public', 'knowledge', 'pdf-excerpts.json');

const API_BASE = 'https://ccet.ac.in/api';
const MAX_NOTICE_PAGES = 8; // up to 800 notices
const CONCURRENCY = 6;
const TIMEOUT_MS = 12000;

const ENDPOINTS = {
  header_nav: `${API_BASE}/header.php?endpoint=full-navigation`,
  footer: `${API_BASE}/footer.php?endpoint=full-footer`,
  about_us: `${API_BASE}/about-us.php?is_active=true`,
  academic_heads: `${API_BASE}/academic-heads.php`,
  prospectus: `${API_BASE}/academic-prospectus.php`,
  achievements: `${API_BASE}/achievements.php`,
  alumni: `${API_BASE}/alumni.php`,
  anti_ragging_comm: `${API_BASE}/anti-ragging-committee.php?grouped=true`,
  anti_ragging_info: `${API_BASE}/anti-ragging.php?entity=info&is_active=true`,
  anti_ragging_contacts: `${API_BASE}/anti-ragging.php?entity=contacts&is_active=true`,
  anti_ragging_docs: `${API_BASE}/anti-ragging.php?entity=documents&is_active=true`,
  audit_reports: `${API_BASE}/auditreports.php`,
  campus_blocks: `${API_BASE}/campus-tour.php?resource=blocks&is_active=true`,
  canteen_menus: `${API_BASE}/canteen.php?resource=menus&is_active=true`,
  canteen_hours: `${API_BASE}/canteen.php?resource=hours&is_active=true`,
  classrooms: `${API_BASE}/classrooms.php?is_active=true`,
  computer_centre: `${API_BASE}/computercenter.php?is_active=true`,
  contact_emails: `${API_BASE}/contact.php?resource=emails&is_active=true`,
  contact_phones: `${API_BASE}/contact.php?resource=phones&is_active=true`,
  contact_address: `${API_BASE}/contact.php?resource=address&is_active=true`,
  contact_us_home: `${API_BASE}/contact-us.php`,
  courses: `${API_BASE}/courses.php?is_active=true`,
  downloads: `${API_BASE}/downloads.php`,
  ecell: `${API_BASE}/e-cell.php?grouped=true`,
  events: `${API_BASE}/event-calender.php?is_active=true`,
  faq: `${API_BASE}/faq.php?grouped=true`,
  fitindia_about: `${API_BASE}/fitindia.php?section=about&is_active=true`,
  fitindia_activities: `${API_BASE}/fitindia.php?section=activities&is_active=true`,
  forms: `${API_BASE}/forms.php`,
  help_desk: `${API_BASE}/help-desk.php`,
  history_timeline: `${API_BASE}/history.php?section=timeline&is_active=true`,
  history_vision: `${API_BASE}/history.php?section=vision&is_active=true`,
  history_mission: `${API_BASE}/history.php?section=mission&is_active=true`,
  iirc_about: `${API_BASE}/iirc.php?section=about&is_active=true`,
  iirc_initiatives: `${API_BASE}/iirc.php?section=initiatives&is_active=true`,
  infrastructure: `${API_BASE}/infrastructure.php?is_active=true`,
  iprc: `${API_BASE}/iprc.php?is_active=true`,
  marquee: `${API_BASE}/marquee.php`,
  news: `${API_BASE}/news.php`,
  nirf: `${API_BASE}/nirf.php`,
  nss_sections: `${API_BASE}/nss.php?entity=sections&is_active=true`,
  nss_events: `${API_BASE}/nss.php?entity=events&is_active=true`,
  officials: `${API_BASE}/officials-at-ccet.php`,
  privacy: `${API_BASE}/privacypolicy.php?table=privacy_policy&is_active=true`,
  prog_bachelor: `${API_BASE}/programmes.php?type=bachelor&status=active`,
  prog_leet: `${API_BASE}/programmes.php?type=leet&status=active`,
  prog_phd: `${API_BASE}/programmes.php?type=phd&status=active`,
  research_consultancy: `${API_BASE}/researchconsultancy.php?is_active=true`,
  rti: `${API_BASE}/rti.php`,
  scholarships_incharge: `${API_BASE}/scholarships.php?table=incharge&is_active=true`,
  scholarships_info: `${API_BASE}/scholarships.php?table=info&is_active=true`,
  sports_teams: `${API_BASE}/sports.php?entity=teams&is_active=true`,
  sports_officials: `${API_BASE}/sports.php?entity=officials&is_active=true`,
  student_clubs: `${API_BASE}/student-clubs.php`,
  student_welfare: `${API_BASE}/student-welfare.php?is_active=true`,
  tenders: `${API_BASE}/tenders.php`,
  vision_mission: `${API_BASE}/vission-mission.php`,
  webmasters_fac: `${API_BASE}/webmasters.php?entity=faculty`,
  webmasters_stu: `${API_BASE}/webmasters.php?entity=students`,
  // Hostels
  hostel_boys_staff: `${API_BASE}/hostel.php?entity=staff&hostel_type=boys&is_active=true`,
  hostel_boys_notices: `${API_BASE}/hostel.php?entity=notices&hostel_type=boys&is_active=true`,
  hostel_boys_forms: `${API_BASE}/hostel.php?entity=forms&hostel_type=boys&is_active=true`,
  hostel_boys_rules: `${API_BASE}/hostel.php?entity=rules&hostel_type=boys&is_active=true`,
  hostel_boys_documents: `${API_BASE}/hostel.php?entity=documents&hostel_type=boys&is_active=true`,
  hostel_girls_staff: `${API_BASE}/hostel.php?entity=staff&hostel_type=girls&is_active=true`,
  hostel_girls_notices: `${API_BASE}/hostel.php?entity=notices&hostel_type=girls&is_active=true`,
  hostel_girls_forms: `${API_BASE}/hostel.php?entity=forms&hostel_type=girls&is_active=true`,
  hostel_girls_rules: `${API_BASE}/hostel.php?entity=rules&hostel_type=girls&is_active=true`,
  hostel_girls_documents: `${API_BASE}/hostel.php?entity=documents&hostel_type=girls&is_active=true`,
};

const DEPTS = [
  { key: 'cse', code: 'CSE', hodName: 'CSE', nba: 'CSE' },
  { key: 'ece', code: 'ECE', hodName: 'ECE', nba: 'ECE' },
  { key: 'mech', code: 'MECH', hodName: 'MECH', nba: 'MECH' },
  { key: 'civil', code: 'CIVIL', hodName: 'CIVIL', nba: 'CE' },
  { key: 'as', code: 'AS', hodName: 'Applied Science', nba: null },
];

for (const d of DEPTS) {
  ENDPOINTS[`faculty_${d.key}`] = `${API_BASE}/faculty-${d.key}.php`;
  ENDPOINTS[`hods_${d.key}`] = `${API_BASE}/hods.php?department=${encodeURIComponent(d.hodName)}`;
  ENDPOINTS[`overview_${d.key}`] = `${API_BASE}/overview.php?entity=info&department_code=${d.code}&is_active=true`;
  ENDPOINTS[`labs_${d.key}`] = `${API_BASE}/laboratories.php?department=${d.code}`;
  ENDPOINTS[`research_${d.key}`] = `${API_BASE}/research.php?department=${d.code}&is_active=true`;
  ENDPOINTS[`syllabus_${d.key}`] = `${API_BASE}/syllabus.php?department=${d.code}`;
  ENDPOINTS[`timetable_${d.key}`] = `${API_BASE}/timetable.php?department=${d.code}`;
  if (d.nba) {
    ENDPOINTS[`nba_${d.key}`] = `${API_BASE}/nba-files.php?grouped=true&department=${d.nba}`;
  }
}

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'CCET-Knowledge-Builder/1.0' },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function runPool(entries, worker, concurrency) {
  const results = {};
  let index = 0;
  async function next() {
    while (index < entries.length) {
      const i = index++;
      const [key, url] = entries[i];
      try {
        results[key] = await worker(url);
      } catch (err) {
        console.warn(`  [warn] ${key}: ${err.message}`);
        results[key] = null;
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, next));
  return results;
}

// Keep snapshot compact by stripping unused fields (timestamps/image paths).
function stripNoise(obj) {
  if (Array.isArray(obj)) return obj.map(stripNoise);
  if (!obj || typeof obj !== 'object') return obj;
  const skip = new Set([
    'created_at', 'updated_at', 'img', 'image', 'image_url', 'faculty_image',
    'lab_image', 'about_image', 'profile_image', 'logo', 'bg_color', 'icon_url',
    'display_order', 'sort_order', 'is_active',
  ]);
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (skip.has(k)) continue;
    out[k] = stripNoise(v);
  }
  return out;
}

async function main() {
  console.log('Fetching CCET live portal APIs...');
  const raw = await runPool(Object.entries(ENDPOINTS), fetchJson, CONCURRENCY);

  // Dynamic Student Council latest year
  try {
    const yrs = await fetchJson(`${API_BASE}/student-council.php?get_years=1`);
    const latest = yrs?.years?.[0];
    if (latest) {
      raw.student_council = await fetchJson(`${API_BASE}/student-council.php?academic_year=${encodeURIComponent(latest)}`);
    }
  } catch (err) {
    console.warn('  [warn] student_council:', err.message);
  }

  // Paginate ALL notices so the assistant knows the entire archive (477+ records).
  const allNotices = [];
  try {
    const first = await fetchJson(`${API_BASE}/notices.php?page=1&limit=100`);
    if (Array.isArray(first?.data)) allNotices.push(...first.data);
    const totalPages = Math.min(Number(first?.pagination?.total_pages || 1), MAX_NOTICE_PAGES);
    if (totalPages > 1) {
      const pages = Array.from({ length: totalPages - 1 }, (_, i) => [String(i + 2), `${API_BASE}/notices.php?page=${i + 2}&limit=100`]);
      const rest = await runPool(pages, fetchJson, 3);
      for (let p = 2; p <= totalPages; p++) {
        if (Array.isArray(rest[String(p)]?.data)) allNotices.push(...rest[String(p)].data);
      }
    }
    raw.notices = allNotices;
    console.log(`Synced ${allNotices.length} notices across pages.`);
  } catch (err) {
    console.warn('  [warn] notices pagination:', err.message);
  }

  let pdfExcerpts = [];
  try {
    pdfExcerpts = JSON.parse(await fs.readFile(PDF_EXCERPTS_FILE, 'utf8'));
  } catch {
    console.warn('No pdf-excerpts.json found; skipping extracted PDF text.');
  }

  const snapshot = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    source: API_BASE,
    stats: {
      endpointsOk: Object.values(raw).filter(Boolean).length,
      endpointsTotal: Object.keys(raw).length,
      notices: allNotices.length,
      pdfExcerpts: pdfExcerpts.length,
    },
    raw: stripNoise(raw),
    pdfExcerpts,
  };

  await fs.mkdir(path.dirname(OUT_FILE), { recursive: true });
  await fs.writeFile(OUT_FILE, JSON.stringify(snapshot), 'utf8');
  const stat = await fs.stat(OUT_FILE);
  console.log(`Wrote ${OUT_FILE} (${(stat.size / 1024).toFixed(1)} KB)`);
}

main().catch((err) => {
  console.error('Snapshot build failed:', err);
  process.exit(1);
});
