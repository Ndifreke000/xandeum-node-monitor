import type { PNode } from '@/types/pnode';
import {
  AlertNotification,
  AlertRule,
  DEFAULT_RULES,
  evaluateAlerts,
} from '@/lib/alert-rules';

const RULES_KEY = 'alert-rules-off';
const MAX_HISTORY = 200;

interface TelegramConfig {
  token: string;
  chatId: string;
}

function readDisabledRules(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(RULES_KEY) || '[]');
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

/** Runs the alert rules while the site is open, keeps a list, and can post to Telegram. */
class AlertsService {
  private rules: AlertRule[];
  private history: AlertNotification[] = [];
  private lastFired = new Map<string, number>();
  private listeners = new Set<() => void>();
  // Kept in memory only, so the token is gone when the tab closes
  private telegram: TelegramConfig | null = null;

  constructor() {
    const off = readDisabledRules();
    this.rules = DEFAULT_RULES.map((rule) => ({ ...rule, enabled: !off.includes(rule.id) }));
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getRules = () => this.rules;
  getHistory = () => this.history;
  getTelegram = () => this.telegram;

  private changed() {
    this.listeners.forEach((listener) => listener());
  }

  setRuleEnabled(id: string, enabled: boolean) {
    this.rules = this.rules.map((rule) => (rule.id === id ? { ...rule, enabled } : rule));
    localStorage.setItem(RULES_KEY, JSON.stringify(this.rules.filter((r) => !r.enabled).map((r) => r.id)));
    this.changed();
  }

  setTelegram(config: TelegramConfig | null) {
    this.telegram = config;
    this.changed();
  }

  /** Forget everything, for example when the page moves from sample to live data. */
  reset() {
    this.history = [];
    this.lastFired.clear();
    this.changed();
  }

  /** Returns the new alerts. Messages go to Telegram only for live data. */
  async check(nodes: PNode[], watched: ReadonlySet<string>, isLive: boolean): Promise<AlertNotification[]> {
    const alerts = evaluateAlerts(this.rules, nodes, this.lastFired, Date.now(), watched);
    if (alerts.length === 0) return alerts;

    this.history = [...alerts, ...this.history].slice(0, MAX_HISTORY);
    this.changed();

    if (this.telegram && isLive) {
      const lines = alerts.slice(0, 20).map((a) => `${a.severity.toUpperCase()}: ${a.title}\n${a.message}`);
      if (alerts.length > 20) lines.push(`and ${alerts.length - 20} more`);
      const sent = await this.sendTelegram(lines.join('\n\n'));
      const ids = new Set(alerts.map((a) => a.id));
      this.history = this.history.map((a) => (ids.has(a.id) ? { ...a, telegram: sent ? 'sent' : 'failed' } : a));
      this.changed();
    }
    return alerts;
  }

  async sendTelegram(text: string): Promise<boolean> {
    if (!this.telegram) return false;
    try {
      const response = await fetch(`https://api.telegram.org/bot${this.telegram.token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: this.telegram.chatId, text }),
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}

export const alertsService = new AlertsService();
