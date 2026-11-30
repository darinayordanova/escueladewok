'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';

import faqStyles from '@/components/sections/CourseFAQ/CourseFAQ.module.scss';
import Button from '@/components/ui/Button/Button';
import { Close, Minus, Plus, Search } from '@/components/ui/icons';
import { highlightParts, indexEntries, searchEntries } from '@/lib/faqSearch';

import styles from './FaqExplorer.module.scss';

export interface FaqEntry {
  /** Stable and URL-safe — also the question's #anchor */
  id: string;
  category: string;
  question: string;
  answer: ReactNode;
  /** The answer as plain text, for search */
  text: string;
}

interface FaqExplorerProps {
  entries: FaqEntry[];
  categories: { key: string; label: string }[];
  /** ?q= from the link, so a search can be shared */
  initialQuery?: string;
  /** Rendered on the server (it carries the breadcrumb JSON-LD) */
  breadcrumb: ReactNode;
  email: string;
}

const ALL = 'all';
const PHOTO = '/images/instructor.webp';

// The address bar's #question-id (the browser scrolls to it itself)
const subscribeToHash = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};
const readHash = () => decodeURIComponent(window.location.hash.slice(1));

function Highlighted({ text, query }: { text: string; query: string }) {
  return (
    <>
      {highlightParts(text, query).map((part, i) => (part.match ? <mark key={i} className={styles.mark}>{part.text}</mark> : part.text))}
    </>
  );
}

