import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import CCETLogo from '../../assets/header/ccetLogo.png';
import { UI_TEXT } from './i18n.js';
import styles from './ChatAssistant.module.css';

// Lazy-load the search engine, live sync client, and panel UI ONLY when a user opens the chat.
// Keeps initial page load on the main CCET website virtually unchanged (~1 KB).
const LazyChatPanel = lazy(() => import('./ChatPanel.jsx'));

export default function ChatAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [isRaised, setIsRaised] = useState(false);
  const launcherRef = useRef(null);

  // Smoothly shift above BackToTop button whenever scrollY > 300 (same threshold as BackToTop.jsx)
  useEffect(() => {
    const onScroll = () => setIsRaised(window.scrollY > 300);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleClose = () => {
    setIsOpen(false);
    // Restore keyboard focus cleanly to the launcher (WCAG 2.4.3 / GIGW 3.0)
    requestAnimationFrame(() => launcherRef.current?.focus());
  };

  if (isOpen) {
    return (
      <Suspense
        fallback={
          <div
            className={`${styles.panel} ${isRaised ? styles.panelRaised : ''}`}
            role="status"
            aria-live="polite"
            style={{ justifyContent: 'center', alignItems: 'center', padding: '1.5rem' }}
          >
            <p style={{ margin: 0, fontSize: '0.9rem', color: '#0f1e54', fontWeight: 600 }}>
              Loading CCET Help Assistant…
            </p>
          </div>
        }
      >
        <LazyChatPanel onClose={handleClose} raised={isRaised} />
      </Suspense>
    );
  }

  return (
    <button
      ref={launcherRef}
      type="button"
      onClick={() => setIsOpen(true)}
      className={`${styles.launcher} ${isRaised ? styles.launcherRaised : ''}`}
      aria-label={UI_TEXT.en.launcherAria}
      aria-haspopup="dialog"
      aria-expanded={isOpen}
    >
      <span className={styles.launcherLogoWrap}>
        <img src={CCETLogo} alt="" aria-hidden="true" className={styles.launcherLogo} />
      </span>
      <span className={styles.launcherText}>{UI_TEXT.en.launcherLabel}</span>
    </button>
  );
}
