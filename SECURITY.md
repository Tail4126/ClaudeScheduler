# Security Policy / セキュリティポリシー

## English

### Supported versions

Only the latest release gets fixes. If you're running an older build, update first and check
whether the issue still shows up before reporting it.

### Reporting a vulnerability

**Don't open a public issue for a security problem.** That's basically the same as publishing the
exploit.

Use GitHub's private reporting instead:

1. Open the **Security** tab on this repository.
2. Click **Report a vulnerability**.
3. Fill out the form.

This creates a private advisory that only you and I can see.

It helps if you include:

* Extension version, browser + version, and OS.
* Where the problem is (the settings screen, the background script, or the code that runs in the claude.ai tab).
* Steps to reproduce, and what an attacker could actually pull off.
* A proof of concept, if you have one.

Please remove anything private — message text, chat URLs, account names — before sending.

### What to expect

This is a one-person hobby project, so I can't promise a response time. Realistically:

* I'll acknowledge it within about a week.
* Once I understand the report, I'll assess how severe it is and give you a rough plan.
* I'll ship a fix as a patch release, and credit you in the release notes if you'd like.

Haven't heard anything after two weeks? Feel free to nudge the advisory thread.

### Scope

**In scope** — anything in this repository: the background script, the function injected into the
claude.ai tab, the settings screen, and the manifests. Specifically:

* Anything that lets a **web page or another origin** read or change the saved slots, or make the
  Extension send a message the user didn't schedule.
* Anything that makes the Extension open, or run code in, a page outside `https://claude.ai/` —
  getting past `isClaudeUrl()` in `lib/schedule.js` is a real finding.
* Anything that makes it run in a claude.ai tab it didn't open itself.
* Anything that makes it send the same run twice, or send after it failed to select the model or effort.
* Anything that makes it press a control it isn't meant to: buying credits, answering a permission
  prompt, or changing account settings.
* Anything that makes the Extension itself contact a host, transmit user data, or load remote code.
  [PRIVACY.md](PRIVACY.md) says it never does any of that.

**Out of scope**

* Bugs in claude.ai or in the browser — report those to whoever makes them.
* Breakage because claude.ai changed its layout. That's a normal bug — use the [issue tracker](../../issues).
* The fact that the claude.ai page can see the message being typed and the mark left in its
  `sessionStorage`. That's documented in [PRIVACY.md](PRIVACY.md) §1.3.
* What Claude answers, or does with its tools, after a message is sent.
* Anything that already assumes arbitrary code execution on your machine, or a malicious
  extension running alongside this one.
* Issues that only show up in a fork, a modified build, or with `host_permissions` widened past
  the defaults.

### Disclosure

Give me a reasonable amount of time to ship a fix before you publish details. Once the fix is out,
write about it however you like — I'll publish the advisory with credit to you.

---

## 日本語

### サポート対象バージョン

修正を出すのは最新版だけです。古いビルドを使っている場合は、報告の前にまず更新して、
症状が直らないか確認してください。

### 脆弱性の報告方法

**セキュリティ関連の問題は公開 Issue に書かないでください。**
それをやると、実質エクスプロイトを公開しているようなものです。

代わりに GitHub の非公開報告機能を使ってください。

1. このリポジトリの **Security** タブを開く
2. **Report a vulnerability** をクリック
3. フォームに記入する

これで、報告者と自分だけが見られる非公開のアドバイザリが作られます。

書いてもらえると助かるのは次のあたりです。

* 拡張機能のバージョン、ブラウザとそのバージョン、OS
* 問題のある場所（設定画面 / バックグラウンド / claude.ai のタブ内で動く処理）
* 再現手順と、悪用されたときに何ができてしまうか
* 実証コードがあればそれも

送信した文章・チャットの URL・アカウント名など、人に見せたくないものは消してから送ってください。

### 対応の目安

一人で趣味でやっているプロジェクトなので、対応期限は約束できません。だいたいの流れはこんな感じです。

* 1 週間くらいで受け取った旨を返信します
* 内容を理解したら、深刻度とだいたいの対応方針を伝えます
* パッチ版として修正を出します。名前を出してほしければリリースノートに書きます

2 週間経っても反応がなければ、アドバイザリのスレッドで催促してもらって大丈夫です。

### 報告の範囲

**対象** — このリポジトリに含まれるものすべて（バックグラウンドスクリプト、claude.ai のタブに送り込む関数、
設定画面、マニフェスト）。特に次のようなものが対象です。

* **Web ページや他のオリジン**が、保存されたスロットを読み書きできたり、予約していない文章を送らせたりできる経路
* `https://claude.ai/` 以外のページを開かせる、またはそこでコードを動かさせる経路。
  `lib/schedule.js` の `isClaudeUrl()` をすり抜ける方法は有効な報告です
* 拡張機能が自分で開いたものではない claude.ai のタブで動いてしまうもの
* 同じ回の文章を 2 度送ってしまうもの、モデルやエフォートを選べなかったのに送ってしまうもの
* 押してはいけないもの（クレジットの購入、権限の確認への回答、アカウント設定の変更など）を押してしまうもの
* 拡張機能自身が、どこかへ接続する、ユーザーデータを送信する、外部コードを読み込む、といったもの
  （[PRIVACY.md](PRIVACY.md) で「一切やらない」と明言している部分です）

**対象外**

* claude.ai、またはブラウザ自体のバグ。それぞれの開発元に報告してください
* claude.ai の画面構成が変わって動かなくなる不具合。これは普通のバグなので [Issue](../../issues) にお願いします
* 入力中の文章と `sessionStorage` に残す印が、claude.ai のページから見えること。
  [PRIVACY.md](PRIVACY.md) §1.3 に記載済みです
* 送信後に Claude が何を答えるか、ツールで何をするか
* 端末上ですでに任意コード実行が成立している、または悪意のある別の拡張機能が
  同居していることが前提のもの
* フォーク、改変版、または `host_permissions` を既定より広げた状態でしか起きないもの

### 公表について

詳細を公表する前に、修正版を出す時間を少しもらえると助かります。
修正版が出たあとは、記事でも何でも自由に書いてもらって構いません。
アドバイザリも謝辞付きで公開します。
