"use client";

// What a screen reader is told when something changes without the page
// moving: a load starts, a load ends, a loan's health becomes another word.
//
// One region, always on the page (the shell draws it), and text is put into
// it. A region that arrives already holding its text is often not read out;
// one that was there first is.
import { useEffect, useSyncExternalStore } from 'react';
import * as copy from './copy';

interface Said {
  text: string;
  /** Goes up with every message, so the same words said twice are read twice. */
  count: number;
}

const NOTHING: Said = { text: '', count: 0 };
let said = NOTHING;
let loading = 0;
let failed = 0;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const read = () => said;

/** Says `text` once, politely: it waits for the screen reader to finish its sentence. */
export function announce(text: string): void {
  said = { text, count: said.count + 1 };
  listeners.forEach((listener) => listener());
}

/** The region itself. Drawn once, by the shell. Seen by no one, read by screen readers. */
export function Announcer() {
  const now = useSyncExternalStore(subscribe, read, read);
  useEffect(
    () => () => {
      said = NOTHING;
    },
    [],
  );
  return (
    <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
      <span key={now.count}>{now.text}</span>
    </div>
  );
}

/**
 * For a loading placeholder: says "Loading" when the first one appears and
 * "Loaded" when the last one has gone, unless a failed load is on screen,
 * which says so itself.
 */
export function useAnnounceLoading(): void {
  useEffect(() => {
    loading += 1;
    if (loading === 1) announce(copy.LOADING);
    return () => {
      loading -= 1;
      // Decided after this render's other effects, so a failure that replaced
      // the placeholder is already counted.
      queueMicrotask(() => {
        if (loading === 0) announce(failed === 0 ? copy.LOADED : '');
      });
    };
  }, []);
}

/** For a failed load: while it is on screen, nothing is said to be loaded. */
export function useAnnounceFailed(): void {
  useEffect(() => {
    failed += 1;
    return () => {
      failed -= 1;
    };
  }, []);
}
