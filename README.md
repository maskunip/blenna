# Aplikasi UMKM FnB

Catatan penjualan, belanja, pemakaian, stok, opname, laba rugi, dan neraca untuk usaha makanan rumahan. Dibuka dari browser HP, bisa dipasang seperti aplikasi, dan tetap jalan tanpa internet.

Kode ada di GitHub. Data ada di HP dan di Google Spreadsheet milik Anda, tidak di GitHub.

> **Jangan unggah file data ke repository ini.** File `data-awal-dari-excel.json` dan file cadangan berisi angka usaha dan nama pembeli. Repository publik bisa dibaca siapa saja.

## Pasang (sekali saja, lebih mudah dari komputer)

### 1. Taruh aplikasi di GitHub

1. Buat repository baru di GitHub, misalnya `umkm-fnb`. Pilih **Public**, karena GitHub Pages versi gratis hanya untuk repository publik.
2. Ekstrak zip, buka foldernya, lalu seret **semua isinya** ke halaman **Add file > Upload files**. `index.html` harus berada di halaman depan repository, bukan di dalam folder lain.
3. Tekan **Commit changes**.
4. Buka **Settings > Pages**. Di **Source** pilih **Deploy from a branch**, lalu branch `main` dan folder `/ (root)`. Tekan **Save**.
5. Tunggu beberapa menit. Alamatnya menjadi `https://NAMA-ANDA.github.io/umkm-fnb/`.

### 2. Buat spreadsheet

1. Buat Google Spreadsheet kosong. Tab dan kolomnya dibuat otomatis.
2. Buka **Ekstensi > Apps Script**. Hapus isi yang ada, tempel seluruh isi [`google-sheet/Kode.gs`](google-sheet/Kode.gs), lalu simpan.
3. Pilih fungsi **siapkan** di bagian atas, tekan **Jalankan**, dan izinkan aksesnya. Kalau muncul peringatan aplikasi belum diverifikasi, itu karena skripnya milik Anda sendiri. Pilih **Lanjutan**, lalu buka proyeknya.
4. **Kode akses** muncul di log eksekusi. Nanti bisa dilihat lagi di spreadsheet lewat menu **Aplikasi UMKM > Lihat kode akses** (muat ulang halaman kalau menunya belum ada).
5. Tekan **Terapkan > Deployment baru**, pilih jenis **Aplikasi web**, lalu isi:
   - Jalankan sebagai: **Saya**
   - Yang memiliki akses: **Siapa saja** (bukan "Siapa saja yang memiliki Akun Google")
6. Salin **URL aplikasi web** yang berakhiran `/exec`.

"Siapa saja" berarti alamatnya bisa dihubungi tanpa login Google. Data tetap hanya keluar kalau kode aksesnya benar, jadi jangan bagikan kode itu.

### 3. Masuk dari HP

1. Isi alamat `/exec` Anda di `js/setelan.js`.
2. Buka alamat aplikasi, lalu isi kata sandi (kode akses). Cukup sekali di tiap perangkat.
3. Data lama dimasukkan lewat **Pengaturan > Masukkan file**, cukup di satu perangkat.

Mengganti kata sandi: di Apps Script buka **Setelan project > Properti skrip**, ubah nilai `KODE`. Pakai minimal 10 karakter. Tidak perlu deployment baru. Jangan pernah menaruh kata sandi di repository ini.

### 4. Foto struk (opsional)

1. Di Apps Script buka **Setelan project > Properti skrip**, tambahkan `CLAUDE_KEY` dan/atau `GEMINI_KEY`. Claude dipakai lebih dulu, Gemini jadi cadangan.
2. Ganti isi skrip dengan `google-sheet/Kode.gs` terbaru, simpan, lalu jalankan fungsi **tesAI** sekali dan izinkan aksesnya.
3. **Terapkan > Kelola deployment > Edit > Versi baru > Terapkan**. Alamatnya tetap sama.

Jangan pernah menaruh kunci AI di repository ini.

### 5. Pesan WhatsApp lewat Fonnte (opsional)

1. Di **Properti skrip** tambahkan `FONNTE_TOKEN` dan `WA_TUJUAN` (nomor penerima).
2. Pakai `google-sheet/Kode.gs` terbaru, simpan, lalu jalankan fungsi **pasangNotifikasi** sekali dan izinkan aksesnya.
3. Stok tipis dihitung dari resep: setelah dipakai satu resep, sisanya kurang dari 50% kebutuhan resep. Batas sendiri bisa diisi di **Pengaturan > Pengingat stok tipis**.

## Pakai sehari-hari

| Menu | Untuk apa |
|---|---|
| Laporan | Laba rugi dan neraca, sebulan atau setahun |
| Penjualan | Jumlah, harga, diskon, ongkir, subsidi, potongan, dan kemasan yang terpakai |
| Belanja | Beli bahan, beli kemasan, dan biaya usaha |
| Pakai | Bahan yang dipakai setiap produksi |
| Stok | Stok awal, belanja, dipakai, koreksi, stok akhir, dan harga rata-rata |
| Opname | Hitungan asli akhir bulan kalau berbeda dari catatan |
| HPP | Resep, HPP per pcs, margin, dan harga jual |

Tidak ada langkah tutup bulan. Stok akhir otomatis menjadi stok awal bulan berikutnya, termasuk kalau catatan lama diperbaiki.

## Cara menghitung

- Harga rata-rata = (nilai stok awal + belanja bulan itu) ÷ (jumlah awal + jumlah belanja)
- Stok akhir = stok awal + belanja − pemakaian, atau hasil opname kalau diisi
- HPP = nilai stok awal + belanja − nilai stok menurut catatan
- Selisih stok = nilai hasil opname − nilai stok menurut catatan, tampil di baris sendiri
- Laba bersih = omset − HPP + selisih stok − biaya penjualan − biaya usaha
- Omset = jumlah × harga + ongkir dari pembeli. Harga diisi **sebelum** diskon. Diskon, subsidi ongkir, dan potongan dikurangkan di biaya penjualan.
- Kas di neraca = kas awal + semua uang masuk − semua uang keluar. Utang dan piutang belum dicatat.
- Stok minus dinilai Rp0 sampai belanjanya dicatat.

## Hal yang perlu diketahui

- Menghapus catatan sebaiknya dari aplikasi. Baris yang dihapus langsung di spreadsheet tidak ikut terhapus di HP.
- Mengubah atau menambah baris di spreadsheet boleh. Tanggal ditulis `2026-12-26` atau `26/12/2026`, dan kolom `kel` diisi `bahan` atau `kemasan`.
- Kalau dua HP mengubah catatan yang sama, perubahan terakhir yang dipakai.
- Kalau isi `Kode.gs` diperbarui: **Terapkan > Kelola deployment > Edit > Versi baru**. Alamatnya tetap sama.

## Isi repository

```
index.html              halaman utama
js/hitung.js            rumus stok, HPP, laba rugi, neraca
js/data.js              penyimpanan di HP dan sinkronisasi
js/layar.js             isi tiap menu
js/formulir.js          lembar isian
js/alat.js              format angka, tanggal, pesan
js/aplikasi.js          menu dan tombol
sw.js                   supaya terbuka tanpa internet
google-sheet/Kode.gs    ditempel di Apps Script, tidak dipakai GitHub
```

Huruf Bricolage Grotesque dan Figtree memakai lisensi SIL OFL, lihat `assets/fonts/LISENSI-OFL.txt`.
