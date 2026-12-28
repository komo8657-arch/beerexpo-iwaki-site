# ビア博いわき公式サイト

[公式サイト](https://beerexpo-iwaki.jp/)では、開催概要、ニュース、チケット、出店情報、アクセスを案内する。静的HTML・CSS・JavaScriptをViteの複数ページ構成でビルドする。

## ディレクトリと配信元

| 場所 | 役割 |
|---|---|
| ルートとページ別ディレクトリ | HTMLの入口。例としてトップは `index.html`、出店案内は `exhibitors.html`、ニュース一覧は `news/index.html` |
| `src/` | 共通処理の `js/main.js` と `css/` のスタイル |
| `public/` | 配信ルートへコピーする静的ファイル。`public/data/news.json` は `/data/news.json`、`public/data/info.json` は `/data/info.json` で配信する。画像の `/assets/img/` と `/image/guide/` はそれぞれ `public/assets/img/` と `public/image/guide/` に対応する |
| `data/` | 同名JSONが残る。更新時は配信用ファイルと実際の応答を照合する |
| `dist/` | Git追跡中のビルド成果物。最新ソースとのずれがあるため生成元を確認する |

## ローカル開発と確認

Node.jsの正式採用版は未確定で、Phase 2で決定する。[制作規則](AGENTS.md)と作業許可を確認し、対象ソースを隔離した環境で以下を実行する。

1. 依存導入が必要で許可されている場合は `npm ci` でロックファイルに従って準備する。
2. `npm run dev` で開発サーバーを起動し、端末に表示されたローカルURLを開く。設定ポートは3000。外部ネットワークには公開しない。
3. `npm run build` で `dist/` を再生成する。既存出力は初期化される。`closeBundle` が通常の出力先を参照するため、出力先の指定だけでは隔離できない。
4. `npm run preview` で生成結果を開き、[検証基準](docs/verification.md)に沿って確認する。Netlify固有の転送規則は別途確認する。

## ページ追加と公開

HTMLを作成し、[vite.config.js](vite.config.js) の `build.rollupOptions.input` に重複のない入口を登録する。共通ナビ、ページタイトル、配信パスを確認し、既存URLと [netlify.toml](netlify.toml) の301転送を維持する。特にドリンクページはビルド後に旧パス用のコピーも生成される。

`main` への反映でNetlifyが自動ビルドし、`dist/` を本番公開する。プレビューを含む公開には事前承認が必要。`npm run deploy` は旧GitHub Pagesへの公開処理を実行する。
