// Static information authored directly inside the React repo (not fetched from PHP APIs).
// This guarantees the assistant also knows static pages such as Campus Map, Principal's Message,
// and the full SPA route directory.

export const STATIC_DOCUMENTS = [
  {
    id: 'static:campus-map',
    type: 'campus',
    category: 'Campus & Facilities',
    department: '',
    title: 'CCET Campus Map & Facilities Layout',
    subtitle: 'Sector 26, Chandigarh campus zones and buildings',
    text:
      'Campus Map locations: 1. Diploma Block, 2. Basketball Court, 3. Auditorium, 4. Old Canteen, 5. Main Canteen, ' +
      '6. Block A, 7. Academics Department, 8. Mechanical Department, 9. Workshop, GH. Girls Hostel, BH. Boys Hostel, ' +
      'PG. Playground, P. Parking, Gates. Facilities mentioned on the Campus Map page include lecture halls, tutorial rooms, ' +
      'drawing halls, auditorium, library, computer centers, workshops, laboratories, playgrounds, a State Bank of Patiala branch ' +
      'with ATM facility, an extension counter of the Post Office, a canteen, and a National Cadet Corps (NCC) unit. ' +
      'Situated close to the Shivalik ranges and Sukhna Lake in Sector 26, Chandigarh (PIN 160019). ' +
      'The Campus Map page notes 46 acres (190,000 m²) across the combined campus.',
    keywords:
      'campus map location building block auditorium bank atm post office ncc diploma block workshop playground parking gate basketball sukhna lake shivalik acres area direction',
    date: '',
    links: [
      { label: 'Open Campus Map', url: '/about/campus-map', internal: true, kind: 'page' },
      { label: 'Campus Virtual Tour', url: '/life/virtual-tour', internal: true, kind: 'page' },
    ],
    sourceApi: 'CampusMap.jsx (static page)',
  },
  {
    id: 'static:principal-message',
    type: 'person',
    category: 'Leadership',
    department: 'CSE',
    title: "Principal's Message — CCET (Degree Wing)",
    subtitle: 'Institutional message from the Principal’s Desk',
    text:
      'With technology spreading its domain to all walks of life, there is a need to upgrade the ever-widening knowledge base. ' +
      'CCET has risen to the occasion, and resolves to provide talented, skilled, and highly competent technical human resource ' +
      'to the industrial society. Education is imparted at the institute in a manner so that each student realizes their responsibility ' +
      'of enhancing the present skills and shaping the future. In its endeavour to foster an optimum blend of self-discipline and ' +
      'consistency, the college provides a robust curriculum to cater to the versatile scenario of the industry and commits to serve ' +
      'society with zeal. Prospective recruiters are invited to participate in the campus recruitment program.',
    keywords: 'principal message desk vision recruitment industry leadership',
    date: '',
    links: [{ label: "Open Principal's Desk", url: '/about/principal', internal: true, kind: 'page' }],
    sourceApi: 'Principal.jsx (static message)',
  },
  {
    id: 'static:nba-overview',
    type: 'accreditation',
    category: 'Accreditation & Rankings',
    department: '',
    title: 'NBA Accreditation Overview & Department Resources',
    subtitle: 'National Board of Accreditation (CSE, ECE, MECH, Civil)',
    text:
      'NBA (National Board of Accreditation) accreditation information and department-wise course files & resources are available ' +
      'for Computer Science & Engineering (CSE), Electronics & Communication Engineering (ECE), Mechanical Engineering (MECH), ' +
      'and Civil Engineering (CE).',
    keywords: 'nba accreditation national board of accreditation cse ece mech civil sar course files',
    date: '',
    links: [
      { label: 'NBA Overview', url: '/administrator/nba', internal: true, kind: 'page' },
      { label: 'NBA — CSE', url: '/nba/cse', internal: true, kind: 'page' },
      { label: 'NBA — ECE', url: '/nba/ece', internal: true, kind: 'page' },
      { label: 'NBA — Mechanical', url: '/nba/mech', internal: true, kind: 'page' },
      { label: 'NBA — Civil', url: '/nba/civil', internal: true, kind: 'page' },
    ],
    sourceApi: 'App.jsx / Nba.jsx',
  },
  {
    id: 'static:placements-note',
    type: 'page',
    category: 'Placements & T&P',
    department: '',
    title: 'Training & Placement Cell (Placements)',
    subtitle: 'Campus recruitment, recruiters, and placement updates',
    text:
      'For CCET Training & Placement cell updates, placement brochures, internship notices, and campus recruitment details, ' +
      'visit the Placements link in the website navigation bar (loaded live from header navigation API) and check T&P notices ' +
      'and forms on the portal.',
    keywords: 'placement placements t&p tpo training recruiter package job internship campus drive company',
    date: '',
    links: [
      { label: 'View Notices', url: '/notices', internal: true, kind: 'page' },
      { label: 'Student & T&P Forms', url: '/student-forms', internal: true, kind: 'page' },
      { label: 'Contact CCET', url: '/contact', internal: true, kind: 'page' },
    ],
    sourceApi: 'Website Directory',
  },
  {
    id: 'static:departments-directory',
    type: 'department',
    category: 'Departments',
    department: '',
    title: 'Academic Departments at CCET (Degree Wing)',
    subtitle: '5 Core Engineering & Science Departments',
    text:
      'CCET (Degree Wing) has 5 academic departments: Computer Science & Engineering (CSE), Electronics & Communication Engineering (ECE), ' +
      'Mechanical Engineering (MECH), Civil Engineering (CIVIL), and Applied Sciences (AS). Each department page provides Overview, ' +
      'HOD, Faculty, Laboratories, Research, Syllabus, and Time Table.',
    keywords: 'departments branches streams courses cse ece mech mechanical civil applied sciences as overview hod faculty labs syllabus timetable',
    date: '',
    links: [
      { label: 'CSE Department', url: '/academics/cse/overview', internal: true, kind: 'page' },
      { label: 'ECE Department', url: '/academics/ece/overview', internal: true, kind: 'page' },
      { label: 'Mechanical Dept', url: '/academics/mechanical/overview', internal: true, kind: 'page' },
      { label: 'Civil Dept', url: '/academics/civil/overview', internal: true, kind: 'page' },
      { label: 'Applied Sciences', url: '/academics/appliedscience/overview', internal: true, kind: 'page' },
    ],
    sourceApi: 'App.jsx routes',
  },
  {
    id: 'static:site-help',
    type: 'page',
    category: 'Portal Help',
    department: '',
    title: 'CCET Website Directory & Important Pages',
    subtitle: 'Quick access to portal sections',
    text:
      'Key pages on the CCET (Degree Wing) portal: Home (/), Courses (/courses), B.E. Admissions (/programmes/degree), ' +
      'PU-LEET (/programmes/pu-leet), Ph.D. (/programmes/phd), Academic Prospectus (/prospectus), Academic Calendar (/academics/calendar), ' +
      'Notices (/notices), Admission Notices (/admissions/notices), Exam Notice (/notices/exam-notice-2), Tenders (/notices/tenders), ' +
      'Scholarships (/scholarships), Forms (/student-forms), Downloads (/downloads), RTI (/rti), NIRF (/academics/nirf), ' +
      'Mandatory Disclosure AICTE EoA (/academics/eoa-report-latest), Rules & Policies (/administrator/rules-policies), ' +
      'Audit Reports (/administrator/audit-report), Boys Hostel (/boys-hostel), Girls Hostel (/girls-hostel), ' +
      'Anti-Ragging (/anti-ragging), Anti-Ragging Committee (/anti-ragging-committee), Canteen (/about/canteen), ' +
      'Sports (/sports-facilities), Fit India (/fit-india), NSS (/nss), Student Council (/student-council), ' +
      'Student Chapters & Clubs (/student-chapters-clubs), E-Cell (/ecell), IIRC (/iirc), IPRC (/iprc), ' +
      'Research & Consultancy (/research), Computer Centre (/computercentre), Classrooms (/about/classrooms), ' +
      'Campus Map (/about/campus-map), Virtual Tour (/life/virtual-tour), Convocation (/convocation), ' +
      'FAQ (/faq), Admissions Helpdesk (/admissions/help-desk), Contact Us (/contact), Privacy Policy (/privacy-policy), Webmasters (/webmasters).',
    keywords: 'sitemap directory pages navigation links help where find portal',
    date: '',
    links: [
      { label: 'Courses Offered', url: '/courses', internal: true, kind: 'page' },
      { label: 'Notices', url: '/notices', internal: true, kind: 'page' },
      { label: 'Downloads', url: '/downloads', internal: true, kind: 'page' },
      { label: 'FAQ', url: '/faq', internal: true, kind: 'page' },
    ],
    sourceApi: 'App.jsx routes',
  },
];

