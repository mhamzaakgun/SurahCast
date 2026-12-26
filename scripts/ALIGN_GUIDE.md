# Kelime Takipli Hizalama Rehberi (Forced Alignment)

Bu rehber, katalogdaki herhangi bir **EveryAyah** karisini (`ayah-sync`) ücretsiz **MMS-300m CTC Forced Alignment** modeliyle **kelime takipli (`word-sync`)** hâle getirmek veya eksik tek bir sureyi tamamlamak için kullanılır.

> **Kaynak Atfı (CC BY 4.0):** Hazır EveryAyah zamanlamaları [Quran Word Timings (`github.com/muslimappuz/quran-word-timings`)](https://github.com/muslimappuz/quran-word-timings) veri setinden alınıp `scripts/import-quran-align.mjs` ile Quran.com API v4 kelime pozisyonlarına birebir eşlenmiştir.

---

## 1. Hangi Kari İçin Ne Zaman Çalıştırılır?

- **Yeni veya henüz hizalanmamış bir EveryAyah karisi için** (ör. `ea-ayman-sowaid` / `Ayman_Sowaid_64kbps`): Tüm sureleri (`1-114`) ya da önce test amaçlı Yâsîn Suresini (`36`) hizalayın.
- **Tek surelik tamamlama için:** Hazır veri setinde tam sure kaydından ayrıldığı için atlanan tek sureleri birebir EveryAyah MP3'üne göre hizalamak isterseniz:
  - Saad Al-Ghamdi (`Ghamadi_40kbps`) → `--surahs 3`
  - Fares Abbad (`Fares_Abbad_64kbps`) → `--surahs 98`
  - Ahmed Al-Ajmy (`Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net`) → `--surahs 9`
  - Ali Jaber (`Ali_Jaber_64kbps`) → `--surahs 19`

Script her sureden sonra `public/data/ea-timings/{reciterId}.json` dosyasını otomatik kaydeder; bağlantı kesilse bile kaldığı sureden devam eder.

---

## 2. Ücretsiz Google Colab (T4 GPU) ile Tek Tıkta Çalıştırma (Önerilen)

GPU üzerinde tüm Kur'an (114 sure / 6.236 ayet) yaklaşık **15–20 dakika**, tek başına Yâsîn Suresi ise **~15 saniye** sürer.

1. [Google Colab](https://colab.research.google.com/) açın ve yeni bir not defteri oluşturun.
2. Üst menüden **Çalışma Zamanı → Çalışma zamanı türünü değiştir → T4 GPU** seçin.
3. İlk hücreye bağımlılıkları kurun:

```bash
!apt-get -qq update && apt-get -qq install -y ffmpeg
!pip install -q torch torchaudio git+https://github.com/MahmoudAshraf97/ctc-forced-aligner.git
```

4. `scripts/align-reciter.py` dosyasını Colab dosya paneline yükleyin (veya deponuzu klonlayın) ve çalıştırın:

```bash
# Örnek 1: Sadece Yâsîn Suresini 15 saniyede test et
!python scripts/align-reciter.py \
  --reciter-id ea-ayman-sowaid \
  --folder Ayman_Sowaid_64kbps \
  --surahs 36

# Örnek 2: Tüm Kur'an (1-114)
!python scripts/align-reciter.py \
  --reciter-id ea-ayman-sowaid \
  --folder Ayman_Sowaid_64kbps \
  --surahs 1-114
```

5. Oluşan `public/data/ea-timings/ea-ayman-sowaid.json` dosyasını indirip projenizdeki `quran-focus/public/data/ea-timings/` klasörüne koyun.
6. `public/data/reciters.json` içindeki ilgili karide şu alanların güncellendiğini doğrulayın (yerelde çalıştırıldığında script bunu otomatik yapar):

```json
{
  "id": "ea-ayman-sowaid",
  "mode": "word-sync",
  "everyAyahFolder": "Ayman_Sowaid_64kbps",
  "eaTimingFile": "./data/ea-timings/ea-ayman-sowaid.json",
  "recordingNote": "Tecvid Üstadı · Kelime Takipli (EveryAyah)"
}
```

---

## 3. Yerel Bilgisayarda Çalıştırma (Windows / macOS / Linux)

### Ön Gereksinimler
- Python 3.10+
- `ffmpeg` (`winget install Gyan.FFmpeg` veya `brew install ffmpeg`)

### Kurulum

```bash
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install torch torchaudio git+https://github.com/MahmoudAshraf97/ctc-forced-aligner.git
```

### Çalıştırma

```bash
# 1. Hızlı doğrulama (Yâsîn Suresi, ~30 sn CPU / ~15 sn GPU)
python scripts/align-reciter.py \
  --reciter-id ea-ayman-sowaid \
  --folder Ayman_Sowaid_64kbps \
  --surahs 36

# 2. Tüm 114 sure (kaldığı yerden devam eder)
python scripts/align-reciter.py \
  --reciter-id ea-ayman-sowaid \
  --folder Ayman_Sowaid_64kbps \
  --surahs 1-114

# 3. Örnek: Saad Al-Ghamdi için eksik 3. sureyi (Âl-i İmrân) ekle
python scripts/align-reciter.py \
  --reciter-id ea-saad-alghamdi \
  --folder Ghamadi_40kbps \
  --surahs 3
```

---

## 4. Çıktı Formatı ve Doğrulama

Üretilen her dosya (`public/data/ea-timings/{reciterId}.json`) uygulama motorunun beklediği kompakt şemaya birebir uyar:

```json
{
  "36": {
    "1": [[1, 1632, 1920]],
    "2": [[1, 0, 898], [2, 948, 2298]]
  }
}
```

- Her öğe `[kelimePozisyonu1Tabanlı, başlangıçMs, bitişMs]` şeklindedir.
- `kelimePozisyonu1Tabanlı` doğrudan **Quran.com API v4** (`verse.words[i].position`) ile 1'e 1 eşleşir; `يَـٰقَوْمِ`, `يَـٰلَيْتَ`, `إِلْ يَاسِينَ` gibi birleşik Osmanî kelimelerde kayma oluşmaz.
- Hazır 18 EveryAyah karisini baştan indirmek ve doğrulamak için:

```bash
node scripts/import-quran-align.mjs
```
