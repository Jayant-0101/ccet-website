import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Send,
  RefreshCw,
  Trash2,
  Printer,
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  ExternalLink,
  FileText,
  ArrowRight,
  HelpCircle,
} from 'lucide-react';
import CCETLogo from '../../assets/header/ccetLogo.png';
import { CHAT_CONFIG } from './chatConfig.js';
import { UI_TEXT } from './i18n.js';
import { formatSyncTime } from './urlUtils.js';
import { loadInitialKnowledge, syncLiveKnowledge, liveSearchNotices, queryOptionalBackend } from './liveSync.js';
import { buildSearchIndex } from './searchEngine.js';
import { buildAssistantAnswer } from './answerBuilder.js';
import styles from './ChatAssistant.module.css';

const createMessageId = () => `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

const formatTime = (ms) =>
  new Date(ms).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

export default function ChatPanel({ onClose, raised }) {
  const navigate = useNavigate();
  const [lang, setLang] = useState('en');
  const [input, setInput] = useState('');
  const [errorNote, setErrorNote] = useState('');
  const [messages, setMessages] = useState([]);
  const [context, setContext] = useState({});
  const [isAnswering, setIsAnswering] = useState(false);
  const [showTopics, setShowTopics] = useState(true);
  const [copiedId, setCopiedId] = useState(null);
  const [feedback, setFeedback] = useState({});

  const [knowledgeState, setKnowledgeState] = useState({
    raw: {},
    pdfExcerpts: [],
    docs: [],
    status: 'syncing',
    lastSyncedAt: null,
    needsVolatileSync: true,
    needsCoreSync: true,
  });
  const [isSyncing, setIsSyncing] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  const panelRef = useRef(null);
  const inputRef = useRef(null);
  const endRef = useRef(null);
  const knowledgeRef = useRef(knowledgeState);
  knowledgeRef.current = knowledgeState;

  const t = UI_TEXT[lang];

  // Build BM25 index lazily whenever docs update
  const searchIdx = useMemo(() => buildSearchIndex(knowledgeState.docs), [knowledgeState.docs]);

  // Load initial snapshot immediately, then sync live from ccet.ac.in/api/*.php
  useEffect(() => {
    let active = true;
    (async () => {
      const initial = await loadInitialKnowledge();
      if (!active) return;
      setKnowledgeState(initial);
      setIsInitialLoading(false);

      if (initial.needsVolatileSync || initial.needsCoreSync) {
        setIsSyncing(true);
        const synced = await syncLiveKnowledge(initial, { force: false });
        if (!active) return;
        setKnowledgeState(synced);
        setIsSyncing(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Focus input when opened & support Escape key to close
  useEffect(() => {
    inputRef.current?.focus();
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // Auto-scroll newest message into view only after a conversation begins (prevents clipping welcome card)
  useEffect(() => {
    if (messages.length > 0 || isAnswering) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, isAnswering]);

  const handleManualSync = useCallback(async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    setKnowledgeState((prev) => ({ ...prev, status: 'syncing' }));
    const synced = await syncLiveKnowledge(knowledgeRef.current, { force: true });
    setKnowledgeState(synced);
    setIsSyncing(false);
  }, [isSyncing]);

  const handleNavigateInternal = useCallback(
    (url) => {
      navigate(url);
      if (window.innerWidth <= 640) {
        onClose();
      }
    },
    [navigate, onClose]
  );

  const handleAsk = useCallback(
    async (rawQuery) => {
      const query = String(rawQuery || '').trim();
      if (!query) return;
      if (query.length > CHAT_CONFIG.maxMessageLength) {
        setErrorNote(t.charLimitWarning);
        return;
      }

      setErrorNote('');
      setInput('');
      setShowTopics(false);

      const userMsg = {
        id: createMessageId(),
        role: 'user',
        text: query,
        ts: Date.now(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsAnswering(true);

      // 1. Check optional server-side PHP RAG endpoint if configured
      let backendAnswer = null;
      if (CHAT_CONFIG.backendEndpoint) {
        backendAnswer = await queryOptionalBackend(query, context);
      }

      let answer;
      if (backendAnswer) {
        answer = {
          title: backendAnswer.title || 'CCET Portal Assistant',
          body: backendAnswer.body || backendAnswer.answer || '',
          cards: backendAnswer.cards || [],
          links: backendAnswer.links || [],
          followUps: backendAnswer.followUps || [],
          source: backendAnswer.source || 'ccet.ac.in/api/chat-api.php',
          context: backendAnswer.context || context,
        };
      } else {
        // 2. Real-time check on notices.php for fresh notices matching query keywords
        const shouldLiveNotice =
          query.length >= 3 &&
          /notice|fee|dues|exam|datesheet|admission|scholarship|tender|result|hostel|latest|new|recent|2026|2027/i.test(query);
        const liveNotices = shouldLiveNotice
          ? await liveSearchNotices(
              /latest|recent|new/i.test(query) ? '' : query.replace(/\b(latest|recent|show|tell|me|about|notice|notices|for|the|is|what)\b/gi, '').trim()
            )
          : [];

        // 3. Build grounded structured answer from BM25 + live index
        answer = buildAssistantAnswer(query, searchIdx, { context, liveNotices, lang });
      }

      setContext(answer.context || context);
      setMessages((prev) => [
        ...prev,
        {
          id: createMessageId(),
          role: 'bot',
          ...answer,
          ts: Date.now(),
        },
      ]);
      setIsAnswering(false);
      inputRef.current?.focus();
    },
    [context, lang, searchIdx, t.charLimitWarning]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    handleAsk(input);
  };

  const handleClear = () => {
    setMessages([]);
    setContext({});
    setShowTopics(true);
    setErrorNote('');
    inputRef.current?.focus();
  };

  const handleCopy = async (msg) => {
    const plain = [msg.title, msg.body, ...(msg.links || []).map((l) => `${l.label}: ${l.url}`)].filter(Boolean).join('\n\n');
    try {
      await navigator.clipboard.writeText(plain);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleFeedback = (msgId, val) => {
    setFeedback((prev) => ({ ...prev, [msgId]: val }));
  };

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=720,height=640');
    if (!win) return;
    const esc = (s) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const html = messages
      .map(
        (m) =>
          `<div style="margin:12px 0;padding:10px;border:1px solid #cbd5e1;border-left:4px solid ${
            m.role === 'user' ? '#0f1e54' : '#f59e0b'
          };"><strong>${m.role === 'user' ? 'You' : esc(m.title || 'CCET Assistant')}</strong> <span style="font-size:11px;color:#475569;">(${formatTime(
            m.ts
          )})</span><p style="white-space:pre-wrap;margin:6px 0 0;">${esc(m.role === 'user' ? m.text : m.body)}</p>${
            m.source ? `<div style="font-size:11px;color:#475569;margin-top:6px;">Source: ${esc(m.source)}</div>` : ''
          }</div>`
      )
      .join('');
    win.document.write(
      `<!doctype html><html><head><title>CCET Help Assistant Transcript</title></head><body style="font-family:Segoe UI,Arial,sans-serif;padding:24px;color:#0f172a;"><h2 style="color:#0f1e54;border-bottom:2px solid #f59e0b;padding-bottom:8px;">CCET (Degree Wing) — Help Assistant Transcript</h2>${
        html || '<p>No messages recorded.</p>'
      }<p style="font-size:11px;color:#475569;margin-top:20px;">Printed from CCET official portal. Verify linked official notices/PDFs for confirmation.</p></body></html>`
    );
    win.document.close();
    win.print();
  };

  const renderLinkItem = (link, labelFallback) => {
    if (!link?.url) return null;
    const label = link.label || labelFallback || (link.kind === 'pdf' ? t.viewDocument : link.internal ? t.openPage : t.openLink);
    if (link.internal) {
      return (
        <button
          key={link.url + label}
          type="button"
          className={styles.actionLink}
          onClick={() => handleNavigateInternal(link.url)}
        >
          <span>{label}</span>
          <ArrowRight size={13} aria-hidden="true" />
        </button>
      );
    }
    return (
      <a
        key={link.url + label}
        href={link.url}
        target="_blank"
        rel="noopener noreferrer"
        className={styles.actionLink}
      >
        {link.kind === 'pdf' ? <FileText size={13} aria-hidden="true" /> : <ExternalLink size={13} aria-hidden="true" />}
        <span>{label}</span>
      </a>
    );
  };

  const statusKey = isSyncing ? 'syncing' : knowledgeState.status;
  const dotClass =
    statusKey === 'live'
      ? styles.dotLive
      : statusKey === 'cached'
      ? styles.dotCached
      : statusKey === 'syncing'
      ? styles.dotSyncing
      : styles.dotSnapshot;

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby="ccet-chat-title"
      className={`${styles.panel} ${raised ? styles.panelRaised : ''}`}
    >
      {/* Institutional Navy & Gold Header */}
      <header className={styles.header}>
        <div className={styles.headerIdentity}>
          <span className={styles.headerLogoWrap}>
            <img src={CCETLogo} alt="CCET Logo" className={styles.headerLogo} />
          </span>
          <div className={styles.headerTitles}>
            <h2 id="ccet-chat-title" className={styles.title}>
              {t.dialogTitle}
            </h2>
            <p className={styles.subtitle}>{t.dialogSubtitle}</p>
          </div>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
            aria-label={t.langToggleAria}
            title={t.langToggleAria}
          >
            {t.langToggleLabel}
          </button>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={handleManualSync}
            disabled={isSyncing}
            aria-label={isSyncing ? t.syncingAria : t.syncAria}
            title={t.syncAria}
          >
            <RefreshCw size={14} className={isSyncing ? styles.spin : ''} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={handlePrint}
            aria-label={t.printAria}
            title={t.printAria}
          >
            <Printer size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={onClose}
            aria-label={t.closeAria}
            title={t.closeAria}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Live Sync Status Strip */}
      <div className={styles.statusBar}>
        <span className={styles.statusLeft}>
          <span className={`${styles.statusDot} ${dotClass}`} aria-hidden="true" />
          <span>
            {t.status[statusKey] || t.status.snapshot}
            {knowledgeState.docs.length > 0 ? ` · ${knowledgeState.docs.length} ${t.recordsSuffix}` : ''}
            {knowledgeState.lastSyncedAt && !isSyncing ? ` · ${formatSyncTime(knowledgeState.lastSyncedAt)}` : ''}
          </span>
        </span>
        <span className={styles.statusActions}>
          {messages.length > 0 && (
            <>
              <button
                type="button"
                className={styles.miniTextBtn}
                onClick={() => setShowTopics((v) => !v)}
              >
                <HelpCircle size={11} aria-hidden="true" />
                <span>{t.quickTopicsShort}</span>
              </button>
              <button
                type="button"
                className={styles.miniTextBtn}
                onClick={handleClear}
                aria-label={t.clearAria}
                title={t.clearAria}
              >
                <Trash2 size={11} aria-hidden="true" style={{ verticalAlign: 'middle' }} />
              </button>
            </>
          )}
        </span>
      </div>

      {/* Scrollable Conversation Area (ARIA live log for screen readers) */}
      <div className={styles.messages} role="log" aria-live="polite" aria-atomic="false" aria-relevant="additions">
        {isInitialLoading && <div className={styles.loadingNotice}>{t.loadingKnowledge}</div>}

        {(messages.length === 0 || showTopics) && (
          <section className={styles.welcomeCard} aria-label={t.quickTopicsTitle}>
            {messages.length === 0 && (
              <>
                <h3 className={styles.welcomeTitle}>{t.welcomeTitle}</h3>
                <p className={styles.welcomeBody}>{t.welcomeBody}</p>
              </>
            )}
            <p className={styles.topicsHeading}>{t.quickTopicsTitle}</p>
            <div className={styles.chipGrid}>
              {t.quickChips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  className={styles.chip}
                  onClick={() => handleAsk(chip.query)}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </section>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`${styles.msgRow} ${msg.role === 'user' ? styles.userRow : styles.botRow}`}
          >
            {msg.role === 'user' ? (
              <div className={styles.userBubble}>{msg.text}</div>
            ) : (
              <article className={styles.botCard}>
                <h3 className={styles.botTitle}>{msg.title}</h3>
                <p className={styles.botBody}>{msg.body}</p>

                {/* Structured Cards (detail tables / notice lists) */}
                {(msg.cards || []).map((card, cIdx) => {
                  if (card.kind === 'detail') {
                    return (
                      <div key={cIdx} className={styles.subSection}>
                        {card.heading && <h4 className={styles.subSectionHeading}>{card.heading}</h4>}
                        <table className={styles.detailTable}>
                          <tbody>
                            {(card.rows || []).map((r, rIdx) => (
                              <tr key={rIdx}>
                                <th scope="row">{r.label}</th>
                                <td>
                                  {r.href ? (
                                    <a href={r.href} className={styles.inlineLink}>
                                      {r.value}
                                    </a>
                                  ) : (
                                    r.value
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  }
                  if (card.kind === 'list') {
                    return (
                      <div key={cIdx} className={styles.subSection}>
                        {card.heading && <h4 className={styles.subSectionHeading}>{card.heading}</h4>}
                        <ul className={styles.itemList}>
                          {(card.items || []).map((item, iIdx) => (
                            <li key={iIdx} className={styles.itemRow}>
                              <span className={styles.itemTitle}>{item.title}</span>
                              {(item.subtitle || item.link) && (
                                <span className={styles.itemMeta}>
                                  <span className={styles.itemSub}>{item.subtitle || ''}</span>
                                  {item.link?.url &&
                                    (item.link.internal ? (
                                      <button
                                        type="button"
                                        className={styles.itemLink}
                                        onClick={() => handleNavigateInternal(item.link.url)}
                                      >
                                        {item.link.label || t.openPage}
                                      </button>
                                    ) : (
                                      <a
                                        href={item.link.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={styles.itemLink}
                                      >
                                        {item.link.label || t.viewDocument}
                                      </a>
                                    ))}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  }
                  return null;
                })}

                {/* Primary Action / Document Links */}
                {msg.links?.length > 0 && (
                  <div className={styles.linksRow}>{msg.links.map((l) => renderLinkItem(l))}</div>
                )}

                {/* Related Follow-up Queries */}
                {msg.followUps?.length > 0 && (
                  <div className={styles.followUpsWrap}>
                    <p className={styles.followUpsLabel}>{t.relatedQuestions}</p>
                    <div className={styles.followUpsRow}>
                      {msg.followUps.map((fq) => (
                        <button
                          key={fq}
                          type="button"
                          className={styles.followUpBtn}
                          onClick={() => handleAsk(fq)}
                        >
                          {fq}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Source Attribution & Controls */}
                <div className={styles.botMetaBar}>
                  <span className={styles.sourceText}>
                    {t.sourcePrefix} {msg.source || 'CCET Portal'}
                  </span>
                  <div className={styles.feedbackRow}>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      onClick={() => handleCopy(msg)}
                      aria-label={t.copyAria}
                      title={t.copyAria}
                    >
                      {copiedId === msg.id ? <Check size={11} aria-hidden="true" /> : <Copy size={11} aria-hidden="true" />}
                      {copiedId === msg.id ? t.copied : ''}
                    </button>
                    <button
                      type="button"
                      className={`${styles.miniBtn} ${feedback[msg.id] === 'up' ? styles.miniBtnActive : ''}`}
                      onClick={() => handleFeedback(msg.id, 'up')}
                      aria-label={t.helpfulYesAria}
                      aria-pressed={feedback[msg.id] === 'up'}
                    >
                      <ThumbsUp size={11} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={`${styles.miniBtn} ${feedback[msg.id] === 'down' ? styles.miniBtnActive : ''}`}
                      onClick={() => handleFeedback(msg.id, 'down')}
                      aria-label={t.helpfulNoAria}
                      aria-pressed={feedback[msg.id] === 'down'}
                    >
                      <ThumbsDown size={11} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {feedback[msg.id] && <p className={styles.timestamp}>{t.feedbackThanks}</p>}
              </article>
            )}
            <span className={styles.timestamp}>{formatTime(msg.ts)}</span>
          </div>
        ))}

        {isAnswering && <div className={styles.loadingNotice}>{t.thinking}</div>}
        <div ref={endRef} />
      </div>

      {/* Input Composer */}
      <form className={styles.composer} onSubmit={handleSubmit}>
        <label htmlFor="ccet-chat-input" className={styles.srOnly}>
          {t.inputLabel}
        </label>
        <div className={styles.inputRow}>
          <input
            id="ccet-chat-input"
            ref={inputRef}
            type="text"
            className={styles.input}
            placeholder={t.inputPlaceholder}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (errorNote) setErrorNote('');
            }}
            maxLength={CHAT_CONFIG.maxMessageLength + 20}
            autoComplete="off"
          />
          <button
            type="submit"
            className={styles.sendBtn}
            disabled={!input.trim() || isAnswering}
            aria-label={t.sendAria}
          >
            <Send size={14} aria-hidden="true" />
            <span>{t.sendLabel}</span>
          </button>
        </div>
        {errorNote && (
          <p className={styles.errorNote} role="alert">
            {errorNote}
          </p>
        )}
      </form>

      {/* Official Disclaimer & Portal Links */}
      <footer className={styles.footerNote}>
        <p>{t.disclaimer}</p>
        <div className={styles.footerLinks}>
          <button
            type="button"
            className={styles.footerLink}
            onClick={() => handleNavigateInternal('/admissions/help-desk')}
          >
            {t.helpdeskLink}
          </button>
          <button
            type="button"
            className={styles.footerLink}
            onClick={() => handleNavigateInternal('/faq')}
          >
            {t.submitFaqLink}
          </button>
          <button
            type="button"
            className={styles.footerLink}
            onClick={() => handleNavigateInternal('/privacy-policy')}
          >
            {t.privacyLink}
          </button>
        </div>
      </footer>
    </div>
  );
}
