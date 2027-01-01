/* Merangkai semuanya: menu, perpindahan layar, dan tombol. */
(function () {
  'use strict';
  var A = Alat, h = A.h, F = Formulir;
  var MENU = [['laporan', 'Laporan'], ['penjualan', 'Penjualan', 'jual'], ['belanja', 'Belanja'], ['pemakaian', 'Pakai', 'pakai'], ['stok', 'Stok'], ['opname', 'Opname'], ['resep', 'HPP']];
  var S = { layar: 'laporan', bulan: A.hariIni().slice(0, 7), mode: 'bulan', lap: 'laba', sorot: '', draf: {}, mulai: false,
    kel: { belanja: 'bahan', pemakaian: 'bahan', stok: 'bahan', opname: 'bahan' } };
  var isi = document.getElementById('isi'), tunda = false;

  function gambar(pindah) {
    var hs = location.hash.replace('#/', ''), kosong = !Data.tersambung();
    S.layar = Layar[hs] && (hs === 'pengaturan' || MENU.some(function (m) { return m[0] === hs; })) ? hs : 'laporan';
    if (kosong) A.pasang(isi, Layar.awalan());
    else {
      var buka = pindah ? [] : Array.from(isi.querySelectorAll('details'), function (d) { return d.open; });
      A.pasang(isi, Layar[S.layar](S));
      isi.querySelectorAll('details').forEach(function (d, i) { if (buka[i]) d.open = true; });
    }
    var tahun = S.layar === 'laporan' && S.mode === 'tahun';
    document.body.dataset.layar = S.layar; document.body.classList.toggle('baru', kosong);
    document.getElementById('namaBulan').textContent = tahun ? 'Tahun ' + S.bulan.slice(0, 4) : A.namaBulan(S.bulan);
    A.pasang(document.getElementById('menu'), h`<strong class="usaha">${Data.atur('nama_usaha') || 'Aplikasi UMKM'}</strong>${MENU.map(function (m) {
      return h`<a href="#/${m[0]}" ${S.layar === m[0] ? h`aria-current="page"` : ''}>${A.ikon(m[2] || m[0])}<span>${m[1]}</span></a>`;
    })}`);
    document.title = (Data.atur('nama_usaha') || 'Aplikasi UMKM') + (S.layar === 'laporan' ? '' : ' | ' + S.layar.charAt(0).toUpperCase() + S.layar.slice(1));
    if (pindah) window.scrollTo(0, 0);
    tunda = false;
  }
  function status(st) {
    var el = document.getElementById('status');
    el.dataset.jenis = st.jenis; el.textContent = st.jenis === 'gagal' ? 'Gagal sinkron' : st.pesan;
  }

  var AKSI = {
    geser: function (d) { S.bulan = Hitung.geserBulan(S.bulan, Number(d.n) * (S.layar === 'laporan' && S.mode === 'tahun' ? 12 : 1)); gambar(true); },
    pilihBulan: function () { pilihBulan(S.bulan.slice(0, 4)); },
    keBulan: function (d) { S.bulan = d.bulan; S.mode = 'bulan'; A.tutupLembar(); gambar(true); },
    setel: function (d) { var p = d.kunci.split('.'); if (p.length > 1) S[p[0]][p[1]] = d.nilai; else S[p[0]] = d.nilai; gambar(true); },
    sorot: function (d) { S.sorot = d.bulan; gambar(); },
    tutup: A.tutupLembar,
    cetak: function () { isi.querySelectorAll('.laporan details').forEach(function (x) { x.open = true; }); window.print(); },
    tambahJual: function () { F.jual(S); }, ubahJual: function (d) { F.jual(S, Data.satu(d.id)); },
    tambahBeli: function () { F.beliBanyak(S); }, fotoBelanja: function () { F.beliBanyak(S, true); }, ubahBeli: function (d) { F.beli(S, Data.satu(d.id)); },
    tambahBiaya: function () { F.biaya(S); }, ubahBiaya: function (d) { F.biaya(S, Data.satu(d.id)); },
    tambahPakai: function () { F.pakaiBanyak(S); }, ubahPakai: function (d) { F.pakai(S, Data.satu(d.id)); },
    tambahResep: function () { F.resep(); }, gabungResep: function () { F.resep(null, true); }, ubahResep: function (d) { F.resep(Data.resep().filter(function (r) { return r.id === d.id; })[0]); },
    aturMinimum: function (d) { F.minimum(d.kel); },
    hargaBaru: function (d) { F.hargaBaru(S, Data.hitungan().bulan(S.bulan).stok[d.kunci]); },
    tambahMaster: function (d) { F.master(d.kel); }, ubahMaster: function (d) { F.master(null, Data.satu(d.id)); },
    tambahAwal: function () { F.awal(); }, ubahAwal: function (d) { F.awal(Data.satu(d.id)); },
    mulaiKosong: function () { S.mulai = true; location.hash = '#/pengaturan'; },
    tekanStatus: function () { if (Data.tersambung()) AKSI.sync(); },
    sync: function () { Data.sync().then(function () { A.roti('Data sudah sama dengan spreadsheet'); }, function (e) { A.roti('Gagal sinkron: ' + e.message + '. Data tetap aman di HP ini.'); }); },
    bagikan: function () {
      var t = tautan(), q = qrcode(0, 'M'); q.addData(t); q.make();
      var n = q.getModuleCount(), d = '';
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (q.isDark(y, x)) d += 'M' + x + ' ' + y + 'h1v1h-1z';
      A.bukaLembar('Buka di HP lain', h`<svg class="qr" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="Kode QR untuk masuk"><path d="${d}"/></svg>
        <p class="lembar-teks">Arahkan kamera HP ke kode ini, lalu buka tautan yang muncul. Siapa pun yang memindainya bisa melihat dan mengubah semua data, jadi jangan difoto atau dibagikan ke grup.</p>
        <div class="tombol-baris"><button type="button" class="tombol kedua" id="salinTautan">Salin sebagai tautan</button></div>`);
      document.getElementById('salinTautan').onclick = function () {
        navigator.clipboard.writeText(t).then(function () { A.tutupLembar(); A.roti('Tautan tersalin'); }, function () { window.prompt('Salin tautan ini', t); });
      };
    },
    // iPhone memisahkan penyimpanan ikon layar utama dari browser. Selama lembar ini terbuka, alamat
    // halaman memuat tautan masuk, sehingga ikon yang dipasang ikut membawanya.
    pasang: function () {
      var m = document.querySelector('link[rel=manifest]'), l = A.bukaLembar('Pasang di layar utama', h`<ol class="langkah">
        <li>Biarkan tulisan ini tetap terbuka.</li><li>Tekan tombol <strong>Bagikan</strong> di browser (kotak dengan panah ke atas).</li>
        <li>Pilih <strong>Tambah ke Layar Utama</strong>, lalu <strong>Tambah</strong>.</li><li>Buka aplikasi dari ikon barunya. Datanya langsung masuk.</li></ol>`);
      if (m) m.remove();
      history.replaceState(null, '', tautan());
      l.addEventListener('close', function () { if (m) document.head.appendChild(m); history.replaceState(null, '', location.pathname + '#/' + S.layar); }, { once: true });
    },
    putuskan: function () {
      A.tanya('Putuskan spreadsheet?', 'Data tetap ada di HP ini dan di spreadsheet, tetapi tidak saling menyalin lagi.', 'Putuskan').then(function (y) { if (y) { Data.putuskan(); gambar(); } });
    },
    ekspor: function () {
      var a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(Data.ekspor())], { type: 'application/json' }));
      a.href = u; a.download = 'cadangan-umkm-' + A.hariIni() + '.json'; a.click(); setTimeout(URL.revokeObjectURL, 5000, u);
    },
    impor: function () {
      var i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
      i.onchange = function () {
        if (!i.files[0]) return;
        i.files[0].text().then(function (t) {
          var j; try { j = JSON.parse(t); } catch (e) { throw new Error('File tidak bisa dibaca. Pilih file .json dari aplikasi ini.'); }
          var jalan = Data.kosong() ? Promise.resolve(true) : A.tanya('Masukkan file ini?', 'Catatan yang sama akan diganti dengan isi file. Catatan lain tetap ada.', 'Masukkan');
          return jalan.then(function (y) { return y && Data.impor(j).then(function (n) {
            var t = Data.hitungan().terakhir; if (t) S.bulan = t; location.hash = '#/laporan'; gambar(true); A.roti(A.uang(n) + ' catatan masuk');
          }); });
        }).catch(function (e) { A.roti(e.message); });
      };
      i.click();
    },
    kosongkan: function () {
      var b = Data.belumTerkirim().length;
      A.tanya('Hapus semua data di HP ini?', (Data.tersambung() ? (b ? b + ' catatan belum terkirim ke spreadsheet dan akan hilang. ' : '') + 'Data di spreadsheet tetap ada.' : 'Data tidak bisa dikembalikan kecuali Anda punya file cadangan.'), 'Hapus data', true)
        .then(function (y) { if (y) Data.kosongkan().then(function () { S.mulai = false; S.draf = {}; location.hash = '#/laporan'; gambar(true); }); });
    }
  };

  function pilihBulan(th) {
    var H = Data.hitungan();
    A.bukaLembar('Pilih bulan', h`<div class="tahun"><button type="button" class="polos" data-th="${+th - 1}" aria-label="Tahun sebelumnya">${A.ikon('kiri')}</button><strong>${th}</strong>
      <button type="button" class="polos" data-th="${+th + 1}" aria-label="Tahun berikutnya">${A.ikon('kanan')}</button></div>
      <div class="kisi-bulan">${A.BULAN.map(function (b, i) {
        var k = th + '-' + String(i + 1).padStart(2, '0');
        return h`<button type="button" data-aksi="keBulan" data-bulan="${k}" class="${H.adaDi(k) ? 'ada' : ''}" aria-pressed="${k === S.bulan}">${b}</button>`;
      })}</div>`).querySelectorAll('[data-th]').forEach(function (b) { b.onclick = function () { pilihBulan(b.dataset.th); }; });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-aksi]'); if (b && AKSI[b.dataset.aksi]) AKSI[b.dataset.aksi](b.dataset);
  });
  // Grafik setahun: arahkan kursor atau fokus untuk membaca angkanya.
  ['pointerover', 'focusin'].forEach(function (ev) {
    isi.addEventListener(ev, function (e) {
      var b = e.target.closest && e.target.closest('.batang button'); if (!b || b.disabled) return;
      A.pasang(document.getElementById('sorotan'), Layar.sorotan(Data.hitungan().bulan(b.dataset.bulan)));
    });
  });

  isi.addEventListener('input', function (e) {
    var li = e.target.closest('#formOpname li'); if (!li) return;
    var d = S.draf[S.bulan] || (S.draf[S.bulan] = {}), x = d[li.dataset.kunci] || (d[li.dataset.kunci] = {});
    x[e.target.name] = e.target.value;
    if (e.target.name === 'fisik') {
      li.querySelector('.selisih').hidden = e.target.value === '';
      li.querySelector('output').textContent = Layar.teksSelisih(Number(li.dataset.sistem), e.target.value, Number(li.dataset.harga), li.dataset.satuan);
    }
  });
  isi.addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target;
    if (f.id === 'formOpname') simpanOpname();
    if (f.id === 'formUsaha') {
      Data.simpan([{ id: 'nama_usaha', tab: 'Pengaturan', nilai: f.elements.nama.value.trim() }, { id: 'kas_awal', tab: 'Pengaturan', nilai: Hitung.angka(A.baca(f.elements.kas.value)) }]).then(function () { A.roti('Pengaturan tersimpan'); });
    }
    if (f.id === 'formMasuk') {
      var b = f.querySelector('button'), x = f.querySelector('.galat'); b.disabled = true; b.textContent = 'Mengambil data…'; x.hidden = true;
      Data.sambungkan(ALAMAT_DATA, f.elements.kode.value).then(function () { document.activeElement.blur(); location.hash = '#/laporan'; gambar(true); }).catch(function (y) {
        b.disabled = false; b.textContent = 'Masuk'; x.hidden = false; x.textContent = y.message === 'Kode akses salah' ? 'Kata sandi salah.' : y.message;
      });
    }
  });
  // Tautan masuk: bagian setelah # tidak pernah dikirim ke server, dan langsung dihapus dari alamat.
  function tautan() {
    return location.origin + location.pathname + '#masuk=' + btoa(JSON.stringify([Data.lokal('url'), Data.lokal('kode')])).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function diIkon() { return navigator.standalone === true || matchMedia('(display-mode: standalone)').matches; }
  function iphone() { return !diIkon() && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)); }
  function bacaTautan() {
    var m = location.hash.match(/^#masuk=([\w-]+)$/); if (!m) return null;
    history.replaceState(null, '', location.pathname + '#/laporan');
    try { var d = JSON.parse(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))); return typeof d[0] === 'string' && typeof d[1] === 'string' ? d : null; } catch (e) { return null; }
  }
  function masuk() {
    var d = bacaTautan(); if (!d) return false;
    if (Data.tersambung() && diIkon()) return false;
    if (Data.tersambung() && Data.lokal('url') === d[0] && Data.lokal('kode') === d[1]) return false;
    function jalan() {
      A.roti('Mengambil data…');
      Data.sambungkan(d[0], d[1]).then(function () {
        var t = Data.hitungan().terakhir; if (t && !Data.hitungan().adaDi(S.bulan)) S.bulan = t;
        gambar(true); A.roti('Data sudah masuk'); if (iphone()) AKSI.pasang();
      }).catch(function (x) { gambar(true); A.roti('Belum bisa masuk: ' + x.message); });
    }
    // Perangkat yang sudah berisi data ditanya dulu, karena isinya akan ikut terkirim ke spreadsheet tujuan.
    if (Data.kosong() && !Data.tersambung()) jalan();
    else A.tanya('Sambungkan ke spreadsheet dari tautan ini?', 'Perangkat ini sudah berisi data. Semua isinya akan dikirim ke spreadsheet pemilik tautan. Lanjutkan hanya kalau tautan ini dari Anda sendiri.', 'Sambungkan').then(function (y) { if (y) jalan(); });
    return true;
  }
  function simpanOpname() {
    var d = S.draf[S.bulan] || {}, H = Data.hitungan(), punya = {}, daftar = [];
    Data.ambil('Opname').forEach(function (r) { if (r.bulan === S.bulan) punya[Hitung.kunci(r.kel, r.nama)] = r; });
    Object.keys(d).forEach(function (k) {
      var r = punya[k], b = H.barang[k], f = d[k].fisik !== undefined ? A.baca(d[k].fisik) : r ? r.fisik : null; if (!b) return;
      if (f === null) { if (r) daftar.push(Object.assign({}, r, { hapus: 1 })); return; }
      daftar.push(Object.assign({ tab: 'Opname', bulan: S.bulan, kel: b.kel, nama: b.nama }, r, { fisik: f, cat: d[k].cat !== undefined ? d[k].cat.trim() : r ? r.cat : '' }));
    });
    if (!daftar.length) { A.roti('Belum ada hitungan yang diisi'); return; }
    if (document.activeElement) document.activeElement.blur();
    Data.simpan(daftar).then(function () { delete S.draf[S.bulan]; gambar(); A.roti('Opname ' + A.namaBulan(S.bulan) + ' tersimpan'); });
  }

  // Jangan menggambar ulang saat orang sedang mengetik; tunggu sampai selesai.
  Data.dengar(function () {
    var a = document.activeElement;
    if (a && isi.contains(a) && /INPUT|SELECT/.test(a.tagName)) tunda = true; else gambar();
  });
  isi.addEventListener('focusout', function () { setTimeout(function () { var a = document.activeElement; if (tunda && !(isi.contains(a) && /INPUT|SELECT/.test(a.tagName))) gambar(); }, 0); });
  Data.saatStatus = status;
  window.addEventListener('hashchange', function () { masuk(); gambar(true); });
  // Selama aplikasi terbuka, cek perubahan dari perangkat lain setiap menit.
  setInterval(function () { if (!document.hidden && navigator.onLine !== false) Data.sync().catch(function () {}); }, 60000);
  window.addEventListener('online', function () { Data.sync().catch(function () {}); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) Data.sync().catch(function () {}); });

  window.Aplikasi = { iphone: iphone, lompat: function (b) { if (b !== S.bulan) { S.bulan = b; gambar(true); } } };

  document.querySelectorAll('.bulan-geser').forEach(function (b, i) { A.pasang(b, A.ikon(i ? 'kanan' : 'kiri')); });
  A.pasang(document.getElementById('keAtur'), A.ikon('atur'));
  Data.mulai().then(function () { var m = masuk(); gambar(true); if (!m) Data.sync().catch(function () {}); }, function () {
    A.pasang(isi, h`<div class="kosong"><h2>Penyimpanan tidak tersedia</h2><p>Browser ini memblokir penyimpanan, biasanya karena mode privat. Buka di jendela biasa.</p></div>`);
  });
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(function () {});
})();
