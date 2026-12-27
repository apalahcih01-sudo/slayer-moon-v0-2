# Slayer Moon

Game action RPG 2D mandiri (single-file HTML5 Canvas) karya **Koyashii**, siap dijalankan langsung di browser, **Android APK**, **GitHub Pages**, **PWABuilder**, maupun **itch.io**.

## Struktur Repositori

- `index.html` — Game lengkap (HTML + CSS + Vanilla JS tanpa build step), 4 karakter (`Default`, `Topi Sawah`, `Tengkorak Ungu`, `Beast`), Chapter 1–4 terbuka (termasuk Twin/Mirror Boss di `2-10`, Lich Boss di `3-10`, dan Eclipse Dragon Boss di `4-10`), Bahasa `ID / JP / EN`, Web Audio limiter + boost mobile, Vehicles Garage (5 mount), Pistol Ally, Side Quest, dan registrasi Service Worker `./sw.js`.
- `manifest.json` — Konfigurasi PWA (`start_url: "./"`, `scope: "./"`, `orientation: "landscape"`, theme `#090b12`).
- `sw.js` — Service worker offline-first dengan cache `./`, `./index.html`, `./manifest.json`, dan `./icons/*`.
- `icons/` — Berisi `icon.svg`, `icon-192.png`, `icon-512.png`, dan `icon-512-maskable.png`.
- `capacitor.config.json` & `.github/workflows/android-apk.yml` — Pipeline otomatis pembuat file **`SlayerMoon-debug.apk`** langsung di GitHub Actions.

## Cara Build APK Android

### Cara 1 — Otomatis via GitHub Actions (Direkomendasikan, tanpa install Android Studio)

1. Push / upload semua file repositori ini ke branch `main` di GitHub (pastikan `index.html`, `manifest.json`, `sw.js`, `icons/`, `capacitor.config.json`, dan `.github/workflows/android-apk.yml` ikut ter-upload).
2. Buka tab **Actions** di repository GitHub kamu, lalu pilih workflow **Build Android APK** (jalan otomatis setiap push, atau klik **Run workflow**).
3. Setelah selesai (tanda centang hijau), scroll ke bagian **Artifacts** dan unduh **`slayer-moon-apk`** (berisi `SlayerMoon-debug.apk` siap install di Android — mode *sensorLandscape* & offline WebView).

> Catatan: APK debug siap langsung di-install di HP Android (aktifkan *Install unknown apps* jika diminta). Untuk publikasi Play Store, gunakan keystore release atau Cara 2 (PWABuilder).

### Cara 2 — GitHub Pages → PWABuilder (TWA / Play Store)

1. Di GitHub: buka **Settings → Pages → Source**, pilih **Deploy from a branch**, branch `main` folder `/ (root)`, lalu klik **Save**.
2. Salin URL HTTPS `https://<username>.github.io/<nama-repo>/`.
3. Buka `https://www.pwabuilder.com/`, tempel URL tersebut, klik **Start**.
4. Pastikan **Manifest**, **Service Worker**, dan **Icons** hijau, lalu klik **Package for Stores → Android (Trusted Web Activity)** → isi Package ID unik (contoh: `com.koyashii.slayermoon`) → **Generate Package**.

## Cara Membuat Ulang Icon PNG (`192x192` & `512x512`)

Icon PNG (`icons/icon-192.png`, `icons/icon-512.png`, `icons/icon-512-maskable.png`) sudah tersedia siap pakai di repo ini. Jika ingin regenerate dari `icons/icon.svg`:

- **Inkscape CLI**:
  ```bash
  inkscape icons/icon.svg -w 192 -h 192 -o icons/icon-192.png
  inkscape icons/icon.svg -w 512 -h 512 -o icons/icon-512.png
  ```
- **ImageMagick**:
  ```bash
  magick icons/icon.svg -resize 192x192 icons/icon-192.png
  magick icons/icon.svg -resize 512x512 icons/icon-512.png
  ```
- **Browser / Online Converter**:
  Buka `icons/icon.svg` di Figma, Squoosh, atau CloudConvert, lalu ekspor ke PNG ukuran `192×192` dan `512×512`. Untuk `icon-512-maskable.png`, sisakan margin aman ±12–15% di sekitar objek utama agar tidak terpotong oleh bentuk ikon Android.

## Link Dukungan (Opsional)

Secara default, `SUPPORT_LINKS` di `index.html` dibiarkan kosong (`""`) / belum dikonfigurasi. Isi URL Saweria, Ko-fi, atau Trakteer milikmu jika ingin mengaktifkannya di menu **Guide & Credits**.

---
**Creator:** Koyashii
