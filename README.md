# Filesmith

**93 everyday file tools on one web page.** Convert, compress, merge and edit PDFs, images, audio, video, spreadsheets and text, all inside the browser tab. Files are processed on your device and never uploaded.

- No sign-up, no watermark, no server
- Drop any file on the home page and it suggests the tools that fit
- Works on phones: pinned action button, touch-sized controls, compact layout
- Light and dark themes, search with <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>K</kbd>
- Every file tool has a "Try with a sample file" button

## Tools

| Category | Tools |
| --- | --- |
| **PDF (17)** | Merge, Split, Compress, Organize pages, Rotate, Delete pages, Extract pages, PDF → JPG, Images → PDF, Watermark, Page numbers, Sign, PDF → Text, PDF → Word, Edit metadata, Grayscale, Crop margins |
| **Image (18)** | Converter (JPG, PNG, WebP, GIF, BMP, ICO), Compress (including compress to a target size such as 100 KB), Resize, Crop, Rotate & flip, Filters & adjust, Watermark, HEIC → JPG, SVG → PNG, Image ↔ Base64, Favicon generator, Color picker, Remove photo metadata, GIF maker, Blur or pixelate area, Combine images, Add text, Rounded corners & border |
| **Audio & video (7)** | Audio converter (MP3, WAV), Video → MP3, Audio cutter, Video → GIF, Frame grabber, Compress video, Mute video |
| **Converters (16)** | CSV → JSON, JSON → CSV, Excel → CSV/JSON, CSV/JSON → Excel, JSON ↔ YAML, XML ↔ JSON, Markdown → HTML, HTML → Markdown, Markdown → PDF, Text → PDF, Word → PDF, Word → Text/HTML, Create ZIP, Extract ZIP, File ↔ Base64, File checksum |
| **Text (7)** | Word & character counter, Case converter, Text diff, Sort & dedupe lines, Find & replace, Lorem ipsum, Text cleaner |
| **Developer (14)** | JSON formatter, Base64, URL encode/decode, Hash generator, UUID generator, Password generator, QR code generator, QR code reader, Regex tester, JWT decoder, Color converter, Unix timestamp, Number base converter, Barcode generator |
| **Calculators (14)** | Unit converter, Age, Date, Percentage, Loan & EMI, Savings & SIP, GST/VAT, Discount, BMI, Tip & bill split, Time zones, Stopwatch & timer, Random picker & dice, Scientific calculator |

## Run it locally

There is no build step. Serve the folder with any static server:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Publish with GitHub Pages

1. Open the repository's **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**, then `main` and `/ (root)`.
3. The site appears at `https://<your-username>.github.io/<repository-name>/` after a minute or two.

## How it works

- Plain HTML, CSS and JavaScript. No framework and no bundler.
- `index.html` holds the layout and styles. `js/core.js` holds the shared helpers, UI kit and file encoders. Each `js/tools-*.js` file registers one category of tools, and `js/app.js` runs the home page, search and routing.
- Each tool has its own URL hash, for example `#merge-pdf` or `#compress-image`, so tools can be bookmarked and shared.
- Heavy engines load from cdnjs and jsDelivr only when a tool first needs them: [pdf-lib](https://github.com/Hopding/pdf-lib), [PDF.js](https://github.com/mozilla/pdf.js), [JSZip](https://github.com/Stuk/jszip), [SheetJS](https://github.com/SheetJS/sheetjs), [mammoth.js](https://github.com/mwilliamson/mammoth.js), [marked](https://github.com/markedjs/marked), [Turndown](https://github.com/mixmark-io/turndown), [js-yaml](https://github.com/nodeca/js-yaml), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), [jsQR](https://github.com/cozmo/jsQR), [lamejs](https://github.com/zhuker/lamejs), [heic2any](https://github.com/alexcorvi/heic2any), [JsBarcode](https://github.com/lindell/JsBarcode) and [SparkMD5](https://github.com/satazor/js-spark-md5).
- The animated GIF encoder, palette PNG compressor, BMP, ICO and WAV writers are built in.

## Notes and limits

- **Compress PDF:** Light, Medium and Strong re-render pages as images, so text can no longer be selected. Lossless keeps the text. A result is never larger than the original file.
- **Word ↔ PDF:** text, headings, lists and tables carry over as text. Images and exact layout do not.
- **Compress video and Mute video:** these use the browser's MediaRecorder and run in real time, so a 2-minute clip takes about 2 minutes. Keep the tab open while they run.
- **Large phone photos:** on iPhone, photos above about 16 megapixels are processed at a reduced size, because Safari limits canvas size.
- Works best in current versions of Chrome, Edge, Firefox and Safari.
