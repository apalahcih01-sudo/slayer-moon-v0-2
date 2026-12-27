# Slayer Moon

Game action RPG 2D mandiri (single-file HTML5 Canvas) karya **Koyashii**, siap dijalankan langsung di browser, **GitHub Pages**, **PWABuilder (APK/Android)**, maupun **itch.io**.

## Struktur Repositori

- `index.html` — Game lengkap (HTML + CSS + Vanilla JS tanpa build step), 4 karakter (`Default`, `Topi Sawah`, `Tengkorak Ungu`, `Beast`), Chapter 1–4 terbuka (termasuk Twin/Mirror Boss di `2-10`, Lich Boss di `3-10`, dan Eclipse Dragon Boss di `4-10`), Bahasa `ID / JP / EN`, Web Audio limiter + boost mobile, Vehicles Garage (5 mount), Pistol Ally, Side Quest, dan registrasi Service Worker `./sw.js`.
- `manifest.json` — Konfigurasi PWA (`start_url: "./"`, `scope: "./"`, `orientation: "landscape"`, theme `#090b12`).
- `sw.js` — Service worker offline-first dengan cache `./`, `./index.html`, `./manifest.json`, dan `./icons/*`.
- `icons/` — Berisi `icon.svg`, `icon-192.png`, `icon-512.png`, dan `icon-512-maskable.png`.

## Cara Deploy GitHub Pages → PWABuilder (APK)

1. **Upload ke GitHub**: Buat repository publik baru di GitHub, lalu upload `index.html`, `manifest.json`, `sw.js`, folder `icons/`, dan `README.md` langsung di **root** repository.
2. **Aktifkan GitHub Pages**: Buka **Settings → Pages → Source**, pilih **Deploy from a branch**, branch `main` folder `/ (root)`, lalu klik **Save**.
3. **Salin URL HTTPS**: Tunggu ±1 menit sampai situs aktif di `https://<username>.github.io/<nama-repo>/`.
4. **Cek PWA & Build APK di PWABuilder**:
   - Buka `https://www.pwabuilder.com/`
   - Tempel URL GitHub Pages kamu lalu klik **Start**
   - Pastikan **Manifest**, **Service Worker**, dan **Icons** hijau
   - Klik **Package for Stores → Android (Trusted Web Activity)** → isi Package ID unik (contoh: `com.koyashii.slayermoon`) → klik **Generate Package** untuk mengunduh APK / AAB.

## Cara Membuat Ulang Icon PNG (`192x192` & `512x512`)

Icon PNG (`icons/icon-192.png`, `icons/icon-512.png`, `icons/icon-512-maskable.png`) sudah tersedia siap pakai di repo ini. Jika ingin regenerate dari `icons/icon.svg`:

- **Opsi 1 — Inkscape CLI**:
  ```bash
  inkscape icons/icon.svg -w 192 -h 192 -o icons/icon-192.png
  inkscape icons/icon.svg -w 512 -h 512 -o icons/icon-512.png
  ```
- **Opsi 2 — ImageMagick**:
  ```bash
  magick icons/icon.svg -resize 192x192 icons/icon-192.png
  magick icons/icon.svg -resize 512x512 icons/icon-512.png
  ```
- **Opsi 3 — Browser / Online Converter**:
  Buka `icons/icon.svg` di Figma, Squoosh, atau CloudConvert, lalu ekspor ke PNG ukuran `192×192` dan `512×512`. Untuk `icon-512-maskable.png`, sisakan margin aman ±12–15% di sekitar objek utama agar tidak terpotong oleh bentuk ikon Android.

## Link Dukungan (Opsional)

Secara default, `SUPPORT_LINKS` di `index.html` dibiarkan kosong (`""`) / belum dikonfigurasi. Isi URL Saweria, Ko-fi, atau Trakteer milikmu jika ingin mengaktifkannya di menu **Guide & Credits**.

---
**Creator:** Koyashii
