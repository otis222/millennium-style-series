# 千禧年數學難題 × AI 擬人化 統一風格系列

[![動態桌布實機畫面](thumb.jpg)](https://otis222.github.io/millennium-style-series/)

**線上看：<https://otis222.github.io/millennium-style-series/>**

一份專案指示、一組鎖定的生成配方，做出 5 件作品和 1 個延伸用途：21:9 海報三部曲（也當桌布）、4:5 學習圖卡、2:3 書籍封面，以及用三部曲拆層做成的 Live2D 動態桌布。每件作品都是一位 AI 擬人角色配上一道千禧年數學難題。

這是「生成式 AI：文字與圖像生成的原理與實務」第十二週作業「統一風格圖像產生的 Agent」的網頁版。網頁最上方是實際執行中的動態桌布，下面是專案指示、製作流程、作品、風格一致性與參考來源的完整說明。

## 內容

| 路徑 | 內容 |
| --- | --- |
| `index.html` | 作業網頁（單一檔案，HTML、CSS、JavaScript 都在裡面） |
| `img/` | 作品 W0–W6 與對照圖 P1–P6，每張有 1200 px 與 2400 px 兩種尺寸 |
| `demo/` | Live2D 動態桌布（WebGL），網頁用 iframe 嵌入 |
| `demo/embed-bridge.js` | 網頁和桌布之間的橋接：切換角色、自動輪播、捲離畫面時暫停 |
| `thumb.jpg` | 連結預覽圖 |

## 在本機執行

桌布會用 `fetch` 讀取圖層設定，所以要透過網頁伺服器開啟，直接雙擊 `index.html` 不會動：

```sh
python -m http.server 8000
```

然後打開 <http://localhost:8000/>。

## 動態桌布的嵌入方式

`demo/` 是桌布程式的複本，只拿掉快取參數、多載入 `embed-bridge.js`。橋接程式透過桌布原本就有的 Wallpaper Engine 介面（`window.wallpaperPropertyListener`）控制桌布，和外層網頁用 `postMessage` 溝通：

| 方向 | 訊息 | 作用 |
| --- | --- | --- |
| 網頁 → 桌布 | `{mpp: "theme", value: 0 \| 1 \| 2}` | 切換角色（同時停止自動輪播） |
| 網頁 → 桌布 | `{mpp: "auto", value: true \| false}` | 自動輪播開關（每 12 秒換一位） |
| 網頁 → 桌布 | `{mpp: "visible", value: true \| false}` | 捲離畫面時暫停動畫 |
| 網頁 → 桌布 | `{mpp: "hello"}` | 要求回報目前狀態 |
| 桌布 → 網頁 | `{mpp: "state", theme, auto}` | 角色或輪播狀態改變時回報 |

## 授權

本 repo 的網頁、動態桌布程式與圖片以 [CC BY-NC 4.0](LICENSE)（姓名標示－非商業性 4.0 國際）釋出：可以分享與改作，但不能商用，並要註明出處、附上授權連結、說明是否有修改。

這份授權只涵蓋作者能授權的部分，不包含第三方的權利：角色設計參考 ZipZipPipe 的設計，生成用的模型與 LoRA 各有自己的使用條款；`demo/live2dEngine.js` 的架構改寫自 [852wa/Anime2.5DRig](https://github.com/852wa/Anime2.5DRig)，該部分仍依 MIT 授權，全文見 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 致謝

- 生成配方：Stream C 參考 [aitag.win/i/152693681](https://aitag.win/i/152693681) 的 Krea 2 Pixel 多段取樣工作流。
- 模型與 LoRA：Krea 2 Turbo；krea2-masterpieces-v51、si_(wooupp)、z3zz4-k2-5、houtei9、Detailer-KREA2，版權屬各自的作者。
- Live2D 工具：[See-Through](https://github.com/shitagaki-lab/see-through)、[Anime2.5DRig](https://github.com/852wa/Anime2.5DRig)、[live2d-forge](https://github.com/pengx17/live2d-forge)、BiRefNet。
- 字型：Noto Sans TC、思源宋體（Noto Serif TC）、Palatino、EB Garamond。
- 網頁設計參考 [QuotaView](https://quotaview.app/) 官網的深色展示頁風格。
