# Spiderlist — Todo Harian

Aplikasi todo berbahasa Indonesia dengan antarmuka merah bergaya high-tech. Data disimpan dalam Google Sheets dan diakses melalui Google Apps Script.

> **Tanpa login:** semua pengunjung aplikasi berbagi satu daftar tugas dan dapat melihat, menambah, mengubah, serta menghapus tugas. Jangan gunakan untuk data pribadi atau sensitif.
>
> Tugas yang pernah tersimpan di `localStorage` browser sebelum integrasi ini tidak otomatis dipindahkan ke spreadsheet.

## Integrasi Google Sheets

1. Buat Google Spreadsheet baru, lalu buka **Extensions → Apps Script**.
2. Ganti isi `Code.gs` dengan kode dari file [`code.gs`](./code.gs), lalu simpan.
3. Di Apps Script buka **Project Settings → Script Properties** dan tambahkan:
   - `API_TOKEN` — token acak panjang. Buat dari terminal dengan:
     ```bash
     node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
     ```
4. Pilih fungsi `setup` di editor Apps Script dan klik **Run**. Setujui izin yang diminta. Fungsi ini membuat tab `Tasks` dan menyimpan ID spreadsheet.
5. Klik **Deploy → New deployment → Web app**. Pilih **Execute as: Me** dan **Who has access: Anyone**, lalu deploy dan salin URL yang berakhiran `/exec`.
6. Di folder proyek, salin `.env.example` menjadi `.env.local`, kemudian isi:
   ```env
   APPS_SCRIPT_URL=https://script.google.com/macros/s/DEPLOYMENT_ID/exec
   APPS_SCRIPT_TOKEN=token-yang-sama-dengan-API_TOKEN
   ```
   Simpan file tersebut di server saja; jangan kirim token ke browser atau commit `.env.local`.
7. Restart Next.js:
   ```bash
   npm run dev
   ```

Kolom tab `Tasks`: `id`, `title`, `priority`, `completed`, `createdAt`. Saat mengubah kode Apps Script setelah deployment, buka **Deploy → Manage deployments → Edit → New version → Deploy**.

Apps Script menerima akses web publik agar server Next.js dapat memanggilnya, tetapi memeriksa `API_TOKEN`. API Next.js menyimpan token di server dan tidak mengirimkannya ke browser. Karena login tidak digunakan, endpoint aplikasi tetap membolehkan pengunjung mengubah daftar bersama.

## Menjalankan aplikasi

```bash
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).

## Fitur

- Tambah tugas dengan prioritas rendah, normal, atau tinggi.
- Tandai selesai, hapus tugas, dan bersihkan tugas yang sudah selesai.
- Cari tugas dan filter daftar berdasarkan status.
- Data dibaca dan disimpan bersama di Google Sheets.
- Layout responsif untuk desktop dan perangkat seluler.

Periksa kode dengan `npm run lint` dan buat production build dengan `npm run build`.
