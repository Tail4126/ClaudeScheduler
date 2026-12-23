// SPDX-License-Identifier: Apache-2.0 OR MIT
import {
  SLOT_COUNT,
  CLAUDE_ORIGINS,
  MAX_LATE_MS,
  MAX_QUEUE_MS,
  RUNNING_STALE_MS,
  alarmName,
  slotIndexOf,
  loadSlots,
  isActive,
  failedSlots,
  isClaudeUrl,
  nextRunAt,
  formatWhen,
  modelSummary,
} from './lib/schedule.js';
import { sendPromptInPage } from './lib/send-in-page.js';

const ICON_ON = { 16: 'icons/on-16.png', 32: 'icons/on-32.png' };
const ICON_OFF = { 16: 'icons/off-16.png', 32: 'icons/off-32.png' };
const BADGE_COLOR = { active: '#1a7f37', running: '#0b57d0', error: '#c5221f' };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const errorText = (e) => String(e?.message ?? e);

/* ---------- 予約（アラーム）の同期 ---------- */

let syncChain = Promise.resolve();

// 保存されている設定に合わせてアラームを作り直す（必要な分だけ）
function syncAlarms() {
  syncChain = syncChain.then(syncAlarmsNow).catch(() => {});
  return syncChain;
}

async function syncAlarmsNow() {
  const slots = await loadSlots();
  const now = Date.now();
  const existing = new Map((await chrome.alarms.getAll()).map((a) => [a.name, a]));

  for (let i = 0; i < SLOT_COUNT; i++) {
    const name = alarmName(i);
    const current = existing.get(name);
    existing.delete(name);
    if (!isActive(slots[i])) {
      if (current) await chrome.alarms.clear(name);
      continue;
    }
    const when = nextRunAt(slots[i].time, now);
    // Chrome は 30 秒未満のアラームを 30 秒後に丸めるため、その差は同じ予約とみなす
    if (!current || Math.abs(current.scheduledTime - when) > 31_000) {
      await chrome.alarms.create(name, { when });
    }
  }
  for (const name of existing.keys()) await chrome.alarms.clear(name);

  await refreshIndicator();
  // 設定画面が開いていれば「次回」表示を更新させる（開いていなければ何もしない）
  chrome.runtime.sendMessage({ type: 'schedule-changed' }).catch(() => {});
}

/* ---------- ツールバーアイコン（有効状態の表示） ---------- */

async function refreshIndicator() {
  const [slots, { status = {} }, { running }, alarms] = await Promise.all([
    loadSlots(),
    chrome.storage.local.get('status'),
    chrome.storage.session.get('running'),
    chrome.alarms.getAll(),
  ]);
  const active = [...slots.keys()].filter((i) => isActive(slots[i]));
  const failed = failedSlots(slots, status);
  const next = alarms
    .map((a) => ({ index: slotIndexOf(a.name), at: a.scheduledTime }))
    .filter((a) => a.index >= 0)
    .sort((a, b) => a.at - b.at)[0];
  const isRunning = !!running && Date.now() - running.startedAt < RUNNING_STALE_MS;

  let text = '';
  let color = BADGE_COLOR.active;
  if (isRunning) {
    text = '送信';
    color = BADGE_COLOR.running;
  } else if (failed.length) {
    text = '!';
    color = BADGE_COLOR.error;
  } else if (active.length) {
    text = String(active.length);
  }

  const title = ['Claude Scheduler'];
  if (isRunning) title.push(`スロット${running.index + 1} を送信中…`);
  if (active.length) {
    title.push(`有効: ${active.length} 件`);
    if (next) title.push(`次回: ${formatWhen(next.at)}（スロット${next.index + 1}）`);
  } else {
    title.push('停止中（有効なスロットはありません）');
  }
  for (const i of failed) title.push(`前回の送信に失敗: スロット${i + 1}`);

  await Promise.all([
    chrome.action.setIcon({ path: active.length ? ICON_ON : ICON_OFF }),
    chrome.action.setBadgeText({ text }),
    chrome.action.setBadgeBackgroundColor({ color }),
    chrome.action.setBadgeTextColor({ color: '#ffffff' }),
    chrome.action.setTitle({ title: title.join('\n') }),
  ]);
}

/* ---------- 実行 ---------- */

async function saveStatus(index, entry) {
  const { status = {} } = await chrome.storage.local.get('status');
  status[index] = { at: Date.now(), ...entry };
  await chrome.storage.local.set({ status });
}

// 長い処理の間もバックグラウンドが停止されないよう、定期的に API を呼んで待機時間をリセットする
async function keepAlive(task) {
  const timer = setInterval(() => chrome.runtime.getPlatformInfo().catch(() => {}), 10_000);
  try {
    return await task();
  } finally {
    clearInterval(timer);
  }
}

