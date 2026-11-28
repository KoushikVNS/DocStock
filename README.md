# DocStock

**103 everyday file tools on one web page, in English and हिंदी.** Convert, compress, protect, unlock, fill and edit PDFs; read text from scans with OCR; type in Hindi; and work with images, audio, video, spreadsheets and text. Everything runs inside the browser tab, so files are never uploaded.

- No sign-up, no watermark, no server
- **Hindi and Indian languages:** real, selectable Hindi text in PDFs; OCR for Hindi, English and 12 more Indian languages; Hindi typing; amounts in words in Hindi
- Drop any file on the home page and it suggests the tools that fit
- Works on phones, and installs as an app that keeps working offline after first use
- Light and dark themes, search with <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>K</kbd>
- Every file tool has a "Try with a sample file" button

## Tools

| Category | Tools |
| --- | --- |
| **PDF (22)** | Merge, Split, Compress (keeps text selectable), Protect with a password (AES-256), Unlock, Organize pages, Rotate, Delete pages, Extract pages, PDF → JPG, Images → PDF, Fill PDF form, Add text to PDF, Watermark (text or logo), Page numbers (English or Hindi numerals), Sign, PDF → Text, PDF → Word, Scanned PDF → Text (OCR), Edit metadata, Grayscale, Crop margins |
| **हिंदी & Indian languages** | Hindi typing (Hinglish → देवनागरी with a Hindi keypad), Number to words (Hindi, Indian English with lakh and crore, international), plus every tool marked Hindi-ready: OCR, Text/Markdown/Word → PDF, form filling, Add text, watermarks, page numbers, PDF → Text/Word, word counter, QR codes |
| **Image (19)** | Converter (JPG, PNG, WebP, GIF, BMP, ICO, TIFF), Compress (including to a target size such as 100 KB), Resize, Crop, Rotate & flip, Filters & adjust, Watermark, HEIC → JPG, SVG → PNG, Image ↔ Base64, Favicon generator, Color picker, Remove photo metadata (lossless), GIF maker, Blur or pixelate area, Combine images, Add text, Rounded corners & border, Image → Text (OCR) |
| **Audio & video (8)** | Audio converter (MP3, WAV), Video → MP3, Audio cutter, Video → GIF, Frame grabber, Compress video, Mute video, Trim video |
| **Converters (16)** | CSV → JSON, JSON → CSV, Excel → CSV/JSON, CSV/JSON → Excel, JSON ↔ YAML, XML ↔ JSON, Markdown → HTML, HTML → Markdown, Markdown → PDF, Text → PDF, Word → PDF (with tables and images), Word → Text/HTML, Create ZIP (optional AES-256 password), Extract ZIP (including password-protected), File ↔ Base64, File checksum |
| **Text (7)** | Word & character counter (Hindi-aware), Case converter, Text diff (with word highlights), Sort & dedupe lines, Find & replace, Lorem ipsum / Hindi placeholder text, Text cleaner |
| **Developer (14)** | JSON formatter, Base64, URL encode/decode, Hash generator, UUID generator, Password generator, QR code generator, QR code reader (camera or image), Regex tester, JWT decoder with signature check, Color converter, Unix timestamp, Number base converter, Barcode generator |
| **Calculators (15)** | Unit converter, Age, Date (working days with holidays and a Sunday-only option), Percentage, Loan & EMI, Savings & SIP, GST/VAT, Discount, BMI, Tip & bill split, Currency converter (live ECB rates), Time zones, Stopwatch & timer, Random picker & dice, Scientific calculator |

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

Once it is served over HTTPS, browsers offer to install it as an app, and it keeps working offline for every tool you have opened before.

## Test it

Open the site with `?selftest` at the end of the address, for example `http://localhost:8000/?selftest`. It runs every tool with its sample file and shows a pass/fail table. Tools that run in real time, need language downloads, or need a manual step (such as drawing a signature) are listed as skipped.

## How it works

