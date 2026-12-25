// Lightweight BM25 + fuzzy typo matching + CCET domain synonym expansion + intent detector.
// Pure JS, zero dependencies, runs in <5 ms in the browser.

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'as', 'into',
  'about', 'can', 'could', 'would', 'should', 'will', 'do', 'does', 'did',
  'have', 'has', 'had', 'what', 'which', 'who', 'whom', 'where', 'when',
  'why', 'how', 'tell', 'me', 'give', 'show', 'find', 'get', 'list',
  'please', 'want', 'need', 'know', 'check', 'info', 'information', 'details',
  'detail', 'ccet', 'college', 'degree', 'wing', 'and', 'or', 'it', 'this',
  'that', 'my', 'your', 'our', 'all', 'any', 'some', 'there', 'here', 'also',
  'hai', 'hain', 'ka', 'ki', 'ke', 'ko', 'se', 'me', 'mein', 'kya', 'kaise',
  'kahan', 'kab', 'kaun', 'batao', 'bataiye', 'chahiye', 'mujhe', 'de', 'do',
]);

// Synonym/alias expansion tailored specifically to CCET & Indian engineering colleges (incl. Hinglish/Hindi)
const SYNONYM_GROUPS = [
  ['cse', 'cs', 'comp', 'computer', 'computing', 'software', 'cse'],
  ['ece', 'ec', 'electronics', 'communication', 'telecom'],
  ['mech', 'me', 'mechanical'],
  ['civil', 'ce', 'construction', 'structural'],
  ['as', 'applied', 'science', 'sciences', 'physics', 'chemistry', 'maths', 'mathematics', 'humanities', 'firstyear'],
  ['hod', 'head', 'chairperson', 'chair', 'pramukh'],
  ['principal', 'director', 'headmaster', 'pradhanacharya'],
  ['faculty', 'professor', 'prof', 'teacher', 'staff', 'dr', 'er', 'lecturer', 'sir', 'mam', 'maam', 'shikshak'],
  ['fee', 'fees', 'tuition', 'cost', 'charges', 'payment', 'structure', 'dues', 'freeship', 'shulk', 'paisa'],
  ['scholarship', 'scholarships', 'stipend', 'concession', 'waiver', 'tfw', 'ews', 'sc', 'st', 'obc', 'minority', 'chhatravritti'],
  ['admission', 'admissions', 'admit', 'apply', 'counselling', 'counseling', 'jac', 'jee', 'eligibility', 'seat', 'seats', 'matrix', 'intake', 'pravesh'],
  ['leet', 'puleet', 'lateral', 'diploma', 'secondyear'],
  ['phd', 'doctorate', 'doctoral', 'mtech', 'postgraduate', 'pg'],
  ['be', 'btech', 'bachelor', 'ug', 'undergraduate'],
  ['hostel', 'hostels', 'warden', 'mess', 'accommodation', 'room', 'bh', 'gh', 'dorm', 'chhatravas'],
  ['boys', 'boy', 'male', 'ladko'],
  ['girls', 'girl', 'female', 'women', 'ladkiyo'],
  ['canteen', 'cafeteria', 'food', 'snacks', 'lunch', 'mess', 'khana'],
  ['ragging', 'antiragging', 'harassment', 'bully', 'bullying', 'squad', 'helpline', 'complaint', '1800'],
  ['syllabus', 'curriculum', 'scheme', 'subjects', 'coursework', 'pathya', 'pathyakram'],
  ['timetable', 'schedule', 'routine', 'timing', 'timings', 'hours', 'classes', 'lecture', 'samay'],
  ['exam', 'exams', 'examination', 'datesheet', 'midsem', 'endsem', 'test', 'pariksha', 'result'],
  ['calendar', 'holiday', 'holidays', 'vacation', 'semester', 'session'],
  ['notice', 'notices', 'circular', 'circulars', 'announcement', 'announcements', 'notification', 'suchna'],
  ['tender', 'tenders', 'etender', 'nit', 'quotation', 'bid', 'procurement'],
  ['news', 'update', 'updates', 'marquee', 'latest', 'recent', 'new', 'current', 'samachar'],
  ['prospectus', 'brochure', 'handbook', 'bulletin'],
  ['form', 'forms', 'proforma', 'performa', 'bonafide', 'bus', 'pass', 'download', 'downloads', 'certificate', 'noc', 'cas', 'dues'],
  ['rti', 'cpio', 'disclosure', 'transparency', 'act'],
  ['nirf', 'rank', 'ranking', 'rankings', 'package', 'salary', 'median', 'placement', 'placements', 'tpo', 'recruiter', 'job', 'internship'],
  ['nba', 'accreditation', 'accredited', 'sar'],
  ['aicte', 'eoa', 'approval', 'mandatory', 'deficiency'],
  ['lab', 'labs', 'laboratory', 'laboratories', 'workshop', 'practical', 'equipment'],
  ['club', 'clubs', 'chapter', 'chapters', 'society', 'societies', 'acm', 'ieee', 'asme', 'coding', 'robotics', 'cultural', 'apratim'],
  ['council', 'president', 'secretary', 'elected', 'representative'],
  ['nss', 'volunteer', 'blood', 'camp', 'service'],
  ['sports', 'sport', 'gym', 'basketball', 'cricket', 'football', 'playground', 'athletic', 'fit', 'fitness', 'yoga', 'khel'],
  ['contact', 'phone', 'mobile', 'call', 'email', 'mail', 'address', 'location', 'sector', 'reach', 'directions', 'map', 'route', 'isbt', 'airport', 'railway', 'sampark', 'pata'],
  ['library', 'books', 'bank', 'atm', 'post', 'office', 'parking', 'auditorium', 'classroom', 'classrooms', 'computer', 'centre', 'center', 'wifi', 'infrastructure', 'campus'],
  ['research', 'consultancy', 'patent', 'patents', 'ipr', 'iprc', 'iirc', 'mou', 'industry', 'publication', 'scholar', 'orcid'],
  ['alumni', 'graduates', 'achievement', 'achievements', 'award', 'awards', 'convocation', 'prize'],
  ['policy', 'privacy', 'rules', 'regulations', 'audit', 'ltc', 'service'],
  ['helpdesk', 'help', 'desk', 'support', 'coordinator', 'faq', 'question'],
  ['about', 'history', 'established', 'founded', 'vision', 'mission', 'overview', 'itihas'],
];