// タブの読み込み完了を待つ。Firefox は最初の about:blank でも status: complete を通知するため、
// URL が claude.ai になっていることも確認する
function waitForClaudePage(tabId, timeout = 60_000) {
  return new Promise((resolve, reject) => {
    const isReady = (tab) => tab.status === 'complete' && isClaudeUrl(tab.url ?? '');
    const finish = (error) => {
      clearTimeout(timer);
      chrome.tabs.onUpdated.removeListener(onUpdated);
      chrome.tabs.onRemoved.removeListener(onRemoved);
      if (error) reject(error);
      else resolve();
    };
    const onUpdated = (id, _change, tab) => {
      if (id === tabId && isReady(tab)) finish();
    };
    const onRemoved = (id) => {
      if (id === tabId) finish(new Error('送信前にタブが閉じられました'));
    };
    const timer = setTimeout(() => finish(new Error('claude.ai のページを読み込めませんでした')), timeout);
    chrome.tabs.onUpdated.addListener(onUpdated);
    chrome.tabs.onRemoved.addListener(onRemoved);
    // リスナー登録前に読み込みが終わっていた場合に備えて現在の状態も確認する
    chrome.tabs.get(tabId).then(
      (tab) => isReady(tab) && finish(),
      () => finish(new Error('送信前にタブが閉じられました')),
    );
  });
}

const tabExists = (tabId) => chrome.tabs.get(tabId).then(() => true, () => false);

// ウィンドウが 1 つも開いていない（macOS でブラウザだけ起動している等）場合は新しいウィンドウで開く
async function openTab(url) {
  try {
    return await chrome.tabs.create({ url, active: true });
  } catch {
    const win = await chrome.windows.create({ url, focused: true });
    return win.tabs[0];
  }
}

async function runSlot(slot, runId) {
  if (!(await chrome.permissions.contains({ origins: CLAUDE_ORIGINS }))) {
    return { ok: false, error: 'claude.ai へのアクセスが許可されていません（設定画面の「アクセスを許可する」から許可してください）' };
  }
  const tab = await openTab(slot.url);
  let lastError = '';
  for (let attempt = 1; attempt <= 3; attempt++) {
    await waitForClaudePage(tab.id);
    try {
      const [injection] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: sendPromptInPage,
        args: [{ text: slot.text, runId, model: slot.model, effort: slot.effort, waitSec: slot.waitSec }],
      });
      if (injection?.result) return injection.result;
      lastError = injection?.error ? errorText(injection.error) : '処理結果を受け取れませんでした';
    } catch (e) {
      lastError = errorText(e);
    }
    if (!(await tabExists(tab.id))) return { ok: false, error: '送信前にタブが閉じられました' };
    await sleep(1500);
  }
  return { ok: false, error: `ページ内の処理を実行できませんでした（${lastError}）` };
}

// firedAt … アラームを受け取った時刻（前のスロットの終了を待つ前）
async function handleAlarm(alarm, firedAt) {
  const index = slotIndexOf(alarm.name);
  if (index < 0) return;
  const slots = await loadSlots();
  const slot = slots[index];
  if (!isActive(slot)) {
    await syncAlarms();
    return;
  }

  // 実行が失敗・中断しても予約が途切れないよう、先に次回分を予約する（1回だけの場合は無効化）
  if (slot.repeat) {
    const after = Math.max(Date.now(), alarm.scheduledTime) + 1000;
    await chrome.alarms.create(alarm.name, { when: nextRunAt(slot.time, after) });
  } else {
    slots[index] = { ...slot, enabled: false };
    await chrome.storage.local.set({ slots });
  }

  // 遅れはアラームを受け取った時点で判断し、前のスロットの終了を待った時間は含めない。
  // ただし待つ間に PC がスリープすると何時間も過ぎることがあるため、待ち時間にも上限を設ける
  const lateBy = firedAt - alarm.scheduledTime;
  const queuedFor = Date.now() - firedAt;
  if (lateBy > MAX_LATE_MS || queuedFor > MAX_QUEUE_MS) {
    const reason =
      lateBy > MAX_LATE_MS
        ? `から ${Math.round(lateBy / 60_000)} 分遅れたため送信しませんでした（PC のスリープ中など）`
        : `の送信は、前のスロットの終了を ${Math.round(queuedFor / 60_000)} 分待ったため行いませんでした`;
    await saveStatus(index, { ok: false, skipped: true, msg: `予定時刻（${formatWhen(alarm.scheduledTime)}）${reason}` });
    await refreshIndicator();
    return;
  }

  await chrome.storage.session.set({ running: { index, startedAt: Date.now() } });
  await refreshIndicator();
  let result;
  try {
    result = await keepAlive(() => runSlot(slot, `${index}-${alarm.scheduledTime}`));
  } catch (e) {
    result = { ok: false, error: errorText(e) };
  }
  await chrome.storage.session.remove('running');
  const summary = modelSummary(slot);
  await saveStatus(
    index,
    result.ok ? { ok: true, msg: summary ? `送信しました（${summary}）` : '送信しました' } : { ok: false, msg: result.error },
  );
  await refreshIndicator();
}

/* ---------- イベント登録 ---------- */

let alarmQueue = Promise.resolve();
chrome.alarms.onAlarm.addListener((alarm) => {
  // 同時刻のスロットがあっても 1 件ずつ順番に実行する
  const firedAt = Date.now();
  alarmQueue = alarmQueue.then(() => handleAlarm(alarm, firedAt)).catch(() => {});
});
chrome.runtime.onInstalled.addListener(() => syncAlarms());
chrome.runtime.onStartup.addListener(() => syncAlarms());
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.slots) syncAlarms();
  // 設定画面で失敗が確認済みになったとき、アイコンの「!」を消す
  else if (changes.status) refreshIndicator().catch(() => {});
});
chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());
