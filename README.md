# 残響 TCG

ブラウザですぐ遊ぶ：[残響 TCG](https://rei-takamine.github.io/resonance-tcg/)（GitHub Pages）。

オフライン版は ZIP を展開して `Resonance-TCG-v0.16.1.html` を Chrome / Edge で開いてください。サーバー、ネット接続、ログインは不要です。まずは課題CかCPU戦から。

- 手札のユニットは自分の場に、対象のある呪文は光っている対象に重ねると使えます。
- 攻撃は自分のユニットを敵ユニットか敵リーダーの絵全体に重ねます。守護がいる間は守護だけに攻撃できます。対象に重ねると相打ちや印のプレビューが読めます。
- ドラッグの代わりに、カードを一度選んでから光った対象をクリック／タップ、またはTabとEnterで操作できます。Escで選択解除します。
- 残響の印は空き枠なら自動取得、同じ印なら自動維持。異なる印に上書きするかだけ選びます。火または鐘の印を生むカードは二択です。
- 盤面の「印を温存」（初期設定）／「印を使う」で自動共鳴を切り替えられます。使い先が一つなら召喚や呪文と同時に発動。候補が複数なら敵ユニットを選ぶまでは印もカードも消費しません。
- 盤面右のカード詳細（スマホ幅では手札の下）には、カードの効果や使えない理由が表示されます。4枚の主力カードは枠いっぱいの専用イラストと動きが付きます。
- 攻撃と効果の着弾ではダメージ・回復を数字でも表示し、効果音は盤面のボタンで切り替えられます。入力待ちを増やさず、端末の「視差効果を減らす」等の設定も反映します。
- 対戦設定の「リーダースキン」で自分の絵を変更できます。選択の保存に対応するブラウザでは、次回も同じスキンです。
- デッキとリーダーのクラスは別々に選べます。リーダースキンは見た目だけの設定です。リーダー能力はCPU戦の第3ラウンド以降、各プレイヤーが1戦に1回だけ使えます。
  - アグロ「先駆の火」：1マナ。手札の速攻を持たないユニット1枚に、このターンだけ速攻を付与します。召喚分のマナも必要です。
  - ミッドレンジ「鐘楼の庇護」：2マナ。場の味方全員の最大体力と現在体力を1増やします。
  - コントロール「余韻の祈り」：2マナ。2回復。鐘の印があり、山札が残っていれば印を使わず1枚引きます。
- アグロ「灰の炉」、ミッドレンジ「月の鐘楼」、コントロール「葬鐘の回廊」。オンライン対戦は未実装です。旧版の同じ端末での2人モードは通常画面から外し、ローカルのみの回帰テストに残しました。

### 開発・公開
- `shell.html`：画面のHTMLテンプレート。
- `style.css` / `fx.css`：レイアウトと戦闘演出のスタイル。
- `cards.js`：カード・リーダーのデータ。既存カードIDは変更しない。
- `engine.js`：ルール・CPUロジック。 `ui.js`：入力・描画。 `fx.js`：演出。
- `art/`：カード、リーダー、主力カードのJPEG素材。
- `python build.py v0.16.1 --pages`：`docs/` の静的サイトを再生成（HTML、CSS、JS、JPEGを分離）。オンライン版はこの生成物から配信する。
- `python build.py v0.16.1`：従来のオフライン用HTMLとZIPを `dist/` に生成。単一HTMLは配布用生成物に限り、ソースを直接編集しない。
- 確認用ローカルサーバー：`python -m http.server 8000 --directory docs`、ブラウザで http://localhost:8000 を開く。

### 検証と参考

- `node marks-test.cjs`、`node challenge-b-test.cjs`、`node fx-test.cjs`、`node leader-engine-test.cjs` で課題・効果の回帰テスト。
- Playwright と Chromium がある環境で `node browser-v015.cjs`、`GAME_VERSION=v0.15 node browser-fx.cjs`、`GAME_VERSION=v0.15 node browser-challenge-b.cjs`。残響の再開は `GAME_VERSION=v0.16.1 node browser-marks.cjs`。既存の Chromium は `BROWSER_EXECUTABLE` で指定できます。分割版は `GAME_URL=http://localhost:8000/ node browser-v015.cjs` 等で同じテストを実行できます。スクリーンショットとアセット読み込み・画面幅検証は `GAME_URL=http://localhost:8000/ node design-preview.cjs`。スマホ幅とタッチは Chromium のエミュレーションで検証しています。
- 盤面、コスト、攻撃先の見せ方の参考: [シャドウバースWB公式ヘルプ](https://shadowverse-wb.com/ja/help/?tab=tab1)。表示を短く、操作先を大きくし、着弾の数字や主力の特別演出を使う考え方: [Mega CritのUI紹介](https://megacrit.com/news/2024-11-07-neowsletter-issue-4/)。イラスト・演出・音は本作独自です。
- CPU同士の固定シード試行は `node leader-balance.cjs`。同条件でリーダー能力を無効にした比較は `NO_LEADERS=1 node leader-balance.cjs`。人間同士のバランス確認とは区別しています。

### UI設計 v0.16
- [Apple HIG Layout](https://developer.apple.com/design/human-interface-guidelines/layout)：主要操作の優先、段階的開示、タッチとキーボード双方。
- [Material 3 Grids & spacing](https://m3.material.io/m3/pages/grids-spacing)：画面幅に応じた設定・盤面・詳細ペインの再配置。
- [Fluent 2 Layout](https://fluent2.microsoft.design/layout) / [Carbon Spacing](https://www.carbondesignsystem.com/building-blocks/foundations/spacing/overview)：4・8pxを基準とする余白と役割別デザイントークン。
- [Atlassian Spacing](https://atlassian.design/foundations/spacing/) / [Ant Grid](https://ant.design/components/grid/)：関連する操作をグループ化し、列の基準をそろえる。
- カードアート、扇状手札、全リーダー肖像へのドラッグ攻撃、共鳴・能力・パズルのルールは変更しない。
