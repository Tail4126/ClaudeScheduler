// SPDX-License-Identifier: Apache-2.0 OR MIT
import {
  SLOT_COUNT,
  CLAUDE_ORIGINS,
  normalizeSlot,
  loadSlots,
  slotProblem,
  isActive,
  failedSlots,
  slotIndexOf,
  formatWhen,
  EFFORTS,
  MODEL_GROUPS,
  MODEL_NAMES,
  MAX_WAIT_SEC,
  RUNNING_STALE_MS,
} from './lib/schedule.js';

const form = document.getElementById('form');
const slotsRoot = document.getElementById('slots');
const template = document.getElementById('slot-template');
const saveBar = document.getElementById('savebar');
const saveMsg = document.getElementById('save-msg');
const summary = document.getElementById('summary');
const summaryTitle = document.getElementById('summary-title');
const summaryDetail = document.getElementById('summary-detail');
const summaryAlert = document.getElementById('summary-alert');
const permissionBox = document.getElementById('permission');

// モデルの選択肢。一覧にないモデルは「その他（手入力）」で名前を入力する
// （datalist による候補表示はブラウザの自動入力設定や拡張機能の影響を受けて出ないことがあるため使わない）
const CUSTOM_MODEL = '__custom__';
const modelGroup = ({ label, models }) => {
  const group = document.createElement('optgroup');
  group.label = label;
  group.append(...models.map((name) => new Option(name, name)));
  return group;
};
const modelOptions = () => [
  new Option('変更しない', ''),
  ...MODEL_GROUPS.map(modelGroup),
  new Option('その他（手入力）', CUSTOM_MODEL),
];

const state = {
  saved: [], // 保存済みの設定
  status: {}, // 前回の実行結果
  running: null, // 実行中のスロット
  alarms: new Map(), // スロット番号 → 次回実行時刻
  hasPermission: true,
};

/* ---------- スロットのカード ---------- */

const cards = Array.from({ length: SLOT_COUNT }, (_, index) => {
  const root = template.content.firstElementChild.cloneNode(true);
  const field = (name) => root.querySelector(`[data-field="${name}"]`);
  const ref = (name) => root.querySelector(`[data-ref="${name}"]`);
  ref('number').textContent = String(index + 1);
  field('enabled').setAttribute('aria-label', `スロット${index + 1}を有効にする`);
  const [daily, once] = root.querySelectorAll('[data-field="repeat"]');
  daily.name = once.name = `repeat-${index}`;
  field('effort').append(...EFFORTS.map((e) => new Option(e.label, e.value)));
  field('modelChoice').append(...modelOptions());
  field('modelChoice').addEventListener('change', (event) => {
    if (event.target.value !== CUSTOM_MODEL) return;
    ref('modelCustom').hidden = false;
    field('model').focus();
  });
  field('waitSec').max = String(MAX_WAIT_SEC);
  slotsRoot.append(root);
  return {
    root,
    enabled: field('enabled'),
    time: field('time'),
    daily,
    once,
    url: field('url'),
    text: field('text'),
    modelChoice: field('modelChoice'),
    model: field('model'),
    modelCustom: ref('modelCustom'),
    effort: field('effort'),
    waitSec: field('waitSec'),
    pill: ref('pill'),
    unsaved: ref('unsaved'),
    next: ref('next'),
    last: ref('last'),
  };
});

const readCard = (card) =>
  normalizeSlot({
    enabled: card.enabled.checked,
    time: card.time.value,
    repeat: !card.once.checked,
    url: card.url.value,
    text: card.text.value,
    model: card.modelChoice.value === CUSTOM_MODEL ? card.model.value : card.modelChoice.value,
    effort: card.effort.value,
    waitSec: card.waitSec.value,
  });

function writeModel(card, model) {
  const listed = model === '' || MODEL_NAMES.includes(model);
  card.modelChoice.value = listed ? model : CUSTOM_MODEL;
  card.model.value = listed ? '' : model;
}

function writeCard(card, slot) {
  card.enabled.checked = slot.enabled;
  card.time.value = slot.time;
  card.daily.checked = slot.repeat;
  card.once.checked = !slot.repeat;
  card.url.value = slot.url;
  card.text.value = slot.text;
  writeModel(card, slot.model);
  card.effort.value = slot.effort;
  card.waitSec.value = String(slot.waitSec);
}

