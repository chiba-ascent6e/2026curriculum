# ASCENT-6E Personal Schedule Portal

GitHub Pages にそのまま置ける、静的な個人スケジュール確認ページの試作版です。

## Files

```text
index.html
styles.css
script.js
data/
  schedule.json
  students.sample.json
```

## How this prototype works

現時点ではデモモードです。

- 学生番号と氏名を入力すると表示されます。
- 入力値の照合はまだ行っていません。
- 「学生がすべての選択講座を選択した」前提で、Excelから読み取った全講座を表示しています。

## GitHub Pages

1. このフォルダ内のファイルを GitHub repository にアップロードします。
2. Repository Settings → Pages から公開します。
3. `index.html` がトップページになります。

## Local preview

`fetch()` で `data/schedule.json` を読み込むため、PCで `index.html` をダブルクリックするとブラウザによっては表示できません。  
ローカル確認は以下のように簡易サーバーを使ってください。

```bash
python -m http.server 8000
```

その後、ブラウザで以下を開きます。

```text
http://localhost:8000
```

## How to connect real student data later

`data/students.sample.json` のように、学生ごとの `courseIds` を用意すると、学生番号・氏名で該当学生を探し、その学生の `courseIds` に含まれる講座だけを表示できます。

現在のデモコードでは `script.js` の以下の部分が全講座表示になっています。

```js
state.visibleEvents = [...state.allEvents];
```

本番版ではここを学生データに基づく絞り込みに差し替えます。