- Plain HTML, CSS and JavaScript. No framework and no bundler.
- `index.html` holds the layout and styles. `js/core.js` has the shared helpers, UI kit, file encoders, the Indian-script PDF text engine and OCR. `js/pdf-crypto.js` handles PDF encryption and decryption. Each `js/tools-*.js` file registers one category of tools, and `js/app.js` runs the home page, search, routing and app install. `sw.js` provides offline support.
- Each tool has its own URL hash, for example `#merge-pdf` or `#hindi-typing`, so tools can be bookmarked and shared.
- **Hindi in PDFs:** text is shaped with fontkit and embedded with Noto Sans fonts for Devanagari, Bengali, Gurmukhi, Gujarati, Odia, Tamil, Telugu, Kannada and Malayalam, so it stays real, searchable text. Each line also carries its original Unicode, so copying from the PDF works in viewers that read it, such as Chrome and Edge.
- **PDF passwords:** Protect PDF uses AES-256 (PDF 2.0). Unlock PDF reads RC4 40/128-bit, AES-128 and AES-256 files, including ones that use object streams, given the password that opens them.
- Engines load from cdnjs and jsDelivr only when a tool first needs them: [pdf-lib](https://github.com/Hopding/pdf-lib), [fontkit](https://github.com/Hopding/fontkit), [PDF.js](https://github.com/mozilla/pdf.js), [Tesseract.js](https://github.com/naptha/tesseract.js), [JSZip](https://github.com/Stuk/jszip), [zip.js](https://github.com/gildas-lormeau/zip.js), [SheetJS](https://github.com/SheetJS/sheetjs), [mammoth.js](https://github.com/mwilliamson/mammoth.js), [marked](https://github.com/markedjs/marked), [Turndown](https://github.com/mixmark-io/turndown), [js-yaml](https://github.com/nodeca/js-yaml), [UTIF.js](https://github.com/photopea/UTIF.js), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), [jsQR](https://github.com/cozmo/jsQR), [lamejs](https://github.com/zhuker/lamejs), [heic2any](https://github.com/alexcorvi/heic2any), [JsBarcode](https://github.com/lindell/JsBarcode) and [SparkMD5](https://github.com/satazor/js-spark-md5). Fonts are [Noto Sans](https://fonts.google.com/noto) (SIL Open Font License).
- The animated GIF encoder (with dithering), palette PNG compressor, BMP, ICO and WAV writers and lossless metadata stripping are built in.

## Privacy

Files never leave the device. The page does fetch a few things from public servers: the engines and fonts above, OCR language data (2–15 MB per language, first use only) and, for the currency converter, daily exchange rates from the European Central Bank via [Frankfurter](https://www.frankfurter.app). None of these requests include your files.

## Notes and limits

- **Compress PDF:** Keep text mode shrinks the photos inside a PDF. A PDF made only of text and vector graphics may not get smaller. Flatten mode makes the smallest files but turns pages into images. A result is never larger than the original.
- **Unlock PDF** needs the password that opens the file; it can't guess unknown passwords. Certificate or DRM-locked PDFs aren't supported. If a file's structure can't be decrypted directly, its pages are rebuilt as images.
- **OCR** accuracy depends on scan quality; pick only the languages in the document. Urdu is recognised as text but not added to searchable PDFs.
- **Copying Hindi out of PDFs:** PDF.js-based viewers (Firefox) may show some vowel signs out of order. DocStock's PDF → Text and PDF → Word tools fix the common cases.
- **Hindi typing** follows Hinglish habits in smart mode; turn it off for exact control of joined letters.
- **Word ↔ PDF:** text, headings, lists, tables and inline images carry over. Exact fonts, columns and page layout do not.
- **Video tools** use the browser's MediaRecorder and run in real time. Keep the tab open while they run.
- **Large phone photos:** on iPhone, photos above about 16 megapixels are processed at a reduced size, because Safari limits canvas size.
- Works best in current versions of Chrome, Edge, Firefox and Safari.

## License

DocStock is released under the [MIT License](LICENSE). The libraries and fonts it loads from CDNs are not part of this repository and keep their own licenses; see each project's page linked above.