const runningIndex = () =>
  state.running && Date.now() - state.running.startedAt < RUNNING_STALE_MS ? state.running.index : -1;
const sameSlot = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isDirty = (index) => !sameSlot(readCard(cards[index]), state.saved[index]);

function renderCard(index) {
  const card = cards[index];
  const slot = readCard(card);
  const dirty = isDirty(index);
  const nextAt = state.alarms.get(index);

  card.root.classList.toggle('is-on', slot.enabled);
  card.pill.textContent = slot.enabled ? '有効' : '無効';
  card.unsaved.hidden = !dirty;
  card.modelCustom.hidden = card.modelChoice.value !== CUSTOM_MODEL;

  let next;
  let warning = false;
  if (!slot.enabled) {
    next = '無効（送信しません）';
  } else if (dirty) {
    next = '「保存」を押すと、この内容で予約されます';
    warning = true;
  } else if (slotProblem(slot)) {
    next = slotProblem(slot).message;
    warning = true;
  } else if (nextAt) {
    next = `次回 ${formatWhen(nextAt)} に送信（${slot.repeat ? '毎日' : '1回だけ'}）`;
  } else {
    next = '予約を準備しています…';
  }
  card.next.textContent = next;
  card.next.classList.toggle('is-warning', warning);

  const status = state.status[index];
  let last = '';
  let kind = '';
  if (runningIndex() === index) {
    last = '⏳ 送信中…';
    kind = 'is-running';
  } else if (status) {
    const icon = status.ok ? '✅' : status.skipped ? '⏭' : '❌';
    last = `${icon} 前回 ${formatWhen(status.at)}: ${status.msg}`;
    kind = !status.ok && !status.skipped ? 'is-error' : '';
  }
  card.last.textContent = last;
  card.last.className = `last ${kind}`.trim();
}

/* ---------- 全体の状態 ---------- */

function renderSummary() {
  const active = [...state.saved.keys()].filter((i) => isActive(state.saved[i]));
  const failed = failedSlots(state.saved, state.status);
  const dismissible = failed.some((i) => !isActive(state.saved[i]));
  const next = [...state.alarms].sort((a, b) => a[1] - b[1])[0];

  let mode = active.length ? 'active' : 'idle';
  let title = active.length ? `稼働中 ― ${active.length} 件のスロットが有効です` : '停止中 ― 有効なスロットはありません';
  let detail = active.length && next ? `次回の送信: ${formatWhen(next[1])}（スロット${next[0] + 1}）` : '';
  if (active.length && !state.hasPermission) {
    mode = 'error';
    title = 'claude.ai へのアクセスが許可されていないため送信できません';
    detail = '下の「アクセスを許可する」を押してください';
  }
  if (runningIndex() >= 0) {
    mode = 'running';
    title = `送信中 ― スロット${runningIndex() + 1}`;
  }
  summary.dataset.state = mode;
  summaryTitle.textContent = title;
  summaryDetail.textContent = detail;
  summaryAlert.hidden = !failed.length;
  summaryAlert.textContent = failed.length
    ? `前回の送信に失敗したスロットがあります: ${failed.map((i) => `スロット${i + 1}`).join('、')}（理由は各スロットの下に表示）${
        dismissible ? '。無効なスロットの分は、「保存」を押すとこの表示が消えます' : ''
      }`
    : '';
}

function render() {
  cards.forEach((_, i) => renderCard(i));
  renderSummary();
  saveBar.classList.toggle('is-dirty', cards.some((_, i) => isDirty(i)));
}

async function refreshAlarms() {
  const alarms = await chrome.alarms.getAll();
  state.alarms = new Map(
    alarms.map((a) => [slotIndexOf(a.name), a.scheduledTime]).filter(([index]) => index >= 0),
  );
  render();
}

async function refreshPermission() {
  state.hasPermission = await chrome.permissions.contains({ origins: CLAUDE_ORIGINS });
  permissionBox.hidden = state.hasPermission;
  render();
}

