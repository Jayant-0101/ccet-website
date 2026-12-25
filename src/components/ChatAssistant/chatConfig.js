// Central configuration for the CCET Official Portal Help Assistant.
// Aligned with the existing React + Vite + GitHub Pages + ccet.ac.in PHP architecture.

export const CHAT_CONFIG = {
  // Existing live backend API base used across the CCET website.
  apiBase: 'https://ccet.ac.in/api',
  siteOrigin: 'https://ccet.ac.in',

  // Optional drop-in PHP backend endpoint (see server/chat-api.php).
  // When set to 'https://ccet.ac.in/api/chat-api.php', the assistant can also
  // query server-indexed PDF documents and optional server-side LLM synthesis.
  // Leave null to run directly against the live ccet.ac.in/api/*.php endpoints
  // with the bundled snapshot fallback (works with zero backend deployment).
  backendEndpoint: null,

  // Bundled fallback snapshot served relative to Vite base (/ccet-website/ or /).
  snapshotUrl: `${import.meta.env?.BASE_URL ?? '/'}knowledge/ccet-snapshot.json`,

  // Client-side cache settings (stale-while-revalidate).
  cacheKey: 'ccet_portal_assistant_cache_v1',
  cacheSchemaVersion: 1,
  volatileTtlMs: 15 * 60 * 1000, // 15 min: notices, marquee, news, tenders, events
  coreTtlMs: 6 * 60 * 60 * 1000, // 6 hr: faculty, labs, syllabus, hostel, clubs, etc.

  // Network safeguards so background sync stays light on Apache/PHP.
  requestTimeoutMs: 10000,
  syncConcurrency: 5,
  maxNoticePages: 8, // 8 × 100 = up to 800 notices synced dynamically
  noticesPerPage: 100,

  // Pagination & display limits.
  maxResultsInAnswer: 8,
  maxFollowUps: 4,
  maxMessageLength: 400,

  // Official institute details used strictly as fallback when offline.
  institute: {
    name: 'Chandigarh College of Engineering and Technology (Degree Wing)',
    shortName: 'CCET (Degree Wing)',
    address: 'Sector 26, Chandigarh – 160019',
    affiliation: 'Government Institute under Chandigarh UT Administration, Affiliated to Panjab University, Chandigarh',
    helpdeskEmail: 'helpdesk@ccet.ac.in',
    generalEmail: 'info@ccet.ac.in',
    phone: '0172 275 0872',
    portalUrl: 'https://ccet.ac.in',
  },
};
