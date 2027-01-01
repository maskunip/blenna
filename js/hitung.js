/*
 * Mesin hitung: stok, HPP, laba rugi, neraca.
 * Tidak menyentuh tampilan atau penyimpanan, jadi bisa diuji terpisah.
 *
 * Aturan:
 *   harga rata-rata = (nilai stok awal + total belanja) / (qty awal + qty belanja)
 *   stok sistem     = qty awal + belanja - pemakaian
 *   stok akhir      = hasil opname kalau ada, kalau tidak = stok sistem
 *   HPP             = nilai awal + belanja - nilai stok sistem (hanya pemakaian yang dicatat)
 *   selisih opname  = nilai stok akhir - nilai stok sistem, baris sendiri di laba rugi (lebih +, kurang -)
 *   stok akhir (qty dan nilai) otomatis menjadi stok awal bulan berikutnya
 */
(function (global) {
  'use strict';

  var KELOMPOK = ['bahan', 'kemasan'];

  function angka(x) { x = Number(x); return isFinite(x) ? x : 0; }
  function bulat0(x) { return Math.abs(x) < 1e-6 ? 0 : x; }
  function kunci(kel, nama) { return kel + '|' + String(nama || '').trim().toLowerCase(); }
  function geserBulan(b, n) {
    var t = Number(b.slice(0, 4)) * 12 + Number(b.slice(5, 7)) - 1 + n;
    return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0');
  }

  function hitung(data) {
    var gerak = {};      // bulan -> kunci -> {awalQty, awalNilai, beliQty, beliNilai, pakai, fisik}
    var uang = {};       // bulan -> ringkasan penjualan dan biaya
    var barang = {};     // kunci -> {kel, nama, satuan}
    var semuaBulan = {};

    function daftar(kel, nama, satuan) {
      var k = kunci(kel, nama);
      if (!barang[k]) barang[k] = { kunci: k, kel: kel, nama: String(nama).trim(), satuan: satuan || '' };
      return k;
    }
    function g(b, k) {
      semuaBulan[b] = 1;
      var m = gerak[b] || (gerak[b] = {});
      return m[k] || (m[k] = { awalQty: 0, awalNilai: 0, beliQty: 0, beliNilai: 0, pakai: 0, fisik: null });
    }
    function u(b) {
      semuaBulan[b] = 1;
      return uang[b] || (uang[b] = {
        transaksi: 0, pcs: 0, kotor: 0, diskon: 0, ongkir: 0, subsidi: 0, lain: 0,
        biaya: {}, totalBiaya: 0, prive: 0, setor: 0
      });
    }

    (data.Master || []).forEach(function (r) { daftar(r.kel, r.nama, r.satuan); });
    (data.StokAwal || []).forEach(function (r) {
      var x = g(r.bulan, daftar(r.kel, r.nama)); x.awalQty += angka(r.qty); x.awalNilai += angka(r.nilai);
    });
    (data.Pembelian || []).forEach(function (r) {
      var x = g(r.tgl.slice(0, 7), daftar(r.kel, r.nama)); x.beliQty += angka(r.qty); x.beliNilai += angka(r.total);
    });
    (data.Pemakaian || []).forEach(function (r) {
      g(r.tgl.slice(0, 7), daftar(r.kel, r.nama)).pakai += angka(r.qty);
    });
    (data.Opname || []).forEach(function (r) {
      if (r.fisik === '' || r.fisik == null) return;
      g(r.bulan, daftar(r.kel, r.nama)).fisik = angka(r.fisik);
    });
    // Harga baru: stok akhir bulan itu dinilai ulang. Selisihnya masuk modal, bukan laba.
    var hargaBaru = {};
    (data.HargaBaru || []).forEach(function (r) {
      if (!(angka(r.harga) > 0)) return;
      hargaBaru[r.bulan + '|' + kunci(r.kel, r.nama)] = angka(r.harga); semuaBulan[r.bulan] = 1;
    });
    (data.Penjualan || []).forEach(function (r) {
      var x = u(r.tgl.slice(0, 7));
      x.transaksi++; x.pcs += angka(r.pcs); x.kotor += angka(r.pcs) * angka(r.harga);
      x.diskon += angka(r.diskon); x.ongkir += angka(r.ongkir);
      x.subsidi += angka(r.subsidi); x.lain += angka(r.lain);
    });
    (data.Biaya || []).forEach(function (r) {
      var x = u(r.tgl.slice(0, 7)), n = angka(r.total);
      if (r.jenis === 'prive') { x.prive += n; return; }
      if (r.jenis === 'setor') { x.setor += n; return; }
      var nama = String(r.nama || 'Lainnya').trim();
      x.biaya[nama] = (x.biaya[nama] || 0) + n; x.totalBiaya += n;
    });

    var urut = Object.keys(semuaBulan).sort();
    var hasil = {}, bawa = {}, hargaTerakhir = {}, kas = angka(data.kasAwal), modalAwal = angka(data.kasAwal);
    var setorBersih = 0, labaTotal = 0, labaTahun = {}, terakhir = null, sesuaiTotal = 0;

    function satuBulan(b) {
      var gb = gerak[b] || {}, ub = uang[b] || null, stok = {}, r = { bulan: b, adaData: !!(gerak[b] || uang[b]) };
      var ring = {};
      KELOMPOK.forEach(function (kel) { ring[kel] = { awal: 0, beli: 0, akhir: 0, koreksi: 0, hpp: 0, sesuai: 0 }; });

      Object.keys(barang).forEach(function (k) {
        var x = gb[k] || { awalQty: 0, awalNilai: 0, beliQty: 0, beliNilai: 0, pakai: 0, fisik: null };
        var p = bawa[k] || { qty: 0, nilai: 0 };
        var qAwal = p.qty + x.awalQty, nAwal = p.nilai + x.awalNilai;
        modalAwal += x.awalNilai;
        var qAda = qAwal + x.beliQty, nAda = nAwal + x.beliNilai, harga;
        // Stok awal minus tidak punya nilai, jadi harga diambil dari belanja bulan ini saja.
        if (qAwal < 0) harga = x.beliQty > 0 ? x.beliNilai / x.beliQty : (hargaTerakhir[k] || 0);
        else if (bulat0(qAda) > 0) harga = nAda / qAda;
        else harga = hargaTerakhir[k] || 0;
        if (harga > 0) hargaTerakhir[k] = harga;

        var sistem = bulat0(qAda - x.pakai);
        var akhir = x.fisik === null ? sistem : x.fisik;
        var nilaiRata = akhir > 0 ? akhir * harga : 0, rata = harga, baru = barang[k] && hargaBaru[b + '|' + k];
        var nilaiSistem = sistem > 0 ? sistem * rata : 0;
        if (baru) { harga = baru; hargaTerakhir[k] = baru; }
        var nilai = baru ? (akhir > 0 ? akhir * baru : 0) : nilaiRata;
        var selisih = x.fisik === null ? 0 : bulat0(x.fisik - sistem);
        var s = {
          kunci: k, kel: barang[k].kel, nama: barang[k].nama, satuan: barang[k].satuan,
          awal: bulat0(qAwal), nilaiAwal: nAwal, beli: x.beliQty, nilaiBeli: x.beliNilai, pakai: x.pakai,
          sistem: sistem, fisik: x.fisik, selisih: selisih, nilaiSelisih: nilaiRata - nilaiSistem,
          akhir: akhir, harga: harga, hargaTerakhir: hargaTerakhir[k] || 0, hargaRata: rata, hargaBaru: baru || 0, sesuai: nilai - nilaiRata, nilai: nilai, hpp: nAda - nilaiSistem
        };
        stok[k] = s; bawa[k] = { qty: akhir, nilai: nilai };
        var t = ring[s.kel];
        t.awal += nAwal; t.beli += x.beliNilai; t.akhir += nilai; t.koreksi += s.nilaiSelisih; t.hpp += s.hpp; t.sesuai += s.sesuai;
      });

      var z = ub || { transaksi: 0, pcs: 0, kotor: 0, diskon: 0, ongkir: 0, subsidi: 0, lain: 0, biaya: {}, totalBiaya: 0, prive: 0, setor: 0 };
      Object.keys(z).forEach(function (n) { r[n] = z[n]; });
      r.stok = stok; r.bahan = ring.bahan; r.kemasan = ring.kemasan;
      r.kasMasuk = r.kotor - r.diskon - r.subsidi - r.lain;
      lengkapi(r);

      kas += r.kasMasuk - r.bahan.beli - r.kemasan.beli - r.totalBiaya - r.prive + r.setor;
      setorBersih += r.setor - r.prive;
      sesuaiTotal += r.bahan.sesuai + r.kemasan.sesuai;
      var th = b.slice(0, 4);
      labaTahun[th] = (labaTahun[th] || 0) + r.labaBersih; labaTotal += r.labaBersih;
      r.neraca = {
        kas: kas, bahan: r.bahan.akhir, kemasan: r.kemasan.akhir,
        aset: kas + r.bahan.akhir + r.kemasan.akhir,
        modalAwal: modalAwal, setorBersih: setorBersih, sesuai: sesuaiTotal,
        labaLalu: labaTotal - labaTahun[th], labaTahunIni: labaTahun[th],
        modal: modalAwal + setorBersih + labaTotal + sesuaiTotal
      };
      return r;
    }

    function pastikan(b) {
      if (!terakhir) {
        var mulai = urut.length && urut[0] < b ? urut[0] : b;
        hasil[mulai] = satuBulan(mulai); terakhir = mulai;
      }
      while (terakhir < b) { terakhir = geserBulan(terakhir, 1); hasil[terakhir] = satuBulan(terakhir); }
    }
    if (urut.length) pastikan(urut[urut.length - 1]);

    function bulan(b) {
      if (urut.length && b < urut[0]) return kosong(b);
      pastikan(b);
      return hasil[b] || kosong(b);
    }
    function kosong(b) {
      return hitung({ kasAwal: data.kasAwal, Master: data.Master }).bulan(b);
    }

    // Gabungan 12 bulan. Stok awal = awal bulan pertama, stok akhir = akhir bulan terakhir.
    function tahun(th) {
      var daftarBulan = [], t = { tahun: th, biaya: {} };
      for (var i = 1; i <= 12; i++) daftarBulan.push(bulan(th + '-' + String(i).padStart(2, '0')));
      ['transaksi', 'pcs', 'kotor', 'diskon', 'ongkir', 'subsidi', 'lain', 'totalBiaya', 'prive', 'setor'].forEach(function (n) {
        t[n] = daftarBulan.reduce(function (a, x) { return a + x[n]; }, 0);
      });
      daftarBulan.forEach(function (x) {
        Object.keys(x.biaya).forEach(function (n) { t.biaya[n] = (t.biaya[n] || 0) + x.biaya[n]; });
      });
      var ada = daftarBulan.filter(function (x) { return x.adaData; });
      var a = ada[0] || daftarBulan[0], z = ada[ada.length - 1] || daftarBulan[11];
      KELOMPOK.forEach(function (kel) {
        var s = { awal: a[kel].awal, akhir: z[kel].akhir, beli: 0, koreksi: 0, hpp: 0, sesuai: 0 };
        ada.forEach(function (x) { s.beli += x[kel].beli; s.koreksi += x[kel].koreksi; s.hpp += x[kel].hpp; s.sesuai += x[kel].sesuai; });
        t[kel] = s;
      });
      lengkapi(t);
      t.daftar = daftarBulan; t.adaData = ada.length > 0; t.sampai = z.bulan; t.neraca = z.neraca;
      return t;
    }

    return {
      bulan: bulan, tahun: tahun, barang: barang,
      pertama: urut[0] || null, terakhir: urut[urut.length - 1] || null,
      adaDi: function (b) { return !!semuaBulan[b]; }
    };
  }

  // Susunan sama dengan sheet HPP di Excel lama.
  function lengkapi(r) {
    r.omset = r.kotor + r.ongkir;
    r.hpp = r.bahan.hpp + r.kemasan.hpp;
    r.selisihStok = r.bahan.koreksi + r.kemasan.koreksi;
    r.labaKotor = r.omset - r.hpp;
    r.biayaJual = r.ongkir + r.subsidi + r.diskon + r.lain;
    r.labaOperasi = r.labaKotor + r.selisihStok - r.biayaJual;
    r.labaBersih = r.labaOperasi - r.totalBiaya;
    r.margin = r.omset ? r.labaBersih / r.omset : 0;
  }

  /*
   * HPP dan harga jual satu resep. hargaStok(kel, nama) memberi harga rata-rata per satuan.
   * dasar 'jual': margin dihitung dari harga jual. dasar 'hpp': untung ditambahkan di atas HPP.
   */
  // cariResep(id) memberi resep lain yang dipakai di dalam resep ini. Nilainya HPP, bukan harga jual.
  function hitungResep(r, hargaStok, cariResep, jejak) {
    var kosong = [], rincian = [];
    jejak = (jejak || []).concat(r.id || []);
    var olahan = (r.komponen || []).reduce(function (a, k) {
      var x = cariResep && jejak.indexOf(k.id) < 0 ? cariResep(k.id) : null, y = x && hitungResep(x, hargaStok, cariResep, jejak);
      if (!y || !y.hpp) kosong.push(x ? x.nama : k.nama || 'resep yang terhapus');
      if (y) y.tanpaHarga.forEach(function (t) { if (kosong.indexOf(t) < 0) kosong.push(t); });
      var nilai = y ? angka(k.qty) * y.hpp : 0;
      rincian.push({ nama: x ? x.nama : k.nama, qty: angka(k.qty), satuan: x && x.satuanHasil || 'pcs', nilai: nilai });
      return a + nilai;
    }, 0);
    function jumlah(daftar, kel) {
      return (daftar || []).reduce(function (a, x) {
        var h = x.tetap ? angka(x.harga) : angka(hargaStok(kel, x.nama)) || angka(x.harga);
        if (!h && angka(x.qty)) kosong.push(x.nama);
        return a + angka(x.qty) * h;
      }, 0);
    }
    var bahan = jumlah(r.bahan, 'bahan'), hasil = angka(r.hasil), lain = angka(r.lain), kemasan = jumlah(r.kemasan, 'kemasan');
    var hpp = hasil > 0 ? (olahan + bahan + lain) / hasil + kemasan : 0, m = angka(r.margin) / 100, bulat = angka(r.bulat);
    var pas = r.dasar === 'hpp' ? hpp * (1 + m) : m < 1 ? hpp / (1 - m) : 0;
    var jual = bulat > 0 ? Math.ceil((pas - 1e-6) / bulat) * bulat : Math.ceil(pas - 1e-6);
    return { olahan: olahan, rincian: rincian, bahan: bahan, lain: lain, kemasan: kemasan, hasil: hasil, hpp: hpp, jual: jual, untung: jual - hpp,
      margin: jual ? (jual - hpp) / jual : 0, markup: hpp ? (jual - hpp) / hpp : 0, tanpaHarga: kosong };
  }

  // Kebutuhan terbesar tiap barang untuk membuat satu resep, termasuk bahan dari resep di dalamnya.
  function kebutuhanResep(daftar) {
    var peta = {}, maks = {};
    daftar.forEach(function (r) { peta[r.id] = r; });
    function isi(r, kali, ke, jejak) {
      if (jejak.indexOf(r.id) >= 0) return;
      (r.bahan || []).forEach(function (b) { var k = kunci('bahan', b.nama); ke[k] = (ke[k] || 0) + angka(b.qty) * kali; });
      (r.kemasan || []).forEach(function (b) { var k = kunci('kemasan', b.nama); ke[k] = (ke[k] || 0) + angka(b.qty) * angka(r.hasil) * kali; });
      (r.komponen || []).forEach(function (x) { var y = peta[x.id]; if (y && angka(y.hasil) > 0) isi(y, kali * angka(x.qty) / angka(y.hasil), ke, jejak.concat(r.id)); });
    }
    daftar.forEach(function (r) {
      var ke = {}; isi(r, 1, ke, []);
      Object.keys(ke).forEach(function (k) { if (ke[k] > (maks[k] || 0)) maks[k] = ke[k]; });
    });
    return maks;
  }
  // Minus, atau setelah dipakai satu resep sisanya kurang dari 50% kebutuhan resep itu, atau sampai di batas yang diisi sendiri.
  function statusTipis(akhir, butuh, minimum) {
    if (akhir < 0) return 'minus';
    return (butuh > 0 && akhir - butuh < butuh * 0.5) || (minimum > 0 && akhir <= minimum) ? 'tipis' : '';
  }

  var api = { hitungResep: hitungResep, kebutuhanResep: kebutuhanResep, statusTipis: statusTipis, hitung: hitung, kunci: kunci, geserBulan: geserBulan, angka: angka };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.Hitung = api;
})(typeof window !== 'undefined' ? window : this);
