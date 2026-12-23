// SPDX-License-Identifier: Apache-2.0 OR MIT
// claude.ai のタブ内で実行される関数。
// scripting.executeScript の func として文字列化して渡されるため、
// この関数の外側にある変数や import は参照できない（すべて関数内で完結させること）。
// options: { text, runId, model, effort, waitSec }
//   model  … 「Opus 5.6」のような表示名（空なら変更しない）
//   effort … low / medium / high / xhigh / max（空なら変更しない）
//   waitSec … 入力欄が使えるようになってから、操作を始めるまで待つ秒数
export async function sendPromptInPage({ text, runId, model = '', effort = '', waitSec = 0 }) {
  const READY_TIMEOUT_MS = 60_000; // 本物の入力欄が使えるようになるまでの上限
  const STATIC_COMPOSER_GRACE_MS = 15_000; // 仮入力欄が消えない場合に待つ上限
  const STABLE_MS = 1_000; // 入力欄が差し替わらずに安定している時間
  const ENABLE_TIMEOUT_MS = 10_000; // 入力後、送信ボタンが有効になるまでの上限
  const CONFIRM_TIMEOUT_MS = 30_000; // クリック後、送信されたと確認できるまでの上限（押し直さないので長めに待つ）
  const FILL_ATTEMPTS = 3; // 入力をやり直す回数。送信ボタンを押すのは 1 回だけ
  const MENU_TIMEOUT_MS = 3_000; // メニューが開く／閉じるまでの上限
  const SETTING_ATTEMPTS = 2;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const waitFor = async (check, timeout, interval = 200) => {
    const deadline = Date.now() + timeout;
    for (;;) {
      const value = check();
      if (value) return value;
      if (Date.now() >= deadline) return null;
      await sleep(interval);
    }
  };
  const isShown = (el) => !!el && el.isConnected && el.getClientRects().length > 0;
  const squash = (s) => s.replace(/\s+/g, '');
  const wanted = squash(text);

  // 本物の入力欄（ProseMirror）。読み込み直後に表示される仮の入力欄（textarea）は使わない。
  // data-testid やクラス名は予告なく変わることがあるため、確実な目印から順に探し、最後は
  // 「メイン領域のフォームの中にある、編集できるテキストボックス」という画面の構造だけで見つける。
  // 入力欄を包む要素は、以前の画面では <fieldset>、現在の画面では <form>
  const EDITOR_SELECTORS = [
    '[contenteditable="true"][data-testid="chat-input"]',
    ':is(form, fieldset) .ProseMirror[contenteditable="true"]',
    'main :is(form, fieldset) [contenteditable="true"][role="textbox"]',
  ];
  const findEditor = () => {
    for (const selector of EDITOR_SELECTORS) {
      const found = [...document.querySelectorAll(selector)].find(isShown);
      if (found) return found;
    }
    return null;
  };
  const staticComposerShown = () =>
    [...document.querySelectorAll('#static-composer, [data-testid="static-composer-input"]')].some(isShown);
  // 送信ボタンも同じ考え方で、確実な目印から順に探し、最後はフォームの送信ボタン（type="submit"）で見つける。
  // 確実な目印で見つかれば、隠れていてもそれを使う（別の submit ボタンを押さないため）。
  // 回答の生成中に同じ場所へ出る「停止」ボタンは押さない
  const SEND_SELECTORS = [
    'button[data-testid="chat-input-send"]',
    'button[aria-label="メッセージを送信"], button[aria-label="Send message"]',
    'button[type="submit"]',
  ];
  const isStopButton = (button) => /停止|stop/i.test(button.getAttribute('aria-label') ?? '');
  const findSendButton = (editor) => {
    const scope = editor.closest('form') ?? editor.closest('fieldset') ?? document;
    for (const selector of SEND_SELECTORS) {
      const found = [...scope.querySelectorAll(selector)].filter((button) => !isStopButton(button));
      if (found.length) return found.find(isShown) ?? found[0];
    }
    return null;
  };
  const isEnabled = (button) => !!button && !button.disabled && button.getAttribute('aria-disabled') !== 'true';
  const isLoginPage = () => /^\/(login|logout|signup|magic-link)(\/|$)/.test(location.pathname);
  const hasWantedText = (editor) => squash(editor.textContent) === wanted;
  const isEmpty = (editor) => squash(editor.textContent) === '';

  // 入力欄の中身を指定の文章に置き換える（1 行 = 1 段落）。
  // execCommand('insertText') は Firefox で改行が消えるため、DOM を直接組み立てて
  // ProseMirror に変更として読み取らせる。
  const fill = (editor) => {
    const doc = editor.ownerDocument;
    editor.focus();
    const paragraphs = text.split(/\r\n|\r|\n/).map((line) => {
      const p = doc.createElement('p');
      if (line) p.textContent = line;
      else p.append(doc.createElement('br'));
      return p;
    });
    editor.replaceChildren(...paragraphs);
    const range = doc.createRange();
    range.selectNodeContents(editor.lastElementChild ?? editor);
    range.collapse(false);
    const selection = doc.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  };
  const pressEnter = (editor) => {
    editor.focus();
    editor.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true, cancelable: true }),
    );
  };


  /* ---------- モデル・エフォートの選択 ---------- */

  // 表記ゆれを吸収して比較する（全角半角・大文字小文字・空白・先頭の "Claude"）
  const norm = (s) =>
    String(s ?? '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/\s+/g, '')
      .replace(/^claude/, '');
  const EFFORT_NAMES = {
    low: ['低', 'low'],
    medium: ['中', 'medium'],
    high: ['高', 'high'],
    xhigh: ['超高', 'extrahigh', 'xhigh', 'veryhigh'],
    max: ['最大', 'max', 'maximum'],
  };
  const EFFORT_MENU_NAMES = ['エフォート', 'effort'];
  const effortWanted = EFFORT_NAMES[effort] ?? null;
  const effortDisplay = effortWanted?.[0] ?? '';

  // 要素内の（空でない）テキストを順に取り出す。項目名は先頭のテキスト
  const leafTexts = (el) => {
    const out = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const t = walker.currentNode.textContent.trim();
      if (t) out.push(t);
    }
    return out;
  };
  const itemName = (el) => norm(leafTexts(el)[0]);

  const findModelButton = () =>
    [...document.querySelectorAll('button')].find(
      (b) =>
        isShown(b) &&
        (b.dataset.testid === 'model-selector-dropdown' ||
          /^(モデル|model)\s*[:：]/i.test((b.getAttribute('aria-label') ?? '').trim())),
    ) ?? null;
  // 閉じる途中のメニューは除く。タブが非表示（画面オフ・ロック中など）だと描画が止まり、
  // 閉じるアニメーションが終わらないため、閉じたメニューが data-closed 等の印付きで DOM に残り続ける
  const isClosing = (el) => !!el.closest('[data-closed], [data-ending-style], [data-state="closed"]');
  const isOpenMenu = (el) => !!el && el.getAttribute('role') === 'menu' && isShown(el) && !isClosing(el);
  const openMenus = () => [...document.querySelectorAll('[role="menu"]')].filter(isOpenMenu);
  // ボタンが aria-controls で指しているメニュー（開いていなければ null）
  const menuOf = (trigger) => {
    const id = trigger?.isConnected ? trigger.getAttribute('aria-controls') : null;
    const el = id ? document.getElementById(id) : null;
    return isOpenMenu(el) ? el : null;
  };
  const menuItems = (menu) => [...menu.querySelectorAll('[role="menuitem"], [role="menuitemradio"]')];
  const isDisabledItem = (el) => el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('data-disabled');
  const isSubTrigger = (el) =>
    el.getAttribute('role') === 'menuitem' &&
    (el.getAttribute('aria-haspopup') === 'menu' || el.getAttribute('aria-haspopup') === 'true' || el.hasAttribute('aria-expanded'));
  const findEffortTrigger = (menu) => menuItems(menu).find((el) => EFFORT_MENU_NAMES.includes(itemName(el))) ?? null;

  // 画面（ビューポート）が狭いとき、claude.ai はサブメニューを使わない簡易レイアウトになり、
  // エフォートの選択肢（低・中・高…）や「他のモデル」の中身がメインメニューに直接並ぶ。
  // 最小化されたウィンドウで開いたタブは描画領域がほぼ 0 になるため、このレイアウトになる
  const ALL_EFFORT_NAMES = Object.values(EFFORT_NAMES).flat();
  const isChecked = (el) =>
    el.getAttribute('aria-checked') === 'true' || el.hasAttribute('data-checked') || el.getAttribute('data-state') === 'checked';
  const inlineEffortItems = (menu) =>
    menuItems(menu).filter((el) => !isSubTrigger(el) && ALL_EFFORT_NAMES.includes(itemName(el)));
  // { trigger } … サブメニュー方式、{ items } … メインメニューに直接並ぶ方式、null … どちらもない
  const findEffortControl = (menu) => {
    const trigger = findEffortTrigger(menu);
    if (trigger) return { trigger };
    const items = inlineEffortItems(menu);
    return items.length >= 2 ? { items } : null;
  };
  // モデルボタンの表示（例:「モデル：Opus 5.6 高」）の末尾がエフォート名なら、それを現在の設定とみなす
  const effortShownOnButton = () => {
    const button = findModelButton();
    if (!button) return false;
    const lastWord = (s) => norm(String(s ?? '').trim().split(/[\s:：]+/).pop());
    return [button.getAttribute('aria-label'), leafTexts(button).join(' ')].some((s) => effortWanted.includes(lastWord(s)));
  };

  const pressKey = (target, key) => {
    const code = { Enter: 'Enter', Escape: 'Escape', ArrowRight: 'ArrowRight' }[key] ?? key;
    const keyCode = { Enter: 13, Escape: 27, ArrowRight: 39 }[key] ?? 0;
    target.dispatchEvent(new KeyboardEvent('keydown', { key, code, keyCode, bubbles: true, cancelable: true }));
  };

  const closeMenus = async () => {
    for (let i = 0; i < 4 && openMenus().length; i++) {
      pressKey(document.activeElement ?? document.body, 'Escape');
      await waitFor(() => !openMenus().length, 500, 50);
    }
    await sleep(200);
  };

  // モデル選択メニューを開く。ボタンの実装に依存しないよう、クリック → 押下 → Enter の順に試す
  // （現在の claude.ai はクリックで開く。押下で開く実装にも備えて残している）
  // 開いたメニューは、ボタンの aria-controls が指すもの、なければ新しく現れたものを使う
  const openMainMenu = async () => {
    await closeMenus();
    const before = new Set(openMenus());
    const ways = [
      (button) => button.click(),
      (button) =>
        button.dispatchEvent(
          new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerType: 'mouse', isPrimary: true }),
        ),
      (button) => {
        button.focus();
        pressKey(button, 'Enter');
      },
    ];
    for (const open of ways) {
      const button = findModelButton();
      if (!button) throw new Error('モデル選択ボタンが見つかりませんでした（claude.ai の画面構成が変わった可能性があります）');
      open(button);
      const menu = await waitFor(
        () => menuOf(findModelButton()) ?? openMenus().find((m) => !before.has(m)),
        MENU_TIMEOUT_MS / ways.length,
        50,
      );
      if (menu) {
        await sleep(300);
        // 再描画で要素が差し替わっていれば新しい方を使う
        return menuOf(findModelButton()) ?? (menu.isConnected ? menu : openMenus()[0] ?? menu);
      }
    }
    throw new Error('モデル選択メニューを開けませんでした');
  };

  // サブメニュー（エフォート・他のモデル）を開く
  const openSubMenu = async (main, trigger) => {
    const before = new Set(openMenus());
    const ways = [
      () => trigger.click(),
      () => trigger.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' })),
      () => {
        trigger.focus();
        pressKey(trigger, 'ArrowRight');
      },
    ];
    for (const open of ways) {
      open();
      const sub = await waitFor(
        () => menuOf(trigger) ?? openMenus().find((m) => m !== main && !m.contains(main) && !before.has(m)),
        MENU_TIMEOUT_MS / ways.length,
        50,
      );
      if (sub) {
        await sleep(300);
        return sub;
      }
    }
    return null;
  };

  const chooseItem = async (item) => {
    item.click();
    await waitFor(() => !openMenus().length, MENU_TIMEOUT_MS, 50);
    await closeMenus();
    await sleep(500);
  };

  // モデルボタンの表示に指定のモデル名がそのまま含まれていれば選択済みとみなす
  const modelIsSelected = () => {
    const button = findModelButton();
    return !!button && leafTexts(button).some((t) => norm(t) === norm(model));
  };

  const selectModel = async () => {
    if (modelIsSelected()) return;
    let main = await openMainMenu();
    const triggers = menuItems(main)
      .filter((el) => isSubTrigger(el) && !EFFORT_MENU_NAMES.includes(itemName(el)))
      .map((el) => itemName(el));
    // まず最初のメニュー、なければ「他のモデル」などのサブメニューの中を探す
    const places = [null, ...triggers];
    for (const triggerName of places) {
      let menu = main;
      if (triggerName !== null) {
        main = await openMainMenu();
        const trigger = menuItems(main).find((el) => itemName(el) === triggerName);
        menu = trigger && (await openSubMenu(main, trigger));
        if (!menu) continue;
      }
      const item = menuItems(menu).find((el) => !isSubTrigger(el) && itemName(el) === norm(model));
      if (!item) continue;
      if (item.getAttribute('role') !== 'menuitemradio' || isDisabledItem(item)) {
        await closeMenus();
        throw new Error(`モデル「${model}」は現在のプランでは選択できません（使用クレジットが必要など）`);
      }
      await chooseItem(item);
      if (!modelIsSelected()) throw new Error(`モデル「${model}」を選択できませんでした`);
      return;
    }
    await closeMenus();
    throw new Error(`モデル「${model}」がメニューに見つかりませんでした（表示名を確認してください）`);
  };

  const effortIsSelected = (menu) => {
    const trigger = findEffortTrigger(menu);
    const texts = trigger ? leafTexts(trigger).slice(1).map(norm) : [];
    return texts.some((t) => effortWanted.includes(t));
  };

  // 失敗時の手がかり用: メニューに見えていた項目名と、タブの表示状態
  const describeMenu = (menu) => {
    const names = menu ? menuItems(menu).map((el) => leafTexts(el)[0] ?? '').filter(Boolean) : [];
    return `メニュー項目: ${names.join('、') || 'なし'}／タブ: ${document.visibilityState}／画面: ${window.innerWidth}×${window.innerHeight}`;
  };

  const selectEffort = async () => {
    let main = await openMainMenu();
    // 項目が遅れて描画される場合に備えて少し待つ
    let control = await waitFor(() => {
      if (!main.isConnected) main = menuOf(findModelButton()) ?? openMenus()[0] ?? main;
      return findEffortControl(main);
    }, 2_000, 100);
    if (!control) {
      const detail = describeMenu(main);
      await closeMenus();
      throw new Error(`エフォートの設定が見つかりませんでした（選択中のモデルではエフォートを指定できない可能性があります。${detail}）`);
    }

    let item;
    if (control.trigger) {
      // 通常のレイアウト: 「エフォート」のサブメニューから選ぶ
      if (effortIsSelected(main)) return closeMenus();
      const sub = await openSubMenu(main, control.trigger);
      if (!sub) {
        await closeMenus();
        throw new Error('エフォートのメニューを開けませんでした');
      }
      item = menuItems(sub).find((el) => effortWanted.includes(itemName(el)));
    } else {
      // 簡易レイアウト: メインメニューに並んでいる選択肢から直接選ぶ
      item = control.items.find((el) => effortWanted.includes(itemName(el)));
      if (item && isChecked(item)) return closeMenus();
    }
    if (!item || isDisabledItem(item)) {
      await closeMenus();
      throw new Error(`エフォート「${effortDisplay}」は選択中のモデルでは選べません`);
    }
    await chooseItem(item);

    // 選択できたかを確認する（どちらのレイアウトでも確かめられるよう、ボタンの表示も見る）
    main = await openMainMenu();
    const after = findEffortControl(main);
    const ok =
      (after?.trigger
        ? effortIsSelected(main)
        : !!after?.items.some((el) => effortWanted.includes(itemName(el)) && isChecked(el))) || effortShownOnButton();
    await closeMenus();
    if (!ok) throw new Error(`エフォート「${effortDisplay}」を選択できませんでした`);
  };

  const applySettings = async () => {
    const errors = [];
    for (let attempt = 1; attempt <= SETTING_ATTEMPTS; attempt++) {
      try {
        if (model) await selectModel();
        if (effortWanted) await selectEffort();
        return null;
      } catch (e) {
        errors.push(String(e?.message ?? e));
        await closeMenus().catch(() => {});
        await sleep(1000);
      }
    }
    // 試行ごとに理由が違う場合は、両方を残す（原因を追いやすくするため）
    const unique = [...new Set(errors)];
    return unique.length === 1 ? unique[0] : unique.map((msg, i) => `${i + 1}回目: ${msg}`).join('／');
  };

  // ページが途中で再読み込みされて再実行されたときに二重送信しないための印
  const marker = `claude-scheduler:${runId}`;
  const session = (() => {
    try {
      return window.sessionStorage;
    } catch {
      return null;
    }
  })();
  const markSending = () => {
    try {
      session?.setItem(marker, String(Date.now()));
    } catch {
      // 印を残せなくても送信は続ける
    }
  };
  if (session?.getItem(marker)) {
    return { ok: false, error: '送信操作の途中でページが再読み込みされたため、送信できたか確認できませんでした' };
  }

  // 1. 本物の入力欄が表示され、仮の入力欄が片付き、差し替えが落ち着くまで待つ
  const readyDeadline = Date.now() + READY_TIMEOUT_MS;
  let editor = null;
  let stableSince = 0;
  let firstSeenAt = 0;
  for (;;) {
    if (isLoginPage()) return { ok: false, error: 'claude.ai にログインしていないため送信できませんでした' };
    const found = findEditor();
    if (found && !firstSeenAt) firstSeenAt = Date.now();
    const usable = found && (!staticComposerShown() || Date.now() - firstSeenAt > STATIC_COMPOSER_GRACE_MS);
    if (!usable) {
      editor = null;
    } else if (found !== editor) {
      editor = found;
      stableSince = Date.now();
    } else if (Date.now() - stableSince >= STABLE_MS) {
      break;
    }
    if (Date.now() > readyDeadline) {
      return { ok: false, error: '入力欄が見つかりませんでした（claude.ai の画面構成が変わった可能性があります）' };
    }
    await sleep(200);
  }

  // 2. 指定の秒数だけ待ってから操作を始める（画面の読み込みが落ち着くのを待つ）
  if (waitSec > 0) {
    await sleep(waitSec * 1000);
    if (isLoginPage()) return { ok: false, error: 'claude.ai にログインしていないため送信できませんでした' };
  }

  // 3. モデル・エフォートを選ぶ。指定どおりにできなければ送信しない
  if (model || effortWanted) {
    const settingError = await applySettings();
    if (settingError) return { ok: false, error: `${settingError}。送信は行っていません` };
  }

  // 4. 入力 → 送信ボタンの有効化（＝アプリが入力を認識した）を確認 → クリック → 送信されたことを確認。
  // 入力はやり直すが、送信の操作は 1 回しかしない。受付が遅いだけのときに押し直すと、二重に送信してしまう
  const startPath = location.pathname;
  const waitUntilSent = async () => {
    const outcome = await waitFor(() => {
      // ログイン画面への移動でも URL は変わるため、先に調べる
      if (isLoginPage()) return 'login';
      if (location.pathname !== startPath) return 'sent';
      const ed = findEditor();
      return ed && isEmpty(ed) ? 'sent' : null;
    }, CONFIRM_TIMEOUT_MS);
    if (outcome === 'sent') return { ok: true };
    return {
      ok: false,
      error:
        outcome === 'login'
          ? '送信の途中でログイン画面に移動したため、送信できたか確認できませんでした（claude.ai にログインし直してください）'
          : '送信ボタンを押しましたが、送信できたか確認できませんでした（二重送信を避けるため、押し直していません）',
    };
  };

  let problem = '入力欄に文章を入力できませんでした';
  for (let attempt = 1; attempt <= FILL_ATTEMPTS; attempt++) {
    const current = findEditor();
    if (!current) {
      await sleep(1000);
      continue;
    }
    if (!hasWantedText(current)) fill(current);

    const button = await waitFor(() => {
      const ed = findEditor();
      if (!ed || !hasWantedText(ed)) return null;
      const b = findSendButton(ed);
      return isShown(b) && isEnabled(b) ? b : null;
    }, ENABLE_TIMEOUT_MS);

    if (button) {
      await sleep(300);
      markSending();
      button.click();
      return waitUntilSent();
    }

    const ed = findEditor();
    if (!ed || !hasWantedText(ed)) {
      problem = '入力欄に文章を入力できませんでした';
    } else if (findSendButton(ed)) {
      problem = '送信ボタンが有効になりませんでした（利用上限に達しているなど、送信できない状態の可能性があります）';
    } else {
      // 送信ボタン自体が見つからない場合だけ Enter キーで送信を試みる
      markSending();
      pressEnter(ed);
      return waitUntilSent();
    }
  }
  return { ok: false, error: problem };
}