export const DEPARTMENT_MAP = {
  CSE: {
    code: 'CSE',
    name: 'Computer Science & Engineering',
    short: 'CSE',
    base: '/academics/cse',
    routes: {
      overview: '/academics/cse/overview',
      hod: '/academics/cse/hod',
      faculty: '/academics/cse/csefaculty',
      labs: '/academics/cse/cselabs',
      research: '/academics/cse/cseresearch',
      syllabus: '/academics/cse/csesyllabus',
      timetable: '/academics/cse/csetimetable',
      nba: '/nba/cse',
    },
  },
  ECE: {
    code: 'ECE',
    name: 'Electronics & Communication Engineering',
    short: 'ECE',
    base: '/academics/ece',
    routes: {
      overview: '/academics/ece/overview',
      hod: '/academics/ece/hod',
      faculty: '/academics/ece/ecefaculty',
      labs: '/academics/ece/ecelabs',
      research: '/academics/ece/eceresearch',
      syllabus: '/academics/ece/ecesyllabus',
      timetable: '/academics/ece/ecetimetable',
      nba: '/nba/ece',
    },
  },
  MECH: {
    code: 'MECH',
    name: 'Mechanical Engineering',
    short: 'Mechanical',
    base: '/academics/mechanical',
    routes: {
      overview: '/academics/mechanical/overview',
      hod: '/academics/mechanical/hod',
      faculty: '/academics/mechanical/mechfaculty',
      labs: '/academics/mechanical/mechlabs',
      research: '/academics/mechanical/mechresearch',
      syllabus: '/academics/mechanical/mechsyllabus',
      timetable: '/academics/mechanical/mechtimetable',
      nba: '/nba/mech',
    },
  },
  CIVIL: {
    code: 'CIVIL',
    name: 'Civil Engineering',
    short: 'Civil',
    base: '/academics/civil',
    routes: {
      overview: '/academics/civil/overview',
      hod: '/academics/civil/hod',
      faculty: '/academics/civil/civilfaculty',
      labs: '/academics/civil/civillabs',
      research: '/academics/civil/civilresearch',
      syllabus: '/academics/civil/civilsyllabus',
      timetable: '/academics/civil/civiltimetable',
      nba: '/nba/civil',
    },
  },
  AS: {
    code: 'AS',
    name: 'Applied Sciences',
    short: 'Applied Sciences',
    base: '/academics/appliedscience',
    routes: {
      overview: '/academics/appliedscience/overview',
      hod: '/academics/appliedscience/ashod',
      faculty: '/academics/appliedscience/asfaculty',
      labs: '/academics/appliedscience/aslabs',
      research: '/academics/appliedscience/asresearch',
      syllabus: '/academics/appliedscience/assyllabus',
      timetable: '/academics/appliedscience/astimetable',
    },
  },
};
