import { CHAT_CONFIG } from './chatConfig.js';

/**
 * Safely resolve relative portal/PDF paths without double-encoding pre-encoded `%20` segments.
 * Also guards against `javascript:` / `data:` URLs for XSS safety.
 */
export function resolvePortalUrl(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return '';
  const cleaned = rawPath.replace(/[\r\n\t]+/g, '').trim();
  if (!cleaned || cleaned === '#') return '';

  // Block unsafe schemes
  if (/^(javascript|data|vbscript):/i.test(cleaned)) return '';

  if (/^https?:\/\//i.test(cleaned)) {
    try {
      // Normalize spaces/special characters while keeping already-encoded sequences intact
      const parsed = new URL(cleaned.replace(/ /g, '%20'));
      return parsed.href;
    } catch {
      return cleaned.replace(/ /g, '%20');
    }
  }

  // Relative internal route vs asset/PDF file
  const relative = cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
  const encoded = relative
    .split('/')
    .map((segment) => {
      if (!segment) return '';
      try {
        // Decode first so pre-encoded `%20` doesn't become `%2520`
        return encodeURIComponent(decodeURIComponent(segment));
      } catch {
        return encodeURIComponent(segment);
      }
    })
    .join('/');

  return `${CHAT_CONFIG.siteOrigin}${encoded}`;
}

export function isInternalRoute(path) {
  if (!path || typeof path !== 'string') return false;
  const trimmed = path.trim();
  if (!trimmed.startsWith('/')) return false;
  if (trimmed.startsWith('/pdf/') || /\.(pdf|docx?|xlsx?|png|jpe?g|webp|zip)$/i.test(trimmed)) {
    return false;
  }
  return true;
}

export function isPdfUrl(url) {
  return typeof url === 'string' && /\.pdf(\?|#|$)/i.test(url.trim());
}

/**
 * Strip HTML tags safely and normalize whitespace to plain text.
 * Because the chat UI never uses dangerouslySetInnerHTML, all output is XSS-safe.
 */
export function stripHtml(input) {
  if (!input || typeof input !== 'string') return '';
  return input
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

export function formatDisplayDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr).trim();
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatSyncTime(isoOrMs) {
  if (!isoOrMs) return '';
  const d = new Date(isoOrMs);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function truncateText(text, max = 260) {
  if (!text) return '';
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}
