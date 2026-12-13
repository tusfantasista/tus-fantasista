# FANTASISTAと創部60周年記念FESTAの無音映像

RemotionとWebGLで制作。24fps、H.264、音声なし。公開済みの写真を使い、公式原画は別の画像として保持する。写真と字幕は src.tsx の photos、cuts、Quickstep で、フィルムの形状と金属面の光は film.ts で変更できる。

## 再生成

このディレクトリで Node.js、Chrome、FFmpeg、ヒラギノ明朝のある環境を使用する。

```sh
npm ci
npm run typecheck
npm run studio
npm run render
npm run inserts
npm run champions
cp out/alumni.mp4 ../../public/assets/img/fantasista/heritage-reel.mp4
./assemble.sh
node ../../scripts/check-festa60-artwork.mjs ../../public
```

Chromeを明示するときは各描画コマンドの末尾に -- --browser-executable="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" を追加する。assemble.sh は標準で従来のサイト用映像を読む。高画質で再出力するときは同じカットのResolveマスター（640×906、24fps、756コマ）の絶対パスを第1引数に渡す。公式原画と旧版は上書きしない。

## つなぎの位置

- 本体は12秒。寺門組の写真から、練習・合宿・大会・再会の写真をたどって同じ写真に戻る。
- 特設は43.75秒。既存映像の178、433、573コマ目の手前に1987年夏合宿、2006年フォーメーション、2021年OBOG練習会を各72コマ挿入する。
- 2006年の直後に松本了・水島亜紗美組のクイックステップを78コマで紹介。quickstep-2008.webp は元映像433コマ目の左枠（x=10、y=284、300×234）の静止画。末尾の枠に同じ姿勢でつながる。
- 最後の1.125秒はサイト側で元のWebPへ引き渡す。上と下のフィルム光はサイト上の演出。別の3DCG映像は ../anniversary で管理する。