function showMessage(text, kind = '') {
  saveMsg.textContent = text;
  saveMsg.className = `save-msg ${kind}`.trim();
}

/* ---------- 保存 ---------- */

// 「その他（手入力）」を選んだのに名前が空だと「変更しない」と区別できず、意図しないモデルで
// 送ってしまうため、保存させない
const customModelProblem = (card) =>
  card.modelChoice.value === CUSTOM_MODEL && !card.model.value.trim()
    ? { field: 'model', message: 'モデル名を入力するか、一覧から選んでください' }
    : null;

// 入力の不足を、該当する入力欄のエラーとして設定する（モデル名以外は、有効なスロットだけが対象）
function validateCard(card) {
  for (const input of [card.time, card.url, card.text, card.model]) input.setCustomValidity('');
  const slot = readCard(card);
  const problem = (slot.enabled ? slotProblem(slot) : null) ?? customModelProblem(card);
  if (problem) card[problem.field].setCustomValidity(problem.message);
  return problem;
}

// 無効なスロットの失敗を確認済みにする（結果の文章は残し、アイコンと画面上部の警告だけを消す）
async function acknowledgedStatus(slots) {
  const { status = {} } = await chrome.storage.local.get('status');
  for (const i of failedSlots(slots, status)) {
    if (!isActive(slots[i])) status[i] = { ...status[i], seen: true };
  }
  return status;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  let firstInvalid = null;
  let message = '';
  for (const [i, card] of cards.entries()) {
    const problem = validateCard(card);
    if (problem && !firstInvalid) {
      firstInvalid = card[problem.field];
      message = `スロット${i + 1}: ${problem.message}`;
    }
  }
  if (firstInvalid) {
    form.classList.add('show-errors');
    firstInvalid.reportValidity();
    showMessage(message, 'is-error');
    return;
  }

  const slots = cards.map(readCard);
  try {
    const status = await acknowledgedStatus(slots);
    await chrome.storage.local.set({ slots, status });
    state.status = status;
  } catch (e) {
    showMessage(`保存できませんでした: ${e?.message ?? e}`, 'is-error');
    return;
  }
  state.saved = slots;
  cards.forEach((card, i) => writeCard(card, slots[i]));
  form.classList.remove('show-errors');
  showMessage('保存しました', 'is-ok');
  render();
});

form.addEventListener('input', (event) => {
  const card = cards.find((c) => c.root.contains(event.target));
  if (card) {
    if (form.classList.contains('show-errors')) validateCard(card);
    else event.target.setCustomValidity?.('');
  }
  showMessage('');
  render();
});

document.getElementById('grant').addEventListener('click', () => {
  // ユーザー操作の中で（await を挟まずに）呼ぶ必要がある
  chrome.permissions.request({ origins: CLAUDE_ORIGINS }).then(refreshPermission, refreshPermission);
});

/* ---------- 他の画面・バックグラウンドからの変更を反映 ---------- */

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.slots) {
    const next = Array.from({ length: SLOT_COUNT }, (_, i) => normalizeSlot(changes.slots.newValue?.[i]));
    // 編集中でないスロットだけ画面に反映する（例: 「1回だけ」の送信後に自動で無効化された場合）
    cards.forEach((card, i) => {
      if (!isDirty(i)) writeCard(card, next[i]);
    });
    state.saved = next;
  }
  if (area === 'local' && changes.status) state.status = changes.status.newValue ?? {};
  if (area === 'session' && changes.running) state.running = changes.running.newValue ?? null;
  render();
});

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === 'schedule-changed') refreshAlarms();
});
chrome.permissions.onAdded.addListener(refreshPermission);
chrome.permissions.onRemoved.addListener(refreshPermission);
// 「今日 / 明日」の表示や次回時刻を定期的に更新する
setInterval(refreshAlarms, 30_000);

/* ---------- 初期表示 ---------- */

const [slots, { status = {} }, { running = null }] = await Promise.all([
  loadSlots(),
  chrome.storage.local.get('status'),
  chrome.storage.session.get('running'),
]);
state.saved = slots;
state.status = status;
state.running = running;
cards.forEach((card, i) => writeCard(card, slots[i]));
await Promise.all([refreshAlarms(), refreshPermission()]);
