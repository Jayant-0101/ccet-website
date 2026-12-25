import { DEPARTMENT_MAP, STATIC_DOCUMENTS } from './staticKnowledge.js';
import { resolvePortalUrl, stripHtml, isInternalRoute, isPdfUrl, truncateText } from './urlUtils.js';

const makeLink = (label, rawUrl, forceKind) => {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed === '#') return null;
  if (isInternalRoute(trimmed)) {
    return { label, url: trimmed, internal: true, kind: forceKind || 'page' };
  }
  const url = resolvePortalUrl(trimmed);
  if (!url) return null;
  return {
    label,
    url,
    internal: false,
    kind: forceKind || (isPdfUrl(url) ? 'pdf' : 'external'),
  };
};

const compactLinks = (arr) => arr.filter(Boolean);

const arrOf = (val) => {
  if (Array.isArray(val)) return val;
  if (val && Array.isArray(val.data)) return val.data;
  return [];
};

const normDept = (raw) => {
  const s = String(raw || '').toLowerCase();
  if (s.includes('cse') || s.includes('computer')) return 'CSE';
  if (s.includes('ece') || s.includes('electronic')) return 'ECE';
  if (s.includes('mech')) return 'MECH';
  if (s.includes('civil') || s === 'ce') return 'CIVIL';
  if (s.includes('applied') || s === 'as' || s.includes('science')) return 'AS';
  return '';
};

const cleanText = (val) => stripHtml(String(val ?? '')).replace(/\r/g, '').trim();

/**
 * Convert raw JSON fetched from ALL CCET API endpoints into a uniform,
 * compact array of searchable Knowledge Documents.
 */
