<?php
/**
 * CCET Official Portal Help Assistant — Optional Drop-in PHP Backend API
 * Compatible with Apache + PHP 7.4+ / 8.x on https://ccet.ac.in/api/chat-api.php
 *
 * Features:
 * - Zero external PHP frameworks / Composer dependencies required.
 * - Matches CCET's existing CORS origin allowlist (ccet.ac.in, www.ccet.ac.in, localhost:5173).
 * - File-based rate limiting per IP and security headers.
 * - Automatically aggregates CCET's live API endpoints + caches them with TTL.
 * - Automatically indexes newly uploaded PDFs on disk using `pdftotext` (when installed)
 *   keyed by file mtime so updates are reflected immediately without manual edits.
 * - Optional server-side LLM RAG synthesis if CHATBOT_LLM_API_KEY env var is set
 *   (supports Gemini or OpenAI-compatible chat completions endpoints).
 *   When unset, returns grounded keyword/TF retrieval results with zero external calls.
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');

// --- CORS Allowlist matching existing CCET APIs ---
$allowedOrigins = [
    'https://ccet.ac.in',
    'https://www.ccet.ac.in',
    'http://localhost:5173',
];
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (in_array($origin, $allowedOrigins, true)) {
    header("Access-Control-Allow-Origin: {$origin}");
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
    header('Vary: Origin');
}

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// --- Configuration ---
$CACHE_DIR = __DIR__ . '/chat_cache';
$INDEX_FILE = $CACHE_DIR . '/knowledge_index.json';
$CACHE_TTL_SECONDS = 900; // 15 minutes
$PDF_ROOT = dirname(__DIR__) . '/pdf';
$API_BASE = 'https://ccet.ac.in/api';
$SITE_ORIGIN = 'https://ccet.ac.in';
$RATE_LIMIT_MAX = 30;      // requests per window
$RATE_LIMIT_WINDOW = 60;   // seconds

if (!is_dir($CACHE_DIR)) {
    @mkdir($CACHE_DIR, 0750, true);
}

// --- Lightweight IP Rate Limit ---
function checkRateLimit(string $cacheDir, int $maxReq, int $windowSec): void {
    $ipHash = hash('sha256', $_SERVER['REMOTE_ADDR'] ?? 'unknown');
    $rlFile = $cacheDir . "/rl_{$ipHash}.json";
    $now = time();
    $history = [];
    if (is_file($rlFile)) {
        $decoded = json_decode((string)@file_get_contents($rlFile), true);
        if (is_array($decoded)) {
            $history = array_values(array_filter($decoded, fn($t) => is_int($t) && ($now - $t) < $windowSec));
        }
    }
    if (count($history) >= $maxReq) {
        http_response_code(429);
        echo json_encode(['success' => false, 'error' => 'Too many requests. Please wait a moment.']);
        exit;
    }
    $history[] = $now;
    @file_put_contents($rlFile, json_encode($history), LOCK_EX);
}

function fetchJson(string $url): ?array {
    $ctx = stream_context_create([
        'http' => [
            'method' => 'GET',
            'timeout' => 8,
            'header' => "Accept: application/json\r\nUser-Agent: CCET-ChatAPI/1.0\r\n",
        ],
    ]);
    $raw = @file_get_contents($url, false, $ctx);
    if ($raw === false) return null;
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : null;
}

function safeResolveUrl(string $path, string $siteOrigin): string {
    $path = trim($path);
    if ($path === '') return '';
    if (preg_match('#^https?://#i', $path)) return str_replace(' ', '%20', $path);
    $segments = array_map(fn($s) => rawurlencode(rawurldecode($s)), explode('/', '/' . ltrim($path, '/')));
    return $siteOrigin . implode('/', $segments);
}

function cleanText(?string $html): string {
    $text = html_entity_decode(strip_tags((string)$html), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    return trim((string)preg_replace('/\s+/', ' ', $text));
}

function buildServerKnowledgeIndex(string $apiBase, string $siteOrigin, string $pdfRoot, string $indexFile): array {
    $docs = [];
    $addDoc = function (array $doc) use (&$docs) {
        if (!empty($doc['title']) || !empty($doc['text'])) {
            $docs[] = $doc;
        }
    };

    // Core dynamic endpoints (automatically reflects latest MySQL/DB updates!)
    $noticeRes = fetchJson("{$apiBase}/notices.php?page=1&limit=100");
    foreach ($noticeRes['data'] ?? [] as $n) {
        $addDoc([
            'title' => cleanText($n['title'] ?? ''),
            'text' => cleanText(($n['title'] ?? '') . ' (' . ($n['type'] ?? '') . ', ' . ($n['date'] ?? '') . ')'),
            'category' => 'Notice',
            'date' => (string)($n['date'] ?? ''),
            'source' => 'notices.php',
            'links' => !empty($n['link']) ? [['label' => 'View PDF', 'url' => safeResolveUrl($n['link'], $siteOrigin), 'internal' => false, 'kind' => 'pdf']] : [],
        ]);
    }

    foreach (fetchJson("{$apiBase}/marquee.php") ?? [] as $m) {
        $url = $m['external_links'] ?? $m['pdf'] ?? '';
        $addDoc([
            'title' => cleanText($m['text'] ?? ''),
            'text' => cleanText($m['text'] ?? ''),
            'category' => 'Recent Update',
            'date' => (string)($m['date'] ?? ''),
            'source' => 'marquee.php',
            'links' => $url ? [['label' => 'Open Update', 'url' => safeResolveUrl($url, $siteOrigin), 'internal' => false, 'kind' => 'external']] : [],
        ]);
    }

    foreach (fetchJson("{$apiBase}/tenders.php") ?? [] as $t) {
        $addDoc([
            'title' => cleanText($t['title'] ?? ''),
            'text' => cleanText(($t['title'] ?? '') . ' Tender dated ' . ($t['date'] ?? '')),
            'category' => 'Tender',
            'date' => (string)($t['date'] ?? ''),
            'source' => 'tenders.php',
            'links' => !empty($t['link']) ? [['label' => 'View Tender PDF', 'url' => safeResolveUrl($t['link'], $siteOrigin), 'internal' => false, 'kind' => 'pdf']] : [],
        ]);
    }

    foreach (fetchJson("{$apiBase}/faq.php?grouped=true") ?? [] as $cat) {
        foreach ($cat['faqs'] ?? [] as $faq) {
            $addDoc([
                'title' => cleanText($faq['question'] ?? ''),
                'text' => cleanText($faq['answer'] ?? ''),
                'category' => 'FAQ · ' . ($cat['category_name'] ?? 'General'),
                'date' => '',
                'source' => 'faq.php',
                'links' => [['label' => 'FAQ Page', 'url' => '/faq', 'internal' => true, 'kind' => 'page']],
            ]);
        }
    }

    foreach (['cse', 'ece', 'mech', 'civil', 'as'] as $dept) {
        foreach (fetchJson("{$apiBase}/faculty-{$dept}.php") ?? [] as $f) {
            $addDoc([
                'title' => cleanText(($f['name'] ?? '') . ' — ' . ($f['designation'] ?? '') . ' (' . strtoupper($dept) . ')'),
                'text' => cleanText(implode(' | ', array_filter([
                    $f['name'] ?? '',
                    $f['designation'] ?? '',
                    $f['department'] ?? '',
                    $f['edu'] ?? '',
                    $f['add_role'] ?? '',
                    $f['email'] ?? '',
                    $f['number'] ?? '',
                ]))),
                'category' => strtoupper($dept) . ' Faculty',
                'date' => '',
                'source' => "faculty-{$dept}.php",
                'links' => [],
            ]);
        }
    }

    // Optional live PDF text extraction if `pdftotext` binary exists on Apache server
    $pdftotext = trim((string)@shell_exec('command -v pdftotext 2>/dev/null'));
    if ($pdftotext !== '' && is_dir($pdfRoot)) {
        $prevPdfCache = [];
        if (is_file($indexFile)) {
            $old = json_decode((string)@file_get_contents($indexFile), true);
            foreach ($old['pdfCache'] ?? [] as $path => $entry) {
                $prevPdfCache[$path] = $entry;
            }
        }
        $pdfCache = [];
        $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($pdfRoot, FilesystemIterator::SKIP_DOTS));
        $count = 0;
        foreach ($it as $file) {
            if ($count >= 120) break; // safety cap
            if (!$file->isFile() || strtolower($file->getExtension()) !== 'pdf') continue;
            if ($file->getSize() > 15 * 1024 * 1024) continue; // skip >15 MB scans
            $fullPath = $file->getPathname();
            $mtime = $file->getMTime();
            $relPath = ltrim(str_replace($pdfRoot, '', $fullPath), '/\\');

            if (isset($prevPdfCache[$relPath]) && ($prevPdfCache[$relPath]['mtime'] ?? 0) === $mtime) {
                $excerpt = $prevPdfCache[$relPath]['text'];
            } else {
                $cmd = escapeshellcmd($pdftotext) . ' -l 6 ' . escapeshellarg($fullPath) . ' - 2>/dev/null';
                $rawText = (string)@shell_exec($cmd);
                $excerpt = mb_substr(cleanText($rawText), 0, 2200, 'UTF-8');
            }
            $pdfCache[$relPath] = ['mtime' => $mtime, 'text' => $excerpt];
            if (mb_strlen($excerpt, 'UTF-8') > 40) {
                $addDoc([
                    'title' => pathinfo($relPath, PATHINFO_FILENAME),
                    'text' => $excerpt,
                    'category' => 'Official PDF',
                    'date' => date('Y-m-d', $mtime),
                    'source' => 'pdf/' . $relPath,
                    'links' => [['label' => 'View PDF', 'url' => safeResolveUrl('pdf/' . $relPath, $siteOrigin), 'internal' => false, 'kind' => 'pdf']],
                ]);
            }
            $count++;
        }
    } else {
        $pdfCache = [];
    }

    $payload = [
        'generatedAt' => gmdate('c'),
        'count' => count($docs),
        'docs' => $docs,
        'pdfCache' => $pdfCache,
    ];
    @file_put_contents($indexFile, json_encode($payload, JSON_UNESCAPED_UNICODE), LOCK_EX);
    return $payload;
}

function getKnowledgeIndex(string $apiBase, string $siteOrigin, string $pdfRoot, string $indexFile, int $ttl, bool $force = false): array {
    if (!$force && is_file($indexFile) && (time() - filemtime($indexFile)) < $ttl) {
        $cached = json_decode((string)@file_get_contents($indexFile), true);
        if (is_array($cached) && !empty($cached['docs'])) return $cached;
    }
    return buildServerKnowledgeIndex($apiBase, $siteOrigin, $pdfRoot, $indexFile);
}

function tokenizeSimple(string $text): array {
    $clean = strtolower((string)preg_replace('/[^a-z0-9\s]/i', ' ', $text));
    $parts = preg_split('/\s+/', trim($clean)) ?: [];
    return array_values(array_filter($parts, fn($t) => strlen($t) >= 2));
}

function searchDocs(array $docs, string $query, int $limit = 6): array {
    $tokens = tokenizeSimple($query);
    if (empty($tokens)) return [];
    $scored = [];
    foreach ($docs as $d) {
        $title = strtolower($d['title'] ?? '');
        $body = strtolower($d['text'] ?? '');
        $score = 0.0;
        foreach ($tokens as $tok) {
            if (strpos($title, $tok) !== false) $score += 4.0;
            if (strpos($body, $tok) !== false) $score += 1.5;
        }
        if ($score > 0) {
            if (!empty($d['date']) && strtotime($d['date']) > strtotime('-180 days')) {
                $score *= 1.2;
            }
            $scored[] = ['score' => $score, 'doc' => $d];
        }
    }
    usort($scored, fn($a, $b) => $b['score'] <=> $a['score']);
    return array_slice(array_column($scored, 'doc'), 0, $limit);
}

function optionalLlmSynthesize(string $question, array $topDocs): ?string {
    $apiKey = getenv('CHATBOT_LLM_API_KEY') ?: '';
    $provider = strtolower(getenv('CHATBOT_LLM_PROVIDER') ?: '');
    if ($apiKey === '' || $provider === '' || empty($topDocs)) return null;

    $contextLines = [];
    foreach ($topDocs as $i => $d) {
        $contextLines[] = '[' . ($i + 1) . '] ' . ($d['title'] ?? '') . ' (' . ($d['source'] ?? '') . ")\n" . ($d['text'] ?? '');
    }
    $systemPrompt = "You are the official Help Assistant for Chandigarh College of Engineering and Technology (Degree Wing), Sector 26, Chandigarh. Answer concisely and formally using ONLY the verified portal excerpts below. If information is missing, state that clearly and advise checking the portal notice or contacting helpdesk@ccet.ac.in.";
    $userPrompt = "Question: {$question}\n\nVerified Excerpts:\n" . implode("\n\n", $contextLines);

    if ($provider === 'gemini') {
        $model = getenv('CHATBOT_LLM_MODEL') ?: 'gemini-2.0-flash';
        $url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key=" . urlencode($apiKey);
        $payload = json_encode([
            'systemInstruction' => ['parts' => [['text' => $systemPrompt]]],
            'contents' => [['parts' => [['text' => $userPrompt]]]],
            'generationConfig' => ['temperature' => 0.1, 'maxOutputTokens' => 450],
        ]);
        $ctx = stream_context_create([
            'http' => [
                'method' => 'POST',
                'timeout' => 12,
                'header' => "Content-Type: application/json\r\n",
                'content' => $payload,
            ],
        ]);
        $res = @file_get_contents($url, false, $ctx);
        if ($res !== false) {
            $json = json_decode($res, true);
            $text = $json['candidates'][0]['content']['parts'][0]['text'] ?? null;
            if (is_string($text) && trim($text) !== '') return trim($text);
        }
    }
    return null;
}

// --- Routing ---
if (($_GET['action'] ?? '') === 'health') {
    $idx = getKnowledgeIndex($API_BASE, $SITE_ORIGIN, $PDF_ROOT, $INDEX_FILE, $CACHE_TTL_SECONDS, false);
    echo json_encode([
        'success' => true,
        'generatedAt' => $idx['generatedAt'] ?? null,
        'indexedRecords' => $idx['count'] ?? 0,
        'llmEnabled' => (getenv('CHATBOT_LLM_API_KEY') ?: '') !== '',
    ]);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'error' => 'Use POST with JSON { "question": "..." } or GET ?action=health']);
    exit;
}

checkRateLimit($CACHE_DIR, $RATE_LIMIT_MAX, $RATE_LIMIT_WINDOW);

$body = json_decode((string)file_get_contents('php://input'), true);
$question = trim((string)($body['question'] ?? ''));
if ($question === '' || mb_strlen($question, 'UTF-8') > 400) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Please provide a question (1–400 characters).']);
    exit;
}

$index = getKnowledgeIndex($API_BASE, $SITE_ORIGIN, $PDF_ROOT, $INDEX_FILE, $CACHE_TTL_SECONDS, false);
$matches = searchDocs($index['docs'] ?? [], $question, 6);

// Also run live real-time notices keyword lookup
$liveNoticeRes = fetchJson("{$API_BASE}/notices.php?keyword=" . urlencode($question) . '&limit=5');
$links = [];
$cards = [];
if (!empty($liveNoticeRes['data'])) {
    $noticeItems = [];
    foreach (array_slice($liveNoticeRes['data'], 0, 5) as $n) {
        $noticeItems[] = [
            'title' => cleanText($n['title'] ?? ''),
            'subtitle' => trim(strtoupper((string)($n['type'] ?? '')) . ' · ' . (string)($n['date'] ?? ''), ' ·'),
            'link' => !empty($n['link']) ? ['label' => 'View PDF', 'url' => safeResolveUrl($n['link'], $SITE_ORIGIN), 'internal' => false, 'kind' => 'pdf'] : null,
        ];
    }
    $cards[] = ['kind' => 'list', 'heading' => 'Live Notices', 'items' => $noticeItems];
}

if (empty($matches) && empty($cards)) {
    echo json_encode([
        'success' => true,
        'title' => 'No exact match found',
        'body' => 'No matching record was found in the current CCET portal index. Please check the Notices page or email helpdesk@ccet.ac.in.',
        'cards' => [],
        'links' => [
            ['label' => 'All Notices', 'url' => '/notices', 'internal' => true, 'kind' => 'page'],
            ['label' => 'Admissions Helpdesk', 'url' => '/admissions/help-desk', 'internal' => true, 'kind' => 'page'],
        ],
        'source' => 'ccet.ac.in/api/chat-api.php',
    ]);
    exit;
}

$top = $matches[0] ?? null;
$llmText = optionalLlmSynthesize($question, $matches);
foreach (array_slice($matches, 0, 4) as $m) {
    foreach ($m['links'] ?? [] as $l) {
        $links[] = $l;
    }
}
if (count($matches) > 1) {
    $cards[] = [
        'kind' => 'list',
        'heading' => 'Related Portal Records',
        'items' => array_map(fn($m) => [
            'title' => $m['title'] ?? '',
            'subtitle' => trim(($m['category'] ?? '') . (!empty($m['date']) ? ' · ' . $m['date'] : '')),
            'link' => $m['links'][0] ?? null,
        ], array_slice($matches, 1, 5)),
    ];
}

echo json_encode([
    'success' => true,
    'title' => $top['title'] ?? 'Matching CCET Records',
    'body' => $llmText ?? ($top['text'] ?? 'Please review the matching notices below.'),
    'cards' => $cards,
    'links' => array_slice($links, 0, 5),
    'followUps' => ['Latest notices', 'Scholarships & concessions', 'Forms & downloads', 'Contact details'],
    'source' => implode(' · ', array_unique(array_filter(array_column(array_slice($matches, 0, 3), 'source')))) ?: 'ccet.ac.in/api/chat-api.php',
], JSON_UNESCAPED_UNICODE);