/** The FAQ page: a search-led hero, then the questions with topic filters, then a way to ask us. */
export default function FaqExplorer({ entries, categories, initialQuery = '', breadcrumb, email }: FaqExplorerProps) {
  const t = useTranslations('faqPage');
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(ALL);
  // Questions the visitor opened or closed, remembered for the search and #link they did it under
  const [manualOpen, setManualOpen] = useState<{ key: string; ids: Set<string> } | null>(null);
  const hash = useSyncExternalStore(subscribeToHash, readHash, () => '');
  const inputRef = useRef<HTMLInputElement>(null);
  const deferredQuery = useDeferredValue(query);
  const searching = deferredQuery.trim().length > 0;
  const suggestions = t.raw('suggestions') as string[];

  const index = useMemo(() => indexEntries(entries.map(({ id, question, text }) => ({ id, question, text }))), [entries]);
  const byId = useMemo(() => new Map(entries.map((entry) => [entry.id, entry])), [entries]);

  const matches = useMemo(() => searchEntries(index, deferredQuery).map((id) => byId.get(id)!), [index, byId, deferredQuery]);
  const results = category === ALL ? matches : matches.filter((entry) => entry.category === category);
  const countFor = (key: string) => (key === ALL ? matches.length : matches.filter((entry) => entry.category === key).length);

  // Until the visitor opens or closes something: the best match is open while searching,
  // a question's #link opens that question, and otherwise the first question starts open (as on the course page)
  const openKey = `${deferredQuery}#${hash}`;
  const openIds =
    manualOpen?.key === openKey
      ? manualOpen.ids
      : new Set(
          searching
            ? results.slice(0, 1).map((entry) => entry.id)
            : byId.has(hash) ? [hash] : entries.slice(0, 1).map((entry) => entry.id),
        );

  // Keep ?q= in the address bar so the search can be shared or reloaded
  useEffect(() => {
    const url = new URL(window.location.href);
    const q = deferredQuery.trim();
    if (q) url.searchParams.set('q', q);
    else url.searchParams.delete('q');
    window.history.replaceState(window.history.state, '', url);
  }, [deferredQuery]);

  // "/" jumps to the search, as on many help pages
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key !== '/' || e.metaKey || e.ctrlKey || target.closest('input, textarea, select, [contenteditable="true"]')) return;
      e.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function toggle(id: string) {
    const next = new Set(openIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setManualOpen({ key: openKey, ids: next });
  }

  function clearSearch() {
    setQuery('');
    setCategory(ALL);
    inputRef.current?.focus();
  }

  // Without a search, questions stay grouped under their topic; a search lists them best first
  const groups = searching
    ? [{ key: 'results', label: null as string | null, items: results }]
    : categories
        .filter((c) => category === ALL || c.key === category)
        .map((c) => ({ key: c.key, label: c.label as string | null, items: results.filter((e) => e.category === c.key) }))
        .filter((group) => group.items.length);

  const topics = [{ key: ALL, label: t('all') }, ...categories];

  return (
    <>
      {/* ─── Hero: the question first ─────────────────────────────────────── */}
      <section className={styles.hero}>
        <div className={styles.heroText}>
          {breadcrumb}
          <p className={styles.eyebrow}>{t('eyebrow')}</p>
          <h1 className={styles.title}>
            {t('title')} <em className={styles.accent}>{t('accent')}</em>
          </h1>
          <p className={styles.lead}>{t('lead')}</p>
        </div>

        <div className={styles.heroPhoto}>
          <Image src={PHOTO} alt={t('photoAlt')} fill priority sizes="(min-width: 1024px) 440px, 0px" className={styles.photo} />
        </div>
      </section>

      {/* ─── Questions ────────────────────────────────────────────────────── */}
      <section className={styles.questions} aria-labelledby="faq-topics-label">
        <div className={styles.layout}>
          <aside className={styles.sidebar}>
            <p id="faq-topics-label" className={styles.sideLabel}>{t('topics')}</p>
            <div className={styles.topics} role="group" aria-labelledby="faq-topics-label">
              {topics.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  className={`${styles.topic} ${category === c.key ? styles.topicActive : ''}`}
                  aria-pressed={category === c.key}
                  onClick={() => setCategory(c.key)}
                >
                  <span>{c.label}</span>
                  <span className={styles.topicCount}>{countFor(c.key)}</span>
                </button>
              ))}
            </div>
          </aside>

          <div className={styles.list}>
            <form
              role="search"
              className={styles.search}
              onSubmit={(e) => e.preventDefault()}
            >
              <label htmlFor="faq-search" className={styles.srOnly}>{t('searchLabel')}</label>
              <Search size={22} className={styles.searchIcon} />
              <input
                ref={inputRef}
                id="faq-search"
                type="search"
                className={styles.searchInput}
                placeholder={t('searchPlaceholder')}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && query) {
                    e.preventDefault();
                    setQuery('');
                  }
                }}
                autoComplete="off"
                enterKeyHint="search"
                aria-controls="faq-results"
              />
              {query && (
                <button type="button" className={styles.searchClear} onClick={clearSearch} aria-label={t('clear')}>
                  <Close size={18} />
                </button>
              )}
            </form>

            <div className={styles.searchMeta}>
              <div className={styles.popular}>
                <span className={styles.popularLabel}>{t('popular')}</span>
                {suggestions.map((word) => (
                  <button
                    key={word}
                    type="button"
                    className={`${styles.suggestion} ${query.trim().toLowerCase() === word.toLowerCase() ? styles.suggestionActive : ''}`}
                    aria-pressed={query.trim().toLowerCase() === word.toLowerCase()}
                    onClick={() => {
                      setQuery(word);
                      setCategory(ALL);
                    }}
                  >
                    {word}
                  </button>
                ))}
              </div>
              <p className={styles.count} aria-live="polite">
                {searching && (
                  <>
                    {t('results', { count: results.length })}
                    <button type="button" className={styles.countClear} onClick={clearSearch}>{t('clear')}</button>
                  </>
                )}
              </p>
            </div>

            <div id="faq-results">
              {results.length === 0 ? (
                <div className={styles.empty}>
                  <p className={styles.emptyTitle}>{t('emptyTitle', { query: deferredQuery.trim() })}</p>
                  <p className={styles.emptyText}>{t('emptyText')}</p>
                  <div className={styles.emptyActions}>
                    <Button type="button" variant="outline" size="sm" onClick={clearSearch}>{t('clear')}</Button>
                    <Button href="/contact" size="sm">{t('emptyCta')}</Button>
                  </div>
                </div>
              ) : (
                groups.map((group) => (
                  <div key={group.key} className={styles.group}>
                    {group.label && <h2 className={styles.groupTitle}>{group.label}</h2>}
                    <dl className={faqStyles.list}>
                      {group.items.map((entry) => {
                        const isOpen = openIds.has(entry.id);
                        const categoryLabel = categories.find((c) => c.key === entry.category)?.label;
                        return (
                          <div key={entry.id} id={entry.id} className={`${faqStyles.item} ${isOpen ? faqStyles.itemOpen : ''} ${styles.item}`}>
                            <dt>
                              <button
                                type="button"
                                className={faqStyles.question}
                                onClick={() => toggle(entry.id)}
                                aria-expanded={isOpen}
                                aria-controls={`${entry.id}-answer`}
                                id={`${entry.id}-question`}
                              >
                                <span>
                                  {searching && categoryLabel && <span className={styles.tag}>{categoryLabel}</span>}
                                  <Highlighted text={entry.question} query={deferredQuery} />
                                </span>
                                {isOpen ? <Minus size={20} className={faqStyles.icon} /> : <Plus size={20} className={faqStyles.icon} />}
                              </button>
                            </dt>
                            <dd id={`${entry.id}-answer`} role="region" aria-labelledby={`${entry.id}-question`} className={faqStyles.answer}>
                              <div className={faqStyles.answerClip}>
                                <div className={faqStyles.answerInner}>
                                  {typeof entry.answer === 'string' ? <p>{entry.answer}</p> : entry.answer}
                                </div>
                              </div>
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ─── Close: ask us ────────────────────────────────────────────────── */}
      <section className={styles.close}>
        <div className={styles.closeInner}>
          <h2 className={styles.closeTitle}>{t('moreTitle')}</h2>
          <p className={styles.closeText}>{t('moreText')}</p>
          <a href={`mailto:${email}`} className={styles.closeEmail} aria-label={`${t('emailLabel')}: ${email}`}>
            {email}
          </a>
          <Button href="/contact" color="white" size="lg">{t('emptyCta')}</Button>
        </div>
      </section>
    </>
  );
}
