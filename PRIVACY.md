# Privacy Policy / プライバシーポリシー

**Last updated / 最終更新:** 2026-12-23

> **Note on Language / 言語に関する注記**
> このポリシーは英語で書いたものが正式版で、日本語訳は参考用です。両者の内容にズレがあった場合は英語版を優先します。
> This policy is written in English; the Japanese version is provided for convenience. If the two disagree, the English version wins.

---

## At a glance / 概要

| Question / 質問 | Answer / 回答 |
| :--- | :--- |
| Does it collect personal data? / 個人情報を収集しますか？ | **No / いいえ** |
| Is there a developer-owned server? / 開発者のサーバーはありますか？ | **No — none exists / ありません** |
| Does it make network requests? / 外部と通信しますか？ | Not itself. It opens claude.ai in a tab, and that page sends your message to Anthropic (§3) / 拡張機能自身はしません。claude.ai をタブで開き、そのページがあなたの文章を Anthropic へ送ります（§3） |
| Does it use analytics or telemetry? / 解析・テレメトリはありますか？ | **No / ありません** |
| Does it read your chats? / チャットの内容を読みますか？ | **No** — only the message box, the send button and the model menu, in the tab it opened (§2) / **読みません**。自分で開いたタブの入力欄・送信ボタン・モデルのメニューだけを見ます（§2） |
| Where are settings stored? / 設定の保存先は？ | `storage.local` — on this device / この端末の中 |
| Are settings synced across devices? / 端末間で同期されますか？ | **No / されません** |
| Does it load remote code? / 外部コードを読み込みますか？ | **No / いいえ** |
| Can I delete everything? / 完全に削除できますか？ | Yes — uninstalling removes everything it stored. Messages already sent stay in your Claude account / はい。アンインストールで保存内容は全て消えます。送信済みの文章は Claude のアカウント側に残ります |

---

## English Version (Official / 正本)

### Overview

This policy explains what data the **Claude Scheduler** browser extension (the "Extension") touches
and how.

The Extension has no back end. There is no developer-owned server, no account, no API key, and no
component that receives anything from you. Everything it does happens on your device, and the only
code it runs is what's bundled inside the extension itself.

Its whole purpose, though, is to send a message you wrote to Claude. That message does leave your
device: the claude.ai page sends it to Anthropic, exactly as if you had typed it. §3 covers this.

---

### 1. What gets stored, and what doesn't

#### 1.1 Saved to storage

Kept in `chrome.storage.local`, on this device only:

| Item | Example | Why |
| :--- | :--- | :--- |
| Each slot's schedule | enabled, `09:00`, daily or once | To know when to run |
| Each slot's URL | `https://claude.ai/new` | The page to open |
| Each slot's message | the text you entered | The text to send |
| Each slot's model, effort and wait | `Opus 5.6`, `high`, `3` | To select them before sending |
| Each slot's last result | time, success or failure, the reason, and whether you've dismissed the failure | To show it on the settings screen and the toolbar icon |

Only the most recent result per slot is kept; there is no history. A failure reason can include the
model name you entered, the names of the items in claude.ai's model menu, and the size of the page.
It never includes your message or any reply.

The browser's extension storage isn't encrypted by the Extension. Anyone who can use your browser
profile can read what's in it, so don't put passwords or other secrets in a message.

#### 1.2 Kept until you close the browser

While a send is in progress, the slot number and start time are kept in `chrome.storage.session`, so the
toolbar icon can show it. They're removed when the send ends.

#### 1.3 Left in the claude.ai tab

Just before sending, the Extension writes one entry to that tab's `sessionStorage`: a key made of
`claude-scheduler:`, the slot number and the scheduled time, with the current time as its value. It prevents
the same message being sent twice if the page reloads. It disappears when you close the tab. The claude.ai page is
technically able to read it.

---

### 2. Permissions and site access

Three permissions:

| Permission | Why |
| :--- | :--- |
| **`alarms`** | To start each slot at its time. |
| **`storage`** | To keep the items in §1.1 and §1.2. |
| **`scripting`** | To select the model, type the message and press send in the tab the Extension opened. |

