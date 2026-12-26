/**
 * Penghubung Aplikasi UMKM FnB dengan Google Spreadsheet.
 *
 * Cara pasang ada di README.md. Ringkasnya:
 *   1. Tempel semua isi file ini di Ekstensi > Apps Script, lalu simpan.
 *   2. Jalankan fungsi "siapkan" satu kali dan izinkan aksesnya.
 *   3. Terapkan > Deployment baru > Aplikasi web.
 *
 * Tab dibuat otomatis. Kolom id, ubah, srv, dan hapus dipakai aplikasi, jangan diubah.
 */

var KOLOM = {
  Penjualan: ['id', 'tgl', 'pembeli', 'kanal', 'pcs', 'harga', 'diskon', 'ongkir', 'subsidi', 'lain', 'cat'],
  Pembelian: ['id', 'tgl', 'kel', 'nama', 'merk', 'qty', 'total', 'cat'],
  Pemakaian: ['id', 'tgl', 'kel', 'nama', 'qty', 'cat', 'jual'],
  Biaya: ['id', 'tgl', 'jenis', 'nama', 'merk', 'qty', 'total'],
  Opname: ['id', 'bulan', 'kel', 'nama', 'fisik', 'cat'],
  StokAwal: ['id', 'bulan', 'kel', 'nama', 'qty', 'nilai'],
  Master: ['id', 'kel', 'nama', 'satuan'],
  Pengaturan: ['id', 'nilai']
};
var ANGKA = ['pcs', 'harga', 'diskon', 'ongkir', 'subsidi', 'lain', 'qty', 'total', 'fisik', 'nilai'];
var SISTEM = ['ubah', 'srv', 'hapus'];

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Aplikasi UMKM')
    .addItem('Lihat kode akses', 'lihatKode')
    .addItem('Ganti kode akses', 'gantiKode')
    .addToUi();
}

function siapkan() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(KOLOM).forEach(function (tab) { lembar_(ss, tab); });
  var kosong = ss.getSheets().filter(function (s) { return !KOLOM[s.getName()] && s.getLastRow() === 0; });
  if (ss.getSheets().length > kosong.length) kosong.forEach(function (s) { ss.deleteSheet(s); });
  Logger.log('Selesai. Kode akses: ' + kode_());
}

function lihatKode() {
  SpreadsheetApp.getUi().alert('Kode akses', kode_(), SpreadsheetApp.getUi().ButtonSet.OK);
}

function gantiKode() {
  PropertiesService.getScriptProperties().deleteProperty('KODE');
  SpreadsheetApp.getUi().alert('Kode akses baru', kode_() + '\n\nMasukkan ulang di semua HP.', SpreadsheetApp.getUi().ButtonSet.OK);
}

function doGet() {
  return ContentService.createTextOutput('Aplikasi UMKM aktif. Tempel alamat ini di menu Pengaturan aplikasi.');
}

function doPost(e) {
  try {
    var isi = JSON.parse(e.postData.contents);
    if (!isi.kode || isi.kode !== kode_()) return balas_({ ok: false, pesan: 'Kode akses salah' });
    if (isi.aksi === 'cek') return balas_({ ok: true });
    if (isi.aksi === 'sync') return balas_(sync_(isi));
    return balas_({ ok: false, pesan: 'Perintah tidak dikenal' });
  } catch (err) {
    return balas_({ ok: false, pesan: 'Spreadsheet: ' + err.message });
  }
}

/** Baris yang diketik langsung di spreadsheet ikut terbaca aplikasi. */
function onEdit(e) {
  var sh = e.range.getSheet(), nama = sh.getName();
  if (!KOLOM[nama]) return;
  var kol = KOLOM[nama].concat(SISTEM), kini = Date.now();
  var awal = Math.max(2, e.range.getRow()), akhir = e.range.getLastRow();
  if (akhir < awal) return;
  var area = sh.getRange(awal, 1, akhir - awal + 1, kol.length), v = area.getValues();
  v.forEach(function (b, i) {
    var berisi = KOLOM[nama].slice(1).some(function (_, j) { return b[j + 1] !== ''; });
    if (!berisi) return;
    if (b[0] === '') b[0] = 's' + kini.toString(36) + i.toString(36);
    b[kol.indexOf('ubah')] = kini;
    b[kol.indexOf('srv')] = kini;
    if (b[kol.indexOf('hapus')] === '') b[kol.indexOf('hapus')] = 0;
    sh.getRange(awal + i, 1).setValue(b[0]);
    sh.getRange(awal + i, kol.indexOf('ubah') + 1, 1, 3).setValues([b.slice(kol.indexOf('ubah'))]);
  });
}

// ---------------------------------------------------------------- bagian dalam

function balas_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function kode_() {
  var p = PropertiesService.getScriptProperties(), k = p.getProperty('KODE');
  if (!k) {
    k = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
    p.setProperty('KODE', k);
  }
  return k;
}

