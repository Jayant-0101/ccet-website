import { CHAT_CONFIG } from './chatConfig.js';
import { buildKnowledgeDocuments } from './knowledgeSchema.js';

// Endpoints divided into volatile (refresh every 15 min) and core (refresh every 6 hr)
const buildEndpointMap = () => {
  const b = CHAT_CONFIG.apiBase;
  const volatile = {
    marquee: `${b}/marquee.php`,
    news: `${b}/news.php`,
    events: `${b}/event-calender.php?is_active=true`,
    tenders: `${b}/tenders.php`,
    hostel_boys_notices: `${b}/hostel.php?entity=notices&hostel_type=boys&is_active=true`,
    hostel_girls_notices: `${b}/hostel.php?entity=notices&hostel_type=girls&is_active=true`,
  };

  const core = {
    header_nav: `${b}/header.php?endpoint=full-navigation`,
    footer: `${b}/footer.php?endpoint=full-footer`,
    about_us: `${b}/about-us.php?is_active=true`,
    academic_heads: `${b}/academic-heads.php`,
    prospectus: `${b}/academic-prospectus.php`,
    achievements: `${b}/achievements.php`,
    alumni: `${b}/alumni.php`,
    anti_ragging_comm: `${b}/anti-ragging-committee.php?grouped=true`,
    anti_ragging_info: `${b}/anti-ragging.php?entity=info&is_active=true`,
    anti_ragging_contacts: `${b}/anti-ragging.php?entity=contacts&is_active=true`,
    anti_ragging_docs: `${b}/anti-ragging.php?entity=documents&is_active=true`,
    audit_reports: `${b}/auditreports.php`,
    campus_blocks: `${b}/campus-tour.php?resource=blocks&is_active=true`,
    canteen_menus: `${b}/canteen.php?resource=menus&is_active=true`,
    canteen_hours: `${b}/canteen.php?resource=hours&is_active=true`,
    classrooms: `${b}/classrooms.php?is_active=true`,
    computer_centre: `${b}/computercenter.php?is_active=true`,
    contact_emails: `${b}/contact.php?resource=emails&is_active=true`,
    contact_phones: `${b}/contact.php?resource=phones&is_active=true`,
    contact_address: `${b}/contact.php?resource=address&is_active=true`,
    contact_us_home: `${b}/contact-us.php`,
    courses: `${b}/courses.php?is_active=true`,
    downloads: `${b}/downloads.php`,
    ecell: `${b}/e-cell.php?grouped=true`,
    faq: `${b}/faq.php?grouped=true`,
    fitindia_about: `${b}/fitindia.php?section=about&is_active=true`,
    fitindia_activities: `${b}/fitindia.php?section=activities&is_active=true`,
    forms: `${b}/forms.php`,
    help_desk: `${b}/help-desk.php`,
    history_timeline: `${b}/history.php?section=timeline&is_active=true`,
    iirc_about: `${b}/iirc.php?section=about&is_active=true`,
    iirc_initiatives: `${b}/iirc.php?section=initiatives&is_active=true`,
    infrastructure: `${b}/infrastructure.php?is_active=true`,
    iprc: `${b}/iprc.php?is_active=true`,
    nirf: `${b}/nirf.php`,
    nss_sections: `${b}/nss.php?entity=sections&is_active=true`,
    nss_events: `${b}/nss.php?entity=events&is_active=true`,
    officials: `${b}/officials-at-ccet.php`,
    privacy: `${b}/privacypolicy.php?table=privacy_policy&is_active=true`,
    prog_bachelor: `${b}/programmes.php?type=bachelor&status=active`,
    prog_leet: `${b}/programmes.php?type=leet&status=active`,
    prog_phd: `${b}/programmes.php?type=phd&status=active`,
    research_consultancy: `${b}/researchconsultancy.php?is_active=true`,
    rti: `${b}/rti.php`,
    scholarships_incharge: `${b}/scholarships.php?table=incharge&is_active=true`,
    scholarships_info: `${b}/scholarships.php?table=info&is_active=true`,
    sports_teams: `${b}/sports.php?entity=teams&is_active=true`,
    sports_officials: `${b}/sports.php?entity=officials&is_active=true`,
    student_clubs: `${b}/student-clubs.php`,
    student_welfare: `${b}/student-welfare.php?is_active=true`,
    vision_mission: `${b}/vission-mission.php`,
    webmasters_fac: `${b}/webmasters.php?entity=faculty`,
    webmasters_stu: `${b}/webmasters.php?entity=students`,
    hostel_boys_staff: `${b}/hostel.php?entity=staff&hostel_type=boys&is_active=true`,
    hostel_boys_forms: `${b}/hostel.php?entity=forms&hostel_type=boys&is_active=true`,
    hostel_boys_rules: `${b}/hostel.php?entity=rules&hostel_type=boys&is_active=true`,
    hostel_boys_documents: `${b}/hostel.php?entity=documents&hostel_type=boys&is_active=true`,
    hostel_girls_staff: `${b}/hostel.php?entity=staff&hostel_type=girls&is_active=true`,
    hostel_girls_forms: `${b}/hostel.php?entity=forms&hostel_type=girls&is_active=true`,
    hostel_girls_rules: `${b}/hostel.php?entity=rules&hostel_type=girls&is_active=true`,
    hostel_girls_documents: `${b}/hostel.php?entity=documents&hostel_type=girls&is_active=true`,
  };

  const depts = [
    { key: 'cse', code: 'CSE', hodName: 'CSE', nba: 'CSE' },
    { key: 'ece', code: 'ECE', hodName: 'ECE', nba: 'ECE' },
    { key: 'mech', code: 'MECH', hodName: 'MECH', nba: 'MECH' },
    { key: 'civil', code: 'CIVIL', hodName: 'CIVIL', nba: 'CE' },
    { key: 'as', code: 'AS', hodName: 'Applied Science', nba: null },
  ];

  for (const d of depts) {
    core[`faculty_${d.key}`] = `${b}/faculty-${d.key}.php`;
    core[`hods_${d.key}`] = `${b}/hods.php?department=${encodeURIComponent(d.hodName)}`;
    core[`overview_${d.key}`] = `${b}/overview.php?entity=info&department_code=${d.code}&is_active=true`;
    core[`labs_${d.key}`] = `${b}/laboratories.php?department=${d.code}`;
    core[`research_${d.key}`] = `${b}/research.php?department=${d.code}&is_active=true`;
    core[`syllabus_${d.key}`] = `${b}/syllabus.php?department=${d.code}`;
    core[`timetable_${d.key}`] = `${b}/timetable.php?department=${d.code}`;
    if (d.nba) core[`nba_${d.key}`] = `${b}/nba-files.php?grouped=true&department=${d.nba}`;
  }

  return { volatile, core };
};

