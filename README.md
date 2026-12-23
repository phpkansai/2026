# PHPカンファレンス関西2026 公式サイト

https://2026.kphpug.jp/

[Astro](https://astro.build/) 製の静的サイトです。`npm run build` で `dist/` に純粋な HTML/CSS/画像 が出力され、どのサーバーにもそのまま置けます。

## 起動方法

### Docker（推奨: ローカルに Node が無くてもOK）

```bash
docker compose up              # 開発サーバー → http://localhost:4321
docker compose run --rm build  # 静的HTMLを dist/ に書き出し
```

### Node 直接（Node 22 以上）

```bash
npm install      # 初回のみ
npm run dev      # 開発サーバー → http://localhost:4321
npm run build    # dist/ に書き出し
npm run preview  # dist/ の内容を確認
```

## ページ構成

| URL | 内容 |
|---|---|
| `/` | トップ（LP）。下記セクションを縦に並べたもの |
| `/coc/` | 行動規範・プライバシーポリシー |
| `/proposal_countdown/` | プロポーザル募集締切カウントダウン。応募数・新着3件をブラウザから fortee API で10秒ごとに更新。締切・本文は `site.yaml` の `proposal_countdown`。OGP画像は残り日数に応じて `public/images/ogp-countdown/<残り日数>.png` に切り替わる（ビルド時の日付で決まるため毎日自動再ビルド） |
| `/timetable/` | タイムテーブル。fortee にデータが入ると自動で表示される（空の間は「準備中」）。`timetable.mode: internal` のときは `src/data/timetable.yaml` を優先 |
| `/poster-session/` | ポスターセッションの紹介。掲示板に貼ったポスター風のカードを並べ、クリックで概要モーダル（URL は `#poster-<uuid>` で共有可）。fortee の採択済みプロポーザルのうちタイムテーブルの枠を持たないものが自動で載る（取れないときは `src/data/posters.yaml`）。文言は `site.yaml` の `poster_session`。タイムテーブルの「ポスターセッション」の枠（`timetable.yaml` の `url: "/poster-session/"`）からリンク |
| `/yn/` | おすすめトーク診断。Yes / No で答えるとトーク・LT・ポスターを1件おすすめする。スタート画面で「LTを含める」「ポスターセッションを含める」を選べ、組み合わせごとの分岐の木（4本）を `src/data/yn-questions.yaml` に書く。結果ページは `/yn/result/<UUID>/`、OGP画像 `/images/yn-questions/<UUID>.png` はビルド時に自動生成（satori + 同梱フォント `src/assets/fonts/`）。GTM に `yn_start` / `yn_answer` / `yn_back` / `yn_result` / `yn_share` / `yn_restart` を送る。導線（ナビ・リンク集）は無し |
| `/tweet/` | 実況ページ。トラックごとに「いま」のトークを出し、ボタン1つでハッシュタグ・トーク名入りの X 投稿画面を開く（実況 / 質問 / 感想。質問と感想だけ登壇者メンション付き）。会場の QR は `/go/tweet-a/` など（`?track=a` でそのトラックを最上部に固定）。`?now=10:45` でその時刻の表示を確認できる。文言は `site.yaml` の `tweet`、ナビのリンクは `sections.tweet`。末尾の「登壇者の方へ」は `/tweet/#speakers` |

### トップページのセクション（上から順）

| セクション | コンポーネント | 表示切替 | 内容・データ元 |
|---|---|---|---|
| ヒーロー | `Hero.astro` | 常時 | ロゴ・日付画像（`public/images/`）、ボタン（`cta.primary` = ピンク塗り、`cta.secondary` = 白抜き・省略可・複数なら横並び）。ナビ末尾のリンクは `cta.primary` と同じ |
| NEWS | `News.astro` | `sections.news` | fortee の NEWS ＋ `news.yaml` を日付順に表示 |
| 開催概要（実行委員長の挨拶） | `Message.astro` | 常時 | `message.*`。ナビの「開催概要」はここに飛ぶ |
| 参加資格・会場 | `Overview.astro` | 常時（会場カードは `overview.show_venue_card`） | `overview.eligibility`、`venue.*`（Googleマップ埋め込み） |
| プロポーザル | `Proposal.astro` | `sections.proposal` | `proposal.*`、`links.proposal` |
| リンク集「絶賛募集中！」 | `Recruit.astro` | `sections.recruit` | `recruit.items`。`status: open` は上段に大きく、`status: closed` は下段「受付終了」に小さく薄く表示 |
| スポンサー | `Sponsors.astro` | `sections.sponsors` | fortee のスポンサーAPI（ランク分け・ロゴ）＋ `sponsors.yaml`（ロゴ補完・手動追加）。見出し文言は `sponsors.*`、ランクは `sponsor_tiers` |
| スピーカー | `Speakers.astro` | `sections.speakers` | fortee の採択済みプロポーザルから自動生成。0人なら非表示。文言は `speakers.*` |
| 個人スポンサー | `IndividualSponsors.astro` | `sections.individual_sponsors` | fortee のスポンサーAPIのうち `individual_sponsors.plans` のプラン。0人なら非表示。文言は `individual_sponsors.*` |
| スタッフ | `Staff.astro` | `sections.staff` | fortee のスタッフAPI ＋ `staff.yaml`（実行委員長・副実行委員長の指定、追加・非表示）。文言は `staff.*` |
| フッター | `Footer.astro` | 常時 | 丘の背景、マスコット、SNS、過去開催リンク、`footer.*` |

## ディレクトリ構成

```
src/
  data/
    site.yaml        … イベント情報・各種URL・文言・セクション表示切替・スポンサーランク・リンク集・フッター
    sponsors.yaml    … スポンサーの補助設定（fortee にロゴが無いときのロゴ指定、fortee 未登録スポンサーの追加）
    news.yaml        … サイト独自のお知らせ（fortee のNEWSと合算表示）
    staff.yaml       … スタッフの補助設定（実行委員長・副実行委員長の指定、fortee 未登録者の追加・非表示・グループの並び順）
  assets/
    sponsors/        … スポンサーロゴ画像（自動でリサイズ・WebP化）
    staff/           … fortee 未登録スタッフの写真
  components/        … 各セクション（上の表を参照）
    icons/           … X / note / リンク集アイコン / 矢印（インラインSVG、色は文字色に追従）
    Cloud.astro      … 雲の装飾（public/images/cloud.svg を表示）
    CocContent.astro … 行動規範の本文（ページからもモーダルからも使えるよう分離）
    Timetable.astro  … タイムテーブル本体（fortee API）
    PeopleGrid.astro … 丸いアイコン＋名前の人物グリッド（スピーカー / 個人スポンサー / スタッフで共用）
  layouts/Base.astro … 共通レイアウト（head・OGP・ヘッダー・フッター）
  lib/
    data.ts          … YAML 読み込みと型定義
    fortee.ts        … fortee API からの取得（ビルド時）
    people.ts        … 人物カードの型と、X の URL から @ハンドルを取り出すヘルパー
    dummy.ts         … 開発サーバー専用のダミーデータ（preview.dummy_data）
    countdown-ogp.ts … カウントダウンページの OGP 画像を残り日数から選ぶ
    tweet.ts         … 実況ページのデータ（トラックごとのトークと X の投稿画面 URL）
    slots.ts         … public/images の画像スロット
    assets.ts        … src/assets の画像をファイル名で引く
  pages/
    index.astro      … トップ（LP）
    coc.astro        … 行動規範 (/coc/)
    timetable.astro  … タイムテーブル (/timetable/)
    tweet.astro      … 実況ページ (/tweet/)
  styles/global.css  … 配色トークン・共通スタイル
public/
  images/            … ロゴ・マスコット・日付・雲・OGP などの画像スロット（README.md 参照）
  favicon-32.png, apple-touch-icon.png
```

## よくある更新作業

すべて **編集 → 再ビルド** で反映されます。

### セクションを表示 / 非表示にする

`src/data/site.yaml` の `sections` を `true` / `false` にします。非表示にしたセクションはナビのリンクも消えます。

```yaml
sections:
  news: true
  proposal: false            # プロポーザル
  recruit: true              # リンク集「絶賛募集中！」
  sponsors: true             # スポンサー
  speakers: true             # スピーカー
  individual_sponsors: true  # 個人スポンサー
  staff: true                # スタッフ
```

### ヘッダーのメニューを変える

`src/data/site.yaml` の `nav` で、メニューに出すリンクを選びます。「開催概要」「行動規範」と末尾のボタン（`cta.primary`）は常に出ます。
セクション自体を `sections` で非表示にしていると、`nav` が true でも出ません。

```yaml
nav:
  timetable: true            # タイムテーブル（飛び先は timetable.mode で決まる）
  sponsors: false            # スポンサー
  staff: false               # スタッフ
```

### タイムテーブルの空き枠の見た目を確認する（開発サーバーのみ）

`site.yaml` の `preview.dummy_data` を `true` にすると、**開発サーバー（`npm run dev` / `docker compose up`）でだけ**、
サイト内タイムテーブルの空き枠（45分枠 / 20分枠 / LT など）がグレーの仮トークで埋まります。
`npm run build` には影響しないので、true のままでも公開物にダミーは出ません。

スピーカー・個人スポンサー・当日スタッフにはダミーを出しません。本番・開発サーバーとも、0人ならスピーカーと個人スポンサーはセクションごと、当日スタッフは小見出しごと非表示になります。

### リンク集「絶賛募集中！」を変える

`site.yaml` の `recruit.items` を編集します。1項目 = 1カードです。

```yaml
- icon: sponsor             # proposal / sponsor / request / poster（アイコンの種類）
  title: "スポンサー"
  status: open              # open（募集中・上段に大きく） / closed（受付終了・下段に小さく薄く）。省略時は open
  deadline: "締切：2026年11月6日（金）"
  button: "資料を見る"
  url: "https://..."
  # wide: true              # 1列で横いっぱいに表示したいとき（open のみ。open が1枚だけなら自動で横いっぱい）
  # description: |          # 説明文を入れたいとき
```

募集を締め切ったら `status: closed` にして、`button` / `url` を「見る」用（応募一覧やリクエスト一覧）に差し替えます。
open のカードが1つも無いときは見出しが `recruit.title_closed`（お礼の文言）になり、その下に `recruit.lead_closed` が出ます。参考情報も不要になったら `sections.recruit` を false にします。

### ポスターセッションの紹介ページ

`/poster-session/` に載るポスターは、fortee の採択済みプロポーザルのうち**タイムテーブルの枠を持たないもの**を自動で集めています（トークは必ず枠を持つので、残りがポスター）。
ポスターを fortee で採択・取り消しすれば再ビルドで反映されます。掲載順は fortee の応募順で、番号（01, 02, …）もその順です。

- ページ上部の文言・会場・時間は `site.yaml` の `poster_session`
- fortee から1件も取れないときの控えが `src/data/posters.yaml`（フィールドは `timetable.yaml` と同じ）。普段は編集不要
- タイムテーブルの「ポスターセッション」の枠から飛ぶリンクは `timetable.yaml` のその枠の `url: "/poster-session/"`。サイト内の URL（`/` 始まり）は概要モーダルで「紹介ページを見る」として同じタブで開きます

### スポンサーを追加・削除する

**fortee のスポンサー管理画面で登録・削除**すれば、再ビルド時に自動で反映されます（社名・URL・ロゴは fortee のもの）。
fortee のプラン名（gold / silver / bronze など）は `site.yaml` の `sponsor_tiers[].plans` でサイト上のランクに対応づけています。
新しいプラン名を fortee 側で作ったら、ここに追加してください（対応の無いプランはビルドログに警告が出て表示されません）。
個人スポンサーは `individual_sponsors.plans` に挙げたプラン名の人が、丸いアイコンで別セクションに出ます。

fortee にロゴがまだ無い会社に仮ロゴを出したいとき、または fortee を使わず手で載せたいときは `sponsors.yaml` を使います。

1. `src/assets/sponsors/` にロゴ画像を置く（例: `example.png`）
2. `src/data/sponsors.yaml` に追記する（fortee に同じ社名があればロゴ・URLの補完に、無ければ追加表示になります）

```yaml
- name: "株式会社サンプル"   # fortee の社名と同じにする
  tier: gold           # platinum / gold / silver / bronze
  url: "https://example.com/"
  logo: "example.png"  # 1. で置いたファイル名
```

ロゴがどこにも無い間は社名入りのグレー枠が表示されます。
ランクごとの1行あたりの枚数や見出しは `site.yaml` の `sponsor_tiers` で変えられます。

### スピーカーを載せる

fortee でプロポーザルを**採択**すると、再ビルド時に自動でスピーカーセクションに載ります（名前・@ハンドル・アバターは fortee のもの、リンク先はプロポーザル）。手作業は不要です。

### スタッフを追加・削除する

**fortee のスタッフ管理画面で登録・削除**すれば、再ビルド時に自動で反映されます（名前・リンク・アバターは fortee のもの）。
fortee のグループ名がそのまま小見出しになり（`staff.yaml` の `rename` で表記を置き換え可能。現在は「コアスタッフ」→「実行委員会」）、並び順は `staff.yaml` の `role_order` です。0人のグループ（まだ登録のない当日スタッフなど）は小見出しごと出ません。

実行委員長・副実行委員長は `staff.yaml` の `leaders` に X のハンドルで指定します。該当する人が fortee のどのグループにいても、先頭に大きく役職バッジ付きで表示されます。

```yaml
leaders:
  - role: "実行委員長"
    twitter: "YKanoh65"
  - role: "副実行委員長"
    twitter: "ippey_s"
```

fortee に登録しない人を載せたい場合だけ `extra` に追記します。fortee に同じハンドルか同じ名前の人が登録されると `extra` 側は自動で無視されるので、二重表示にはなりません。

### おすすめトーク診断の質問を変える

`src/data/yn-questions.yaml` の `trees` を編集します（書き方はファイル冒頭のコメント参照）。
`all`（LT・ポスターとも含める）/ `no_lt` / `no_poster` / `talk_only`（トークのみ）の4本すべてが必要です。
存在しない質問への参照やループがあるとビルドが止まり、採択済みに無い UUID や木の種別に合わない結果（例: `no_lt` に LT）は警告がビルドログに出ます。
木ごとに「結果に出ないトークの件数」もビルドログに出ます。

OGP画像の日本語フォントは `src/assets/fonts/NotoSansJP-Bold.subset.otf`（JIS第1〜第4水準のサブセット、SIL Open Font License）です。差し替えは `scripts/subset-ogp-font.py` を参照。

### お知らせを出す

fortee の NEWS に投稿すれば再ビルドで反映されます。fortee を使わない場合は `src/data/news.yaml` に追記します。

### URL・文言を変える

`src/data/site.yaml` を編集します。

| キー | 内容 |
|---|---|
| `url` | 公開URL（OGP・canonical に使用） |
| `links.proposal` | 「forteeで応募する」のリンク先 |
| `links.timetable_external` | タイムテーブル（外部）のリンク先 |
| `links.x` / `links.note` | SNS |
| `timetable.mode` | `auto`（fortee にデータがあればサイト内ページ） / `internal`（サイト内ページ。`timetable.yaml` にデータがあれば fortee より優先） / `external` |
| `message.title` / `lead` / `body` / `signature` | 実行委員長の挨拶（＝開催概要）。`body` は1要素1段落 |
| `overview.eligibility` | 参加資格の見出しと本文 |
| `overview.show_venue_card` | 会場・アクセスのカード（日時・住所・地図）を出すか |
| `venue.*` | 会場名・住所・アクセス・Googleマップ埋め込みURL |
| `proposal.*` | プロポーザルセクションの本文・ボタン |
| `cta.primary` / `cta.secondary` | ヒーローのボタン（主 / 副）。副は1つでもリストでも可。`href` が `#xxx` ならページ内、`/xxx/` ならサイト内の別ページ、`http` なら外部リンク。ナビ末尾は `primary` |
| `recruit.*` | リンク集。`title_closed` は全部 closed のときの見出し、`closed_label` は受付終了バッジの文言 |
| `sponsors.*` / `speakers.*` / `individual_sponsors.*` / `staff.*` | 各セクションの見出し・説明文（`description` は1要素1行）。`sponsors` / `staff` は空のときの文言 `empty` も（スピーカー・個人スポンサーは0人なら非表示） |
| `preview.dummy_data` | 開発サーバーでだけ、サイト内タイムテーブルの空き枠をダミーで埋める |
| `footer.*` | 運営団体名・コピーライト・過去開催リンク |
| `analytics.gtm_container_id` | Google タグマネージャーのコンテナID（`GTM-XXXXXXX`）。空なら計測しない。本番ビルドのときだけタグが入る |
| `analytics.ga_measurement_id` | GTM を使わず GA4 を直接入れる場合の測定ID（`G-XXXXXXXXXX`）。GTM と併用しない |
| `redirects.<キー>` | 短縮URL `/go/<キー>/` の転送先（印刷物のQRコード用）。UTM の付け方は [docs/utm.md](docs/utm.md) |
| `tweet.*` | 実況ページ（`/tweet/`）。`hashtag` は共通タグ、`tracks` はタイムテーブルのトラック名とタグ（`#phpkansai #a` など）の対応、`guide` / `question_note` / `speakers` は本文。`sections.tweet` でナビに出す |

### デザイン画像を差し込む

`public/images/` に決まったファイル名で置くだけです。一覧は [public/images/README.md](public/images/README.md) を参照してください。
現在入っているもの: ヒーローロゴ、日付、ヘッダーロゴ、雲、フッターマスコット、OGP、favicon。
**街並みシルエット（`skyline.*`）は未着**で、今は単純な丘の形を表示しています。

### アクセス解析（GA4）と UTM

`site.yaml` の `analytics.gtm_container_id` に GTM のコンテナIDを入れると全ページにタグが入ります。GA4 の測定IDは GTM 側で「Google タグ」として設定してください。
SNS・note・fortee・チラシなど導線ごとに付けるパラメーターのルールと発行済みURLの一覧は [docs/utm.md](docs/utm.md) にまとめています。
来年以降も同じ GA4 プロパティと同じルールをそのまま使う前提です。

## fortee 連携について

ビルド時に以下の公開APIを取得し、HTMLに焼き込みます。取得に失敗した場合は空扱いになり、ビルドは失敗しません。

- `https://fortee.jp/phpcon-kansai2026/api/news`
- `https://fortee.jp/phpcon-kansai2026/api/staff?type=simple`
- `https://fortee.jp/phpcon-kansai2026/api/sponsors`（スポンサー・個人スポンサー。ロゴは fortee にアップロードされると `avatar` として付く）
- `https://fortee.jp/phpcon-kansai2026/api/proposals/accepted`（スピーカー）
- `https://fortee.jp/phpcon-kansai2026/api/timetable`

fortee 側の更新は **再ビルドするまで反映されません**。そのため `.github/workflows/daily-rebuild.yml` で毎日 0:05 JST に Netlify の Build Hook を叩いて再ビルドしています（カウントダウンページの OGP 画像の日次更新も兼ねる）。
初回だけ、Netlify で Build Hook を発行し、その URL を GitHub リポジトリの Secrets に `NETLIFY_BUILD_HOOK_URL` として登録してください（手順はワークフローファイル冒頭のコメント参照）。手動で再ビルドしたいときは Actions タブから "Daily rebuild" を Run workflow します。

## 配色

| 用途 | 値 |
|---|---|
| 紫（メイン） | `#8568CD` |
| ピンク（ボタン） | `#FF4D8B` |
| 薄ピンク（背景） | `#FDEFFC` |

`src/styles/global.css` の `:root` で定義しています。

## 実装メモ

- Astro のスコープ付きCSSは子コンポーネントの要素には効きません。`Cloud` のような子コンポーネントの位置は `style` 属性か `:global()` で指定しています
- リンクの開き方は `src/lib/links.ts` の `linkAttrs()` で統一しています。外部リンク（`http` 始まりで自サイト以外）は新しいタブ、ページ内（`#xxx`）・サイト内ページ（`/xxx/`）は同じタブで遷移します。新しくリンクを足すときは `<a href={url} {...linkAttrs(url)}>` と書いてください
- `Header.astro` はビルド時に fortee のタイムテーブルを見て、ナビの「タイムテーブル」のリンク先（サイト内 / fortee）を自動で切り替えます
- サイト内タイムテーブルでは、トークの無いトラック（懇親会の会場「アトリウム（1号館）」など）は列を作らず、全トラックにまたがる横長の枠で表示します（トラック名は場所のラベルとして枠内に出ます）。全トラックに同じ時刻・同じタイトルの休憩などがある場合も横長の枠1つにまとめます（`lib/timetable.ts` の `layoutTimetable`）
- 行動規範をモーダル表示に切り替える場合は `CocContent.astro` をそのまま流用できます

## 今後の予定（メモ）

- 参加申し込みURL（Peatix）の確定（`tickets.peatix_url` と `cta.primary.href`）
- 街並みシルエット画像の差し替え（`public/images/skyline.svg`）
- スポンサーロゴの fortee へのアップロード（無い間は社名入りのグレー枠）
- 副実行委員長の fortee スタッフ登録（登録されるまで `staff.yaml` の `extra` で暫定表示）
- 公開先は Netlify（main へのマージで自動デプロイ）。定期再ビルドは `.github/workflows/daily-rebuild.yml`（要 Secrets 設定）