function lembar_(ss, tab) {
  var kol = KOLOM[tab].concat(SISTEM), sh = ss.getSheetByName(tab);
  if (sh) return sh;
  sh = ss.insertSheet(tab);
  // Semua kolom selain angka disimpan sebagai teks supaya tanggal tidak terbalik hari dan bulannya.
  kol.forEach(function (k, i) {
    if (ANGKA.indexOf(k) < 0 && SISTEM.indexOf(k) < 0 || tab === 'Pengaturan' && k === 'nilai') {
      sh.getRange(1, i + 1, sh.getMaxRows(), 1).setNumberFormat('@');
    }
  });
  sh.getRange(1, 1, 1, kol.length).setValues([kol]).setFontWeight('bold');
  sh.setFrozenRows(1);
  sh.hideColumns(1);
  sh.hideColumns(kol.length - SISTEM.length + 1, SISTEM.length);
  return sh;
}

function baca_(sh, tab) {
  var kol = KOLOM[tab].concat(SISTEM), n = sh.getLastRow() - 1;
  return n > 0 ? sh.getRange(2, 1, n, kol.length).getValues() : [];
}

function jadiObjek_(tab, b) {
  var o = { tab: tab };
  KOLOM[tab].concat(SISTEM).forEach(function (k, i) {
    var x = b[i];
    if (k === 'srv') return;
    if (x instanceof Date) x = Utilities.formatDate(x, SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(), k === 'bulan' ? 'yyyy-MM' : 'yyyy-MM-dd');
    if (k === 'tgl') x = tanggal_(x);
    if (typeof x === 'string') x = x.trim();
    if (k === 'ubah' || k === 'hapus') x = Number(x) || 0;
    o[k] = x;
  });
  return o;
}

/** Terima juga 05/02/2026 (hari/bulan/tahun) kalau diketik manual. */
function tanggal_(x) {
  var m = String(x).match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : String(x);
}

/** Teks yang diawali "=" diberi spasi supaya tidak berubah menjadi rumus. */
function aman_(x) {
  if (x === undefined || x === null) return '';
  return typeof x === 'string' && x.charAt(0) === '=' ? ' ' + x : x;
}

function sync_(isi) {
  var kunci = LockService.getScriptLock();
  kunci.waitLock(25000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet(), p = PropertiesService.getScriptProperties();
    var kursor = Math.max(Date.now(), (Number(p.getProperty('KURSOR')) || 0) + 1);
    var sejak = Number(isi.sejak) || 0, perTab = {}, dikirim = {}, keluar = [];

    (isi.ubahan || []).forEach(function (r) {
      if (!KOLOM[r.tab] || !r.id) return;
      (perTab[r.tab] = perTab[r.tab] || []).push(r);
    });

    Object.keys(KOLOM).forEach(function (tab) {
      var sh = lembar_(ss, tab), kol = KOLOM[tab].concat(SISTEM), data = baca_(sh, tab);
      var iu = kol.indexOf('ubah'), is = kol.indexOf('srv'), posisi = {};
      data.forEach(function (b, i) { if (b[0] !== '') posisi[b[0]] = i; });

      var baru = [], ganti = [];
      (perTab[tab] || []).forEach(function (r) {
        var i = posisi[r.id];
        if (i !== undefined && i < data.length && Number(data[i][iu]) > Number(r.ubah)) {
          keluar.push(jadiObjek_(tab, data[i]));      // versi spreadsheet lebih baru, kirim balik ke HP
          dikirim[r.id] = 1; return;
        }
        var b = kol.map(function (k) { return k === 'srv' ? kursor : aman_(k === 'hapus' ? (r.hapus ? 1 : 0) : r[k]); });
        dikirim[r.id] = 1;
        if (i === undefined) baru.push(b); else { data[i] = b; ganti.push(i); }
      });

      if (ganti.length > 25) sh.getRange(2, 1, data.length, kol.length).setValues(data);
      else ganti.forEach(function (i) { sh.getRange(i + 2, 1, 1, kol.length).setValues([data[i]]); });
      if (baru.length) {
        var kurang = sh.getLastRow() + baru.length - sh.getMaxRows();
        if (kurang > 0) sh.insertRowsAfter(sh.getMaxRows(), kurang + 200);
        sh.getRange(sh.getLastRow() + 1, 1, baru.length, kol.length).setValues(baru);
      }
      data.forEach(function (b) {
        if (b[0] !== '' && Number(b[is]) > sejak && !dikirim[b[0]]) keluar.push(jadiObjek_(tab, b));
      });
    });

    SpreadsheetApp.flush();
    p.setProperty('KURSOR', String(kursor));
    return { ok: true, kursor: kursor, ubahan: keluar };
  } finally {
    kunci.releaseLock();
  }
}
