/*
 * Penyimpanan di HP (IndexedDB) dan sinkronisasi ke Google Spreadsheet.
 * Semua catatan disimpan di HP dulu, jadi aplikasi tetap jalan tanpa internet.
 */
(function () {
  'use strict';

  var TAB = ['Master', 'StokAwal', 'Pembelian', 'Pemakaian', 'Penjualan', 'Biaya', 'Opname', 'Pengaturan'];
  var semua = new Map();       // id -> catatan (termasuk yang dihapus, supaya ikut tersinkron)
  var db = null, cacheHitung = null, cacheButuh = null, pendengar = [], timerSync = null;
  var status = { jenis: 'lokal', pesan: '' };

  // ---------- pengaturan kecil per HP ----------
  function lokal(k, v) {
    try {
      if (v === undefined) return localStorage.getItem('umkm.' + k) || '';
      if (v === null) localStorage.removeItem('umkm.' + k); else localStorage.setItem('umkm.' + k, v);
    } catch (e) { /* mode privat: abaikan */ }
    return '';
  }

  // ---------- IndexedDB ----------
  function buka() {
    return new Promise(function (ok, gagal) {
      var q = indexedDB.open('umkm-fnb', 1);
      q.onupgradeneeded = function () { q.result.createObjectStore('catatan', { keyPath: 'id' }); };
      q.onsuccess = function () { db = q.result; ok(); };
      q.onerror = function () { gagal(q.error); };
    });
  }
  function tulis(daftar) {
    return new Promise(function (ok, gagal) {
      var t = db.transaction('catatan', 'readwrite'), s = t.objectStore('catatan');
      daftar.forEach(function (r) { s.put(r); });
      t.oncomplete = function () { ok(); };
      t.onerror = t.onabort = function () { gagal(t.error || new Error('Penyimpanan penuh')); };
    });
  }
  function mulai() {
    return buka().then(function () {
      return new Promise(function (ok, gagal) {
        var q = db.transaction('catatan').objectStore('catatan').getAll();
        q.onsuccess = function () { q.result.forEach(function (r) { semua.set(r.id, r); }); ok(); };
        q.onerror = function () { gagal(q.error); };
      });
    }).then(function () {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
      setStatus();
    });
  }

  // ---------- baca ----------
  function ambil(tab) {
    var h = [];
    semua.forEach(function (r) { if (r.tab === tab && !r.hapus) h.push(r); });
    return h;
  }
  // Baris yang diketik manual di spreadsheet bisa salah isi; jangan sampai merusak hitungan.
  function sah(r) {
    if ('tgl' in r && !/^\d{4}-\d{2}-\d{2}$/.test(r.tgl)) return false;
    if ('bulan' in r && !/^\d{4}-\d{2}$/.test(r.bulan)) return false;
    return !('kel' in r) || ((r.kel === 'bahan' || r.kel === 'kemasan') && !!r.nama);
  }
  function satu(id) { var r = semua.get(id); return r && !r.hapus ? r : null; }
  function atur(id) { var r = satu(id); return r ? r.nilai : ''; }
  function hitungan() {
    if (!cacheHitung) {
      var d = { kasAwal: atur('kas_awal') };
      TAB.forEach(function (t) { d[t] = ambil(t).filter(sah); });
      d.HargaBaru = hargaBaru();
      cacheHitung = Hitung.hitung(d);
    }
    return cacheHitung;
  }

  // ---------- resep ----------
  // Disimpan sebagai satu sel di tab Pengaturan, jadi skrip di spreadsheet tidak perlu dipasang ulang.
  function resep() {
    return ambil('Pengaturan').filter(function (r) { return r.id.indexOf('resep-') === 0; }).map(function (r) {
      try { var x = JSON.parse(r.nilai); x.id = r.id; return x.nama ? x : null; } catch (e) { return null; }
    }).filter(Boolean).sort(function (a, b) { return a.nama.localeCompare(b.nama, 'id'); });
  }
  function catatanResep(x) {
    var y = Object.assign({}, x); delete y.id;
    return { id: x.id || 'resep-' + idBaru(), tab: 'Pengaturan', nilai: JSON.stringify(y) };
  }
  // HPP selalu dihitung ulang dari harga stok saat ini, tidak pernah disimpan.
  function hppResep(x) {
    var peta = {}; resep().forEach(function (r) { peta[r.id] = r; });
    return Hitung.hitungResep(x, hargaStok, function (id) { return peta[id]; });
  }
  function pemakaiResep(id) {
    return resep().filter(function (r) { return (r.komponen || []).some(function (k) { return k.id === id; }); });
  }
  // Harga acuan: diisi sendiri untuk barang yang belum pernah dibeli dengan harga. Begitu ada belanja,
  // harga rata-rata yang dipakai. Hanya untuk hitung HPP resep, tidak mengubah nilai stok atau laba.
  function idAcuan(kel, nama) { return 'harga-' + Hitung.kunci(kel, nama); }
  function acuan(kel, nama) {
    var a = Hitung.angka(atur(idAcuan(kel, nama))), k = Hitung.kunci(kel, nama); if (a) return a;
    resep().some(function (r) { return (r[kel] || []).some(function (b) { if (b.harga && !b.tetap && Hitung.kunci(kel, b.nama) === k) a = b.harga; return a; }); });
    if (!a) { var t = stokKini(kel, nama); a = t ? t.hargaTerakhir : 0; }   // harga terakhir yang pernah tercatat
    return a;
  }
  function catatanAcuan(kel, nama, harga) { return { id: idAcuan(kel, nama), tab: 'Pengaturan', nilai: harga || '', hapus: harga ? 0 : 1 }; }
  function hargaStok(kel, nama) { return hargaRata(kel, nama) || acuan(kel, nama); }
  // 'minus' = pemakaian melebihi stok, 'harga' = ada stok tetapi nilainya Rp0.
  // Disimpan di tab Pengaturan dengan id nilai-BULAN-kelompok|nama
  function idHargaBaru(bulan, kel, nama) { return 'nilai-' + bulan + '-' + Hitung.kunci(kel, nama); }
  function hargaBaru() {
    return ambil('Pengaturan').map(function (r) {
      var m = /^nilai-(\d{4}-\d{2})-(bahan|kemasan)\|(.+)$/.exec(r.id);
      return m ? { bulan: m[1], kel: m[2], nama: m[3], harga: Number(String(r.nilai).replace(',', '.')) } : null;
    }).filter(Boolean);
  }
  function catatanHarga(bulan, kel, nama, harga) { return { id: idHargaBaru(bulan, kel, nama), tab: 'Pengaturan', nilai: harga ? String(harga) : '', hapus: harga ? 0 : 1 }; }
  function anomali(s) { return !s ? '' : s.akhir < 0 ? 'minus' : s.akhir > 0 && !s.harga ? 'harga' : ''; }
  // Batas minimum dipakai untuk tanda Tipis dan pesan WhatsApp dari skrip spreadsheet.
  function minimum(kunci) { return Hitung.angka(atur('min-' + kunci)); }
  function catatanMinimum(kunci, n) { return { id: 'min-' + kunci, tab: 'Pengaturan', nilai: n ? String(n) : '', hapus: n ? 0 : 1 }; }
  function kebutuhan(kunci) { if (!cacheButuh) cacheButuh = Hitung.kebutuhanResep(resep()); return cacheButuh[kunci] || 0; }
  function tipis(s) { return !!s && Hitung.statusTipis(s.akhir, kebutuhan(s.kunci), minimum(s.kunci)) === 'tipis'; }
  function stokKini(kel, nama) {
    var H = hitungan(), b = Alat.hariIni().slice(0, 7); if (H.terakhir > b) b = H.terakhir;
    return H.bulan(b).stok[Hitung.kunci(kel, nama)] || null;
  }
  function hargaRata(kel, nama) {
    var H = hitungan(), b = Alat.hariIni().slice(0, 7); if (H.terakhir > b) b = H.terakhir;
    var s = H.bulan(b).stok[Hitung.kunci(kel, nama)]; return s ? s.harga : 0;
  }

  // ---------- tulis ----------
  function idBaru() {
    var a = new Uint8Array(6); crypto.getRandomValues(a);
    return Date.now().toString(36) + Array.from(a, function (x) { return (x % 36).toString(36); }).join('');
  }
  function simpan(daftar) {
    daftar = [].concat(daftar);
    var kini = Date.now();
    var baru = daftar.map(function (r) {
      return Object.assign({}, r, { id: r.id || idBaru(), ubah: kini, hapus: r.hapus ? 1 : 0, kirim: 1 });
    });
    return tulis(baru).then(function () {
      baru.forEach(function (r) { semua.set(r.id, r); });
      berubah(); jadwalSync();
      return baru;
    });
  }
  function hapus(ids) {
    return simpan([].concat(ids).map(function (id) { return semua.get(id); }).filter(Boolean)
      .map(function (r) { return Object.assign({}, r, { hapus: 1 }); }));
  }
  function pulihkan(ids) {
    return simpan([].concat(ids).map(function (id) { return Object.assign({}, semua.get(id), { hapus: 0 }); }));
  }
  function berubah() { cacheHitung = null; cacheButuh = null; setStatus(); pendengar.forEach(function (f) { f(); }); }

  // ---------- cadangan ----------
  function ekspor() {
    var d = {};
    TAB.forEach(function (t) {
      d[t] = ambil(t).map(function (r) {
        var x = Object.assign({}, r); delete x.kirim; delete x.hapus; delete x.ubah; delete x.tab; return x;
      });
    });
    return { format: 'umkm-fnb', versi: 1, dibuat: new Date().toISOString(), data: d };
  }
  function impor(isi) {
    if (!isi || isi.format !== 'umkm-fnb' || !isi.data) throw new Error('File ini bukan cadangan dari aplikasi ini.');
    var daftar = [];
    TAB.forEach(function (t) {
      (isi.data[t] || []).forEach(function (r) { if (r && r.id) daftar.push(Object.assign({}, r, { tab: t, hapus: 0 })); });
    });
    if (!daftar.length) throw new Error('File cadangan ini kosong.');
    return simpan(daftar).then(function () { return daftar.length; });
  }
  function kosongkan() {
    return new Promise(function (ok, gagal) {
      var t = db.transaction('catatan', 'readwrite'); t.objectStore('catatan').clear();
      t.oncomplete = ok; t.onerror = function () { gagal(t.error); };
    }).then(function () {
      semua.clear(); ['url', 'kode', 'kursor', 'waktu'].forEach(function (k) { lokal(k, null); }); berubah();
    });
  }

  // ---------- sinkronisasi ----------
  function belumTerkirim() {
    var h = []; semua.forEach(function (r) { if (r.kirim) h.push(r); }); return h;
  }
  function tersambung() { return !!(lokal('url') && lokal('kode')); }
  function setStatus(jenis, pesan) {
    var n = belumTerkirim().length;
    if (jenis) status = { jenis: jenis, pesan: pesan || '' };
    else if (!tersambung()) status = { jenis: 'lokal', pesan: 'Belum tersambung' };
    else if (status.jenis !== 'jalan' && status.jenis !== 'gagal') {
      status = n ? { jenis: 'tunggu', pesan: n + ' menunggu' } : { jenis: 'ok', pesan: 'Tersinkron' };
    }
    if (Data.saatStatus) Data.saatStatus(status);
  }
  function panggil(url, isi) {
    // Tanpa header khusus supaya browser tidak mengirim preflight, yang tidak dilayani Apps Script.
    return fetch(url, { method: 'POST', body: JSON.stringify(isi), redirect: 'follow' }).then(function (r) {
      return r.text();
    }, function () {
      throw new Error(navigator.onLine === false ? 'Tidak ada internet' : 'Alamat Web App tidak bisa dibuka');
    }).then(function (t) {
      var j;
      try { j = JSON.parse(t); } catch (e) { throw new Error('Alamat Web App salah, atau aksesnya belum "Siapa saja"'); }
      if (!j.ok) throw new Error(j.pesan || 'Spreadsheet menolak permintaan');
      return j;
    });
  }
  function bersih(r) { var x = Object.assign({}, r); delete x.kirim; return x; }

  var berjalan = null;
  function sync() {
    if (!tersambung()) return Promise.resolve(false);
    if (berjalan) return berjalan;
    clearTimeout(timerSync);
    setStatus('jalan', 'Menyinkron');
    berjalan = putaran().then(function () {
      lokal('waktu', String(Date.now())); berjalan = null;
      status = { jenis: '', pesan: '' }; setStatus();
      if (belumTerkirim().length) jadwalSync();
      return true;
    }, function (e) {
      berjalan = null;
      if (e.message === 'Kode akses salah') { lokal('kode', null); status = { jenis: '', pesan: '' }; berubah(); throw e; }
      if (navigator.onLine === false) setStatus('tunggu', 'Menunggu internet'); else setStatus('gagal', e.message);
      throw e;
    });
    return berjalan;
  }
  function putaran() {
    var kirim = belumTerkirim().slice(0, 400);
    return panggil(lokal('url'), {
      kode: lokal('kode'), aksi: 'sync', sejak: Number(lokal('kursor')) || 0, ubahan: kirim.map(bersih)
    }).then(function (j) {
      var terkirim = {}, tulisan = [];
      kirim.forEach(function (r) { terkirim[r.id] = r.ubah; });
      Object.keys(terkirim).forEach(function (id) {
        var r = semua.get(id);
        if (r && r.ubah === terkirim[id]) tulisan.push(bersih(r));   // tidak diubah lagi selama pengiriman
      });
      var masuk = 0;
      (j.ubahan || []).forEach(function (r) {
        var ada = semua.get(r.id);
        if (ada && ada.kirim && ada.ubah > r.ubah && terkirim[r.id] !== ada.ubah) return;  // versi HP lebih baru
        tulisan.push(r); masuk++;
      });
      return tulis(tulisan).then(function () {
        tulisan.forEach(function (r) { semua.set(r.id, r); });
        lokal('kursor', String(j.kursor));
        if (masuk) berubah();
        if (belumTerkirim().length && kirim.length === 400) return putaran();
      });
    });
  }
  function jadwalSync() {
    if (!tersambung()) return;
    clearTimeout(timerSync);
    timerSync = setTimeout(function () { sync().catch(function () {}); }, 1500);
  }
  function sambungkan(url, kode) {
    url = url.trim(); kode = kode.trim();
    if (!/^https:\/\/script\.google\.com\/(?:a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/.test(url)) {
      return Promise.reject(new Error('Alamat harus berbentuk https://script.google.com/macros/s/…/exec'));
    }
    return panggil(url, { kode: kode, aksi: 'cek' }).then(function () {
      lokal('url', url); lokal('kode', kode); lokal('kursor', '0');
      // Pertama kali tersambung: kirim semua yang ada di HP.
      var d = []; semua.forEach(function (r) { d.push(Object.assign({}, r, { kirim: 1 })); });
      return tulis(d).then(function () { d.forEach(function (r) { semua.set(r.id, r); }); return sync(); });
    });
  }
  function bacaFoto(gambar) {
    return panggil(lokal('url'), { kode: lokal('kode'), aksi: 'baca', gambar: gambar, hari: Alat.hariIni(),
      barang: ambil('Master').map(function (r) { return { kel: r.kel, nama: r.nama, satuan: r.satuan }; }) }).catch(function (e) {
      if (e.message === 'Perintah tidak dikenal') throw new Error('Kode.gs di spreadsheet perlu diperbarui dulu sebelum foto bisa dibaca');
      throw e;
    });
  }
  function putuskan() {
    ['url', 'kode', 'kursor', 'waktu'].forEach(function (k) { lokal(k, null); });
    status = { jenis: '', pesan: '' }; setStatus();
  }

  window.Data = {
    TAB: TAB, mulai: mulai, ambil: ambil, satu: satu, sah: sah, resep: resep, catatanResep: catatanResep, hargaStok: hargaStok, hargaRata: hargaRata, anomali: anomali, minimum: minimum, catatanMinimum: catatanMinimum, tipis: tipis, kebutuhan: kebutuhan, hargaBaru: hargaBaru, catatanHarga: catatanHarga, stokKini: stokKini, acuan: acuan, catatanAcuan: catatanAcuan, hppResep: hppResep, pemakaiResep: pemakaiResep, atur: atur, hitungan: hitungan,
    simpan: simpan, hapus: hapus, pulihkan: pulihkan, ekspor: ekspor, impor: impor, kosongkan: kosongkan,
    sync: sync, sambungkan: sambungkan, bacaFoto: bacaFoto, putuskan: putuskan, tersambung: tersambung,
    lokal: lokal, belumTerkirim: belumTerkirim,
    status: function () { return status; },
    kosong: function () { var n = 0; semua.forEach(function (r) { if (!r.hapus) n++; }); return n === 0; },
    dengar: function (f) { pendengar.push(f); }, saatStatus: null
  };
})();
