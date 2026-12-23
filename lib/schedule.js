// SPDX-License-Identifier: Apache-2.0 OR MIT
// スロット設定と実行時刻の計算（background.js と options.js で共用）

export const SLOT_COUNT = 4;
export const DEFAULT_URL = 'https://claude.ai/new';
export const CLAUDE_ORIGINS = ['https://claude.ai/*'];

// 予定時刻からこれ以上遅れて発火したアラーム（PC のスリープ明けなど）は送信しない
export const MAX_LATE_MS = 10 * 60 * 1000;

// 「送信中」の記録がこれより古ければ、途中で止まったものとみなす。
// 送信前の待ち時間（最大 5 分）を含めても、1 件の送信が収まる長さ
export const RUNNING_STALE_MS = 10 * 60 * 1000;

// 前のスロットの終了を待てる上限。他のスロットがすべて長引いても収まる長さで、
// これを超えるのは、順番を待つ間に PC がスリープした場合など
export const MAX_QUEUE_MS = (SLOT_COUNT - 1) * RUNNING_STALE_MS;

// モデル・エフォートの指定（空文字 = claude.ai の現在の設定のまま変更しない）
// 名前と並び順は claude.ai のモデル選択メニューに合わせる（2026-12-23 に Pro プランの画面で確認）。
// 使えるモデルはプランによって違い、選べないモデルを指定した場合は送信せずに理由を表示する
export const MODEL_GROUPS = [
  { label: '主なモデル', models: ['Fable 5.2', 'Opus 5.6', 'Sonnet 5.6', 'Haiku 5.5'] },
  {
    label: '他のモデル',
    models: [
      'Fable 5.1',
      'Fable 5',
      'Opus 5.5',
      'Opus 5',
      'Opus 4.8',
      'Opus 4.7',
      'Opus 4.6',
      'Opus 3',
      'Sonnet 5.5',
      'Sonnet 5',
    ],
  },
];
export const MODEL_NAMES = MODEL_GROUPS.flatMap((group) => group.models);
export const EFFORTS = [
  { value: '', label: '変更しない' },
  { value: 'low', label: '低' },
  { value: 'medium', label: '中' },
  { value: 'high', label: '高' },
  { value: 'xhigh', label: '超高' },
  { value: 'max', label: '最大' },
];
export const effortLabel = (value) => EFFORTS.find((e) => e.value === value)?.label ?? '';

// claude.ai を開いてから送信を始めるまでの待ち時間（秒）
export const DEFAULT_WAIT_SEC = 3;
export const MAX_WAIT_SEC = 300;

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const ALARM_PATTERN = /^slot-(\d)$/;

export const alarmName = (index) => `slot-${index}`;

export function slotIndexOf(name) {
  const match = ALARM_PATTERN.exec(name);
  const index = match ? Number(match[1]) : -1;
  return index < SLOT_COUNT ? index : -1;
}

export function normalizeSlot(raw) {
  const slot = raw && typeof raw === 'object' ? raw : {};
  return {
    enabled: slot.enabled === true,
    time: typeof slot.time === 'string' && TIME_PATTERN.test(slot.time) ? slot.time : '',
    repeat: typeof slot.repeat === 'boolean' ? slot.repeat : true,
    url: typeof slot.url === 'string' && slot.url.trim() ? slot.url.trim() : DEFAULT_URL,
    text: typeof slot.text === 'string' ? slot.text : '',
    model: typeof slot.model === 'string' ? slot.model.trim() : '',
    effort: EFFORTS.some((e) => e.value === slot.effort) ? slot.effort : '',
    waitSec: normalizeWait(slot.waitSec),
  };
}

function normalizeWait(raw) {
  if (raw === undefined || raw === null || raw === '') return DEFAULT_WAIT_SEC;
  const n = Math.round(Number(raw));
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), MAX_WAIT_SEC) : DEFAULT_WAIT_SEC;
}

// 「Opus 5.6／高」のような表示用の文字列（どちらも指定がなければ空）
export function modelSummary(slot) {
  return [slot.model, slot.effort && effortLabel(slot.effort)].filter(Boolean).join('／');
}

export async function loadSlots() {
  const { slots } = await chrome.storage.local.get('slots');
  return Array.from({ length: SLOT_COUNT }, (_, i) => normalizeSlot(Array.isArray(slots) ? slots[i] : null));
}

export function isClaudeUrl(url) {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' && hostname === 'claude.ai';
  } catch {
    return false;
  }
}

// 有効にするのに足りない項目（問題がなければ null）
export function slotProblem(slot) {
  if (!TIME_PATTERN.test(slot.time)) return { field: 'time', message: '時刻を入力してください' };
  if (!isClaudeUrl(slot.url)) return { field: 'url', message: 'URL は https://claude.ai/ で始まるものを指定してください' };
  if (!slot.text.trim()) return { field: 'text', message: '送信する文章を入力してください' };
  return null;
}

export const isActive = (slot) => slot.enabled && !slotProblem(slot);

// 前回の送信に失敗し、利用者に知らせる必要があるスロットの番号。
// 「1回だけ」は送信を始める時点で無効になるため、無効でも対象にする（確認済みの seen が付くまで）
export const failedSlots = (slots, status) =>
  [...slots.keys()].filter((i) => {
    const last = status[i];
    return !!last && !last.ok && !last.skipped && !last.seen && (isActive(slots[i]) || !slots[i].repeat);
  });

// "HH:MM" が次に来る時刻（エポックミリ秒）。after より後で最も近いもの
export function nextRunAt(time, after = Date.now()) {
  const timeZone = Temporal.Now.timeZoneId();
  const plainTime = Temporal.PlainTime.from(time);
  const now = Temporal.Instant.fromEpochMilliseconds(after).toZonedDateTimeISO(timeZone);
  let next = now.withPlainTime(plainTime);
  if (next.epochMilliseconds <= after) {
    next = now.toPlainDate().add({ days: 1 }).toZonedDateTime({ timeZone, plainTime });
  }
  return next.epochMilliseconds;
}

const dayFormat = new Intl.DateTimeFormat('ja-JP', { month: 'numeric', day: 'numeric', weekday: 'short' });
const timeFormat = new Intl.DateTimeFormat('ja-JP', { hour: '2-digit', minute: '2-digit' });

// 「今日 09:00」「明日 09:00」「11/3(火) 09:00」
export function formatWhen(ms) {
  const timeZone = Temporal.Now.timeZoneId();
  const date = Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(timeZone).toPlainDate();
  const days = date.since(Temporal.Now.plainDateISO(timeZone)).days;
  const day = { [-1]: '昨日', 0: '今日', 1: '明日' }[days] ?? dayFormat.format(ms);
  return `${day} ${timeFormat.format(ms)}`;
}