And access to one site, `https://claude.ai/*`, where that happens.

There is no content script: nothing runs on claude.ai while you browse it yourself. At a scheduled
time the Extension opens a new tab and runs one function there, and only there. That function looks at:

* the page address, to notice a sign-in page and to confirm the message was sent,
* the message box, to type your message and check it's there,
* the send button, and
* the model button and its menu.

It doesn't read your conversations, chat list, files, account details, cookies or credentials. It
doesn't sign in, buy credits, answer permission prompts or change any setting other than the model
and effort you asked for.

---

### 3. Network requests

**The Extension makes no network requests of its own.**

It opens the URL you saved, and the claude.ai page then loads and sends the message over your own
signed-in session, just as when you use the site yourself. From there your message is handled under
[Anthropic's privacy policy](https://www.anthropic.com/legal/privacy) and your account settings, not this one.

Beyond that:

* **No developer server** — there isn't one to contact.
* **No analytics, telemetry, crash reporting, or usage statistics** — of any kind, anonymous or not.
* **No remote code** — everything that runs ships inside the package.
* **No identifiers, no fingerprinting, no tracking cookies, no ads.**

---

### 4. Third parties

There's nothing to share, sell, or hand over, because nothing is collected in the first place.

The Extension is an independent project. It isn't made, endorsed or operated by Anthropic.

---

### 5. Keeping and deleting data

Slots and their last results stay on this device until you change them or remove the Extension.
You can:

* clear a slot's fields and press **保存** (Save) — its last result stays until the next run — or
* uninstall the Extension, which removes everything in §1.1 and §1.2.

Messages already sent are in your Claude account. Delete those on claude.ai.

Since the developer has no copy of anything, there's no separate deletion request to make.

---

### 6. Children's privacy

Not directed at children, and no personal data is collected from anyone regardless of age.

---

### 7. Changes to this policy

This may get updated as the Extension changes. The "Last updated" date above will move accordingly,
and anything significant also gets a note in [CHANGELOG.md](CHANGELOG.md). The current version
always lives in `PRIVACY.md` in the source repo.

---

### 8. Contact

Questions, privacy concerns, bug reports — open a GitHub issue.

---
---

## 日本語版 (Japanese / 参考訳)

### 概要

このポリシーでは、ブラウザ拡張機能「**Claude Scheduler**」（以下「本拡張機能」）が
どんなデータを扱うのか、扱わないのかを説明します。

本拡張機能にはバックエンドがありません。開発者のサーバーも、アカウントも、API キーも、
あなたから何かを受け取る仕組みも存在しません。動作はすべて端末内で完結し、
実行されるのは拡張機能に同梱されたコードだけです。

ただし、あなたが書いた文章を Claude に送ることが、この拡張機能の目的です。その文章は端末の外へ出ます。
手で入力したときとまったく同じように、claude.ai のページが Anthropic へ送信します。詳しくは §3 に書きます。

---

### 1. 保存するデータ・しないデータ

#### 1.1 ストレージに保存するもの

`chrome.storage.local` に、この端末の中だけで保存します。

| 内容 | 例 | 理由 |
| :--- | :--- | :--- |
| 各スロットの予約 | 有効かどうか、`09:00`、毎日か 1 回だけか | いつ動くかを知るため |
| 各スロットの URL | `https://claude.ai/new` | 開くページ |
| 各スロットの文章 | 入力した文章 | 送信する文章 |
| 各スロットのモデル・エフォート・待ち時間 | `Opus 5.6`・`high`・`3` | 送信前に選ぶため |
| 各スロットの前回の結果 | 時刻、成功か失敗か、その理由、失敗の表示を消したかどうか | 設定画面とツールバーのアイコンに表示するため |

結果はスロットごとに最新の 1 件だけで、履歴は残しません。失敗の理由には、入力したモデル名、
claude.ai のモデルのメニューにあった項目名、画面の大きさが含まれることがあります。
送信した文章や Claude の回答は含まれません。

保存した内容を本拡張機能が暗号化することはありません。あなたのブラウザのプロファイルを使える人は読めるので、
パスワードなどの秘密を文章に書かないでください。

#### 1.2 ブラウザを閉じるまで保持するもの

送信中だけ、スロットの番号と開始時刻を `chrome.storage.session` に置きます。ツールバーのアイコンに
「送信中」と表示するためで、送信が終わると消します。

#### 1.3 claude.ai のタブに残すもの

送信の直前に、そのタブの `sessionStorage` へ 1 件だけ書き込みます。名前は `claude-scheduler:` とスロットの番号と
予定時刻をつないだもので、値はそのときの時刻です。ページが読み込み直されたときに、同じ文章を 2 度送らないための印です。
タブを閉じると消えます。仕組みのうえでは、claude.ai のページからも読めます。

---

### 2. 権限とサイトアクセス

要求する権限は 3 つです。

| 権限 | 理由 |
| :--- | :--- |
| **`alarms`** | 各スロットを時刻どおりに始めるため |
| **`storage`** | §1.1 と §1.2 の内容を保存するため |
| **`scripting`** | 本拡張機能が開いたタブで、モデルを選び、文章を入力し、送信ボタンを押すため |

アクセスするサイトは、その操作をする `https://claude.ai/*` だけです。

コンテンツスクリプトはありません。あなたが自分で claude.ai を見ている間は、何も動きません。
時刻になると新しいタブを開き、そのタブの中だけで関数を 1 つ動かします。その関数が見るのは次のものです。

* ページのアドレス（ログイン画面かどうかと、送信できたかどうかを知るため）
* 入力欄（文章を入力し、入ったことを確かめるため）
* 送信ボタン
* モデルのボタンとそのメニュー

会話の内容、チャットの一覧、ファイル、アカウント情報、Cookie、認証情報は読みません。
ログイン、クレジットの購入、権限の確認への回答はせず、指定されたモデルとエフォート以外の設定も変えません。

---

### 3. 外部通信

**本拡張機能自身は、通信を一切行いません。**

保存された URL を開くと、あとは claude.ai のページが、あなたのログイン中のセッションで読み込みと送信を行います。
自分でサイトを使うときと同じです。送信後の文章の扱いには、このポリシーではなく、
[Anthropic のプライバシーポリシー](https://www.anthropic.com/legal/privacy)とあなたのアカウントの設定が適用されます。

そのほかについては次のとおりです。

* **開発者のサーバーなし** — 接続先がそもそも存在しません。
* **解析・テレメトリ・クラッシュレポート・利用統計なし** — 匿名かどうかを問わず、いっさいありません。
* **外部コードなし** — 実行されるものはすべてパッケージに入っています。
* **識別子・フィンガープリント・追跡 Cookie・広告なし**

---

### 4. 第三者への提供

そもそも何も収集していないので、渡せるものがありません。

本拡張機能は独立したプロジェクトです。Anthropic が作成・推奨・運営しているものではありません。

---

### 5. データの保持と削除

スロットと前回の結果は、変更するか本拡張機能を削除するまで、この端末に残ります。消し方は 2 通りです。

* スロットの入力欄を空にして **「保存」** を押す（前回の結果は、次に送信するまで残ります）
* 拡張機能をアンインストールする（§1.1 と §1.2 の内容がすべて消えます）

送信済みの文章は、あなたの Claude のアカウントにあります。claude.ai で削除してください。

開発者はどのデータの複製も持っていないので、開発者への削除依頼は不要です。

---

### 6. 子どものプライバシー

子ども向けの拡張機能ではなく、年齢に関わらず個人情報は集めていません。

---

### 7. ポリシーの改定

機能変更に応じて更新することがあります。その際は冒頭の「最終更新」日を更新し、
重要な変更は [CHANGELOG.md](CHANGELOG.md) にも記載します。
最新版は常にソースリポジトリの `PRIVACY.md` にあります。

---

### 8. お問い合わせ

質問、プライバシーに関する懸念、不具合報告は GitHub の Issue からどうぞ。