export function buildKnowledgeDocuments(raw = {}, pdfExcerpts = []) {
  const docs = [];

  const push = (doc) => {
    if (!doc || (!doc.title && !doc.text)) return;
    docs.push({
      id: doc.id,
      type: doc.type || 'info',
      category: doc.category || 'General',
      department: doc.department || '',
      title: String(doc.title || '').trim(),
      subtitle: String(doc.subtitle || '').trim(),
      text: String(doc.text || '').trim(),
      keywords: String(doc.keywords || '').trim(),
      date: String(doc.date || '').trim(),
      links: compactLinks(doc.links || []),
      meta: doc.meta || null,
      sourceApi: doc.sourceApi || '',
    });
  };

  // 1. Static repo knowledge & extracted PDF excerpts
  for (const d of STATIC_DOCUMENTS) push(d);
  for (const d of pdfExcerpts) push(d);

  // 2. Dynamic Navigation (Header) — auto-discovers ANY future page, link, or PDF tab!
  const nav = raw.header_nav?.navigation;
  if (Array.isArray(nav)) {
    for (const item of nav) {
      if (item.nav_path && (!item.submenus || item.submenus.length === 0)) {
        const isExt = /^https?:/i.test(item.nav_path);
        push({
          id: `nav:${item.nav_name}`,
          type: 'navigation',
          category: 'Portal Navigation',
          title: item.nav_name,
          subtitle: isExt ? 'External official link in main menu' : 'Main menu section',
          text: `${item.nav_name} link available from the main navigation bar: ${item.nav_path}`,
          keywords: `menu navigation ${item.nav_name} ${isExt ? 'portal external' : ''}`,
          links: [makeLink(item.nav_name, item.nav_path)],
          sourceApi: 'header.php',
        });
      }
      for (const sm of item.submenus || []) {
        for (const tab of sm.tabs || []) {
          const links = [];
          if (tab.tab_path) links.push(makeLink(tab.tab_name, tab.tab_path));
          const pdfTitles = [];
          for (const pdf of tab.pdfs || []) {
            const pUrl = pdf.pdf_link || pdf.link || pdf.pdf_url || pdf.url;
            const pTitle = pdf.pdf_name || pdf.title || tab.tab_name;
            if (pUrl) {
              links.push(makeLink(`${pTitle} (PDF)`, pUrl, 'pdf'));
              pdfTitles.push(pTitle);
            }
          }
          push({
            id: `navtab:${tab.id || tab.tab_name}`,
            type: pdfTitles.length ? 'document' : 'navigation',
            category: `${item.nav_name} — ${sm.submenu_name}`,
            department: normDept(tab.tab_name + ' ' + sm.submenu_name),
            title: tab.tab_name,
            subtitle: `${item.nav_name} › ${sm.submenu_name}`,
            text: `${tab.tab_name} under ${item.nav_name} › ${sm.submenu_name}.${pdfTitles.length ? ` Documents: ${pdfTitles.join('; ')}.` : ''}`,
            keywords: `${item.nav_name} ${sm.submenu_name} ${tab.tab_name} ${pdfTitles.join(' ')}`,
            links,
            sourceApi: 'header.php',
          });
        }
      }
    }
  }

  // 3. Footer Quick Links
  if (Array.isArray(raw.footer?.sections)) {
    for (const sec of raw.footer.sections) {
      const secLinks = (sec.links || []).map((l) => makeLink(l.link_name, l.link_url));
      const names = (sec.links || []).map((l) => l.link_name).join(', ');
      push({
        id: `footer:${sec.section_name}`,
        type: 'navigation',
        category: 'Quick Links',
        title: `Quick Links: ${sec.section_name}`,
        subtitle: 'Portal footer section',
        text: `${sec.section_name} links: ${names}`,
        keywords: `footer quick links ${sec.section_name} ${names}`,
        links: secLinks.slice(0, 6),
        sourceApi: 'footer.php',
      });
    }
  }

  // 4. About Us, Vision & Mission, History
  const aboutList = arrOf(raw.about_us);
  if (aboutList[0]) {
    const a = aboutList[0];
    push({
      id: 'about:overview',
      type: 'about',
      category: 'About CCET',
      title: 'About Chandigarh College of Engineering and Technology (CCET)',
      subtitle: 'Degree Wing · Sector 26, Chandigarh',
      text: cleanText(a.about_text),
      keywords: 'about ccet overview who are we government college panjab university chandigarh e-newsletter',
      links: compactLinks([
        a.enews_url ? makeLink('E-News Letter', a.enews_url) : null,
        makeLink('History', '/about/history'),
        makeLink('Vision & Mission', '/vision-mission'),
      ]),
      sourceApi: 'about-us.php',
    });
  }

  const vmList = arrOf(raw.vision_mission);
  if (vmList[0]) {
    const vm = vmList[0];
    push({
      id: 'about:vision-mission',
      type: 'about',
      category: 'About CCET',
      title: 'Vision & Mission of CCET',
      subtitle: 'Institutional goals and core principles',
      text: `Vision: ${cleanText(vm.vision_text)}\nMission: ${cleanText(vm.mission_text)}`,
      keywords: 'vision mission goal aim objective motto',
      links: [makeLink('Vision & Mission Page', '/vision-mission')],
      sourceApi: 'vission-mission.php',
    });
  }

  for (const [idx, item] of arrOf(raw.history_timeline).entries()) {
    push({
      id: `history:${item.id || idx}`,
      type: 'about',
      category: 'History & Heritage',
      title: `${item.year ? `${item.year}: ` : ''}${cleanText(item.title || 'History Milestone')}`,
      subtitle: 'CCET History Timeline',
      text: cleanText(item.description),
      keywords: `history timeline established founded ${item.year || ''} ${item.title || ''}`,
      date: item.year ? `${item.year}-01-01` : '',
      links: [makeLink('History Page', '/about/history')],
      sourceApi: 'history.php',
    });
  }

  // 5. Contact Information (Home summary + detailed Emails/Phones/Address)
  const cuHome = arrOf(raw.contact_us_home)[0];
  const emails = arrOf(raw.contact_emails);
  const phones = arrOf(raw.contact_phones);
  const addresses = arrOf(raw.contact_address);
  if (cuHome || emails.length || phones.length || addresses.length) {
    const emailLines = emails.map((e) => `${e.name}: ${e.email}`);
    const phoneLines = phones.map((p) => `${p.name}: ${p.phone}`);
    const addrLines = addresses.map((a) => `${a.mode} — ${cleanText(a.title)}: ${cleanText(a.content)}`);
    push({
      id: 'contact:summary',
      type: 'contact',
      category: 'Contact & Reach Us',
      title: 'CCET Contact Details, Address, Phone & Emails',
      subtitle: cuHome?.address || 'Sector 26, Chandigarh – 160019',
      text: [
        cuHome?.address ? `Address: ${cuHome.address}` : '',
        cuHome?.phone ? `Main Phone: ${cuHome.phone}` : '',
        cuHome?.principal_name ? `Principal: ${cuHome.principal_name}` : '',
        cuHome?.founded_year ? `Founded: ${cuHome.founded_year}` : '',
        cuHome?.campus_area ? `Campus Area (Degree Wing summary): ${cuHome.campus_area}` : '',
        cuHome?.undergraduate_fees ? `Listed Reference Fee Note: ${cuHome.undergraduate_fees} (check latest 2026-27 Fee Structure PDF in notices!)` : '',
        phoneLines.length ? `Phone Numbers:\n${phoneLines.join('\n')}` : '',
        emailLines.length ? `Email Directory:\n${emailLines.join('\n')}` : '',
      ].filter(Boolean).join('\n'),
      keywords: 'contact address phone number telephone email sector 26 chandigarh 160019 principal founded campus area reach',
      links: [makeLink('Contact Us Page', '/contact'), makeLink('Campus Map', '/about/campus-map')],
      meta: {
        address: cuHome?.address || 'Sector 26, Chandigarh, 160019',
        phone: cuHome?.phone || '',
        principal: cuHome?.principal_name || '',
        founded: cuHome?.founded_year || '2002',
        emails: emails.map((e) => ({ name: e.name, email: e.email })),
        phones: phones.map((p) => ({ name: p.name, phone: p.phone })),
      },
      sourceApi: 'contact.php & contact-us.php',
    });

    if (addrLines.length) {
      push({
        id: 'contact:directions',
        type: 'contact',
        category: 'Contact & Reach Us',
        title: 'How to Reach CCET (Roadways, Railways & Airways)',
        subtitle: 'Directions from ISBT, Railway Station & Airport',
        text: addrLines.join('\n\n'),
        keywords: 'reach directions roadways railways airways bus isbt airport railway station distance route transport',
        links: [makeLink('Contact & Directions', '/contact'), makeLink('Campus Map', '/about/campus-map')],
        sourceApi: 'contact.php',
      });
    }
  }

  // 6. Leadership: Officials, Academic Heads, Admissions Help Desk, Student Welfare
  for (const off of arrOf(raw.officials)) {
    push({
      id: `official:${off.id || off.name}`,
      type: 'person',
      category: 'Officials & Administration',
      department: normDept(off.roles || off.post),
      title: `${off.name} — ${off.post || 'Official'}`,
      subtitle: cleanText(off.roles || 'CCET Administration'),
      text: [
        `Name: ${off.name}`,
        off.post ? `Post: ${off.post}` : '',
        off.roles ? `Roles: ${cleanText(off.roles)}` : '',
        off.email ? `Email: ${off.email}` : '',
        off.phone_no ? `Phone: ${off.phone_no}` : '',
      ].filter(Boolean).join('\n'),
      keywords: `official administration dean registrar incharge ${off.name} ${off.post || ''} ${off.roles || ''}`,
      links: [makeLink('Officials at CCET', '/about/ccet-official')],
      meta: { name: off.name, role: off.post, email: off.email, phone: off.phone_no },
      sourceApi: 'officials-at-ccet.php',
    });
  }

  for (const ah of arrOf(raw.academic_heads)) {
    const dept = normDept(ah.branch);
    push({
      id: `acadhead:${ah.id || ah.name}`,
      type: 'person',
      category: 'Academic Heads / HODs',
      department: dept,
      title: `${ah.name} — Academic Head (${ah.branch || ''})`,
      subtitle: cleanText(ah.designation || ''),
      text: [
        `Name: ${ah.name}`,
        ah.branch ? `Department/Branch: ${ah.branch}` : '',
        ah.designation ? `Designation: ${cleanText(ah.designation)}` : '',
        ah.edu ? `Qualification: ${cleanText(ah.edu)}` : '',
        ah.interest ? `Research Interests: ${cleanText(ah.interest)}` : '',
        ah.email ? `Email: ${ah.email}` : '',
        ah.number ? `Phone: ${ah.number}` : '',
        ah.address ? `Office: ${ah.address}` : '',
      ].filter(Boolean).join('\n'),
      keywords: `academic head hod chairperson ${ah.branch || ''} ${ah.name} ${ah.designation || ''} ${dept}`,
      links: compactLinks([
        ah.resume ? makeLink('Resume (PDF)', ah.resume, 'pdf') : null,
        makeLink('Academic Heads', '/about/academic-heads'),
      ]),
      meta: { name: ah.name, role: ah.designation, dept: ah.branch, email: ah.email, phone: ah.number },
      sourceApi: 'academic-heads.php',
    });
  }

  if (raw.help_desk && (raw.help_desk.coordinators?.length || raw.help_desk.members)) {
    const lines = [];
    for (const c of raw.help_desk.coordinators || []) {
      lines.push(`Coordinator — ${c.name} (${c.designation}): ${c.contact || ''}${c.email ? `, ${c.email}` : ''}`);
    }
    for (const [cat, members] of Object.entries(raw.help_desk.members || {})) {
      for (const m of members || []) {
        lines.push(`${cat} — ${m.name} (${m.designation}): ${m.contact || ''}${m.email ? `, ${m.email}` : ''}`);
      }
    }
    push({
      id: 'helpdesk:admissions',
      type: 'contact',
      category: 'Admissions Helpdesk',
      title: 'Admissions Help Desk — Coordinators & Contacts',
      subtitle: 'Email: helpdesk@ccet.ac.in',
      text: lines.join('\n'),
      keywords: 'admission helpdesk help desk coordinator contact phone email enquiry counselling jac puleet',
      links: [makeLink('Admissions Helpdesk Page', '/admissions/help-desk')],
      sourceApi: 'help-desk.php',
    });
  }

  for (const sw of arrOf(raw.student_welfare)) {
    push({
      id: `welfare:${sw.id || sw.name}`,
      type: 'person',
      category: 'Student Welfare',
      title: `${sw.name} — ${sw.position || 'Student Welfare Official'}`,
      subtitle: 'Department of Student Welfare',
      text: `${sw.name} (${sw.position || ''}). Email: ${sw.email || 'N/A'}. Mobile: ${sw.mobile || 'N/A'}.`,
      keywords: `student welfare incharge dean dsw ${sw.name} ${sw.position || ''}`,
      links: [makeLink('Student Welfare Officials', '/student-welfare/officials')],
      meta: { name: sw.name, role: sw.position, email: sw.email, phone: sw.mobile },
      sourceApi: 'student-welfare.php',
    });
  }

  // 7. Departments: HODs, Overviews, Faculty, Labs, Research, Syllabus, Timetables, NBA
  const deptKeys = ['CSE', 'ECE', 'MECH', 'CIVIL', 'AS'];
  for (const code of deptKeys) {
    const info = DEPARTMENT_MAP[code];
    const lk = code.toLowerCase();

    // HOD
    for (const h of arrOf(raw[`hods_${lk}`])) {
      push({
        id: `hod:${code}:${h.id || h.name}`,
        type: 'hod',
        category: `${info.short} Department`,
        department: code,
        title: `HOD of ${info.name} (${code}): ${h.name}`,
        subtitle: h.designation || `Head of Department, ${code}`,
        text: [
          `${h.name} — ${h.designation || 'Head of Department'}, ${info.name} (${code}).`,
          h.email ? `Email: ${h.email}` : '',
          h.description ? cleanText(h.description) : '',
        ].filter(Boolean).join('\n'),
        keywords: `hod head of department ${code} ${info.name} ${h.name} email contact`,
        links: [
          makeLink(`${code} HOD Page`, info.routes.hod),
          makeLink(`${code} Faculty`, info.routes.faculty),
          makeLink(`${code} Overview`, info.routes.overview),
        ],
        meta: { name: h.name, role: h.designation, dept: code, email: h.email },
        sourceApi: 'hods.php',
      });
    }

    // Overview
    for (const ov of arrOf(raw[`overview_${lk}`])) {
      push({
        id: `overview:${code}`,
        type: 'department',
        category: `${info.short} Department`,
        department: code,
        title: `${ov.department_name || info.name} (${code}) — Overview`,
        subtitle: [
          ov.established_year ? `Est. ${ov.established_year}` : '',
          ov.nba_accredited ? `NBA Accredited${ov.nba_accreditation_date ? ` (${ov.nba_accreditation_date})` : ''}` : '',
        ].filter(Boolean).join(' · ') || info.name,
        text: [
          cleanText(ov.tagline),
          cleanText(ov.about_text),
          ov.vision ? `Vision: ${cleanText(ov.vision)}` : '',
          ov.mission ? `Mission: ${cleanText(ov.mission)}` : '',
        ].filter(Boolean).join('\n'),
        keywords: `department overview about ${code} ${info.name} nba vision mission established`,
        links: [
          makeLink(`${code} Overview`, info.routes.overview),
          makeLink(`${code} Syllabus`, info.routes.syllabus),
          makeLink(`${code} Time Table`, info.routes.timetable),
          makeLink(`${code} Labs`, info.routes.labs),
        ],
        sourceApi: 'overview.php',
      });
    }

    // Faculty
    const facList = arrOf(raw[`faculty_${lk}`]);
    for (const f of facList) {
      const isPrincipal = /principal/i.test(f.designation || '');
      push({
        id: `faculty:${code}:${f.id || f.name}`,
        type: isPrincipal ? 'principal' : 'person',
        category: isPrincipal ? 'Leadership' : `${info.short} Faculty`,
        department: code,
        title: `${f.name} — ${f.designation || 'Faculty'} (${info.short})`,
        subtitle: cleanText(f.add_role || f.edu || info.name),
        text: [
          `Name: ${f.name}`,
          `Designation: ${f.designation || 'Faculty'}`,
          `Department: ${f.department || info.name}`,
          f.edu ? `Education: ${cleanText(f.edu)}` : '',
          f.add_role ? `Additional Role: ${cleanText(f.add_role)}` : '',
          f.interest ? `Interests: ${cleanText(f.interest)}` : '',
          f.email ? `Email: ${f.email}` : '',
          f.number ? `Phone: ${f.number}` : '',
          f.address ? `Room/Address: ${cleanText(f.address)}` : '',
        ].filter(Boolean).join('\n'),
        keywords: `faculty professor dr teacher ${isPrincipal ? 'principal director head of college' : ''} ${code} ${info.name} ${f.name} ${f.designation || ''} ${f.add_role || ''} ${f.interest || ''}`,
        links: compactLinks([
          f.resume_link ? makeLink('Resume / Profile (PDF)', f.resume_link, 'pdf') : null,
          isPrincipal ? makeLink("Principal's Desk", '/about/principal') : null,
          makeLink(`${code} Faculty List`, info.routes.faculty),
        ]),
        meta: {
          name: f.name,
          role: f.designation,
          dept: f.department || info.name,
          edu: cleanText(f.edu),
          email: f.email,
          phone: f.number,
          room: cleanText(f.address),
          resume: f.resume_link ? resolvePortalUrl(f.resume_link) : '',
        },
        sourceApi: `faculty-${lk}.php`,
      });
    }

    // Department Faculty directory summary doc
    if (facList.length) {
      push({
        id: `facultydir:${code}`,
        type: 'faculty_list',
        category: `${info.short} Faculty`,
        department: code,
        title: `${info.name} (${code}) — Complete Faculty List (${facList.length})`,
        subtitle: `All listed faculty members of ${code}`,
        text: facList.map((f) => `${f.name} (${f.designation || 'Faculty'})${f.email ? ` · ${f.email}` : ''}`).join('\n'),
        keywords: `faculty list professors teachers staff members all ${code} ${info.name}`,
        links: [makeLink(`Open ${code} Faculty Page`, info.routes.faculty)],
        meta: {
          dept: code,
          members: facList.map((f) => ({
            name: f.name,
            designation: f.designation || '',
            email: f.email || '',
            phone: f.number || '',
          })),
        },
        sourceApi: `faculty-${lk}.php`,
      });
    }

    // Laboratories
    const labs = arrOf(raw[`labs_${lk}`]);
    if (labs.length) {
      push({
        id: `labs:${code}`,
        type: 'labs',
        category: `${info.short} Department`,
        department: code,
        title: `${info.name} (${code}) — Laboratories (${labs.length})`,
        subtitle: labs.slice(0, 4).map((l) => l.lab_name).join(', '),
        text: labs.map((l) => `• ${cleanText(l.lab_name)}${l.lab_description ? `: ${truncateText(cleanText(l.lab_description), 160)}` : ''}`).join('\n'),
        keywords: `labs laboratories practical equipment facilities ${code} ${info.name} ${labs.map((l) => l.lab_name).join(' ')}`,
        links: [makeLink(`${code} Laboratories`, info.routes.labs)],
        sourceApi: 'laboratories.php',
      });
    }

    // Research Profiles
    const resList = arrOf(raw[`research_${lk}`]);
    if (resList.length) {
      push({
        id: `research:${code}`,
        type: 'research',
        category: `${info.short} Research`,
        department: code,
        title: `${info.name} (${code}) — Faculty Research Profiles (${resList.length})`,
        subtitle: 'Google Scholar, ResearchGate & ORCID directory',
        text: resList.map((r) => `${r.name} (${r.designation || ''})`).join(', '),
        keywords: `research publications scholar orcid researchgate papers ${code} ${info.name} ${resList.map((r) => r.name).join(' ')}`,
        links: [makeLink(`${code} Research Page`, info.routes.research)],
        sourceApi: 'research.php',
      });
    }

    // Syllabus
    for (const sy of arrOf(raw[`syllabus_${lk}`])) {
      push({
        id: `syllabus:${code}:${sy.id || sy.year}`,
        type: 'document',
        category: 'Syllabus & Curriculum',
        department: code,
        title: `${info.name} (${code}) Syllabus${sy.year ? ` (${sy.year})` : ''}`,
        subtitle: `Official curriculum PDF · ${code}`,
        text: `Download the official B.E. syllabus and course scheme for ${info.name} (${code})${sy.year ? `, batch/year ${sy.year}` : ''}.`,
        keywords: `syllabus curriculum scheme subjects pdf download ${code} ${info.name} ${sy.year || ''}`,
        links: compactLinks([
          sy.pdf ? makeLink(`${code} Syllabus PDF`, sy.pdf, 'pdf') : null,
          makeLink(`${code} Syllabus Page`, info.routes.syllabus),
        ]),
        sourceApi: 'syllabus.php',
      });
    }

    // Time Table
    for (const tt of arrOf(raw[`timetable_${lk}`])) {
      push({
        id: `timetable:${code}:${tt.id || tt.semester}`,
        type: 'document',
        category: 'Time Tables',
        department: code,
        title: `${info.name} (${code}) Time Table${tt.semester ? ` — ${tt.semester}` : ''}`,
        subtitle: `Official class schedule PDF · ${code}`,
        text: `Class schedule / timetable PDF for ${info.name} (${code})${tt.semester ? ` (${tt.semester})` : ''}.`,
        keywords: `timetable time table schedule routine classes pdf ${code} ${info.name} ${tt.semester || ''}`,
        links: compactLinks([
          tt.pdf ? makeLink(`${code} Time Table PDF`, tt.pdf, 'pdf') : null,
          makeLink(`${code} Time Table Page`, info.routes.timetable),
        ]),
        sourceApi: 'timetable.php',
      });
    }

    // NBA Files
    const nbaObj = raw[`nba_${lk}`];
    if (nbaObj && (nbaObj.course_files?.length || nbaObj.resources?.length)) {
      const cfCount = nbaObj.course_files?.length || 0;
      const resItems = (nbaObj.resources || []).map((r) => r.title || r.file_name || r.name).filter(Boolean);
      push({
        id: `nba:${code}`,
        type: 'accreditation',
        category: 'Accreditation & Rankings',
        department: code,
        title: `NBA Resources & Course Files — ${info.short} (${code})`,
        subtitle: `${cfCount} course file(s) · ${resItems.length} resource(s)`,
        text: `NBA accreditation course files and documentation for ${info.name} (${code}).${resItems.length ? ` Resources: ${resItems.slice(0, 12).join(', ')}.` : ''}`,
        keywords: `nba accreditation sar course files resources ${code} ${info.name}`,
        links: info.routes.nba ? [makeLink(`NBA — ${code}`, info.routes.nba)] : [],
        sourceApi: 'nba-files.php',
      });
    }
  }

  // 8. Programmes (B.E., PU-LEET, Ph.D.) & Seat Matrix + Courses
  for (const [key, route, defaultLabel] of [
    ['prog_bachelor', '/programmes/degree', 'B.E. Programmes'],
    ['prog_leet', '/programmes/pu-leet', 'PU-LEET Lateral Entry'],
    ['prog_phd', '/programmes/phd', 'Ph.D. Programmes'],
  ]) {
    for (const prog of arrOf(raw[key])) {
      const seatLines = [];
      const seats = prog.seat_matrix || [];
      if (Array.isArray(seats) && seats.length) {
        for (const row of seats) {
          seatLines.push(Object.entries(row).filter(([k]) => !/id|created|updated|order|active/i.test(k)).map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`).join(' · '));
        }
      }
      const notes = (prog.notes || []).map((n) => cleanText(n.note_text || n.text || n.description || n)).filter(Boolean);
      const impLinks = (prog.important_links || []).map((l) => makeLink(l.link_text || l.title || 'Link', l.link_url || l.url));
      push({
        id: `prog:${key}:${prog.id || 'main'}`,
        type: 'programme',
        category: 'Admissions & Programmes',
        title: cleanText(prog.title || defaultLabel),
        subtitle: `Programme details${Array.isArray(seats) && seats.length ? ' & seat matrix' : ''}`,
        text: [
          cleanText(prog.intro_text),
          cleanText(prog.description),
          cleanText(prog.additional_info),
          seatLines.length ? `Seat Matrix:\n${seatLines.join('\n')}` : '',
          notes.length ? `Notes:\n${notes.join('\n')}` : '',
        ].filter(Boolean).join('\n'),
        keywords: `admission admissions programme program degree ${key} bachelor be btech engineering seat matrix intake eligibility jac chandigarh leet pu-leet lateral diploma phd doctorate`,
        links: compactLinks([makeLink(`Open ${defaultLabel}`, route), ...impLinks.slice(0, 4)]),
        meta: Array.isArray(seats) && seats.length ? { seatMatrix: seats } : null,
        sourceApi: 'programmes.php',
      });
    }
  }

  for (const c of arrOf(raw.courses)) {
    push({
      id: `course:${c.id || c.title}`,
      type: 'programme',
      category: 'Courses Offered',
      department: normDept(c.title),
      title: cleanText(c.title),
      subtitle: 'Degree / Programme offered at CCET',
      text: cleanText(c.description),
      keywords: `course offered degree branch stream ${c.title}`,
      links: compactLinks([
        c.route_path ? makeLink('Know More', c.route_path) : null,
        c.external_link ? makeLink('External Link', c.external_link) : null,
        makeLink('All Courses', '/courses'),
      ]),
      sourceApi: 'courses.php',
    });
  }

  // 9. Prospectus, NIRF, RTI, Audit Reports, Downloads, Forms, Tenders
  for (const p of arrOf(raw.prospectus)) {
    push({
      id: `prospectus:${p.id || p.year}`,
      type: 'document',
      category: 'Admissions & Prospectus',
      title: `Academic Prospectus ${p.year || ''}${p.is_current === '1' ? ' (Listed Current)' : ''}`,
      subtitle: 'Official CCET Prospectus PDF',
      text: `Official CCET Academic Prospectus for session ${p.year || ''}. Contains programme details, eligibility, admission procedure, fee structure, syllabus overview, and institute rules.`,
      keywords: `prospectus brochure handbook admission rules fees ${p.year || ''} pdf`,
      date: p.updated_at || p.created_at || '',
      links: compactLinks([
        makeLink(`Prospectus ${p.year} (PDF)`, p.url, 'pdf'),
        makeLink('Prospectus Page', '/prospectus'),
      ]),
      sourceApi: 'academic-prospectus.php',
    });
  }

  for (const r of arrOf(raw.nirf)) {
    const p = String(r.pdf_path || '').trim();
    if (/^\d{4}$/.test(r.year) && p.toLowerCase().includes('.pdf')) {
      push({
        id: `nirf:${r.year}`,
        type: 'ranking',
        category: 'Accreditation & Rankings',
        title: `NIRF Report ${r.year} (PDF)`,
        subtitle: 'National Institutional Ranking Framework submission',
        text: `Official CCET NIRF Engineering data report submitted for ${r.year}.`,
        keywords: `nirf ranking report ${r.year} ministry education engineering pdf`,
        date: `${r.year}-01-01`,
        links: [makeLink(`NIRF ${r.year} PDF`, p, 'pdf'), makeLink('NIRF Page', '/academics/nirf')],
        sourceApi: 'nirf.php',
      });
    }
  }

  for (const d of arrOf(raw.rti)) {
    push({
      id: `rti:${d.id || d.title}`,
      type: 'document',
      category: 'RTI & Transparency',
      title: `${cleanText(d.title)}${d.year ? ` (${d.year})` : ''}`,
      subtitle: 'Right to Information Act, 2005 — Section 4 Proactive Disclosure',
      text: `RTI Proactive Disclosure document${d.year ? ` for ${d.year}` : ''}: ${cleanText(d.title)}.`,
      keywords: `rti right to information cpio proactive disclosure section 4 transparency audit ${d.year || ''}`,
      date: d.updated_at || d.created_at || '',
      links: compactLinks([makeLink('Download RTI PDF', d.link, 'pdf'), makeLink('RTI Page', '/rti')]),
      sourceApi: 'rti.php',
    });
  }

  for (const a of arrOf(raw.audit_reports)) {
    push({
      id: `audit:${a.id || a.title}`,
      type: 'document',
      category: 'Administration & Audit',
      title: cleanText(a.title || 'Audit Report'),
      subtitle: a.year ? `Audit Report ${a.year}` : 'Official Audit Report',
      text: `${cleanText(a.title || 'Audit Report')} ${cleanText(a.description || '')}`,
      keywords: `audit report accounts finance transparency ${a.year || ''} ${a.title || ''}`,
      date: a.date || a.updated_at || '',
      links: compactLinks([a.link ? makeLink('View PDF', a.link, 'pdf') : null, makeLink('Audit Reports Page', '/administrator/audit-report')]),
      sourceApi: 'auditreports.php',
    });
  }

  for (const d of arrOf(raw.downloads)) {
    push({
      id: `download:${d.id || d.title}`,
      type: 'form',
      category: 'Downloads & Forms',
      title: cleanText(d.title),
      subtitle: 'Official Downloadable Document',
      text: `Download: ${cleanText(d.title)}.`,
      keywords: `download downloads form performa proforma pdf ${d.title}`,
      date: d.updated_at || d.created_at || '',
      links: compactLinks([makeLink('Download PDF', d.link, 'pdf'), makeLink('All Downloads', '/downloads')]),
      sourceApi: 'downloads.php',
    });
  }

  for (const [idx, f] of arrOf(raw.forms).entries()) {
    push({
      id: `form:${idx}:${f.title}`,
      type: 'form',
      category: `Forms (${f.type || 'General'})`,
      title: cleanText(f.title),
      subtitle: `${f.type ? `${f.type} form` : 'Official form'}${f['date-issued'] ? ` · ${f['date-issued']}` : ''}`,
      text: `Official ${f.type || ''} form: ${cleanText(f.title)}.${f['date-issued'] ? ` Issued: ${f['date-issued']}.` : ''}`,
      keywords: `form forms performa proforma application ${f.type || ''} ${f.title} bus pass no dues cas leave bonafide`,
      date: f['date-issued'] || '',
      links: compactLinks([makeLink('Download Form PDF', f.link, 'pdf'), makeLink('All Forms', '/student-forms')]),
      sourceApi: 'forms.php',
    });
  }

  for (const [idx, t] of arrOf(raw.tenders).entries()) {
    push({
      id: `tender:${idx}:${t.title}`,
      type: 'tender',
      category: 'Tenders & Procurement',
      title: cleanText(t.title),
      subtitle: t.date ? `Uploaded: ${t.date}` : 'Official Tender',
      text: `Official e-tender / NIT: ${cleanText(t.title)}.${t.date ? ` Date: ${t.date}.` : ''}`,
      keywords: `tender e-tender nit quotation bid procurement mess apratim ${t.title}`,
      date: t.date || '',
      links: compactLinks([makeLink('View Tender PDF', t.link, 'pdf'), makeLink('All Tenders', '/notices/tenders')]),
      sourceApi: 'tenders.php',
    });
  }

  // 10. Notices (all synced pages!), Marquee Updates, News, Events
  const seenNotice = new Set();
  for (const n of arrOf(raw.notices)) {
    const key = `${n.title}|${n.date}|${n.link}`;
    if (seenNotice.has(key)) continue;
    seenNotice.add(key);
    push({
      id: `notice:${n.id || key.slice(0, 48)}`,
      type: 'notice',
      category: n.type ? `Notice · ${n.type}` : 'Notices',
      title: cleanText(n.title),
      subtitle: [n.type ? String(n.type).toUpperCase() : '', n.date || ''].filter(Boolean).join(' · '),
      text: `${cleanText(n.title)}${n.type ? ` (Category: ${n.type})` : ''}${n.date ? ` — Dated ${n.date}.` : ''}`,
      keywords: `notice circular announcement ${n.type || ''} ${n.title} ${n.date || ''}`,
      date: n.date || '',
      links: compactLinks([
        n.link ? makeLink('View Notice PDF', n.link, 'pdf') : null,
        n.type === 'admissions' ? makeLink('Admission Notices', '/admissions/notices') : makeLink('All Notices', '/notices'),
      ]),
      sourceApi: 'notices.php',
    });
  }

  for (const m of arrOf(raw.marquee)) {
    const linkUrl = m.external_links || m.pdf;
    push({
      id: `marquee:${m.id || m.text}`,
      type: 'update',
      category: 'Recent Updates',
      title: cleanText(m.text),
      subtitle: m.date ? `Recent Update · ${m.date}` : 'Recent Update',
      text: cleanText(m.text),
      keywords: `recent update latest marquee announcement ${m.text} ${m.date || ''}`,
      date: m.date || '',
      links: compactLinks([linkUrl ? makeLink('Open Update', linkUrl) : null]),
      sourceApi: 'marquee.php',
    });
  }

  for (const nw of arrOf(raw.news)) {
    push({
      id: `news:${nw.id || nw.title}`,
      type: 'news',
      category: 'News & Announcements',
      title: cleanText(nw.title || nw.headline || 'CCET News'),
      subtitle: nw.date || '',
      text: cleanText(nw.description || nw.content || nw.summary || nw.title),
      keywords: `news press media announcement ${nw.title || ''} ${nw.date || ''}`,
      date: nw.date || '',
      links: compactLinks([nw.link || nw.pdf_link ? makeLink('Read More', nw.link || nw.pdf_link) : null]),
      sourceApi: 'news.php',
    });
  }

  for (const ev of arrOf(raw.events)) {
    push({
      id: `event:${ev.id || ev.title}`,
      type: 'event',
      category: 'Event Calendar',
      title: cleanText(ev.title),
      subtitle: [ev.date || '', ev.location || '', ev.event_type || ''].filter(Boolean).join(' · '),
      text: cleanText(ev.description || ev.title),
      keywords: `event calendar fest workshop seminar date ${ev.title} ${ev.event_type || ''} ${ev.location || ''}`,
      date: ev.date || '',
      links: [makeLink('Event Calendar', '/event-calendar')],
      sourceApi: 'event-calender.php',
    });
  }

  // 11. FAQs (live DB!)
  for (const cat of arrOf(raw.faq)) {
    for (const q of cat.faqs || []) {
      push({
        id: `faq:${q.id || q.question}`,
        type: 'faq',
        category: `FAQ — ${cat.category_name || 'General'}`,
        title: cleanText(q.question),
        subtitle: `FAQ · ${cat.category_name || 'General'}`,
        text: cleanText(q.answer),
        keywords: `faq question answer ${cat.category_name || ''} ${q.question}`,
        links: [makeLink('FAQ Page', '/faq')],
        sourceApi: 'faq.php',
      });
    }
  }

  // 12. Scholarships (Incharge & Documents)
  const schIncharge = arrOf(raw.scholarships_incharge);
  const schInfo = arrOf(raw.scholarships_info);
  if (schIncharge.length || schInfo.length) {
    push({
      id: 'scholarships:live',
      type: 'scholarship',
      category: 'Scholarships & Fee Concessions',
      title: 'Scholarship Incharge & Official Scholarship Links',
      subtitle: 'Live directory from CCET portal',
      text: [
        ...schIncharge.map((s) => `Incharge: ${s.name} (${s.designation || ''})${s.email ? ` · Email: ${s.email}` : ''}`),
        ...schInfo.map((i) => `Resource: ${i.title}`),
      ].join('\n'),
      keywords: 'scholarship incharge coordinator contact nsp aicte fellowship freeship portal',
      links: compactLinks([
        makeLink('Scholarships Page', '/scholarships'),
        ...schInfo.map((i) => makeLink(i.title, i.file_url)),
      ]),
      sourceApi: 'scholarships.php',
    });
  }

  // 13. Hostels (Boys & Girls — staff, rules, notices, forms, documents)
  for (const type of ['boys', 'girls']) {
    const label = type === 'boys' ? 'Boys Hostel' : 'Girls Hostel';
    const route = type === 'boys' ? '/boys-hostel' : '/girls-hostel';
    const staff = arrOf(raw[`hostel_${type}_staff`]);
    const notices = arrOf(raw[`hostel_${type}_notices`]);
    const forms = arrOf(raw[`hostel_${type}_forms`]);
    const rules = arrOf(raw[`hostel_${type}_rules`]);
    const docsList = arrOf(raw[`hostel_${type}_documents`]);

    if (staff.length || rules.length || notices.length || forms.length || docsList.length) {
      push({
        id: `hostel:${type}:staff`,
        type: 'hostel',
        category: label,
        title: `${label} — Wardens & Contact Details`,
        subtitle: `Official ${label} administration`,
        text: staff.length
          ? staff.map((s) => `${s.name} (${s.designation || 'Staff'}) · Phone: ${s.mobile || 'N/A'}${s.email ? ` · Email: ${s.email}` : ''}`).join('\n')
          : `Visit the ${label} page for current warden and office contacts.`,
        keywords: `hostel ${type} bh gh warden caretaker phone mobile email contact accommodation room mess`,
        links: compactLinks([
          makeLink(`${label} Page`, route),
          ...forms.slice(0, 3).map((f) => makeLink(f.form_name || 'Hostel Form', f.file_url, 'pdf')),
        ]),
        sourceApi: 'hostel.php',
      });
    }

    if (rules.length) {
      push({
        id: `hostel:${type}:rules`,
        type: 'hostel',
        category: label,
        title: `${label} — Rules & Disciplinary Regulations`,
        subtitle: `${rules.length} published rules`,
        text: rules.map((r, i) => `${i + 1}. [${r.rule_type || 'rule'}] ${cleanText(r.rule_text)}`).join('\n'),
        keywords: `hostel ${type} rules regulations discipline timing curfew attendance penalty fine`,
        links: [makeLink(`${label} Rules`, route)],
        sourceApi: 'hostel.php',
      });
    }

    for (const hn of notices) {
      push({
        id: `hostel:${type}:notice:${hn.id || hn.title}`,
        type: 'notice',
        category: `${label} Notices`,
        title: `${label}: ${cleanText(hn.title)}`,
        subtitle: hn.notice_date || '',
        text: cleanText(hn.description || hn.title),
        keywords: `hostel ${type} notice allotment fee list ${hn.title}`,
        date: hn.notice_date || '',
        links: compactLinks([hn.file_url ? makeLink('Download PDF', hn.file_url, 'pdf') : null, makeLink(`${label} Page`, route)]),
        sourceApi: 'hostel.php',
      });
    }

    for (const hd of docsList) {
      push({
        id: `hostel:${type}:doc:${hd.id || hd.title}`,
        type: 'document',
        category: `${label} Documents`,
        title: `${label}: ${cleanText(hd.title)}`,
        subtitle: cleanText(hd.description || 'Hostel document'),
        text: cleanText(hd.description || hd.title),
        keywords: `hostel ${type} document prospectus fee rules pdf ${hd.title}`,
        links: compactLinks([hd.file_url ? makeLink('View PDF', hd.file_url, 'pdf') : null, makeLink(`${label} Page`, route)]),
        sourceApi: 'hostel.php',
      });
    }
  }

  // 14. Anti-Ragging Info, Contacts, Docs & Committee
  const arContacts = arrOf(raw.anti_ragging_contacts);
  const arInfo = arrOf(raw.anti_ragging_info);
  const arDocs = arrOf(raw.anti_ragging_docs);
  const arComm = raw.anti_ragging_comm;

  const helplineLines = [];
  for (const c of arContacts) {
    helplineLines.push(`${c.helpline_name}${c.designation ? ` (${c.designation})` : ''}: ${c.phone || ''}${c.email ? ` · ${c.email}` : ''}${c.website ? ` · ${c.website}` : ''}`);
  }
  for (const h of arComm?.helplines || []) {
    helplineLines.push(`${h.label}: ${h.detail}`);
  }
  if (helplineLines.length || arInfo.length) {
    push({
      id: 'antiragging:helpline',
      type: 'safety',
      category: 'Anti-Ragging & Safety',
      title: 'Anti-Ragging Helpline, Contacts & Zero-Tolerance Policy',
      subtitle: 'Emergency helplines, affidavit & reporting',
      text: [
        'Ragging is strictly banned in any form inside and outside the CCET campus and is a cognizable offence.',
        ...helplineLines,
        ...arInfo.slice(0, 6).map((x) => cleanText(x.content_text)),
      ].filter(Boolean).join('\n'),
      keywords: 'anti ragging ragging helpline emergency complaint harassment ugc committee affidavit zero tolerance 1800-180-5522',
      links: compactLinks([
        makeLink('Anti-Ragging Page', '/anti-ragging'),
        makeLink('Anti-Ragging Committee', '/anti-ragging-committee'),
        ...arDocs.slice(0, 3).map((d) => makeLink(d.document_title || 'Document', d.document_url, 'pdf')),
      ]),
      sourceApi: 'anti-ragging.php & anti-ragging-committee.php',
    });
  }

  if (arComm?.committee) {
    const commLines = [];
    for (const [group, members] of Object.entries(arComm.committee)) {
      const mList = (members || []).map((m) => `${m.name} (${m.designation || ''}${m.contact ? `, ${m.contact}` : ''})`).join('; ');
      commLines.push(`${group}: ${mList}`);
    }
    push({
      id: 'antiragging:committee',
      type: 'safety',
      category: 'Anti-Ragging & Safety',
      title: 'Anti-Ragging Committee & Squads',
      subtitle: 'College, Block, Workshop & Hostel squads',
      text: commLines.join('\n\n'),
      keywords: 'anti ragging committee squad nodal officer members block a block b workshop hostel parents representatives',
      links: [makeLink('View Full Committee Order', '/anti-ragging-committee')],
      sourceApi: 'anti-ragging-committee.php',
    });
  }

  // 15. Canteen, Campus Tour, Classrooms, Computer Centre, Infrastructure
  const cHours = arrOf(raw.canteen_hours);
  const cMenus = arrOf(raw.canteen_menus);
  if (cHours.length || cMenus.length) {
    push({
      id: 'campus:canteen',
      type: 'campus',
      category: 'Campus & Facilities',
      title: 'College Canteen — Timings & Menu',
      subtitle: 'Opening hours and menu details',
      text: [
        ...cHours.map((h) => `${h.day_of_week}: ${h.is_closed === '1' ? 'Closed' : `${h.opening_time || ''} – ${h.closing_time || ''}`}${h.special_note ? ` (${h.special_note})` : ''}`),
        ...cMenus.map((m) => `${cleanText(m.title)}: ${cleanText(m.description)}`),
      ].filter(Boolean).join('\n'),
      keywords: 'canteen food cafeteria snacks lunch timing timings open close hours menu price',
      links: [makeLink('Canteen Page', '/about/canteen')],
      sourceApi: 'canteen.php',
    });
  }

  const cBlocks = arrOf(raw.campus_blocks);
  if (cBlocks.length) {
    push({
      id: 'campus:tour',
      type: 'campus',
      category: 'Campus & Facilities',
      title: 'Campus Virtual Tour — Blocks & Facilities',
      subtitle: `${cBlocks.length} campus blocks & landmarks`,
      text: cBlocks.map((b) => `${cleanText(b.block_name || b.title)}: ${truncateText(cleanText(b.description), 120)}`).join('\n'),
      keywords: 'campus tour virtual blocks buildings library auditorium block a block b diploma workshop',
      links: [makeLink('Virtual Campus Tour', '/life/virtual-tour'), makeLink('Campus Map', '/about/campus-map')],
      sourceApi: 'campus-tour.php',
    });
  }

  const ccList = arrOf(raw.computer_centre);
  if (ccList.length) {
    push({
      id: 'campus:computer-centre',
      type: 'campus',
      category: 'Campus & Facilities',
      title: 'Computer Centre & Central Computing Labs',
      subtitle: `${ccList.length} labs/facilities`,
      text: ccList.map((c) => `${cleanText(c.lab_name || c.title)}: ${truncateText(cleanText(c.description), 160)}`).join('\n'),
      keywords: 'computer centre center wifi internet labs computing central facility systems',
      links: [makeLink('Computer Centre', '/computercentre')],
      sourceApi: 'computercenter.php',
    });
  }

  const clsList = arrOf(raw.classrooms);
  if (clsList.length) {
    push({
      id: 'campus:classrooms',
      type: 'campus',
      category: 'Campus & Facilities',
      title: 'Classrooms & Lecture Halls',
      subtitle: 'Smart classrooms & teaching infrastructure',
      text: clsList.map((c) => `${cleanText(c.title)}: ${cleanText(c.description)}`).join('\n'),
      keywords: 'classrooms lecture halls smart board projector rooms infrastructure',
      links: [makeLink('Classrooms Page', '/about/classrooms')],
      sourceApi: 'classrooms.php',
    });
  }

  const infraList = arrOf(raw.infrastructure);
  if (infraList.length) {
    push({
      id: 'campus:infrastructure',
      type: 'campus',
      category: 'Campus & Facilities',
      title: 'Campus Infrastructure Overview',
      subtitle: 'Institute buildings, labs & amenities',
      text: infraList.map((i) => `${cleanText(i.category || '')} — ${cleanText(i.title)}: ${cleanText(i.description)}`).join('\n'),
      keywords: 'infrastructure building library auditorium seminar hall amenities facilities',
      links: [makeLink('Infrastructure Page', '/infrastructure')],
      sourceApi: 'infrastructure.php',
    });
  }

  // 16. Sports, Fit India, NSS, Student Clubs, Student Council, E-Cell
  const spTeams = arrOf(raw.sports_teams);
  const spOff = arrOf(raw.sports_officials);
  if (spTeams.length || spOff.length) {
    push({
      id: 'studentlife:sports',
      type: 'campus',
      category: 'Sports & Activities',
      title: 'Sports Facilities, Teams & Officials',
      subtitle: 'Athletic teams and sports contacts',
      text: [
        ...spOff.map((o) => `Official: ${o.name} (${o.designation || ''}) · ${o.email || ''} · ${o.mobile || ''}`),
        ...spTeams.map((t) => `Team: ${t.team_name} — Captain: ${t.captain_name} (${t.branch || ''})`),
      ].join('\n'),
      keywords: 'sports gym playground basketball cricket football volleyball athletic meet captain official',
      links: [makeLink('Sports Facilities', '/sports-facilities'), makeLink('Fit India Activities', '/fit-india')],
      sourceApi: 'sports.php',
    });
  }

  const fiAbout = arrOf(raw.fitindia_about);
  const fiActs = arrOf(raw.fitindia_activities);
  if (fiAbout.length || fiActs.length) {
    push({
      id: 'studentlife:fitindia',
      type: 'campus',
      category: 'Sports & Activities',
      title: 'Fit India Movement at CCET',
      subtitle: `${fiActs.length} activities & reports`,
      text: [...fiAbout, ...fiActs].map((f) => `${cleanText(f.title)}: ${cleanText(f.description)}`).join('\n'),
      keywords: 'fit india fitness yoga marathon health sports movement',
      links: [makeLink('Fit India Page', '/fit-india')],
      sourceApi: 'fitindia.php',
    });
  }

  const nssSec = arrOf(raw.nss_sections);
  const nssEv = arrOf(raw.nss_events);
  if (nssSec.length || nssEv.length) {
    push({
      id: 'studentlife:nss',
      type: 'campus',
      category: 'Student Life & Clubs',
      title: 'NSS (National Service Scheme) at CCET',
      subtitle: `${nssEv.length} events & community initiatives`,
      text: [
        ...nssSec.map((s) => `${cleanText(s.title)}: ${cleanText(s.content)}`),
        ...nssEv.slice(0, 8).map((e) => `Event (${e.event_date || ''}): ${cleanText(e.title)} — ${truncateText(cleanText(e.description), 100)}`),
      ].join('\n'),
      keywords: 'nss national service scheme blood donation volunteer camp social service',
      links: [makeLink('NSS Page', '/nss')],
      sourceApi: 'nss.php',
    });
  }

  const clubs = arrOf(raw.student_clubs);
  if (clubs.length) {
    push({
      id: 'studentlife:clubs',
      type: 'clubs',
      category: 'Student Life & Clubs',
      title: `Student Chapters & Clubs at CCET (${clubs.length})`,
      subtitle: clubs.map((c) => c.name).slice(0, 5).join(', '),
      text: clubs.map((c) => `• ${cleanText(c.name)}: ${truncateText(cleanText(c.description), 160)}`).join('\n'),
      keywords: `clubs chapters societies acm ieee asme coding robotics cultural ${clubs.map((c) => c.name).join(' ')}`,
      links: [makeLink('Student Chapters & Clubs', '/student-chapters-clubs')],
      sourceApi: 'student-clubs.php',
    });
  }

  // Student Council (supports dynamic years!)
  const scData = raw.student_council;
  if (scData && (scData.faculty_incharge || scData.council_members?.length)) {
    const scYear = scData.academic_year || '';
    const fi = scData.faculty_incharge;
    const members = scData.council_members || [];
    push({
      id: `studentlife:council:${scYear || 'latest'}`,
      type: 'clubs',
      category: 'Student Council',
      title: `Student Council ${scYear} — Office Bearers & Incharge`,
      subtitle: `${members.length} elected members`,
      text: [
        fi ? `Faculty Incharge: ${fi.name} (${fi.designation || ''}, ${fi.department || ''})${fi.email ? ` · ${fi.email}` : ''}` : '',
        ...members.map((m) => `${m.position}: ${m.name} (${m.branch || ''}${m.year_semester ? `, ${m.year_semester}` : ''})${m.email ? ` · ${m.email}` : ''}`),
      ].filter(Boolean).join('\n'),
      keywords: `student council president vice president secretary elected representatives ${scYear} ${members.map((m) => m.name).join(' ')}`,
      links: compactLinks([
        makeLink('Student Council Page', '/student-council'),
        scData.faq_pdf?.pdf_url ? makeLink(scData.faq_pdf.title || 'Council PDF', scData.faq_pdf.pdf_url, 'pdf') : null,
      ]),
      sourceApi: 'student-council.php',
    });
  }

  if (raw.ecell) {
    const inchargeRaw = raw.ecell.ecell_incharge;
    const incharge = Array.isArray(inchargeRaw) ? inchargeRaw : inchargeRaw ? [inchargeRaw] : [];
    const hdRaw = raw.ecell.student_helpdesk;
    const hd = Array.isArray(hdRaw) ? hdRaw : hdRaw ? [hdRaw] : [];
    const fmt = (item) =>
      [item?.name, item?.position || item?.year, item?.department, item?.phone ? `Phone: ${item.phone}` : '', item?.email ? `Email: ${item.email}` : '']
        .filter(Boolean)
        .join(' · ');
    push({
      id: 'studentlife:ecell',
      type: 'clubs',
      category: 'Student Life & Clubs',
      title: 'E-Cell (Student Examination / Helpdesk Cell)',
      subtitle: 'Incharges & student representatives',
      text: [
        ...incharge.map((i) => `Incharge: ${fmt(i)}`),
        ...hd.map((h) => `Student Helpdesk: ${fmt(h)}`),
      ].filter(Boolean).join('\n') || 'Visit the E-Cell page for coordinators, class incharges, and class representatives.',
      keywords: 'e-cell ecell cell class incharge representative helpdesk exam',
      links: [makeLink('Open E-Cell Page', '/ecell')],
      sourceApi: 'e-cell.php',
    });
  }

  // 17. IIRC, IPRC, Research & Consultancy, Achievements, Alumni, Convocation, Privacy, Webmasters
  const iircItems = [...arrOf(raw.iirc_about), ...arrOf(raw.iirc_initiatives)];
  if (iircItems.length) {
    push({
      id: 'research:iirc',
      type: 'research',
      category: 'Research & Innovation',
      title: 'Industry Institute Relationship Cell (IIRC)',
      subtitle: 'Industry collaboration & initiatives',
      text: iircItems.map((i) => `${cleanText(i.title)}: ${truncateText(cleanText(i.description), 160)}`).join('\n'),
      keywords: 'iirc industry institute relationship cell mou collaboration training internship',
      links: [makeLink('IIRC Page', '/iirc')],
      sourceApi: 'iirc.php',
    });
  }

  const iprcItems = arrOf(raw.iprc);
  if (iprcItems.length) {
    push({
      id: 'research:iprc',
      type: 'research',
      category: 'Research & Innovation',
      title: 'IPR Cell (Intellectual Property Rights — IPRC)',
      subtitle: 'Patents & IP support',
      text: iprcItems.map((i) => `${cleanText(i.title)}: ${cleanText(i.description)}`).join('\n'),
      keywords: 'iprc ipr patent copyright intellectual property innovation',
      links: [makeLink('IPRC Page', '/iprc')],
      sourceApi: 'iprc.php',
    });
  }

  const rcItems = arrOf(raw.research_consultancy);
  if (rcItems.length) {
    push({
      id: 'research:consultancy',
      type: 'research',
      category: 'Research & Innovation',
      title: 'Research & Consultancy at CCET',
      subtitle: 'Institute-wide research initiatives',
      text: rcItems.map((i) => `${cleanText(i.title)}: ${truncateText(cleanText(i.description), 180)}`).join('\n'),
      keywords: 'research consultancy projects funding testing publications innovation',
      links: [makeLink('Research & Consultancy', '/research')],
      sourceApi: 'researchconsultancy.php',
    });
  }

  const achs = arrOf(raw.achievements);
  if (achs.length) {
    push({
      id: 'about:achievements',
      type: 'about',
      category: 'Achievements & Alumni',
      title: `Student & Department Achievements (${achs.length} records)`,
      subtitle: 'Recent awards, rankings & recognitions',
      text: achs.slice(0, 15).map((a) => `• [${a.department || 'CCET'} · ${a.achievement_type || ''}] ${cleanText(a.description)}`).join('\n'),
      keywords: 'achievements awards winners hackathon prize medals recognition gate topper',
      links: [makeLink('Home Page', '/')],
      sourceApi: 'achievements.php',
    });
  }

  const alumni = arrOf(raw.alumni);
  if (alumni.length) {
    push({
      id: 'about:alumni',
      type: 'about',
      category: 'Achievements & Alumni',
      title: 'Notable Alumni of CCET',
      subtitle: 'Distinguished graduates',
      text: alumni.map((a) => `• ${a.name} (${a.department || ''}${a.batch_year ? `, ${a.batch_year}` : ''}) — ${a.work_company || ''}`).join('\n'),
      keywords: 'alumni notable graduates company batch former students',
      links: [makeLink('Home Page', '/')],
      sourceApi: 'alumni.php',
    });
  }

  const priv = arrOf(raw.privacy);
  if (priv.length) {
    push({
      id: 'policy:privacy',
      type: 'policy',
      category: 'Policies & Legal',
      title: 'Website Privacy Policy',
      subtitle: 'Official CCET data & privacy policy',
      text: priv.slice(0, 6).map((p) => `${cleanText(p.title)}: ${truncateText(cleanText(p.content), 160)}`).join('\n'),
      keywords: 'privacy policy data cookies personal information terms disclaimer',
      links: [makeLink('Privacy Policy', '/privacy-policy')],
      sourceApi: 'privacypolicy.php',
    });
  }

  const wmFac = arrOf(raw.webmasters_fac);
  const wmStu = arrOf(raw.webmasters_stu);
  if (wmFac.length || wmStu.length) {
    push({
      id: 'about:webmasters',
      type: 'about',
      category: 'Portal Team',
      title: 'CCET Website Webmasters & Maintainers',
      subtitle: 'Faculty coordinators & student developers',
      text: [
        ...wmFac.map((f) => `Faculty: ${f.name} (${f.role || ''})`),
        ...wmStu.map((s) => `Student: ${s.name} (${s.role || ''})`),
      ].join('\n'),
      keywords: 'webmaster webmasters developer maintainer website team contact bug report',
      links: [makeLink('Webmasters Page', '/webmasters')],
      sourceApi: 'webmasters.php',
    });
  }

  // Deduplicate by id (later overrides earlier if live sync refreshes)
  const byId = new Map();
  for (const d of docs) byId.set(d.id, d);
  return Array.from(byId.values());
}
