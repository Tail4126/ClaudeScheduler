# Contributing to Claude Scheduler

🌐 English | [日本語](#日本語)

Thanks for the interest. This is a one-person project, so reading this first will save us both
some time.

Looking for how to *use* the extension rather than change it? That's the [README](README.md),
and there's a guide to getting the most out of the slots in [TIPS.md](TIPS.md).

## Licensing of contributions

**Unless you say otherwise, anything you submit for inclusion here — as defined under Apache-2.0 —
gets dual licensed as Apache-2.0 OR MIT, no extra terms attached.**

Opening a PR means you're confirming you have the right to submit that code under those terms.
No CLA to sign.

Every new source file needs an SPDX header on line one:

| File type | Header |
| :--- | :--- |
| `.js` | `// SPDX-License-Identifier: Apache-2.0 OR MIT` |
| `.css` | `/* SPDX-License-Identifier: Apache-2.0 OR MIT */` |
| `.html` | `<!-- SPDX-License-Identifier: Apache-2.0 OR MIT -->` |

JSON files don't need one — a comment would break them.

## Ground rules

These aren't preferences, they're hard constraints. A PR that breaks one of these can't be merged
as-is.

* **No dependencies, no build step.** The repo *is* the extension — clone it and load it unpacked,
  that's it. No npm, no bundler, no transpiler.
* **No developer-owned server, ever.** No analytics, no telemetry, no error reporting.
  [PRIVACY.md](PRIVACY.md) promises this and the promise is the point.
* **No network requests from the extension itself.** It drives the claude.ai page; it never calls
  claude.ai's internal API.
* **No new permissions** beyond `alarms`, `storage` and `scripting` without discussing it in an issue first.
  Widening `host_permissions` counts.
* **When in doubt, don't send.** If the model or effort can't be selected as asked, or it's unclear
  whether the message already went out, stop and report why. Never press send a second time. A missed message is better than a wrong or duplicate one.
* **Only touch the message box, the send button and the model menu.** Never answer permission prompts, change the
  permission mode, buy credits, sign in, or get past a verification check.
* **Manifest V3, latest Chrome and latest Firefox only.** No compatibility code for older versions —
  use current APIs directly (`chrome.*` works in Firefox too). `minimum_chrome_version`, now 144
  because of `Temporal`, tracks the newest API the code uses.
* **Assume the background script can be stopped at any moment.** Keep anything that must survive in
  `chrome.storage`, and book the next run before starting the current one.

## Code style

Comments are in Japanese and explain *why* — which claude.ai behaviour or browser difference made
the code necessary. Match that. Otherwise: plain modern JavaScript, no framework, no clever
abstractions for their own sake.

## Before writing code

Open an issue first for anything beyond a typo or an obvious bug fix — especially new settings or
anything touching permissions.

Two exceptions, just send them: selector fixes when claude.ai's layout changed, and updates to the model list.

## Development setup

Nothing to install.

* **Chromium:** `chrome://extensions` → Developer mode → **Load unpacked** → pick the repo folder.
  Hit **Reload** after every edit.
* **Firefox:** `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…** → pick
  `manifest.json`.

| What you're debugging | Where to look |
| :--- | :--- |
| `background.js`, the schedule | The service worker's console, from the extensions page — `chrome.alarms.getAll()` |
| `lib/send-in-page.js` | The console of the claude.ai tab it opened |
| `options.js` | The settings screen's own console |

Testing really sends messages and uses your plan's limits. Use a short message, a small model and **1回だけ** (Once).

### Which manifest is which

`manifest.json` is the one you load, in Chrome and Firefox alike, as it is. It holds both
browsers' keys — `minimum_chrome_version` for Chrome, `browser_specific_settings` for Firefox, and a
`background` with both `service_worker` (Chrome) and `scripts` (Firefox) — and each browser
ignores what isn't meant for it. `manifest-chrome.json` and `manifest-firefox.json` are
single-browser versions that keep only their own side of those three keys. Everything else must be
identical across all three, so a manifest change is made in all three files.

## Following changes to claude.ai

`sendPromptInPage()` in `lib/send-in-page.js` is turned into a string and injected, so it can't use
imports or anything defined outside it. Keep it self-contained.

* **Look for things in order of certainty:** `data-testid`, then class names and labels, then page
  structure. Add the new marker to the list and leave the old one — claude.ai rolls changes out gradually.
* **Labels exist per language.** Support both Japanese and English.
* **Check a hidden tab too.** With the screen off or the window minimised, animations don't finish and
  closed menus stay in the DOM.
* **Check that the action worked.** After selecting or sending, confirm it on the page.

## Things that have to change together

| If you change… | Also update… |
| :--- | :--- |
| The model list | `lib/schedule.js` (`MODEL_GROUPS`) · the model tables and feature lists in both READMEs, with the date checked · `TIPS.md` · the example names in `options.html` |
| Effort levels | `lib/schedule.js` (`EFFORTS`) · `lib/send-in-page.js` (`EFFORT_NAMES`) · the settings tables in both READMEs |
| A setting, or its default | `lib/schedule.js` (`normalizeSlot()`) · `options.html` · `options.js` · the settings tables in both READMEs · `PRIVACY.md` §1.1 (en/ja) |
| An error message | "Troubleshooting" in both READMEs, if it's listed there |
| Anything in the manifest | All three manifests — only `minimum_chrome_version`, `browser_specific_settings` and `background` may differ |
| What gets stored, which permissions are used, or what the page function looks at | `PRIVACY.md` — the body **and** the "Last updated" date, in the same commit · the privacy sections of both READMEs |

## Pull requests

* One logical change per PR.
* Add an entry under `## [未リリース]` in `CHANGELOG.md`, using the existing headings
  (`追加` / `変更` / `非推奨` / `削除` / `修正` / `セキュリティ`). English is fine for the entries.
* Say what you actually tested: browser, claude.ai display language, plan, and whether you sent a real message.
* Remove chat content and account names from screenshots.

## Security

Don't open a public issue for a vulnerability — see [SECURITY.md](SECURITY.md) for the private
reporting process.

---

<a name="日本語"></a>

# 日本語

興味を持ってもらえて嬉しいです。個人でひとりで回している小さなプロジェクトなので、
お互い時間を無駄にしないためにも、まずこれを読んでおいてください。

拡張機能を「改造する」ではなく「使う」ための情報をお探しなら、[README](README.ja.md) と、
スロットの活用ガイドである [TIPS.md](TIPS.md) のほうです。

## 貢献のライセンス

**あなたが明示的に別段の指定をしない限り、本作品への取り込みを目的として意図的に提出された
いかなる貢献（Contribution）も、Apache-2.0 ライセンスでの定義に従い、追加の条項や条件なしに
Apache-2.0 OR MIT のデュアルライセンスが適用されるものとします。**

プルリクエストを送った時点で、そのコードを上記の条件で提出する権利を持っていることを
表明したとみなします。CLA への署名は不要です。

新しいソースファイルには、1 行目に SPDX 識別子を入れてください。

| 種類 | 記載する行 |
| :--- | :--- |
| `.js` | `// SPDX-License-Identifier: Apache-2.0 OR MIT` |
| `.css` | `/* SPDX-License-Identifier: Apache-2.0 OR MIT */` |
| `.html` | `<!-- SPDX-License-Identifier: Apache-2.0 OR MIT -->` |

JSON ファイルは対象外です。コメントを入れると JSON として壊れるので。

## 守ってほしい前提

これは好みの話じゃなく制約です。ここに引っかかるプルリクエストは、そのままではマージできません。

* **依存もビルド工程もなし。** リポジトリがそのまま拡張機能です。clone したものをそのまま
  「パッケージ化されていない拡張機能を読み込む」で使えます。npm・バンドラ・トランスパイラは入れません。
* **開発者のサーバーは作りません。** 解析、テレメトリ、エラー収集、どれも入れません。
  [PRIVACY.md](PRIVACY.md) でそう約束しており、その約束自体がこの拡張機能の価値です。
* **拡張機能自身は通信しません。** claude.ai の画面を操作するだけで、内部の API は呼びません。
* **`alarms`・`storage`・`scripting` 以外の権限は追加しません。** `host_permissions` を広げるのも同じ扱いです。
  必要になったら、まず Issue で相談してください。
* **迷ったら送らない。** 指定どおりにモデルやエフォートを選べないとき、すでに送ったかどうか分からないときは、
  止めて理由を残します。送信ボタンを押し直してはいけません。間違った文章や二重の送信よりも、送られないほうがましです。
* **触るのは入力欄・送信ボタン・モデルのメニューだけ。** 権限の確認への回答、権限モードの変更、クレジットの購入、
  ログイン、人間かどうかの確認の突破はしません。
* **Manifest V3、最新の Chrome と最新の Firefox のみ。** 古いバージョン向けの互換処理は書きません。
  API はそのまま使います（`chrome.*` は Firefox でも使えます）。`minimum_chrome_version`（今は `Temporal` のため 144）は、
  コードが使う最も新しい API に合わせます。
* **バックグラウンドはいつ止められてもおかしくない前提で書きます。** 残す必要のある状態は
  `chrome.storage` に置き、次回の予約は今回の処理を始める前に済ませます。

## コードの書き方

コメントは日本語で、「なぜそうしているか」を書いています。claude.ai のどんな動きや、ブラウザのどんな違いのために
必要なのか、という点です。合わせてください。それ以外は、素の現代的な JavaScript、フレームワークなし、
抽象化のための抽象化もなし、という方針です。

## コードを書く前に

誤字修正や明らかなバグ修正以外は、先に Issue を立ててください。特に設定項目の追加と、権限に関わる変更は要相談です。

例外が 2 つあります。claude.ai の画面が変わったことへのセレクタの修正と、モデルの一覧の更新は、
そのまま送ってもらって構いません。

## 開発環境

インストールするものはありません。

* **Chromium 系:** `chrome://extensions` → デベロッパーモード →
  **パッケージ化されていない拡張機能を読み込む** → リポジトリのフォルダを選択。
  編集のたびに **更新（リロード）** を押してください。
* **Firefox:** `about:debugging#/runtime/this-firefox` → **一時的なアドオンを読み込む…** →
  `manifest.json` を選択

| デバッグ対象 | 見る場所 |
| :--- | :--- |
| `background.js`、予約 | 拡張機能ページから開くサービスワーカーのコンソール。予約は `chrome.alarms.getAll()` で見られます |
| `lib/send-in-page.js` | 開いた claude.ai のタブのコンソール |
| `options.js` | 設定画面のコンソール |

動作確認では本当に送信され、プランの利用上限も消費します。短い文章、軽いモデル、「1回だけ」で試してください。

### 3 つのマニフェスト

読み込むのは `manifest.json` です。Chrome でも Firefox でも、そのまま使えます。
両方のブラウザのキーを持っていて、Chrome 用の `minimum_chrome_version`、Firefox 用の
`browser_specific_settings`、`background` には `service_worker`（Chrome が使う）と `scripts`
（Firefox が使う）の両方を書いてあります。各ブラウザは、自分に関係のないものを無視します。
`manifest-chrome.json` と `manifest-firefox.json` は、この 3 つのキーのうち自分の側だけを残した
ブラウザ専用版です。それ以外の部分は 3 つで同じでなければならないので、マニフェストを変えるときは
3 ファイルとも同じように直してください。

## claude.ai の変更に追随する

`lib/send-in-page.js` の `sendPromptInPage()` は、文字列にしてページへ送り込まれます。import や、
関数の外にある変数は使えません。必要なものはすべて関数の中に書いてください。

* **確実なものから順に探す。** `data-testid`、クラス名や表示名、画面の構造の順です。新しい目印は一覧に足し、
  古いものは残してください。claude.ai の変更は段階的に届くためです。
* **表示名は言語ごとに違います。** 日本語と英語の両方に対応してください。
* **見えていないタブでも確かめる。** 画面オフや最小化の間はアニメーションが終わらず、閉じたメニューが DOM に残ります。
* **操作の結果を確かめる。** 選んだあと、送ったあとに、画面の表示で確認します。

## まとめて直すべき箇所

| 変更する対象 | 一緒に更新するもの |
| :--- | :--- |
| モデルの一覧 | `lib/schedule.js` の `MODEL_GROUPS` ・ README 英日のモデルの表（確認した日付も）と主な機能 ・ `TIPS.md` ・ `options.html` の例 |
| エフォートの段階 | `lib/schedule.js` の `EFFORTS` ・ `lib/send-in-page.js` の `EFFORT_NAMES` ・ README 英日の設定表 |
| 設定項目、その既定値 | `lib/schedule.js` の `normalizeSlot()` ・ `options.html` ・ `options.js` ・ README 英日の設定表 ・ `PRIVACY.md` §1.1（英日） |
| エラーの文言 | README 英日の「困ったときは」に載っていれば、そちらも |
| マニフェストの内容 | 3 つすべて — 違ってよいのは `minimum_chrome_version`・`browser_specific_settings`・`background` だけです |
| 保存内容、使用する権限、ページ内で見るもの | `PRIVACY.md` の本文**および**「最終更新」日を、同じコミットで ・ README 英日のプライバシー節 |

## プルリクエスト

* 1 つのプルリクエストにつき、意味のある変更は 1 つに。
* `CHANGELOG.md` の `## [未リリース]` 配下に、既存の見出し
  （`追加` / `変更` / `非推奨` / `削除` / `修正` / `セキュリティ`）を使って追記してください。
  本文は英語でも構いません。
* 実際に確認した内容（ブラウザ、claude.ai の表示言語、プラン、本当に送信したかどうか）を書いてください。
* スクリーンショットからは、チャットの内容とアカウント名を消してください。

## セキュリティ

脆弱性は公開 Issue で報告しないでください。非公開の報告手順は [SECURITY.md](SECURITY.md) にあります。