const SYNONYM_MAP = new Map();
for (const group of SYNONYM_GROUPS) {
  for (const term of group) {
    if (!SYNONYM_MAP.has(term)) SYNONYM_MAP.set(term, new Set());
    for (const alt of group) {
      if (alt !== term) SYNONYM_MAP.get(term).add(alt);
    }
  }
}

export function tokenize(text) {
  if (!text) return [];
  return String(text)
    .toLowerCase()
    .replace(/b\.e\.?|b\.tech/g, 'be btech')
    .replace(/pu[\s-]?leet/g, 'puleet leet')
    .replace(/anti[\s-]?ragging/g, 'antiragging ragging')
    .replace(/time[\s-]?table/g, 'timetable')
    .replace(/date[\s-]?sheet/g, 'datesheet')
    .replace(/e[\s-]?tender/g, 'etender tender')
    .replace(/e[\s-]?cell/g, 'ecell')
    .replace(/ph\.?d\.?/g, 'phd')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 99;
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

export function detectDepartment(query) {
  const q = ` ${String(query || '').toLowerCase()} `;
  if (/\b(cse|cs|comp\s*sci|computer\s*science|computer\s*eng)\b/.test(q)) return 'CSE';
  if (/\b(ece|ec|electronics)\b/.test(q)) return 'ECE';
  if (/\b(mech|me|mechanical)\b/.test(q)) return 'MECH';
  if (/\b(civil|ce)\b/.test(q)) return 'CIVIL';
  if (/\b(applied\s*science|applied\s*sciences|first\s*year|1st\s*year|\bas\b)\b/.test(q)) return 'AS';
  return '';
}

export function detectIntent(rawQuery, context = {}) {
  const q = String(rawQuery || '').trim().toLowerCase();
  const norm = q.replace(/[^\w\s\u0900-\u097f]/g, ' ').replace(/\s+/g, ' ').trim();

  if (!norm) return { intent: 'empty', department: '' };

  if (/^(hi+|hello+|hey+|namaste|namaskar|good\s*(morning|afternoon|evening)|hola|hlo|नमस्ते|हैलो)\b/.test(norm) && norm.split(' ').length <= 4) {
    return { intent: 'greeting', department: '' };
  }
  if (/^(thanks|thank you|thx|ty|ok thanks|dhanyavad|shukriya|धन्यवाद)\b/.test(norm) && norm.split(' ').length <= 4) {
    return { intent: 'thanks', department: '' };
  }
  if (/^(help|menu|options|what can you do|commands|सहायता)$/.test(norm)) {
    return { intent: 'help', department: '' };
  }

  // Personal / account-specific record queries cannot be answered from public portal data
  if (/\b(my|mera|meri)\s+(gpa|cgpa|sgpa|marks|grade|grades|result|attendance|roll\s*no|rank|fee\s*status|receipt|id\s*card)\b/.test(q) || /\b(roll\s*(no|number)|gpa|cgpa|sgpa)\b/.test(q)) {
    return { intent: 'personal_record', department: '' };
  }

  let dept = detectDepartment(q);
  // Context carryover for short follow-ups like "syllabus?", "timetable?", "labs?", "hod?"
  const isShortFollowUp = norm.split(' ').length <= 4;
  const usesContextDept =
    !dept &&
    context.lastDepartment &&
    (isShortFollowUp || /\b(their|its|that dept|same department|this department)\b/.test(q));
  if (usesContextDept && /\b(hod|head|faculty|professor|teacher|syllabus|timetable|time table|schedule|lab|labs|research|nba|overview|about)\b/.test(q)) {
    dept = context.lastDepartment;
  }

  if (/\b(principal|prinicipal|princpal|head of (the )?(college|institute))\b/.test(q)) {
    return { intent: 'principal', department: 'CSE' };
  }
  if (/\b(hod|hods|head of department|heads of department)\b/.test(q)) {
    return { intent: 'hod', department: dept };
  }
  if (/\b(canteen|canten|cantin|cafeteria|food)\b/.test(q)) {
    return { intent: 'canteen', department: '' };
  }
  if (/\b(form|forms|proforma|performa|bus pass|download|downloads)\b/.test(q)) {
    return { intent: 'forms', department: '' };
  }
  if (/\b(fee|fees|tution|tuition|semester fee|fee structure|no dues)\b/.test(q)) {
    return { intent: 'fees', department: dept };
  }
  if (/\b(scholarship|scholarships|scholorship|schollarship|freeship|tfw|fee waiver|concession|stipend)\b/.test(q)) {
    return { intent: 'scholarship', department: dept };
  }
  if (/\b(anti[\s-]?ragging|ragging|harassment|helpline)\b/.test(q)) {
    return { intent: 'antiragging', department: '' };
  }
  if (/\b(latest|recent|new)\s+(notice|notices|circular|circulars|update|updates|announcement)\b/.test(q) || /^(notices|latest notices|all notices|recent updates)$/.test(norm)) {
    return { intent: 'latest_notices', department: dept };
  }
  if (/\b(admission|admissions|addmission|seat matrix|seats|intake|jac|counselling|pu[\s-]?leet|leet|lateral|apply)\b/.test(q)) {
    return { intent: 'admissions', department: dept };
  }
  if (/\b(hostel|hostels|hostle|warden|mess|curfew)\b/.test(q)) {
    const hostelType = /\bgirls?\b|\bgh\b/.test(q) ? 'girls' : /\bboys?\b|\bbh\b/.test(q) ? 'boys' : '';
    return { intent: 'hostel', department: '', subType: hostelType };
  }
  if (/\b(syllabus|syallbus|sylabus|curriculum|scheme|subjects)\b/.test(q)) {
    return { intent: 'syllabus', department: dept };
  }
  if (/\b(timetable|timetabel|time table|class schedule|routine)\b/.test(q)) {
    return { intent: 'timetable', department: dept };
  }
  if (/\b(exam|exams|date[\s-]?sheet|academic calendar|calendar|holiday)\b/.test(q)) {
    return { intent: 'calendar_exams', department: dept };
  }
  if (/\b(tender|tenders|e[\s-]?tender|nit|quotation)\b/.test(q)) {
    return { intent: 'tenders', department: '' };
  }
  if (/\b(nirf|ranking|rank|median salary|package|placement|placements|recruiter)\b/.test(q)) {
    return { intent: 'nirf_placements', department: '' };
  }
  if (/\b(rti|cpio|proactive disclosure)\b/.test(q)) {
    return { intent: 'rti', department: '' };
  }
  if (/\b(contact|address|phone|telephone|email|reach|directions|isbt|airport|railway|map)\b/.test(q)) {
    return { intent: 'contact', department: dept };
  }
  if (/\b(faculty|professors|teachers|staff)\b/.test(q) && dept) {
    return { intent: 'faculty_list', department: dept };
  }
  if (/\b(lab|labs|laboratory|laboratories)\b/.test(q) && dept) {
    return { intent: 'labs', department: dept };
  }
  if (/\b(club|clubs|society|societies|chapter|chapters|student council|nss|ecell|e-cell)\b/.test(q)) {
    return { intent: 'student_life', department: '' };
  }

  return { intent: 'general', department: dept };
}

/**
 * Build a fast inverted BM25 index over all normalized Knowledge Documents.
 */
export function buildSearchIndex(docs) {
  const N = docs.length || 1;
  const docTokens = [];
  const docLen = [];
  const df = new Map();
  const vocab = new Set();

  let totalLen = 0;

  for (let i = 0; i < docs.length; i++) {
    const d = docs[i];
    const weightedTokens = [
      ...tokenize(d.title).flatMap((t) => [t, t, t, t]),
      ...tokenize(d.subtitle).flatMap((t) => [t, t]),
      ...tokenize(d.keywords).flatMap((t) => [t, t]),
      ...tokenize(d.category),
      ...tokenize(d.department),
      ...tokenize(d.text),
    ];

    const tf = new Map();
    for (const tok of weightedTokens) {
      tf.set(tok, (tf.get(tok) || 0) + 1);
      vocab.add(tok);
    }
    for (const tok of tf.keys()) {
      df.set(tok, (df.get(tok) || 0) + 1);
    }
    docTokens.push(tf);
    docLen.push(weightedTokens.length || 1);
    totalLen += weightedTokens.length || 1;
  }

  return {
    docs,
    N,
    avgdl: totalLen / N,
    docTokens,
    docLen,
    df,
    vocab: Array.from(vocab),
  };
}

function expandQueryTokens(rawTokens, vocab) {
  const weights = new Map();
  const add = (tok, w) => {
    if ((weights.get(tok) || 0) < w) weights.set(tok, w);
  };

  for (const tok of rawTokens) {
    add(tok, 1.0);
    const syns = SYNONYM_MAP.get(tok);
    if (syns) {
      for (const s of syns) add(s, 0.55);
    }
    // Fuzzy typo recovery (only if exact token not in vocab and length >= 4)
    if (tok.length >= 4 && !vocab.includes(tok)) {
      const maxDist = tok.length >= 7 ? 2 : 1;
      for (const v of vocab) {
        if (v.length >= 4 && Math.abs(v.length - tok.length) <= maxDist && v[0] === tok[0]) {
          const dist = levenshtein(tok, v);
          if (dist <= maxDist) add(v, dist === 1 ? 0.8 : 0.6);
        }
      }
    }
  }
  return weights;
}

/**
 * Score & rank documents using BM25 + department boost + recency boost + exact phrase match.
 */
export function searchIndex(index, query, { department = '', limit = 8 } = {}) {
  const rawTokens = tokenize(query);
  if (!rawTokens.length || !index?.docs?.length) return [];

  const qWeights = expandQueryTokens(rawTokens, index.vocab);
  const k1 = 1.4;
  const b = 0.72;
  const phrase = String(query || '').toLowerCase().trim();
  const nowMs = Date.now();

  const scored = [];
  for (let i = 0; i < index.docs.length; i++) {
    const tfMap = index.docTokens[i];
    const dl = index.docLen[i];
    let score = 0;

    for (const [term, qWeight] of qWeights.entries()) {
      const tf = tfMap.get(term);
      if (!tf) continue;
      const docFreq = index.df.get(term) || 1;
      const idf = Math.log(1 + (index.N - docFreq + 0.5) / (docFreq + 0.5));
      const num = tf * (k1 + 1);
      const den = tf + k1 * (1 - b + (b * dl) / (index.avgdl || 1));
      score += idf * (num / den) * qWeight;
    }

    if (score <= 0) continue;

    const doc = index.docs[i];
    const titleLower = doc.title.toLowerCase();

    // Exact phrase & title boosts
    if (phrase.length >= 4 && titleLower.includes(phrase)) score *= 1.9;
    if (department && doc.department === department) score *= 1.55;
    if (department && doc.department && doc.department !== department && ['hod', 'faculty_list', 'labs', 'document'].includes(doc.type)) {
      score *= 0.45;
    }

    // Prefer curated PDF excerpts & individual person/HOD profiles over list summaries
    if (doc.id.startsWith('pdf:')) score *= 1.25;
    if (doc.type === 'person' || doc.type === 'hod' || doc.type === 'principal') score *= 1.45;
    if (doc.type === 'research' && /\b(dr|prof|mr|ms|er)\b/.test(phrase)) score *= 0.55;
    if (doc.type === 'navigation') score *= 0.65;

    // Gentle recency boost for notices, updates, news, tenders, events
    if (doc.date && ['notice', 'update', 'news', 'tender', 'event'].includes(doc.type)) {
      const t = Date.parse(doc.date);
      if (!Number.isNaN(t)) {
        const ageDays = Math.max(0, (nowMs - t) / 86400000);
        if (ageDays < 30) score *= 1.35;
        else if (ageDays < 180) score *= 1.18;
        else if (ageDays < 365) score *= 1.06;
      }
    }

    scored.push({ doc, score });
  }

  scored.sort((a, b) => b.score - a.score || (b.doc.date || '').localeCompare(a.doc.date || ''));
  return scored.slice(0, limit);
}
