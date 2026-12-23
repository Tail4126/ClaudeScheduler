# Claude Scheduler

🌐 English | [日本語](README.ja.md)

> **Opens claude.ai at the time you set and sends the message you saved.**

**Claude Scheduler** is a browser extension for [claude.ai](https://claude.ai/).
Save up to four messages, each with its own time, model and effort level. When the time comes, it opens a
claude.ai tab, picks the model and effort, types the message and sends it.

No API key, no third-party service, no background app — just the browser you're already signed in with.

> [!IMPORTANT]
> **Read this before you use it.** This is an unofficial, personal project with no connection to Anthropic.
> Section 3 of Anthropic's [Consumer Terms](https://www.anthropic.com/legal/consumer-terms) restricts accessing
> the services by automated means, except through an API key or where Anthropic explicitly permits it.
> This extension operates the page automatically, so it may fall under that clause. Read the terms and decide for yourself.

> [!NOTE]
> The settings screen is in Japanese only. The [settings table](#️-settings) below gives the English meaning of every label.

---

## 🤔 What problem does this solve?

| What you want | By hand | What this extension does |
| :--- | :--- | :--- |
| The same request sent at 9 every morning | Open, paste, send, every morning | Opens a tab and sends it on time |
| A different model for each request | Pick it from the menu each time | Picks the model and effort saved for that slot first |
| Never send with the wrong model | Check by eye | Doesn't send if it couldn't select what you asked for, and says why |
| To know whether it worked | Go and look at the history | Shows each slot's last result, and flags failures on the toolbar icon |

---

## ✨ Features

* ⏰ **Four slots** — each with its own time, URL, message, model and effort. Repeat daily or run once.
* 🧠 **Model and effort selection** — Opus 5.6 / Sonnet 5.6 / Haiku 5.5 / Fable 5.2, plus the older models under
  the menu's "other models" entry. Anything not listed can be typed in by name.
* 🛑 **Never sends on the wrong settings** — if the model or effort can't be selected, nothing is sent and the reason is shown.
* 🔁 **No double sends** — the send button is pressed only once. If the send can't be confirmed, it tells you instead of pressing again.
* 😴 **Skips runs that are too late** — more than 10 minutes behind schedule (a sleeping PC, for example) and that run is skipped.
* 📊 **Status at a glance** — the toolbar icon shows the number of active slots, a send in progress, and failures.
* 🌗 **Follows your system theme.**
* 🔒 **No analytics, no telemetry, no developer server** — see [PRIVACY.md](PRIVACY.md).

---

## 🛠️ Installation

There's no build step. The repository is the extension.

### 🌐 Chrome / Edge / other Chromium browsers

1. Download this repository as a ZIP and unpack it (or `git clone` it).
2. Open `chrome://extensions`.
3. Turn on **Developer mode** in the top-right corner.
4. Click **Load unpacked** and pick the unpacked folder (the one that contains `manifest.json`).

> **To update,** replace the contents of the same folder, then press the reload button on `chrome://extensions`.
> Loading it from a different folder makes it a separate extension, and your saved slots won't carry over.

### 🦊 Firefox

> `manifest.json` loads in Firefox as it is. You may see warnings about Chrome-only keys
> (`minimum_chrome_version`, `background.service_worker`); Firefox simply ignores them.

**A. Temporary (quick, but gone when Firefox closes)**

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…**.
3. Pick **`manifest.json`** in the unpacked folder.

**B. Permanent (Developer Edition / Nightly only)**

1. ZIP the **contents** of the folder, not the folder itself.
2. In `about:config`, set `xpinstall.signatures.required` to **`false`**.
3. In `about:addons`, open the ⚙️ menu, choose **Install Add-on From File…** and pick the ZIP.

If the settings screen says access to claude.ai isn't allowed, press **アクセスを許可する** (Allow access).

### ✅ Check that it works

1. Sign in to claude.ai.
2. Click the toolbar icon to open the settings screen.
3. In slot 1, enter a time two or three minutes ahead and a short message, choose **1回だけ** (Once), turn on
   **有効にする** (Enable), and press **保存** (Save).
4. When the time comes, a tab opens and the message is sent. The slot then shows "✅ 前回 …: 送信しました" (Sent).

---

## 🕹️ Using it

Click the toolbar icon to open the settings screen. Press **保存** (Save) after changing anything; until you do, the
schedule isn't updated and the slot is marked 未保存 (Unsaved).

At the scheduled time, the extension:

1. Opens the saved URL in a new foreground tab.
2. Waits for the message box to be ready (up to 60 seconds), then for the extra wait you set.
3. Selects the model and effort, unless they're set to "no change". If it can't, it stops here.
4. Types the message, presses send, and checks that it was sent.

The tab stays open afterwards, so you can read the answer there.

Five things worth knowing:

* **The browser has to be running.** Assume that a time that passes while it's closed is missed.
* **A sleeping PC delays things.** A run more than 10 minutes late is skipped, and shown with ⏭ and the reason.
* **A draft in the message box is replaced.** If the page opens with one, your saved message takes its place.
* **The model choice can stick.** It's changed through the page's own menu, so claude.ai may still be on that model the next time you open it.
* **The permission mode is left alone.** If claude.ai is set to ask before using tools, Claude may stop and wait for your
  approval. The extension never answers those prompts.

### Toolbar icon

| Shown | Meaning |
| :--- | :--- |
| Coloured icon with a number | How many slots are active |
| **送信** | Sending now |
| **!** (red) | A slot's last send failed, including slots set to run once |
| Grey icon | No active slots |

Hover over it to see the next scheduled time.

For an active slot, the **!** clears after the next successful send. For a slot that has turned itself off, such as one
set to run once, press **保存** (Save) on the settings screen to clear it. The reason stays under the slot.

---

## ⚙️ Settings

| Label | Meaning | Default | Notes |
| :--- | :--- | :--- | :--- |
| **有効にする** | Enable | Off | Whether this slot is scheduled. |
| **送信時刻** | Send at | — | 24-hour time, in your PC's time zone. |
| **繰り返し** | Repeat | 毎日 (Daily) | 1回だけ (Once) turns the slot off as soon as the run starts. |
| **開く URL** | URL to open | `https://claude.ai/new` | Must start with `https://claude.ai/`. |
| **モデル** | Model | 変更しない (No change) | Pick from the list, or choose その他（手入力） (Other) and type the name exactly as claude.ai's menu shows it. |
| **エフォート** | Effort | 変更しない (No change) | 低 Low / 中 Medium / 高 High / 超高 Extra high / 最大 Max. |
| **送信前の待ち時間** | Wait before sending | 3 s | Seconds between the message box being ready and the first action (0–300). |
| **送信する文章** | Message | — | Line breaks are kept. |

Slots that share the same time are sent one after another, and time spent waiting in line doesn't count towards the
10-minute limit. Settings live in `storage.local` and aren't synced to other devices.

### Available models

As seen on claude.ai on 2026-12-23 (Japanese UI, Pro plan):

| Where | Models |
| :--- | :--- |
| Main menu | Fable 5.2 · Opus 5.6 · Sonnet 5.6 · Haiku 5.5 |
| Other models | Fable 5.1 · Fable 5 · Opus 5.5 · Opus 5 · Opus 4.8 · Opus 4.7 · Opus 4.6 · Opus 3 · Sonnet 5.5 · Sonnet 5 |

What you can use depends on your plan. On the Pro plan checked, the Fable models were marked as needing usage credits.
Choosing a model in that state sends nothing and says so; the extension never buys credits.

[TIPS.md](TIPS.md) (Japanese) has examples of how to use the slots.

---

## 💡 How it works

* **Scheduling** — one `chrome.alarms` alarm per slot. A daily slot books the next day before it starts sending, so a
  failure never breaks the schedule.
* **Working in the page** — nothing runs permanently on claude.ai. At the scheduled time, one function
  (`lib/send-in-page.js`) is injected with `chrome.scripting.executeScript`, only into the tab the extension opened.
* **Finding the message box and send button** — it tries dedicated markers (`data-testid`) first, then class names and
  button labels, then the page's structure (the text box and submit button of the form in the main area), so small
  changes to claude.ai don't break it.
* **Selecting the model** — it opens the menu from the model button and looks for an exact name match, then looks inside submenus
  such as "other models". Afterwards it checks that the button shows the new model.
* **Confirming the send** — the message counts as sent once the URL changes or the message box empties. If that doesn't happen
  within 30 seconds, or the page moves to the sign-in screen, the run is recorded as failed.
* **Preventing double sends** — it never presses send twice. It also leaves a mark in that tab's `sessionStorage` just
  before sending, so a page reload doesn't send the same run again.

---

## ❓ Troubleshooting

**Nothing happens at the scheduled time**
Check that the browser was running, the slot is enabled, and you pressed Save. "次回 … に送信" on the slot means it's scheduled.

**"claude.ai にログインしていないため送信できませんでした" (Not signed in)**
Sign in to claude.ai in the same browser profile. The extension never signs in for you.

**"入力欄が見つかりませんでした" / "モデル選択ボタンが見つかりませんでした" (Message box / model button not found)**
claude.ai's layout may have changed. If the latest version doesn't fix it, please open an issue. A slow connection can
cause this too, so try a longer wait.

**"モデル「…」は現在のプランでは選択できません" (Model not available on your plan)**
That model needs usage credits or another plan. Pick a different one.

**"モデル「…」がメニューに見つかりませんでした" (Model not in the menu)**
The name you typed doesn't match claude.ai's menu. A leading "Claude", letter case and spaces are ignored, but the version
number has to match. Retired models also end up here.

**"エフォートの設定が見つかりませんでした" (Effort setting not found)**
The selected model may not offer effort levels, or claude.ai may be set to a language other than English or Japanese.
Effort names are recognised in those two languages only.

**"送信ボタンが有効になりませんでした" (Send button never became active)**
claude.ai may not be accepting messages, for example because you've hit a usage limit.

**"…送信できたか確認できませんでした" (Couldn't confirm the send)**
It stopped to avoid sending twice. Check your claude.ai history to see whether the message went through.

---

## 🌐 Requirements

* **Manifest version:** V3
* **Google Chrome:** latest (the manifest's floor is v144)
* **Mozilla Firefox:** latest (the manifest's floor is v142.0)
* **claude.ai display language:** English or Japanese

**Only the latest Chrome and Firefox are targeted.** There is no compatibility code for older versions.

The Chrome floor comes from `Temporal` (Chrome 144), used to work out the next run. The Firefox floor
follows `data_collection_permissions`, which declares that the extension collects nothing.

`manifest.json` loads in both browsers as it is. `manifest-chrome.json` and `manifest-firefox.json` are single-browser
versions that keep only their own side of the three keys that differ: `minimum_chrome_version`,
`browser_specific_settings` and `background`.

---

## 🔒 Privacy

No analytics, telemetry, identifiers, ads or developer server.

It asks for three permissions — `alarms` (scheduling), `storage` (your slots and their last results) and `scripting`
(typing and sending in the tab it opened) — plus access to `https://claude.ai/*`. The extension makes no network requests of
its own. Your message goes to Anthropic from the claude.ai page, just as if you had sent it by hand.
Full details in [PRIVACY.md](PRIVACY.md).

---

## 🧑💻 For developers

### Project layout

```
manifest.json             Manifest (MV3) — loads in both Chrome and Firefox as it is
manifest-chrome.json      Chrome only: minimum_chrome_version, service worker
manifest-firefox.json     Firefox only: browser_specific_settings, event page
background.js             Keeps alarms in sync / runs a slot when it's due / toolbar icon
lib/schedule.js           Slot settings, model list, time calculations (shared by background.js and options.js)
lib/send-in-page.js       The function that runs in the claude.ai tab (model selection, typing, sending)
options.html/.css/.js     Settings screen
icons/                    Toolbar and extension icons
docs/                     Landing page published with GitHub Pages
```

### Debugging

No build step, so **Reload** on `chrome://extensions` is enough to pick up an edit.

* **`background.js`** — the service worker's console, from the extensions page. `chrome.alarms.getAll()` shows the
  schedule; `chrome.storage.local.get()` shows the settings and last results.
* **`lib/send-in-page.js`** — the console of the claude.ai tab it opened.
* **Settings screen** — that tab's own console.

---

## License

Licensed under either of

* Apache License, Version 2.0 ([LICENSE-APACHE](LICENSE-APACHE) or http://www.apache.org/licenses/LICENSE-2.0)
* MIT License ([LICENSE-MIT](LICENSE-MIT) or http://opensource.org/licenses/MIT)

at your option.

### Contribution

Unless you explicitly state otherwise, any contribution intentionally submitted for inclusion in
the work by you, as defined in the Apache-2.0 license, shall be dual licensed as above, without any
additional terms or conditions.