async function fetchJsonWithTimeout(url, timeoutMs = CHAT_CONFIG.requestTimeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPool(entries, concurrency = CHAT_CONFIG.syncConcurrency) {
  const out = {};
  let okCount = 0;
  let i = 0;
  async function worker() {
    while (i < entries.length) {
      const idx = i++;
      const [key, url] = entries[idx];
      try {
        out[key] = await fetchJsonWithTimeout(url);
        okCount++;
      } catch {
        // Silently skip individual failing endpoints (e.g., CORS on preview hosts)
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  return { data: out, okCount };
}

function readCache() {
  try {
    const text = localStorage.getItem(CHAT_CONFIG.cacheKey);
    if (!text) return null;
    const parsed = JSON.parse(text);
    if (parsed?.schemaVersion !== CHAT_CONFIG.cacheSchemaVersion) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(payload) {
  try {
    localStorage.setItem(CHAT_CONFIG.cacheKey, JSON.stringify(payload));
  } catch {
    // localStorage quota full or private mode — fail gracefully without breaking chat
  }
}

/**
 * Load initial knowledge immediately (snapshot + cached live overlay).
 */
export async function loadInitialKnowledge() {
  const cached = readCache();
  let snapshot = null;

  try {
    snapshot = await fetchJsonWithTimeout(CHAT_CONFIG.snapshotUrl, 8000);
  } catch {
    snapshot = null;
  }

  const baseRaw = snapshot?.raw || {};
  const pdfExcerpts = snapshot?.pdfExcerpts || [];
  let mergedRaw = cached?.raw ? { ...baseRaw, ...cached.raw } : baseRaw;

  // Preserve full notice archive from snapshot while prepending any newer cached live notices
  if (Array.isArray(baseRaw.notices) && Array.isArray(cached?.raw?.notices)) {
    const seen = new Set(cached.raw.notices.map((n) => `${n.title}|${n.date}`));
    mergedRaw = {
      ...mergedRaw,
      notices: [
        ...cached.raw.notices,
        ...baseRaw.notices.filter((n) => !seen.has(`${n.title}|${n.date}`)),
      ],
    };
  }

  const docs = buildKnowledgeDocuments(mergedRaw, pdfExcerpts);
  const now = Date.now();
  const isFreshVolatile = cached?.volatileAt && now - cached.volatileAt < CHAT_CONFIG.volatileTtlMs;
  const isFreshCore = cached?.coreAt && now - cached.coreAt < CHAT_CONFIG.coreTtlMs;

  return {
    raw: mergedRaw,
    pdfExcerpts,
    docs,
    status: cached?.volatileAt ? (isFreshVolatile ? 'live' : 'cached') : snapshot ? 'snapshot' : 'offline',
    lastSyncedAt: cached?.volatileAt || (snapshot?.generatedAt ? Date.parse(snapshot.generatedAt) : null),
    needsVolatileSync: !isFreshVolatile,
    needsCoreSync: !isFreshCore,
  };
}

/**
 * Synchronize live backend data directly from https://ccet.ac.in/api/*.php.
 * Automatically picks up ANY new notices, faculty, PDFs, clubs, events, or nav tabs!
 */
export async function syncLiveKnowledge(currentState, { force = false } = {}) {
  const { volatile, core } = buildEndpointMap();
  const now = Date.now();
  const doCore = force || currentState.needsCoreSync;
  const doVolatile = force || currentState.needsVolatileSync;

  if (!doCore && !doVolatile) {
    return { ...currentState, status: 'live' };
  }

  // First probe one lightweight endpoint to detect CORS/offline fast
  try {
    const probe = await fetchJsonWithTimeout(`${CHAT_CONFIG.apiBase}/marquee.php`, 5000);
    if (!Array.isArray(probe)) throw new Error('Unexpected response');
    var marqueeProbe = probe;
  } catch {
    return {
      ...currentState,
      status: currentState.docs?.length ? 'snapshot' : 'offline',
      needsVolatileSync: false,
      needsCoreSync: false,
    };
  }

  const updatedRaw = { ...(currentState.raw || {}), marquee: marqueeProbe };
  let totalOk = 1;

  if (doVolatile) {
    const volEntries = Object.entries(volatile).filter(([k]) => k !== 'marquee');
    const volRes = await fetchPool(volEntries, 4);
    Object.assign(updatedRaw, volRes.data);
    totalOk += volRes.okCount;

    // Fetch latest notices (page 1 = 100 newest, or all pages on force/core sync)
    try {
      const first = await fetchJsonWithTimeout(`${CHAT_CONFIG.apiBase}/notices.php?page=1&limit=${CHAT_CONFIG.noticesPerPage}`);
      if (Array.isArray(first?.data)) {
        const fetched = [...first.data];
        if (doCore) {
          const pages = Math.min(Number(first?.pagination?.total_pages || 1), CHAT_CONFIG.maxNoticePages);
          if (pages > 1) {
            const pageEntries = Array.from({ length: pages - 1 }, (_, idx) => [
              String(idx + 2),
              `${CHAT_CONFIG.apiBase}/notices.php?page=${idx + 2}&limit=${CHAT_CONFIG.noticesPerPage}`,
            ]);
            const rest = await fetchPool(pageEntries, 3);
            for (let p = 2; p <= pages; p++) {
              if (Array.isArray(rest.data[String(p)]?.data)) {
                fetched.push(...rest.data[String(p)].data);
              }
            }
          }
          updatedRaw.notices = fetched;
        } else {
          // Prepend fresh page 1 onto existing cached archive, deduping by title+date
          const prev = Array.isArray(updatedRaw.notices) ? updatedRaw.notices : [];
          const seen = new Set(fetched.map((n) => `${n.title}|${n.date}`));
          updatedRaw.notices = [...fetched, ...prev.filter((n) => !seen.has(`${n.title}|${n.date}`))];
        }
        totalOk++;
      }
    } catch {
      // Keep existing notices archive
    }
  }

  if (doCore) {
    const coreRes = await fetchPool(Object.entries(core), CHAT_CONFIG.syncConcurrency);
    Object.assign(updatedRaw, coreRes.data);
    totalOk += coreRes.okCount;

    // Dynamic Student Council latest year
    try {
      const yrs = await fetchJsonWithTimeout(`${CHAT_CONFIG.apiBase}/student-council.php?get_years=1`);
      const latest = yrs?.years?.[0];
      if (latest) {
        updatedRaw.student_council = await fetchJsonWithTimeout(
          `${CHAT_CONFIG.apiBase}/student-council.php?academic_year=${encodeURIComponent(latest)}`
        );
        totalOk++;
      }
    } catch {
      // Keep existing council data
    }
  }

  const docs = buildKnowledgeDocuments(updatedRaw, currentState.pdfExcerpts || []);

  // Store a slimmed subset in localStorage so we stay well below browser 5 MB limits
  const existingCache = readCache() || {};
  writeCache({
    schemaVersion: CHAT_CONFIG.cacheSchemaVersion,
    volatileAt: doVolatile ? now : existingCache.volatileAt || now,
    coreAt: doCore ? now : existingCache.coreAt || null,
    raw: {
      marquee: updatedRaw.marquee,
      news: updatedRaw.news,
      events: updatedRaw.events,
      tenders: updatedRaw.tenders,
      notices: Array.isArray(updatedRaw.notices) ? updatedRaw.notices.slice(0, 150) : [],
      hostel_boys_notices: updatedRaw.hostel_boys_notices,
      hostel_girls_notices: updatedRaw.hostel_girls_notices,
      header_nav: updatedRaw.header_nav,
      contact_us_home: updatedRaw.contact_us_home,
      contact_emails: updatedRaw.contact_emails,
      contact_phones: updatedRaw.contact_phones,
      hods_cse: updatedRaw.hods_cse,
      hods_ece: updatedRaw.hods_ece,
      hods_mech: updatedRaw.hods_mech,
      hods_civil: updatedRaw.hods_civil,
      hods_as: updatedRaw.hods_as,
      prospectus: updatedRaw.prospectus,
      faq: updatedRaw.faq,
      help_desk: updatedRaw.help_desk,
      student_council: updatedRaw.student_council,
    },
  });

  return {
    raw: updatedRaw,
    pdfExcerpts: currentState.pdfExcerpts || [],
    docs,
    status: totalOk > 0 ? 'live' : 'snapshot',
    lastSyncedAt: now,
    needsVolatileSync: false,
    needsCoreSync: false,
  };
}

/**
 * Real-time keyword query directly against ccet.ac.in/api/notices.php so even a notice
 * posted moments ago (after cache was built) is immediately surfaced!
 */
export async function liveSearchNotices(keyword) {
  const q = String(keyword || '').trim();
  if (!q || q.length < 2) return [];
  try {
    const res = await fetchJsonWithTimeout(
      `${CHAT_CONFIG.apiBase}/notices.php?keyword=${encodeURIComponent(q)}&limit=10`,
      5000
    );
    return Array.isArray(res?.data) ? res.data : [];
  } catch {
    return [];
  }
}

/**
 * Optional drop-in PHP backend RAG query (only invoked if CHAT_CONFIG.backendEndpoint is set).
 */
export async function queryOptionalBackend(question, context = {}) {
  if (!CHAT_CONFIG.backendEndpoint) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(CHAT_CONFIG.backendEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ question, context }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    return data?.success ? data : null;
  } catch {
    return null;
  }
}
