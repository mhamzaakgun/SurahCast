# SurahCast — Word-by-Word Quran Player

<p align="center">
  <img src="public/og-image.png" alt="SurahCast — Word-by-Word Quran Player" width="100%" />
</p>

<p align="center">
  <a href="https://quran.mha.social"><strong>Live App: quran.mha.social</strong></a> ·
  <a href="#features">Features</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#quick-start-local-development">Quick Start</a> ·
  <a href="#türkçe-özet">Türkçe Özet</a>
</p>

**SurahCast** is a calm, zero-ad, distraction-free web & PWA Quran player featuring **53 reciters with 100% word-by-word millisecond synchronization**, **62 translations across 46 languages**, **Desktop Always-on-Top Mini Player**, **offline PWA listening**, **Ambient / TV Cinema Mode**, **8 matte eye-friendly themes** (including Kaaba Kiswah & Mushaf Parchment), **classic Mushaf crimson sacred-word highlighting**, and **16:9 HD Verse Share Cards**.

---

## Features

- **53 Reciters — 100% Word-by-Word Highlighting:** Every reciter in the catalog (`QDC`, `EveryAyah`, and `MP3Quran`) includes full-surah cumulative duration, gapless playback, click-any-word seeking, and 60fps millisecond word highlighting — including popular reciters (*Yasser Al-Dosari, Abdurrahman El Ussi, Islam Sobhi, Hazza Al-Balushi, Haitham Al-Dukhin, Abdullah Kamel, Salman Al-Utaybi, Badr Al-Turki, Noreen Muhammad Siddiq, Abdulaziz Az-Zahrani*).
- **62 Verified Translations Across 46 Languages + 10 Native UI Locales:** Full interface localization (Turkish, English, Arabic, German, French, Indonesian, Russian, Spanish, Urdu, Azerbaijani) and multi-language word-by-word hover meanings.
- **8 Eye-Friendly Matte Themes & 6 Arabic Calligraphy Fonts:** *Kaaba (Kiswah), Pure Black (OLED), Midnight, Emerald, Espresso, Burgundy, Mushaf Parchment,* and *Ivory* — paired with *Scheherazade New, KFGQPC Uthman Taha, Me Quran, Amiri Quran, IndoPak Nastaleeq,* and *Noto Naskh Arabic*, plus separate Arabic & Translation size controls.
- **Classic Mushaf Crimson Highlighting:** Traditional Mushaf crimson ink highlighting for *Lafzatullah* (`الله / لله / بالله / اللهم...`), *Rabb* (`رب / ربنا / ربي / ربكم...`), *Ar-Rahman* (`الرحمن`), and *Al-Quran* (`القرءان`) — toggleable in Settings.
- **Offline PWA Cache:** Save any surah (audio + script + word timings + translation) directly into device Cache Storage with local `blob:` playback & HTTP `206 Partial Content` range seeking for uninterrupted offline listening.
- **Desktop Floating Mini Player & Ambient / TV Cinema Mode:** Pop out an always-on-top Document Picture-in-Picture desktop mini player with live word highlighting and controls while working in other apps, or switch to full-screen Ambient Mode with live clock, Hijri + Gregorian date, Screen Wake Lock, Media Session controls, and AirPlay/Chromecast audio picker support.
- **Smart Long-Verse Chunking & Custom Queue:** Automatically splits long verses (such as *Al-Baqarah 2:282*) at natural Waqf pauses into calm 1–2 line screens, plus custom repeat playlists (e.g., *3× Ya-Sin + 5× Al-Ikhlas*), deep URL routing (`/2/255`), and 16:9 HD PNG Verse Card export.
- **Responsive Mobile Portrait & Landscape:** Purpose-built layouts for both vertical phones (`390×844`) and rotated landscape phones (`844×390`, `667×375`) with drag-to-scroll ayah navigation.

---

## Screenshots

| Kaaba (Kiswah) Theme | Mushaf Parchment Theme |
| :---: | :---: |
| ![Kaaba Theme](docs/screenshots/kaaba-theme.png) | ![Mushaf Theme](docs/screenshots/mushaf-theme.png) |

| Ambient / TV Cinema Mode | Mobile Landscape (`844×390`) |
| :---: | :---: |
| ![Ambient TV Mode](docs/screenshots/ambient-tv.png) | ![Mobile Landscape](docs/screenshots/landscape-mobile.png) |

---

## Architecture & Tech Stack

- **Frontend:** React 19, TypeScript 5.7, Vite 6, Lucide Icons, pure CSS design tokens (zero runtime CSS-in-JS overhead)
- **Audio & Sync Engines:** Dual-slot `GaplessAyahPlayer` (`src/lib/ayahPlayer.ts`) + chapter-stream 60fps `requestAnimationFrame` word sync (`src/lib/syncEngine.ts`)
- **Edge & Persistence:** Cloudflare Workers Static Assets + Cloudflare D1 (`worker/index.ts`, `worker/schema.sql`) for anonymous issue reports (`/api/report`) and strict allowlisted CORS audio caching (`/api/offline-audio`)
- **Offline PWA:** Custom Service Worker (`public/sw.js`) with HTTP `206` range slicing + Cache Storage `blob:` URL resolver (`src/lib/offlineCache.ts`)

---

## Quick Start (Local Development)

```bash
git clone https://github.com/mhamzaakgun/SurahCast.git
cd SurahCast
npm install
npm run dev
```

Open `http://localhost:5173`.

---

## Data, Audio & Font Attributions

- **Quranic Script & Word Meanings:** [Quran.com / Quran Foundation API](https://quran.com) & King Fahd Glorious Quran Printing Complex (KFGQPC Uthmanic Hafs).
- **Audio Recitations:** [Quran.com CDN (QDC)](https://quran.com), [EveryAyah.com](https://everyayah.com), and [MP3Quran.net](https://mp3quran.net).
- **Translations:** [fawazahmed0/quran-api](https://github.com/fawazahmed0/quran-api) (62 verified translations across 46 languages).
- **Calligraphy Fonts:** Scheherazade New (SIL OFL), KFGQPC Uthman Taha Naskh, Me Quran, Amiri Quran (SIL OFL), Al Qalam Quran, and Noto Naskh Arabic (SIL OFL).

---

## Türkçe Özet

**SurahCast** ([quran.mha.social](https://quran.mha.social)), reklamsız, takipçisiz, **53 hafızın tamamında %100 kelime takipli** ve **46 dilde 62 mealli** açık kaynak Kur'an-ı Kerim dinleme uygulamasıdır.

- **Öne çıkanlar:** Kâbe (Kisve-i Şerîfe) dâhil 8 mat tema, 6 Arapça hat, klasik Mushaf kırmızı vurgusu (*Allah, Rab, Rahmân, Kur'an*), masaüstü üstte kalan mini oynatıcı, çevrimdışı PWA dinleme, TV/ikinci ekran için saat & Hicri tarihli Ambient Modu, özel dinleme sırası (*3× Yâsîn + 5× İhlâs*), `/2/255` derin link desteği ve 16:9 HD ayet paylaşım kartı.
- **Katkı:** Hata bildirimi, yeni dil/çeviri veya yeni hafız kelime senkronu için [CONTRIBUTING.md](CONTRIBUTING.md) dosyasına göz atabilirsiniz.

---

## License

Released under the [MIT License](LICENSE).
