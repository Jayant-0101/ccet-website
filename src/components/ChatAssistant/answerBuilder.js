import { CHAT_CONFIG } from './chatConfig.js';
import { DEPARTMENT_MAP } from './staticKnowledge.js';
import { detectIntent, searchIndex, tokenize } from './searchEngine.js';
import { formatDisplayDate, truncateText, resolvePortalUrl } from './urlUtils.js';

const formatEmailRows = (rawEmail) => {
  if (!rawEmail) return [];
  return String(rawEmail)
    .split(/[|;,]+/)
    .map((e) => e.trim())
    .filter(Boolean)
    .map((e, i, arr) => ({
      label: arr.length === 1 ? 'Email' : i === 0 ? 'Email' : '',
      value: e,
      href: `mailto:${e}`,
    }));
};

const cleanEmailText = (rawEmail) => {
  if (!rawEmail) return '';
  return String(rawEmail)
    .split(/[|;,]+/)
    .map((e) => e.trim())
    .filter(Boolean)
    .join(', ');
};

const uniqueLinks = (links = [], max = 5) => {
  const seen = new Set();
  const out = [];
  for (const l of links) {
    if (!l || !l.url || seen.has(l.url)) continue;
    seen.add(l.url);
    out.push(l);
    if (out.length >= max) break;
  }
  return out;
};

const deptFollowUps = (code) => {
  const d = DEPARTMENT_MAP[code];
  if (!d) return [];
  return [
    `${d.short} HOD & Contact`,
    `${d.short} Faculty List`,
    `${d.short} Syllabus`,
    `${d.short} Time Table`,
  ];
};

/**
 * Generate a grounded, structured, institutional answer from the Knowledge Index
 * plus optional real-time notice matches fetched directly from notices.php.
 */
