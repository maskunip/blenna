/* Isi tiap layar. Fungsi di sini hanya membaca data dan mengembalikan tampilan. */
(function () {
  'use strict';
  var A = Alat, h = A.h, rp = A.rp, uang = A.uang, qty = A.qty;
  var NAMA_KEL = { bahan: 'Bahan', kemasan: 'Kemasan' };

  function pilihan(nama, nilai, daftar) {
    return h`<div class="pilihan" role="group">${daftar.map(function (d) {
      return h`<button type="button" data-aksi="setel" data-kunci="${nama}" data-nilai="${d[0]}" aria-pressed="${d[0] === nilai}">${d[1]}</button>`;
    })}</div>`;
  }
  function kelPilihan(layar, S, tambahan) {
    return pilihan('kel.' + layar, S.kel[layar], [['bahan', 'Bahan'], ['kemasan', 'Kemasan']].concat(tambahan || []));
  }
  function kosong(judul, teks, tombol) { return h`<div class="kosong"><h2>${judul}</h2><p>${teks}</p>${tombol}</div>`; }
  function tombolTambah(aksi, teks) {
    return h`<div class="melayang"><button type="button" class="tombol" data-aksi="${aksi}">${A.ikon('tambah')}${teks}</button></div>`;
  }
  function urutTanggal(d) {
    return d.sort(function (a, b) { return a.tgl < b.tgl ? 1 : a.tgl > b.tgl ? -1 : b.ubah - a.ubah || (a.id < b.id ? 1 : -1); });
  }
  function perTanggal(d, total, baris) {
    var g = [], akhir = null;
    urutTanggal(d).forEach(function (r) {
      if (!akhir || akhir.tgl !== r.tgl) g.push(akhir = { tgl: r.tgl, isi: [] });
      akhir.isi.push(r);
    });
    return g.map(function (x) {
      return h`<section class="hari"><h3><span>${A.tglPanjang(x.tgl)}</span><span class="angka">${total(x.isi)}</span></h3>
        <ul class="daftar">${x.isi.map(baris)}</ul></section>`;
    });
  }
  function dalamBulan(tab, b) { return Data.ambil(tab).filter(function (r) { return Data.sah(r) && r.tgl.slice(0, 7) === b; }); }
  function jumlah(d, f) { return d.reduce(function (a, r) { return a + f(r); }, 0); }
  var n = Hitung.angka;
  function bersihJual(r) { return n(r.pcs) * n(r.harga) - n(r.diskon) - n(r.subsidi) - n(r.lain); }

  // ==================================================================== laporan
  function toples(r) {
    var isi = r.bahan.awal + r.kemasan.awal + r.bahan.beli + r.kemasan.beli, akhir = r.bahan.akhir + r.kemasan.akhir;
    var sisa = isi > 0 ? Math.max(0, Math.min(1, akhir / isi)) : 0, y = 142 - 104 * sisa;
    function baris(tanda, nama, x, kelas) {
      return h`<div class="${kelas || ''}"><dt><i class="tanda">${tanda}</i>${nama}</dt><dd class="angka">${uang(x)}</dd></div>`;
    }
    return h`<div class="toples">
      <svg viewBox="0 0 110 150" role="img" aria-label="${A.persen(sisa)} nilai stok masih tersisa, ${A.persen(1 - sisa)} menjadi HPP">
        <defs><clipPath id="badan"><path d="M27 32h56c13 5 19 13 19 25v67c0 12-7 19-19 19H27c-12 0-19-7-19-19V57c0-12 6-20 19-25z"/></clipPath>
        <pattern id="arsir" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" class="ars-dasar"/><rect width="2.500" height="7" class="ars-garis"/></pattern></defs>
        <g clip-path="url(#badan)">${isi > 0 && h`<rect x="0" y="36" width="110" height="110" fill="url(#arsir)"/>
          <rect x="0" y="${y.toFixed(1)}" width="110" height="${(150 - y).toFixed(1)}" class="sisa"/>`}</g>
        <path class="kaca" d="M27 32h56c13 5 19 13 19 25v67c0 12-7 19-19 19H27c-12 0-19-7-19-19V57c0-12 6-20 19-25z"/>
        <rect class="tutup-toples" x="22" y="8" width="66" height="22" rx="5"/>
      </svg>
      <dl>${baris('', 'Stok awal', r.bahan.awal + r.kemasan.awal)}
        ${baris('+', 'Belanja', r.bahan.beli + r.kemasan.beli)}
        ${r.bahan.sesuai + r.kemasan.sesuai !== 0 && baris('+', 'Harga baru', r.bahan.sesuai + r.kemasan.sesuai)}
        ${r.selisihStok !== 0 && baris(r.selisihStok > 0 ? '+' : '−', 'Selisih opname', Math.abs(r.selisihStok))}
        ${baris('−', 'Stok akhir', akhir, 'kunci-sisa')}
        ${baris('=', 'HPP', r.hpp, 'kunci-hpp')}</dl></div>`;
  }
  function rincian(judul, nilai, isi) {
    return h`<details><summary><span>${judul}${A.ikon('turun')}</span><span class="angka">${uang(nilai)}</span></summary><dl class="anak">${isi}</dl></details>`;
  }
  function brs(nama, x, kelas) { return h`<div class="${kelas || ''}"><dt>${nama}</dt><dd class="angka">${uang(x)}</dd></div>`; }
  function hppKel(nama, k) {
    return h`<div class="sub">${nama}</div>${brs('Stok awal', k.awal)}${brs('Belanja', k.beli)}${k.sesuai !== 0 && brs('Penyesuaian harga baru', k.sesuai)}${k.koreksi !== 0 && brs('Selisih opname', k.koreksi)}${brs('Stok akhir', -k.akhir)}${brs('HPP ' + nama.toLowerCase(), k.hpp, 'tebal')}`;
  }
  function labaRugi(r) {
    var biaya = Object.keys(r.biaya).sort(function (a, b) { return r.biaya[b] - r.biaya[a]; });
    return h`<section class="laporan" aria-label="Laba rugi">
      ${rincian('Omset', r.omset, h`${brs('Penjualan (' + uang(r.pcs) + ' pcs)', r.kotor)}${brs('Ongkir dari pembeli', r.ongkir)}`)}
      ${rincian('HPP', -r.hpp, h`${hppKel('Bahan', r.bahan)}${hppKel('Kemasan', r.kemasan)}`)}
      <div class="hasil"><span>Laba kotor</span><span class="angka">${uang(r.labaKotor)}</span></div>
      ${r.selisihStok !== 0 && rincian('Selisih stok (opname)', r.selisihStok, h`${brs('Bahan', r.bahan.koreksi)}${brs('Kemasan', r.kemasan.koreksi)}<p class="catatan">${r.selisihStok < 0 ? 'Stok asli kurang dari catatan, dihitung sebagai kerugian.' : 'Stok asli lebih dari catatan. Ini koreksi, bukan uang masuk.'}</p>`)}
      ${rincian('Biaya penjualan', -r.biayaJual, h`${brs('Ongkir ke kurir', r.ongkir)}${brs('Subsidi ongkir', r.subsidi)}${brs('Diskon', r.diskon)}${brs('Potongan lain', r.lain)}`)}
      ${rincian('Biaya usaha', -r.totalBiaya, biaya.length ? biaya.map(function (b) { return brs(b, r.biaya[b]); }) : h`<p class="catatan">Belum ada biaya.</p>`)}
      <div class="hasil akhir ${r.labaBersih < 0 ? 'rugi' : ''}"><span>${r.labaBersih < 0 ? 'Rugi bersih' : 'Laba bersih'}</span><span class="angka">${rp(r.labaBersih)}</span></div>
    </section>`;
  }
  function neraca(nr, keterangan) {
    return h`<section class="laporan dua"><div><h2>Aset</h2><dl class="rata">
        ${brs('Kas (dari catatan)', nr.kas)}${brs('Persediaan bahan', nr.bahan)}${brs('Persediaan kemasan', nr.kemasan)}</dl>
        <div class="hasil akhir"><span>Total aset</span><span class="angka">${rp(nr.aset)}</span></div></div>
      <div><h2>Modal</h2><dl class="rata">
        ${brs('Modal awal', nr.modalAwal)}${brs('Setoran dikurangi ambil pribadi', nr.setorBersih)}${nr.sesuai !== 0 && brs('Penyesuaian harga stok', nr.sesuai)}
        ${brs('Laba tahun lalu', nr.labaLalu)}${brs('Laba tahun ini', nr.labaTahunIni)}</dl>
        <div class="hasil akhir"><span>Total modal</span><span class="angka">${rp(nr.modal)}</span></div></div></section>
      <p class="catatan">${keterangan} Kas dihitung dari kas awal ditambah semua uang masuk dan dikurangi semua uang keluar. Kalau berbeda dari uang yang ada, isi kas awal di <a href="#/pengaturan">Pengaturan</a>.</p>`;
  }
  function grafik(t, S) {
    var d = t.daftar, atas = Math.max.apply(null, d.map(function (x) { return x.labaBersih; }).concat(0));
    var bawah = Math.min.apply(null, d.map(function (x) { return x.labaBersih; }).concat(0)), rentang = atas - bawah || 1;
    var pilih = d.filter(function (x) { return x.bulan === S.sorot && x.adaData; })[0] || d.filter(function (x) { return x.adaData; }).pop();
    if (!pilih) return '';
    return h`<section class="grafik" aria-label="Laba bersih per bulan"><p id="sorotan">${sorotan(pilih)}</p>
      <div class="batang" style="--nol:${(atas / rentang * 100).toFixed(2)}%">${d.map(function (x) {
        var tinggi = Math.abs(x.labaBersih) / rentang * 100, naik = x.labaBersih >= 0;
        return h`<button type="button" data-aksi="sorot" data-bulan="${x.bulan}" ${x.adaData ? '' : 'disabled'} aria-pressed="${x === pilih}"
          aria-label="${A.namaBulan(x.bulan)}: ${rp(x.labaBersih)}"><i class="${naik ? 'naik' : 'turun'}" style="height:${tinggi.toFixed(2)}%;${naik ? 'bottom:' + (100 - atas / rentang * 100).toFixed(2) : 'top:' + (atas / rentang * 100).toFixed(2)}%"></i></button>`;
      })}</div><div class="sumbu" aria-hidden="true">${A.BULAN.map(function (b) { return h`<span>${b.slice(0, 3)}</span>`; })}</div></section>`;
  }
  function sorotan(x) {
    return h`<span>${x.labaBersih < 0 ? 'Rugi' : 'Laba'} ${A.namaBulan(x.bulan)}</span> <strong class="angka">${rp(x.labaBersih)}</strong>`;
  }
  function tabelTahun(t, S) {
    var lap = S.lap, kol = lap === 'laba' ? ['Omset', 'HPP', 'Biaya', 'Laba'] : ['Kas', 'Stok', 'Total aset'];
    function sel(x) {
      return lap === 'laba' ? [x.omset, x.hpp, x.biayaJual + x.totalBiaya - x.selisihStok, x.labaBersih]
        : [x.neraca.kas, x.neraca.bahan + x.neraca.kemasan, x.neraca.aset];
    }
    return h`<div class="gulir"><table><thead><tr><th scope="col">Bulan</th>${kol.map(function (k) { return h`<th scope="col">${k}</th>`; })}</tr></thead>
      <tbody>${t.daftar.filter(function (x) { return x.adaData; }).map(function (x) {
        return h`<tr><th scope="row"><button type="button" class="tautan" data-aksi="keBulan" data-bulan="${x.bulan}">${A.BULAN[+x.bulan.slice(5) - 1].slice(0, 3)}</button></th>${sel(x).map(function (v) { return h`<td class="angka ${v < 0 ? 'minus' : ''}">${uang(v)}</td>`; })}</tr>`;
      })}</tbody>${lap === 'laba' && h`<tfoot><tr><th scope="row">Total</th>${sel(t).map(function (v) { return h`<td class="angka">${uang(v)}</td>`; })}</tr></tfoot>`}</table></div>`;
  }
  function laporan(S) {
    var H = Data.hitungan(), th = S.bulan.slice(0, 4), tahun = S.mode === 'tahun', r = tahun ? H.tahun(th) : H.bulan(S.bulan);
    var kepala = h`<div class="saring">${pilihan('mode', S.mode, [['bulan', 'Sebulan'], ['tahun', 'Setahun']])}
      ${pilihan('lap', S.lap, [['laba', 'Laba rugi'], ['neraca', 'Neraca']])}</div>`;
    if (!r.adaData && !(S.lap === 'neraca' && H.pertama && H.pertama < S.bulan)) {
      var ke = H.terakhir;
      return h`${kepala}${kosong('Belum ada catatan ' + (tahun ? 'tahun ' + th : A.namaBulan(S.bulan)),
        ke ? 'Catatan terakhir ada di ' + A.namaBulan(ke) + '.' : 'Catat penjualan atau belanja dulu, laporan terisi sendiri.',
        ke ? h`<button type="button" class="tombol kedua" data-aksi="keBulan" data-bulan="${ke}">Lihat ${A.namaBulan(ke)}</button>`
          : h`<a class="tombol" href="#/penjualan">Catat penjualan</a>`)}`;
    }
    var cetak = h`<button type="button" class="tombol kedua cetak" data-aksi="cetak">Cetak atau simpan PDF</button>`;
    if (S.lap === 'neraca') {
      return h`${kepala}${tahun && tabelTahun(r, S)}${neraca(r.neraca, 'Posisi akhir ' + A.namaBulan(tahun ? r.sampai : S.bulan) + '.')}${cetak}`;
    }
    var minus = tahun ? [] : Object.keys(r.stok).map(function (k) { return r.stok[k]; }).filter(function (s) { return s.akhir < 0; });
    return h`${kepala}
      <section class="utama"><p>${r.labaBersih < 0 ? 'Rugi bersih' : 'Laba bersih'}</p>
        <strong class="angka ${r.labaBersih < 0 ? 'minus' : ''}">${rp(r.labaBersih)}</strong>
        <p>${r.omset ? h`${A.persen(r.margin)} dari omset ${rp(r.omset)}` : 'Belum ada penjualan'}</p></section>
      ${tahun && grafik(r, S)}${tahun && tabelTahun(r, S)}${tahun && r.selisihStok !== 0 && h`<p class="catatan">Kolom Biaya sudah termasuk selisih stok opname.</p>`}
      ${toples(r)}
      ${minus.length > 0 && h`<p class="peringatan">Stok minus: ${minus.map(function (s) { return s.nama + ' ' + qty(s.akhir) + ' ' + s.satuan; }).join(', ')}. Ada belanja yang belum dicatat, atau pemakaian yang kelebihan. <a href="#/opname">Perbaiki lewat opname</a></p>`}
      ${labaRugi(r)}${cetak}`;
  }

  // ==================================================================== penjualan
  function penjualan(S) {
    var d = dalamBulan('Penjualan', S.bulan);
    var isi = d.length ? h`<dl class="ringkas">
        <div><dt>Terjual</dt><dd class="angka">${uang(jumlah(d, function (r) { return n(r.pcs); }))} pcs</dd></div>
        <div><dt>Omset</dt><dd class="angka">${rp(jumlah(d, function (r) { return n(r.pcs) * n(r.harga) + n(r.ongkir); }))}</dd></div>
        <div><dt>Diterima bersih</dt><dd class="angka">${rp(jumlah(d, bersihJual))}</dd></div></dl>
      ${perTanggal(d, function (x) { return rp(jumlah(x, bersihJual)); }, function (r) {
        var pot = [[r.diskon, 'diskon'], [r.ongkir, 'ongkir'], [r.subsidi, 'subsidi'], [r.lain, 'potongan']].filter(function (p) { return n(p[0]); })
          .map(function (p) { return p[1] + ' ' + uang(p[0]); }).join(', ');
        return h`<li><button type="button" data-aksi="ubahJual" data-id="${r.id}"><span class="nama">${r.pembeli || 'Penjualan'}${r.kanal && h` <em>${r.kanal}</em>`}</span>
          <span class="angka">${uang(bersihJual(r))}</span><span class="ket">${qty(n(r.pcs))} × ${uang(r.harga)}${pot && ', ' + pot}</span></button></li>`;
      })}` : kosong('Belum ada penjualan', 'Penjualan ' + A.namaBulan(S.bulan) + ' akan muncul di sini.');
    return h`<h1>Penjualan</h1>${isi}${tombolTambah('tambahJual', 'Catat penjualan')}`;
  }

  // ==================================================================== belanja
  function belanja(S) {
    var k = S.kel.belanja, biaya = k === 'biaya';
    var d = dalamBulan(biaya ? 'Biaya' : 'Pembelian', S.bulan).filter(function (r) { return biaya || r.kel === k; });
    var JENIS = { prive: 'Ambil pribadi', setor: 'Setor modal' };
    var tot = function (x) { return rp(jumlah(x, function (r) { return n(r.total) * (r.jenis === 'setor' ? -1 : 1); })); };
    return h`<h1>Belanja</h1>${kelPilihan('belanja', S, [['biaya', 'Biaya']])}
      ${d.length ? h`<dl class="ringkas"><div><dt>Total ${biaya ? 'uang keluar' : 'belanja ' + k}</dt><dd class="angka">${tot(d)}</dd></div></dl>
        ${perTanggal(d, tot, function (r) {
          var ket = biaya ? [JENIS[r.jenis], r.merk, n(r.qty) ? qty(n(r.qty)) + ' buah' : ''] : [r.merk, qty(n(r.qty)) + ' ' + satuan(r), n(r.total) ? A.hargaSatuan(n(r.total) / n(r.qty)) + '/' + satuan(r) : '', r.cat];
          return h`<li><button type="button" data-aksi="${biaya ? 'ubahBiaya' : 'ubahBeli'}" data-id="${r.id}"><span class="nama">${r.nama}</span>
            <span class="angka">${uang(r.total)}</span><span class="ket">${ket.filter(Boolean).join(', ')}</span></button></li>`;
        })}` : kosong(biaya ? 'Belum ada biaya' : 'Belum ada belanja ' + k, biaya ? 'Gaji, alat, langganan, dan biaya lain di luar bahan dicatat di sini.' : 'Belanja ' + k + ' ' + A.namaBulan(S.bulan) + ' akan muncul di sini.')}
      <div class="melayang ganda"><button type="button" class="tombol kedua" data-aksi="fotoBelanja">${A.ikon('foto')}Foto struk</button>
        <button type="button" class="tombol" data-aksi="${biaya ? 'tambahBiaya' : 'tambahBeli'}">${A.ikon('tambah')}${biaya ? 'Catat biaya' : 'Catat belanja'}</button></div>`;
  }
  function satuan(r) { var b = Data.hitungan().barang[Hitung.kunci(r.kel, r.nama)]; return b && b.satuan || 'satuan'; }

  // ==================================================================== pemakaian
  function pemakaian(S) {
    var k = S.kel.pemakaian, stok = Data.hitungan().bulan(S.bulan).stok;
    var d = dalamBulan('Pemakaian', S.bulan).filter(function (r) { return r.kel === k; });
    function nilai(r) { var s = stok[Hitung.kunci(r.kel, r.nama)]; return s ? n(r.qty) * s.hargaRata : 0; }
    var tot = function (x) { return rp(jumlah(x, nilai)); };
    return h`<h1>Pemakaian</h1>${kelPilihan('pemakaian', S)}
      ${d.length ? h`<dl class="ringkas"><div><dt>Nilai ${k} terpakai</dt><dd class="angka">${tot(d)}</dd></div></dl>
        ${perTanggal(d, tot, function (r) {
          return h`<li><button type="button" data-aksi="ubahPakai" data-id="${r.id}"><span class="nama">${r.nama}</span>
            <span class="angka">${qty(n(r.qty))} ${satuan(r)}</span>${(r.cat || r.jual) && h`<span class="ket">${r.cat || 'dari penjualan'}</span>`}</button></li>`;
        })}` : kosong('Belum ada pemakaian ' + k, k === 'bahan' ? 'Setiap kali produksi, catat bahan yang dipakai supaya stok berkurang.' : 'Kemasan yang diisi saat mencatat penjualan otomatis masuk ke sini.')}
      ${tombolTambah('tambahPakai', 'Catat pemakaian')}`;
  }

  // ==================================================================== stok
  function daftarStok(b, k) {
    var s = Data.hitungan().bulan(b).stok;
    return Object.keys(s).map(function (x) { return s[x]; }).filter(function (x) { return x.kel === k; })
      .sort(function (a, c) { return a.nama.localeCompare(c.nama, 'id'); });
  }
  function stok(S) {
    var k = S.kel.stok, r = Data.hitungan().bulan(S.bulan)[k], d = daftarStok(S.bulan, k);
    var aktif = d.filter(function (s) { return s.awal || s.beli || s.pakai || s.akhir || s.selisih; }), diam = d.length - aktif.length;
    var minus = aktif.filter(function (s) { return Data.anomali(s) === 'minus'; }), tanpa = aktif.filter(function (s) { return Data.anomali(s) === 'harga'; });
    aktif = minus.concat(tanpa, aktif.filter(function (s) { return !Data.anomali(s); }));
    return h`<h1>Stok</h1>${kelPilihan('stok', S)}
      <dl class="ringkas"><div><dt>Stok awal</dt><dd class="angka">${rp(r.awal)}</dd></div><div><dt>Belanja</dt><dd class="angka">${rp(r.beli)}</dd></div>
        <div><dt>Stok akhir</dt><dd class="angka">${rp(r.akhir)}</dd></div></dl>
      ${minus.length + tanpa.length > 0 && h`<div class="anomali-ringkas"><strong>${minus.length + tanpa.length} ${k} perlu dicek</strong>
        ${minus.length > 0 && h`<p>${minus.length} stok minus: ada belanja yang belum dicatat atau pemakaian yang kelebihan. <a href="#/opname">Perbaiki lewat opname</a></p>`}
        ${tanpa.length > 0 && h`<p>${tanpa.length} ada stok tetapi belum ada harga, jadi nilainya Rp0.</p>`}</div>`}
      ${aktif.length ? h`<ul class="daftar stok">${aktif.map(function (s) {
        var an = Data.anomali(s);
        return h`<li class="${an ? 'anomali' : ''}"><details><summary><span class="nama">${s.nama}${an && h` <b class="cap">${an === 'minus' ? 'Minus' : 'Tanpa harga'}</b>`}${Data.tipis(s) && h` <b class="cap tipis">Tipis</b>`}</span><span class="angka ${s.akhir < 0 ? 'minus' : ''}">${qty(s.akhir)} ${s.satuan}</span>
          <span class="ket">${s.harga ? (s.hargaBaru ? 'harga baru ' : 'rata-rata ') + A.hargaSatuan(s.harga) + '/' + (s.satuan || 'satuan') : 'belum ada harga beli'}</span><span class="ket angka">${rp(s.nilai)}</span></summary>
          <dl class="anak">${gerak('Stok awal', s.awal, s.nilaiAwal)}${gerak('Belanja', s.beli, s.nilaiBeli)}${gerak('Dipakai', -s.pakai, -s.pakai * s.hargaRata)}
          ${s.selisih !== 0 && gerak('Koreksi opname', s.selisih, s.nilaiSelisih)}${s.sesuai !== 0 && gerak('Harga baru', 0, s.sesuai)}${gerak('Stok akhir', s.akhir, s.nilai, 'tebal')}</dl>
          <p class="ubah-harga"><button type="button" class="tautan" data-aksi="hargaBaru" data-kel="${s.kel}" data-kunci="${s.kunci}">Ubah harga per ${s.satuan || 'satuan'}</button></p></details></li>`;
      })}</ul>` : kosong('Belum ada stok ' + k, 'Isi stok awal di Pengaturan, atau catat belanja.', h`<a class="tombol kedua" href="#/pengaturan">Buka Pengaturan</a>`)}
      ${aktif.some(Data.tipis) && h`<p class="catatan">Tipis: setelah dipakai satu resep, sisanya kurang dari 50% kebutuhan resep, atau sudah sampai batas yang Anda isi.</p>`}
      ${diam > 0 && h`<p class="catatan">${diam} ${k} lain tidak punya stok dan tidak bergerak bulan ini.</p>`}
      <p class="catatan">Stok akhir ${A.namaBulan(S.bulan)} otomatis menjadi stok awal ${A.namaBulan(Hitung.geserBulan(S.bulan, 1))}.</p>`;
    function gerak(nama, q, v, kelas) {
      return h`<div class="tiga ${kelas || ''}"><dt>${nama}</dt><dd class="angka">${qty(q)}</dd><dd class="angka">${uang(v)}</dd></div>`;
    }
  }

  // ==================================================================== opname
  function opname(S) {
    var k = S.kel.opname, d = daftarStok(S.bulan, k), draf = S.draf[S.bulan] || {}, punya = {};
    Data.ambil('Opname').forEach(function (r) { if (Data.sah(r) && r.bulan === S.bulan) punya[Hitung.kunci(r.kel, r.nama)] = r; });
    d.sort(function (a, b) { return (b.awal || b.beli || b.pakai ? 1 : 0) - (a.awal || a.beli || a.pakai ? 1 : 0); });
    return h`<h1>Opname</h1><p class="pengantar">Hitung stok yang benar-benar ada di akhir ${A.namaBulan(S.bulan)}, lalu isi yang berbeda saja. Kurang dihitung kerugian, lebih dihitung koreksi. Keduanya tampil sebagai Selisih stok di laba rugi, terpisah dari HPP.</p>
      ${kelPilihan('opname', S)}
      ${d.length ? h`<form id="formOpname" autocomplete="off"><div class="opname-kepala" aria-hidden="true"><span>${NAMA_KEL[k]}</span><span>Hitungan asli</span></div>
      <ul class="opname">${d.map(function (s) {
        var x = draf[s.kunci] || {}, r = punya[s.kunci], fisik = x.fisik !== undefined ? x.fisik : r ? A.tulisan(r.fisik) : '', cat = x.cat !== undefined ? x.cat : r ? r.cat : '';
        var id = 'o-' + s.kunci.replace(/[^a-z0-9]/g, '-');
        return h`<li data-kunci="${s.kunci}" data-sistem="${s.sistem}" data-harga="${s.hargaRata}" data-satuan="${s.satuan}">
          <label for="${id}"><span class="nama">${s.nama}</span><span class="ket">catatan: ${qty(s.sistem)} ${s.satuan}</span></label>
          <input id="${id}" name="fisik" data-angka="qty" inputmode="decimal" value="${fisik}" placeholder="${qty(s.sistem)}">
          <div class="selisih" ${fisik === '' ? 'hidden' : ''}><output>${teksSelisih(s.sistem, fisik, s.harga, s.satuan)}</output>
          <input name="cat" value="${cat}" placeholder="Alasan, misalnya tumpah" aria-label="Alasan selisih ${s.nama}"></div></li>`;
      })}</ul><div class="melayang"><button class="tombol" id="simpanOpname">Simpan opname</button></div></form>`
        : kosong('Belum ada ' + k, 'Tambahkan daftar ' + k + ' di Pengaturan.', h`<a class="tombol kedua" href="#/pengaturan">Buka Pengaturan</a>`)}`;
  }
  function teksSelisih(sistem, fisik, harga, sat) {
    var f = A.baca(fisik); if (f === null) return '';
    var s = Math.round((f - sistem) * 1000) / 1000;
    return s === 0 ? 'Cocok' : (s < 0 ? 'Kurang ' : 'Lebih ') + qty(Math.abs(s)) + ' ' + sat + ' (' + rp(Math.abs(s * harga)) + ')';
  }

  // ==================================================================== hitung hpp
  function resep() {
    var d = Data.resep(), dipakai = {};
    d.forEach(function (r) { (r.komponen || []).forEach(function (k) { dipakai[k.id] = 1; }); });
    function kartu(r) {
      var x = Data.hppResep(r), sat = r.satuanHasil || 'pcs', dasar = !!dipakai[r.id] || !r.margin;
      var tetap = (r.bahan || []).concat(r.kemasan || []).filter(function (b) { return b.tetap; }).length;
      return h`<li><button type="button" data-aksi="ubahResep" data-id="${r.id}"><span class="nama">${r.nama}</span><span class="angka tebal">${dasar ? A.hargaSatuan(x.hpp) + '/' + sat : rp(x.jual)}</span>
        <span class="ket">${dasar ? 'HPP. Satu resep jadi ' + qty(n(r.hasil)) + ' ' + sat : 'HPP ' + A.hargaSatuan(x.hpp) + ', untung ' + A.hargaSatuan(x.untung) + ' per ' + sat + ' (' + A.persen(x.margin) + ')'}
        ${x.rincian.length > 0 && h`<br>${x.rincian.map(function (k) { return k.nama + ' ' + qty(k.qty) + ' ' + k.satuan; }).join(', ')}`}
        ${tetap > 0 && h`<br>${tetap} harga diisi manual, tidak ikut berubah`}
        ${x.tanpaHarga.length > 0 && h`<br><span class="minus">Belum ada harga: ${x.tanpaHarga.join(', ')}</span>`}</span></button></li>`;
    }
    var produk = d.filter(function (r) { return !dipakai[r.id]; }), dasar = d.filter(function (r) { return dipakai[r.id]; });
    return h`<h1>Hitung HPP</h1>${d.length ? h`<p class="pengantar">HPP dan harga jual langsung berubah saat harga rata-rata bahan berubah.</p>
      ${produk.length > 0 && h`<section class="hari">${dasar.length > 0 && h`<h3>Produk</h3>`}<ul class="daftar">${produk.map(kartu)}</ul></section>`}
      ${dasar.length > 0 && h`<section class="hari"><h3>Dipakai di produk lain</h3><ul class="daftar">${dasar.map(kartu)}</ul></section>`}`
      : kosong('Belum ada resep', 'Masukkan bahan satu resep dan jumlah jadinya. HPP dan harga jualnya langsung terhitung.')}
      <div class="melayang ganda">${d.length > 0 && h`<button type="button" class="tombol kedua" data-aksi="gabungResep">Gabung resep</button>`}<button type="button" class="tombol" data-aksi="tambahResep">${A.ikon('tambah')}Tambah resep</button></div>`;
  }

  // ==================================================================== pengaturan
  function pengaturan(S) {
    var sambung = Data.tersambung(), m = Data.ambil('Master'), sa = Data.ambil('StokAwal');
    function daftarMaster(k) {
      var d = m.filter(function (r) { return r.kel === k; }).sort(function (a, b) { return String(a.nama).localeCompare(b.nama, 'id'); });
      return h`<details class="lipat"><summary><span>${NAMA_KEL[k]}${A.ikon('turun')}</span><span class="ket">${d.length}</span></summary>
        <ul class="daftar">${d.map(function (r) { return h`<li><button type="button" data-aksi="ubahMaster" data-id="${r.id}"><span class="nama">${r.nama}</span><span class="ket">${r.satuan}</span></button></li>`; })}</ul>
        <button type="button" class="tombol kedua" data-aksi="tambahMaster" data-kel="${k}">Tambah ${k}</button></details>`;
    }
    return h`<h1>Pengaturan</h1>
      <section class="atur"><h2>Usaha</h2><form id="formUsaha" autocomplete="off">
        <label class="isian"><span>Nama usaha</span><input name="nama" value="${Data.atur('nama_usaha')}" placeholder="Nama usaha Anda"></label>
        <label class="isian"><span>Kas awal, sebelum catatan pertama</span><input name="kas" data-angka="uang" inputmode="numeric" value="${A.tulisan(Data.atur('kas_awal'))}" placeholder="0"></label>
        <button class="tombol kedua">Simpan</button></form></section>
      <section class="atur"><h2>Buka di HP lain</h2><p>Pindai kode QR dengan kamera HP itu, langsung masuk.</p>
        <div class="tombol-baris"><button type="button" class="tombol kedua" data-aksi="bagikan">Tampilkan kode QR</button>${Aplikasi.iphone() && h`<button type="button" class="tombol kedua" data-aksi="pasang">Pasang di layar utama</button>`}</div></section>
      <section class="atur"><h2>Daftar bahan dan kemasan</h2>${daftarMaster('bahan')}${daftarMaster('kemasan')}</section>
      <section class="atur"><h2>Stok awal pertama kali</h2><p>Diisi sekali saja saat mulai memakai aplikasi. Bulan berikutnya terisi sendiri dari stok akhir.</p>
        <details class="lipat"><summary><span>Stok awal${A.ikon('turun')}</span><span class="ket">${sa.length}</span></summary><ul class="daftar">${sa.map(function (r) {
          return h`<li><button type="button" data-aksi="ubahAwal" data-id="${r.id}"><span class="nama">${r.nama}</span><span class="angka">${uang(r.nilai)}</span><span class="ket">${A.namaBulan(r.bulan, true)}, ${qty(n(r.qty))} ${satuan(r)}</span></button></li>`;
        })}</ul><button type="button" class="tombol kedua" data-aksi="tambahAwal">Tambah stok awal</button></details></section>
      <section class="atur"><h2>Pengingat stok tipis</h2><p>Otomatis dari resep: barang dianggap tipis kalau setelah dipakai satu resep, sisanya kurang dari 50% kebutuhan resep itu. Untuk barang di luar resep, isi batasnya sendiri. ${Data.ambil('Pengaturan').filter(function (r) { return r.id.indexOf('min-') === 0; }).length} barang punya batas sendiri.</p>
        <div class="tombol-baris"><button type="button" class="tombol kedua" data-aksi="aturMinimum" data-kel="bahan">Atur bahan</button><button type="button" class="tombol kedua" data-aksi="aturMinimum" data-kel="kemasan">Atur kemasan</button></div></section>
      <section class="atur"><h2>Cadangan</h2><p>Unduh semua catatan sebagai satu file, atau masukkan file cadangan.</p>
        <div class="tombol-baris"><button type="button" class="tombol kedua" data-aksi="ekspor">Unduh cadangan</button><button type="button" class="tombol kedua" data-aksi="impor">Masukkan file</button></div></section>
      <section class="atur"><h2>Hapus data di HP ini</h2><p>${sambung ? 'Data di spreadsheet tidak ikut terhapus.' : 'Data belum tersambung ke spreadsheet, jadi unduh cadangan dulu.'}</p>
        <button type="button" class="tombol kedua bahaya-teks" data-aksi="kosongkan">Hapus data di HP ini</button></section>`;
  }

  function awalan() {
    return h`<section class="awalan"><h1>Masuk</h1><p>Cukup sekali di HP ini. Berikutnya langsung terbuka.</p>
      <form id="formMasuk"><label class="isian"><span>Kata sandi</span><input type="password" name="kode" autocomplete="current-password" autocapitalize="off" spellcheck="false" required></label>
      <p class="galat" role="alert" hidden></p><button class="tombol">Masuk</button></form></section>`;
  }

  window.Layar = {
    laporan: laporan, penjualan: penjualan, belanja: belanja, pemakaian: pemakaian, stok: stok, opname: opname, resep: resep, pengaturan: pengaturan,
    awalan: awalan, sorotan: sorotan, teksSelisih: teksSelisih, daftarStok: daftarStok, satuan: satuan, bersihJual: bersihJual
  };
})();
