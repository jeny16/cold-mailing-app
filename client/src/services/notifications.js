import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Real browser (OS-level) notifications via the Web Notifications API.
 * Two gates must both be open: the browser permission AND the in-app preference.
 */
const PREF_KEY = 'jenyos-notifications-enabled';

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;

const readPref = () => localStorage.getItem(PREF_KEY) !== 'false';

export function canNotify() {
  return notificationsSupported() && Notification.permission === 'granted' && readPref();
}

export function showBrowserNotification(title, { body, tag, onClick } = {}) {
  if (!canNotify()) return null;
  try {
    const n = new Notification(title, {
      body,
      tag, // same tag replaces the previous notification instead of stacking
      icon: '/favicon.ico',
      silent: false,
    });
    n.onclick = () => {
      window.focus();
      n.close();
      onClick?.();
    };
    return n;
  } catch {
    return null;
  }
}

/** Permission + preference state for UI controls. */
export function useNotificationSettings() {
  const [permission, setPermission] = useState(
    notificationsSupported() ? Notification.permission : 'unsupported'
  );
  const [enabled, setEnabled] = useState(readPref());

  const enable = useCallback(async () => {
    if (!notificationsSupported()) return 'unsupported';
    let result = Notification.permission;
    if (result === 'default') result = await Notification.requestPermission();
    setPermission(result);
    if (result === 'granted') {
      localStorage.setItem(PREF_KEY, 'true');
      setEnabled(true);
    }
    return result;
  }, []);

  const disable = useCallback(() => {
    localStorage.setItem(PREF_KEY, 'false');
    setEnabled(false);
  }, []);

  return { permission, enabled, active: permission === 'granted' && enabled, enable, disable };
}

/**
 * Watches the polled queue snapshot and fires a notification when something meaningful changes.
 * The first snapshot is only a baseline so nothing fires on page load.
 */
export function useQueueNotifications(queueStatus, navigate) {
  const prev = useRef(null);

  useEffect(() => {
    if (!queueStatus) return;
    const cur = {
      state: queueStatus.state,
      sentToday: queueStatus.sentToday ?? 0,
      dailyLimit: queueStatus.dailyLimit ?? 0,
      queued: queueStatus.queuedCount ?? 0,
      replies: queueStatus.replies ?? 0,
      bounced: queueStatus.bounced ?? 0,
      followups: queueStatus.followupsDue ?? 0,
    };
    const p = prev.current;
    prev.current = cur;
    if (!p) return;

    const goQueue = () => navigate?.('jobs', 'queue');
    const goPipeline = () => navigate?.('jobs', 'pipeline');
    const dry = queueStatus.dryRun ? ' (dry run)' : '';

    if (cur.replies > p.replies) {
      const n = cur.replies - p.replies;
      showBrowserNotification(n === 1 ? 'New reply received' : `${n} new replies received`, {
        body: 'A recruiter responded to your application.',
        tag: 'jenyos-reply',
        onClick: goPipeline,
      });
    }

    if (cur.bounced > p.bounced) {
      const n = cur.bounced - p.bounced;
      showBrowserNotification(n === 1 ? 'Email bounced' : `${n} emails bounced`, {
        body: 'Delivery failed. Check the address in your pipeline.',
        tag: 'jenyos-bounce',
        onClick: goPipeline,
      });
    }

    if (cur.sentToday > p.sentToday) {
      const n = cur.sentToday - p.sentToday;
      const limitHit = cur.dailyLimit > 0 && cur.sentToday >= cur.dailyLimit && p.sentToday < cur.dailyLimit;
      showBrowserNotification(
        limitHit ? 'Daily send limit reached' : `${n} email${n > 1 ? 's' : ''} sent${dry}`,
        {
          body: limitHit
            ? `${cur.sentToday}/${cur.dailyLimit} sent today. The queue resumes tomorrow.`
            : `${cur.sentToday}/${cur.dailyLimit} sent today · ${cur.queued} left in queue.`,
          tag: 'jenyos-sent',
          onClick: goQueue,
        }
      );
    }

    if (p.state === 'RUNNING' && cur.state !== 'RUNNING') {
      showBrowserNotification(cur.queued === 0 ? 'Queue finished' : 'Queue paused', {
        body:
          cur.queued === 0
            ? `All queued emails were processed${dry}.`
            : `${cur.queued} email${cur.queued > 1 ? 's' : ''} still waiting.`,
        tag: 'jenyos-queue-state',
        onClick: goQueue,
      });
    } else if (p.state !== 'RUNNING' && cur.state === 'RUNNING') {
      showBrowserNotification('Queue started', {
        body: `${cur.queued} email${cur.queued === 1 ? '' : 's'} queued${dry}.`,
        tag: 'jenyos-queue-state',
        onClick: goQueue,
      });
    }

    if (cur.followups > p.followups) {
      showBrowserNotification('Follow-ups due', {
        body: `${cur.followups} follow-up${cur.followups > 1 ? 's' : ''} need attention.`,
        tag: 'jenyos-followups',
        onClick: goPipeline,
      });
    }
  }, [queueStatus, navigate]);
}