export function buildAssistantAnswer(question, index, { context = {}, liveNotices = [], lang = 'en' } = {}) {
  const docs = index?.docs || [];
  const { intent, department, subType } = detectIntent(question, context);
  const byType = (type) => docs.filter((d) => d.type === type);
  const byId = (id) => docs.find((d) => d.id === id);

  const nextContext = {
    lastDepartment: department || context.lastDepartment || '',
    lastIntent: intent,
  };

  // Greetings / Thanks / Help
  if (intent === 'greeting') {
    return {
      title: lang === 'hi' ? 'नमस्ते! CCET सहायता केंद्र में आपका स्वागत है।' : 'Hello! Welcome to the CCET Help Assistant.',
      body:
        lang === 'hi'
          ? 'मैं आपको Chandigarh College of Engineering and Technology (Degree Wing) की आधिकारिक वेबसाइट से प्रवेश, शुल्क, छात्रवृत्ति, विभाग, HOD व संकाय, नोटिस, पाठ्यक्रम, समय-सारिणी, छात्रावास, एंटी-रैगिंग हेल्पलाइन, RTI, NIRF और फ़ॉर्म की सटीक जानकारी खोजने में मदद कर सकता हूँ।'
          : 'I can help you find official information across the CCET (Degree Wing) portal — including admissions, seat matrix, fee notices, scholarships, departments, faculty & HODs, syllabi, timetables, latest notices, tenders, hostels, canteen hours, anti-ragging helplines, RTI, NIRF, and student forms.',
      cards: [],
      links: [
        { label: 'Admissions & B.E.', url: '/programmes/degree', internal: true, kind: 'page' },
        { label: 'All Notices', url: '/notices', internal: true, kind: 'page' },
        { label: 'Admissions Helpdesk', url: '/admissions/help-desk', internal: true, kind: 'page' },
      ],
      followUps: ['Latest notices', 'B.E. seat matrix & admissions', 'List all departments and HODs', 'Contact details'],
      source: 'CCET Portal Help Desk',
      context: nextContext,
    };
  }

  if (intent === 'thanks') {
    return {
      title: lang === 'hi' ? 'धन्यवाद!' : 'You are welcome.',
      body:
        lang === 'hi'
          ? 'यदि आपको किसी अन्य नोटिस, विभाग, दस्तावेज़ या नियम की जानकारी चाहिए तो बेझिझक पूछें।'
          : 'Please feel free to ask if you need help locating any other notice, department, document, or college service.',
      cards: [],
      links: [],
      followUps: ['Latest notices', 'Academic calendar & exams', 'Forms & downloads'],
      source: 'CCET Portal Help Desk',
      context: nextContext,
    };
  }

  if (intent === 'help') {
    return {
      title: 'How I Can Assist You',
      body:
        'You can ask in plain English (or Hindi/Hinglish) about any section of the CCET (Degree Wing) website. Examples:\n' +
        '• "Who is the HOD of CSE?" (then follow up with "syllabus?" or "timetable?")\n' +
        '• "Latest fee structure notice" or "scholarships and TFW rules"\n' +
        '• "Girls hostel warden contact & rules"\n' +
        '• "Anti-ragging helpline numbers"\n' +
        '• "NIRF 2026 placement median salary"\n' +
        '• "No dues form" or "bus pass form"',
      cards: [],
      links: [{ label: 'Browse All FAQs', url: '/faq', internal: true, kind: 'page' }],
      followUps: ['Latest notices', 'B.E. admissions & seats', 'Scholarships & concessions', 'Hostels & rules'],
      source: 'CCET Portal Directory',
      context: nextContext,
    };
  }

  // Personal student record privacy boundary
  if (intent === 'personal_record') {
    return {
      title: 'Personal Student Records Are Not Public',
      body:
        'For student privacy and security, individual records such as roll-number results, GPA/CGPA, attendance, or personal fee receipts are not accessible through this public website assistant.\n' +
        'Please check official University/College result notices or contact the Academic Section / Admissions Helpdesk.',
      cards: [],
      links: [
        { label: 'Exam & Result Notices', url: '/notices', internal: true, kind: 'page' },
        { label: 'Admissions Helpdesk', url: '/admissions/help-desk', internal: true, kind: 'page' },
        { label: 'Contact CCET', url: '/contact', internal: true, kind: 'page' },
      ],
      followUps: ['Academic calendar & exams', 'Latest notices', 'Forms & downloads'],
      source: 'Privacy Policy · CCET Portal',
      context: nextContext,
    };
  }

  // Intent: Principal
  if (intent === 'principal') {
    const p = docs.find((d) => d.type === 'principal');
    const msg = byId('static:principal-message');
    if (p) {
      return {
        title: "Principal — CCET (Degree Wing)",
        body: p.text,
        cards: [
          {
            kind: 'detail',
            heading: p.meta?.name || p.title,
            subheading: p.meta?.role || 'Principal',
            rows: [
              p.meta?.edu ? { label: 'Qualification', value: p.meta.edu } : null,
              ...formatEmailRows(p.meta?.email),
              p.meta?.phone ? { label: 'Phone', value: p.meta.phone, href: `tel:${p.meta.phone}` } : null,
              p.meta?.room ? { label: 'Office', value: p.meta.room } : null,
            ].filter(Boolean),
          },
        ],
        links: uniqueLinks([...(p.links || []), ...(msg?.links || [])]),
        followUps: ['Officials at CCET', 'List all departments and HODs', 'Contact details & address'],
        source: `${p.sourceApi} · Principal.jsx`,
        context: nextContext,
      };
    }
  }

  // Intent: HOD(s)
  if (intent === 'hod') {
    const hodDocs = byType('hod');
    const acadHeads = docs.filter((d) => d.id.startsWith('acadhead:'));
    if (department) {
      const target = hodDocs.find((d) => d.department === department) || acadHeads.find((d) => d.department === department);
      if (target) {
        return {
          title: target.title,
          body: truncateText(target.text.replace(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})(\|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})+/g, (m) => cleanEmailText(m)), 500),
          cards: [
            {
              kind: 'detail',
              heading: target.meta?.name || target.title,
              subheading: target.meta?.role || `HOD, ${DEPARTMENT_MAP[department]?.name || department}`,
              rows: [
                { label: 'Department', value: DEPARTMENT_MAP[department]?.name || department },
                ...formatEmailRows(target.meta?.email),
                target.meta?.phone ? { label: 'Phone', value: target.meta.phone, href: `tel:${target.meta.phone}` } : null,
              ].filter(Boolean),
            },
          ],
          links: uniqueLinks(target.links),
          followUps: deptFollowUps(department),
          source: target.sourceApi || 'hods.php',
          context: nextContext,
        };
      }
    }
    if (hodDocs.length) {
      return {
        title: 'Heads of Departments (HODs) — CCET',
        body: 'Here are the current Heads of Departments published on the live CCET portal:',
        cards: [
          {
            kind: 'list',
            items: hodDocs.map((h) => ({
              title: `${DEPARTMENT_MAP[h.department]?.short || h.department}: ${h.meta?.name || h.title}`,
              subtitle: [h.meta?.role, h.meta?.email].filter(Boolean).join(' · '),
              link: h.links?.[0],
            })),
          },
        ],
        links: [{ label: 'All Academic Heads', url: '/about/academic-heads', internal: true, kind: 'page' }],
        followUps: ['CSE faculty list', 'ECE syllabus', 'Mechanical labs', 'Principal details'],
        source: 'hods.php',
        context: nextContext,
      };
    }
  }

  // Intent: Faculty list for a specific department
  if (intent === 'faculty_list' && department) {
    const dir = byId(`facultydir:${department}`);
    if (dir) {
      const members = dir.meta?.members || [];
      return {
        title: dir.title,
        body: `Found ${members.length} listed faculty member(s) in ${DEPARTMENT_MAP[department]?.name || department}.`,
        cards: [
          {
            kind: 'list',
            items: members.slice(0, 14).map((m) => ({
              title: m.name,
              subtitle: [m.designation, m.email, m.phone].filter(Boolean).join(' · '),
            })),
          },
        ],
        links: uniqueLinks(dir.links),
        followUps: deptFollowUps(department),
        source: dir.sourceApi,
        context: nextContext,
      };
    }
  }

  // Intent: Latest notices (+ live real-time notices.php results)
  if (intent === 'latest_notices') {
    const archive = byType('notice')
      .filter((d) => d.sourceApi === 'notices.php')
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const merged = [...liveNotices.map((n) => ({
      title: n.title,
      date: n.date,
      type: n.type,
      url: resolvePortalUrl(n.link),
    }))];
    const seen = new Set(merged.map((m) => `${m.title}|${m.date}`));
    for (const a of archive) {
      const k = `${a.title}|${a.date}`;
      if (!seen.has(k)) {
        seen.add(k);
        merged.push({
          title: a.title,
          date: a.date,
          type: a.category.replace(/^Notice · /, ''),
          url: a.links?.[0]?.url || '',
        });
      }
      if (merged.length >= 10) break;
    }
    const updates = byType('update').slice(0, 4);

    return {
      title: 'Latest Notices & Announcements',
      body: merged.length
        ? `Showing the ${Math.min(merged.length, 8)} most recent notices from the CCET portal database:`
        : 'No notices are currently loaded. Please open the Notices page.',
      cards: [
        merged.length
          ? {
              kind: 'list',
              items: merged.slice(0, 8).map((n) => ({
                title: n.title,
                subtitle: [n.type ? n.type.toUpperCase() : '', n.date ? formatDisplayDate(n.date) : ''].filter(Boolean).join(' · '),
                link: n.url ? { label: 'View PDF', url: n.url, internal: false, kind: 'pdf' } : null,
              })),
            }
          : null,
        updates.length
          ? {
              kind: 'list',
              heading: 'Recent Marquee Updates',
              items: updates.map((u) => ({
                title: u.title,
                subtitle: u.date ? formatDisplayDate(u.date) : '',
                link: u.links?.[0] || null,
              })),
            }
          : null,
      ].filter(Boolean),
      links: [
        { label: 'All Notices Archive', url: '/notices', internal: true, kind: 'page' },
        { label: 'Admission Notices', url: '/admissions/notices', internal: true, kind: 'page' },
      ],
      followUps: ['Latest fee notices', 'Admission notices', 'Exam date-sheet', 'Tenders'],
      source: 'notices.php & marquee.php (live)',
      context: nextContext,
    };
  }

  // Intent: Fees
  if (intent === 'fees') {
    const feeNotices = [
      ...liveNotices.filter((n) => /fee|dues|freeship/i.test(`${n.title} ${n.type}`)).map((n) => ({
        title: n.title,
        subtitle: [n.type?.toUpperCase(), formatDisplayDate(n.date)].filter(Boolean).join(' · '),
        link: n.link ? { label: 'View PDF', url: resolvePortalUrl(n.link), internal: false, kind: 'pdf' } : null,
      })),
      ...byType('notice')
        .filter((d) => /fee|dues/i.test(`${d.title} ${d.category}`))
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
        .map((d) => ({
          title: d.title,
          subtitle: d.date ? formatDisplayDate(d.date) : d.category,
          link: d.links?.[0] || null,
        })),
    ];
    const dedupFee = [];
    const seenF = new Set();
    for (const item of feeNotices) {
      if (seenF.has(item.title)) continue;
      seenF.add(item.title);
      dedupFee.push(item);
      if (dedupFee.length >= 6) break;
    }

    const prospectusDocs = byId('prospectus:2') || docs.find((d) => d.id.startsWith('prospectus:'));
    const noDues = docs.find((d) => /no dues/i.test(d.title) && d.type === 'form');

    return {
      title: 'Fee Structure & Fee Notices',
      body:
        'Please refer to the latest official Fee Structure & semester fee submission notices below (published directly from the CCET notices database). Note: The college homepage summary card lists an older historical figure (₹45,500, 2012–13), so always verify current tuition and dues from the latest academic session PDF.',
      cards: [
        dedupFee.length
          ? { kind: 'list', heading: 'Latest Fee Notices', items: dedupFee }
          : null,
      ].filter(Boolean),
      links: uniqueLinks([
        ...(noDues?.links || []),
        ...(prospectusDocs?.links || []),
        { label: 'Scholarships & Fee Concessions', url: '/scholarships', internal: true, kind: 'page' },
        { label: 'All Notices', url: '/notices', internal: true, kind: 'page' },
      ]),
      followUps: ['Scholarships & fee concessions', 'Tuition Fee Waiver (TFW)', 'No dues form', 'Latest prospectus'],
      source: 'notices.php · academic-prospectus.php',
      context: nextContext,
    };
  }

  // Intent: Scholarships
  if (intent === 'scholarship') {
    const pdfSch = byId('pdf:scholarships-guide');
    const liveSch = byId('scholarships:live');
    const schNotices = byType('notice')
      .filter((d) => /scholarship|freeship/i.test(`${d.title} ${d.category}`))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 4);

    return {
      title: 'Scholarships, Fee Concessions & EWS/TFW',
      body:
        'Summary of schemes from the official CCET Scholarships document (scholar.pdf):\n' +
        '• CCET Fee Concessions: Half freeship on tuition for SC/ST students; full freeship for top 5% merit & half freeship for next 5% (after 1st year).\n' +
        '• UT Meritorious SC/OBC Scheme (1988): Family income ≤ ₹2.50 lakh/year; tuition reimbursement up to ₹30,000 p.a. + monthly allowance.\n' +
        '• Minority Merit-cum-Means: Family income ≤ ₹2.50 lakh/year; up to ₹20,000 p.a. course fee + ₹500–₹1,000/month.\n' +
        '• Tuition Fee Waiver (TFW, 5% supernumerary): 12 seats (3/branch), family income ≤ ₹8 lakh/year, 60% marks, JEE Main merit.\n' +
        '• EWS Reservation (10%): Gross family income below ₹8 lakh/year (Tehsildar certificate required).\n' +
        '• UT Merit-cum-Means / Necessitous / Merit Scholarships: 1st-year applications usually by 30th September.',
      cards: [
        liveSch ? { kind: 'detail', heading: 'Scholarship Office', subheading: 'Live portal info', rows: [{ label: 'Details', value: truncateText(liveSch.text, 240) }] } : null,
        schNotices.length
          ? {
              kind: 'list',
              heading: 'Recent Scholarship Notices',
              items: schNotices.map((n) => ({
                title: n.title,
                subtitle: n.date ? formatDisplayDate(n.date) : '',
                link: n.links?.[0] || null,
              })),
            }
          : null,
      ].filter(Boolean),
      links: uniqueLinks([...(liveSch?.links || []), ...(pdfSch?.links || [])]),
      followUps: ['Latest fee notices', 'B.E. seat matrix & admissions', 'Admissions Helpdesk'],
      source: 'scholarships.php · pdf/scholar.pdf · notices.php',
      context: nextContext,
    };
  }

  // Intent: Anti-Ragging
  if (intent === 'antiragging') {
    const arHelp = byId('antiragging:helpline');
    const arComm = byId('antiragging:committee');
    return {
      title: 'Anti-Ragging Policy, Committee & Helplines',
      body:
        'Ragging is strictly banned in any form inside and outside CCET and is a cognizable offence under Hon’ble Supreme Court directions. Key published contacts and helplines:',
      cards: [
        arHelp
          ? {
              kind: 'list',
              heading: 'Emergency Helplines & Contacts',
              items: arHelp.text
                .split('\n')
                .slice(1, 9)
                .filter(Boolean)
                .map((line) => ({ title: line })),
            }
          : null,
      ].filter(Boolean),
      links: uniqueLinks([...(arHelp?.links || []), ...(arComm?.links || [])]),
      followUps: ['Anti-ragging committee members', 'Hostel rules', 'Student Welfare officials'],
      source: 'anti-ragging.php · anti-ragging-committee.php',
      context: nextContext,
    };
  }

  // Intent: Hostel
  if (intent === 'hostel') {
    const types = subType ? [subType] : ['boys', 'girls'];
    const cards = [];
    const links = [];
    for (const t of types) {
      const label = t === 'boys' ? 'Boys Hostel' : 'Girls Hostel';
      const staff = byId(`hostel:${t}:staff`);
      const rules = byId(`hostel:${t}:rules`);
      const notices = docs
        .filter((d) => d.id.startsWith(`hostel:${t}:notice:`))
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
        .slice(0, 3);
      if (staff) {
        cards.push({
          kind: 'detail',
          heading: `${label} — Wardens & Contacts`,
          rows: staff.text.split('\n').filter(Boolean).slice(0, 5).map((line, i) => ({ label: `Contact ${i + 1}`, value: line })),
        });
        links.push(...(staff.links || []));
      }
      if (rules) {
        cards.push({
          kind: 'detail',
          heading: `${label} — Rules Summary`,
          rows: [{ label: 'Note', value: `${rules.subtitle}. Sample: ${truncateText(rules.text, 240)}` }],
        });
      }
      if (notices.length) {
        cards.push({
          kind: 'list',
          heading: `${label} — Recent Notices`,
          items: notices.map((n) => ({
            title: n.title.replace(`${label}: `, ''),
            subtitle: n.date ? formatDisplayDate(n.date) : '',
            link: n.links?.[0] || null,
          })),
        });
      }
    }
    return {
      title: subType ? `${subType === 'boys' ? 'Boys' : 'Girls'} Hostel — Information` : 'Hostels (Boys & Girls) — Contacts, Rules & Notices',
      body: 'Official hostel warden contacts, forms, rules, and latest notices from the CCET portal:',
      cards,
      links: uniqueLinks(links),
      followUps: ['Boys hostel wardens', 'Girls hostel rules', 'Canteen timings', 'Anti-ragging helpline'],
      source: 'hostel.php',
      context: nextContext,
    };
  }

  // Intent: Admissions & Seat Matrix
  if (intent === 'admissions') {
    const be = docs.find((d) => d.id.startsWith('prog:prog_bachelor:'));
    const leet = docs.find((d) => d.id.startsWith('prog:prog_leet:'));
    const phd = docs.find((d) => d.id.startsWith('prog:prog_phd:'));
    const eoa = byId('pdf:aicte-eoa-2025-26');
    const hd = byId('helpdesk:admissions');
    const admNotices = byType('notice')
      .filter((d) => /admission|counselling|jac|leet|seat/i.test(`${d.title} ${d.category}`))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 4);

    return {
      title: 'Admissions, Programmes & Approved Intake',
      body:
        'CCET (Degree Wing) offers 4-year B.E. degrees (via JAC Chandigarh / JEE Main), lateral entry into 2nd year (via PU-LEET), M.E./M.Tech (CSE), and Ph.D. programmes affiliated to Panjab University.\n' +
        'Approved AICTE EoA 2025-26 Intake (Permanent ID: 1-3134514):\n' +
        '• B.E. Civil Engineering: 60 seats\n' +
        '• B.E. Computer Science & Engineering: 60 seats\n' +
        '• B.E. Electronics & Communication Engineering: 60 seats\n' +
        '• B.E. Mechanical Engineering: 60 seats (Total UG: 240)\n' +
        '• M.E. / PG Computer Science & Engineering: 9 seats\n' +
        'Plus 5% supernumerary TFW seats (12 seats total: 3/branch) and 10% EWS reservation as per Chandigarh Administration norms.',
      cards: [
        admNotices.length
          ? {
              kind: 'list',
              heading: 'Recent Admission Notices',
              items: admNotices.map((n) => ({
                title: n.title,
                subtitle: n.date ? formatDisplayDate(n.date) : '',
                link: n.links?.[0] || null,
              })),
            }
          : null,
      ].filter(Boolean),
      links: uniqueLinks([
        ...(be?.links || []).slice(0, 2),
        ...(leet?.links || []).slice(0, 1),
        ...(phd?.links || []).slice(0, 1),
        ...(eoa?.links || []).slice(0, 1),
        ...(hd?.links || []).slice(0, 1),
      ]),
      followUps: ['Latest fee notices', 'Scholarships & TFW rules', 'Admissions Helpdesk', 'Academic prospectus'],
      source: 'programmes.php · EoA 2025-26 PDF · notices.php',
      context: nextContext,
    };
  }

  // Intent: Syllabus / Timetable / Labs for a specific dept (or all)
  if (intent === 'syllabus' || intent === 'timetable' || intent === 'labs') {
    const labelMap = { syllabus: 'Syllabus', timetable: 'Time Table', labs: 'Laboratories' };
    const matches = docs.filter((d) => {
      if (intent === 'labs') return d.type === 'labs' && (!department || d.department === department);
      return d.category === (intent === 'syllabus' ? 'Syllabus & Curriculum' : 'Time Tables') && (!department || d.department === department);
    });
    if (matches.length) {
      const pdfNote = intent === 'timetable' && (!department || department === 'CSE') ? byId('pdf:cse-timetable-note') : null;
      return {
        title: `${department ? `${DEPARTMENT_MAP[department]?.name || department} — ` : 'All Departments — '}${labelMap[intent]}`,
        body: pdfNote
          ? truncateText(pdfNote.text, 420)
          : `Official ${labelMap[intent].toLowerCase()} records published on the CCET portal:`,
        cards: [
          {
            kind: 'list',
            items: matches.slice(0, 8).map((m) => ({
              title: m.title,
              subtitle: m.subtitle,
              link: m.links?.[0] || null,
            })),
          },
        ],
        links: uniqueLinks(matches.flatMap((m) => m.links || []), 6),
        followUps: department ? deptFollowUps(department) : ['CSE syllabus', 'ECE timetable', 'Mechanical labs', 'Civil faculty'],
        source: intent === 'labs' ? 'laboratories.php' : `${intent}.php`,
        context: nextContext,
      };
    }
  }

  // Intent: NIRF & Placements
  if (intent === 'nirf_placements') {
    const nirf26 = byId('pdf:nirf-2026');
    const nirfDocs = byType('ranking').filter((d) => d.id.startsWith('nirf:'));
    return {
      title: 'NIRF Data & Placement Summary (IR-E-C-29359)',
      body:
        'From CCET’s official NIRF 2026 Engineering submission:\n' +
        '• 2024-25: 190 graduated · 87 placed · Median salary ₹6,00,000 · 10 higher studies\n' +
        '• 2023-24: 206 graduated · 119 placed · Median salary ₹6,20,000 · 10 higher studies\n' +
        '• 2022-23: 269 graduated · 38 placed · Median salary ₹2,10,000 · 27 higher studies\n' +
        '• Total UG Strength: 896 (716 male, 180 female) · Ph.D. pursuing: 20 full-time\n' +
        '• Patents Granted: 4 (2024), 8 (2023)',
      cards: [],
      links: uniqueLinks([...(nirf26?.links || []), ...nirfDocs.flatMap((n) => n.links || []).slice(0, 2)]),
      followUps: ['Placements & T&P portal', 'Research & Consultancy', 'AICTE EoA 2025-26'],
      source: 'pdf/NIRF Report 2026.pdf · nirf.php',
      context: nextContext,
    };
  }

  // Intent: Contact & Directions
  if (intent === 'contact') {
    const sum = byId('contact:summary');
    const dir = byId('contact:directions');
    const mapDoc = byId('static:campus-map');
    const rows = [];
    if (sum?.meta?.address) rows.push({ label: 'Address', value: sum.meta.address });
    if (sum?.meta?.phone) rows.push({ label: 'Phone', value: sum.meta.phone, href: `tel:${sum.meta.phone}` });
    for (const e of (sum?.meta?.emails || []).slice(0, 5)) {
      rows.push({ label: e.name, value: e.email, href: `mailto:${e.email}` });
    }
    return {
      title: 'Contact Details & Campus Location',
      body: dir ? truncateText(dir.text, 340) : 'Chandigarh College of Engineering & Technology (Degree Wing), Sector 26, Chandigarh – 160019.',
      cards: rows.length ? [{ kind: 'detail', heading: 'Official Contacts', rows }] : [],
      links: uniqueLinks([...(sum?.links || []), ...(mapDoc?.links || [])]),
      followUps: ['Admissions Helpdesk', 'Campus Map & facilities', 'Hostel wardens', 'How to reach from ISBT'],
      source: 'contact.php · contact-us.php · CampusMap.jsx',
      context: nextContext,
    };
  }

  // Intent: Calendar & Exams
  if (intent === 'calendar_exams') {
    const cal = docs.find((d) => /academic calendar/i.test(d.title));
    const exam = docs.find((d) => /date[\s-]?sheet|exam notice/i.test(d.title));
    const events = byType('event').sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 5);
    const examNotices = byType('notice')
      .filter((d) => /exam|date[\s-]?sheet|reappear|schedule/i.test(d.title))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 4);
    return {
      title: 'Academic Calendar, Exams & Events',
      body: 'Official academic calendar, examination date-sheets, and upcoming/recent events from CCET:',
      cards: [
        examNotices.length
          ? {
              kind: 'list',
              heading: 'Recent Examination Notices',
              items: examNotices.map((n) => ({
                title: n.title,
                subtitle: n.date ? formatDisplayDate(n.date) : '',
                link: n.links?.[0] || null,
              })),
            }
          : null,
        events.length
          ? {
              kind: 'list',
              heading: 'Event Calendar',
              items: events.map((e) => ({
                title: e.title,
                subtitle: e.subtitle,
                link: e.links?.[0] || null,
              })),
            }
          : null,
      ].filter(Boolean),
      links: uniqueLinks([
        ...(cal?.links || []),
        ...(exam?.links || []),
        { label: 'Academic Calendar Page', url: '/academics/calendar', internal: true, kind: 'page' },
        { label: 'Exam Notices Page', url: '/notices/exam-notice-2', internal: true, kind: 'page' },
        { label: 'Event Calendar', url: '/event-calendar', internal: true, kind: 'page' },
      ]),
      followUps: ['Latest notices', 'CSE timetable', 'Student clubs & fests'],
      source: 'header.php · event-calender.php · notices.php',
      context: nextContext,
    };
  }

  // Intent: Tenders
  if (intent === 'tenders') {
    const tenders = byType('tender').sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return {
      title: 'Tenders & E-Procurement (NIT)',
      body: `Showing ${Math.min(tenders.length, 8)} official tenders sorted newest-first:`,
      cards: [
        {
          kind: 'list',
          items: tenders.slice(0, 8).map((t) => ({
            title: t.title,
            subtitle: t.date ? formatDisplayDate(t.date) : '',
            link: t.links?.[0] || null,
          })),
        },
      ],
      links: [{ label: 'Open Tenders Page', url: '/notices/tenders', internal: true, kind: 'page' }],
      followUps: ['RTI & proactive disclosure', 'Audit reports', 'Latest notices'],
      source: 'tenders.php',
      context: nextContext,
    };
  }

  // Intent: RTI
  if (intent === 'rti') {
    const rtis = docs.filter((d) => d.id.startsWith('rti:'));
    return {
      title: 'Right to Information (RTI Act, 2005)',
      body: 'Section 4 Proactive Disclosure packages and transparency audit documents published on the CCET portal:',
      cards: [
        {
          kind: 'list',
          items: rtis.slice(0, 6).map((r) => ({
            title: r.title,
            subtitle: r.subtitle,
            link: r.links?.[0] || null,
          })),
        },
      ],
      links: [{ label: 'Open RTI Page', url: '/rti', internal: true, kind: 'page' }],
      followUps: ['Audit reports', 'Rules & policies', 'AICTE EoA 2025-26'],
      source: 'rti.php',
      context: nextContext,
    };
  }

  // Intent: Canteen
  if (intent === 'canteen') {
    const c = byId('campus:canteen');
    if (c) {
      return {
        title: c.title,
        body: c.text,
        cards: [],
        links: c.links,
        followUps: ['Campus Map & buildings', 'Boys hostel wardens', 'Girls hostel wardens'],
        source: c.sourceApi,
        context: nextContext,
      };
    }
  }

  // Intent: Forms & Downloads
  if (intent === 'forms') {
    const formDocs = searchIndex(index, question, { limit: 8 }).filter((r) => r.doc.type === 'form');
    const items = formDocs.length ? formDocs.map((r) => r.doc) : byType('form').slice(0, 8);
    return {
      title: 'Forms, Proformas & Downloads',
      body: 'Available official student, faculty, and departmental forms / downloads:',
      cards: [
        {
          kind: 'list',
          items: items.slice(0, 8).map((f) => ({
            title: f.title,
            subtitle: f.subtitle,
            link: f.links?.[0] || null,
          })),
        },
      ],
      links: [
        { label: 'All Forms Page', url: '/student-forms', internal: true, kind: 'page' },
        { label: 'Downloads Page', url: '/downloads', internal: true, kind: 'page' },
      ],
      followUps: ['Fee structure & notices', 'Scholarships', 'Academic calendar'],
      source: 'forms.php · downloads.php',
      context: nextContext,
    };
  }

  // General BM25 Search + Real-Time Notice Fallback
  const hits = searchIndex(index, question, { department, limit: CHAT_CONFIG.maxResultsInAnswer });
  const liveNoticeItems = liveNotices.slice(0, 4).map((n) => ({
    title: n.title,
    subtitle: [n.type?.toUpperCase(), n.date ? formatDisplayDate(n.date) : '', 'LIVE'].filter(Boolean).join(' · '),
    link: n.link ? { label: 'View PDF', url: resolvePortalUrl(n.link), internal: false, kind: 'pdf' } : null,
  }));

  if (!hits.length && !liveNoticeItems.length) {
    return {
      title: 'No exact match found on the portal',
      body:
        `I could not find published details matching "${truncateText(question, 80)}" in the current CCET portal records. ` +
        `This may be personal/account-specific data (like roll-number results or live hostel vacancy) or a document not yet uploaded. ` +
        `You can submit your question directly through the FAQ form or reach the Admissions Helpdesk (${CHAT_CONFIG.institute.helpdeskEmail}).`,
      cards: [],
      links: [
        { label: 'Search All Notices', url: '/notices', internal: true, kind: 'page' },
        { label: 'Admissions Helpdesk', url: '/admissions/help-desk', internal: true, kind: 'page' },
        { label: 'Ask on FAQ Page', url: '/faq', internal: true, kind: 'page' },
        { label: 'Contact Us', url: '/contact', internal: true, kind: 'page' },
      ],
      followUps: ['Latest notices', 'B.E. admissions & seats', 'List all departments and HODs', 'Contact details'],
      source: 'CCET Portal Assistant',
      context: nextContext,
    };
  }

  const top = hits[0]?.doc;
  const secondary = hits.slice(1, 6).map((h) => h.doc);
  const topTokens = tokenize(question);
  const effectiveDept = department || top?.department || context.lastDepartment || '';
  if (effectiveDept) nextContext.lastDepartment = effectiveDept;

  const cards = [];
  if ((top?.type === 'person' || top?.type === 'hod' || top?.type === 'principal') && top.meta) {
    cards.push({
      kind: 'detail',
      heading: top.meta.name || top.title,
      subheading: top.meta.role || top.subtitle,
      rows: [
        top.meta.dept ? { label: 'Department', value: top.meta.dept } : null,
        top.meta.edu ? { label: 'Qualification', value: top.meta.edu } : null,
        ...formatEmailRows(top.meta.email),
        top.meta.phone ? { label: 'Phone', value: top.meta.phone, href: `tel:${top.meta.phone}` } : null,
        top.meta.room ? { label: 'Office', value: top.meta.room } : null,
      ].filter(Boolean),
    });
  }

  if (secondary.length) {
    cards.push({
      kind: 'list',
      heading: top ? 'Other Relevant Records' : 'Matching Portal Records',
      items: secondary.map((d) => ({
        title: d.title,
        subtitle: [d.category, d.date ? formatDisplayDate(d.date) : ''].filter(Boolean).join(' · '),
        link: d.links?.[0] || null,
      })),
    });
  }

  if (liveNoticeItems.length) {
    cards.push({
      kind: 'list',
      heading: 'Matching Live Notices (notices.php)',
      items: liveNoticeItems,
    });
  }

  const smartFollowUps = effectiveDept && topTokens.length > 0
    ? deptFollowUps(effectiveDept)
    : ['Latest notices', 'Scholarships & concessions', 'Forms & downloads', 'Contact details'];

  return {
    title: top ? top.title : 'Matching Portal Notices',
    body: top ? truncateText(top.text, 620) : 'Found matching live notices from the CCET notices database:',
    cards,
    links: uniqueLinks(top ? top.links : [], 5),
    followUps: smartFollowUps.slice(0, CHAT_CONFIG.maxFollowUps),
    source: uniqueLinks(
      [top?.sourceApi, ...secondary.map((s) => s.sourceApi)].filter(Boolean).map((url) => ({ url })),
      3
    )
      .map((x) => x.url)
      .join(' · ') || 'CCET Portal API',
    context: nextContext,
  };
}
