/* Lembar isian: tambah dan ubah catatan. */
(function () {
  'use strict';
  var A = Alat, h = A.h, n = Hitung.angka, BARU = '__baru__';

  function isian(label, isi, ket) { return h`<label class="isian"><span>${label}</span>${isi}${ket && h`<small>${ket}</small>`}</label>`; }
  function uangInput(nama, nilai, wajib) { return h`<input name="${nama}" data-angka="uang" inputmode="numeric" value="${A.tulisan(n(nilai) || (wajib ? '' : ''))}" placeholder="0" ${wajib ? 'required' : ''}>`; }
  function qtyInput(nama, nilai, wajib) { return h`<input name="${nama}" data-angka="qty" inputmode="decimal" value="${A.tulisan(n(nilai) || '')}" placeholder="0" ${wajib ? 'required' : ''}>`; }
  function tglInput(v) { return isian('Tanggal', h`<input type="date" name="tgl" value="${v}" required>`); }
  function kaki(ada, teks) {
    return h`<p class="galat" role="alert" hidden></p><div class="tombol-baris kaki">${ada && h`<button type="button" class="tombol kedua bahaya-teks" data-hapus>Hapus</button>`}<button class="tombol">${teks || 'Simpan'}</button></div>`;
  }
  function barang(kel) {
    return Data.ambil('Master').filter(function (r) { return r.kel === kel; }).sort(function (a, b) { return String(a.nama).localeCompare(b.nama, 'id'); });
  }
  function pilihBarang(kel, nilai, tanpaBaru) {
    var k = Hitung.kunci(kel, nilai), d = barang(kel), ada = d.some(function (r) { return Hitung.kunci(kel, r.nama) === k; });
    return h`<select name="nama" required><option value="" ${nilai ? '' : 'selected'}>Pilih ${kel}</option>
      ${nilai && !ada && h`<option selected>${nilai}</option>`}
      ${d.map(function (r) { return h`<option value="${r.nama}" ${Hitung.kunci(kel, r.nama) === k ? 'selected' : ''}>${r.nama}</option>`; })}
      ${!tanpaBaru && h`<option value="${BARU}">Tambah ${kel} baru…</option>`}</select>`;
  }
  function usulan(id, daftar) { return h`<datalist id="${id}">${daftar.map(function (x) { return h`<option value="${x}"></option>`; })}</datalist>`; }
  function unik(daftar) {
    var c = {}; daftar.forEach(function (x) { x = String(x || '').trim(); if (x) c[x] = (c[x] || 0) + 1; });
    return Object.keys(c).sort(function (a, b) { return c[b] - c[a]; });
  }

  // Memasang perilaku umum: simpan, hapus, dan pesan salah di dalam lembar.
  function buka(judul, isi, simpan, saatHapus) {
    var l = A.bukaLembar(judul, h`<form class="formulir" autocomplete="off">${isi}</form>`), f = l.querySelector('form'), sibuk = false;
    f.addEventListener('submit', function (e) {
      e.preventDefault(); if (sibuk) return;
      var v = {}; new FormData(f).forEach(function (x, k) { v[k] = typeof x === 'string' ? x.trim() : x; });
      Promise.resolve().then(function () { sibuk = true; return simpan(v, f); }).then(function (pesan) {
        A.tutupLembar(); A.roti(pesan || 'Tersimpan');
      }).catch(function (err) { sibuk = false; var g = f.querySelector('.galat'); g.textContent = err.message; g.hidden = false; g.scrollIntoView({ block: 'nearest' }); });
    });
    f.addEventListener('input', function () { f.querySelector('.galat').hidden = true; });
    var b = f.querySelector('[data-hapus]');
    if (b) b.onclick = function () {
      var ids = saatHapus(); if (!ids) return;
      Data.hapus(ids).then(function () { A.tutupLembar(); A.roti('Terhapus', 'Kembalikan', function () { Data.pulihkan(ids); }); });
    };
    return f;
  }
  function wajibQty(v, nama) { var x = A.baca(v); if (x === null || x <= 0) throw new Error(nama + ' harus lebih dari 0.'); return x; }
  function selesai(tgl) { Aplikasi.lompat(tgl.slice(0, 7)); }
  // Kalau yang dibuka bulan lampau, tanggal awal mengikuti bulan itu supaya tidak salah bulan.
  function tglAwal(S) {
    var kini = A.hariIni(); if (S.bulan === kini.slice(0, 7)) return kini;
    if (S.bulan > kini.slice(0, 7)) return S.bulan + '-01';
    return S.bulan + '-' + String(new Date(+S.bulan.slice(0, 4), +S.bulan.slice(5), 0).getDate()).padStart(2, '0');
  }
  function buatBarang(kel, v) {
    var nama = (v.namaBaru || '').trim(), sat = (v.satuanBaru || '').trim();
    if (!nama || !sat) throw new Error('Isi nama dan satuan ' + kel + ' baru.');
    if (barang(kel).some(function (r) { return Hitung.kunci(kel, r.nama) === Hitung.kunci(kel, nama); })) throw new Error(nama + ' sudah ada di daftar.');
    return { tab: 'Master', kel: kel, nama: nama, satuan: sat };
  }
  function kotakBaru(kel) {
    return h`<div class="kotak-baru" hidden>${isian('Nama ' + kel + ' baru', h`<input name="namaBaru">`)}${isian('Satuan', h`<input name="satuanBaru" list="satuan" autocapitalize="off" placeholder="gram, pcs, butir">`)}${usulan('satuan', ['gram', 'ml', 'butir', 'pcs', 'lembar'])}</div>`;
  }

  // -------------------------------------------------------------- penjualan
  function jual(S, r) {
    var ada = !!r; r = r || { tgl: tglAwal(S), pcs: 1 };
    var lama = Data.ambil('Penjualan').filter(Data.sah).sort(function (a, b) { return a.tgl < b.tgl ? 1 : -1; });
    var harga = unik(lama.slice(0, 60).map(function (x) { return n(x.harga) || ''; })).slice(0, 6).map(Number).sort(function (a, b) { return a - b; });
    var kms = ada ? Data.ambil('Pemakaian').filter(function (x) { return x.jual === r.id; }) : [];
    var opsi = n(r.diskon) || n(r.ongkir) || n(r.subsidi) || n(r.lain);
    var kanal = unik(lama.map(function (x) { return x.kanal; }).concat(['Shopee', 'WhatsApp', 'Tunai'])).slice(0, 5);
    var f = buka(ada ? 'Ubah penjualan' : 'Catat penjualan', h`
      ${tglInput(r.tgl)}
      ${isian('Pembeli atau produk', h`<input name="pembeli" value="${r.pembeli}" placeholder="Misalnya: mbak Ayu, 2 matcha">`)}
      <fieldset class="keping"><legend>Dijual lewat</legend>${kanal.map(function (k) { return h`<label><input type="radio" name="kanal" value="${k}" ${k === r.kanal ? 'checked' : ''}><span>${k}</span></label>`; })}
        ${r.kanal && kanal.indexOf(r.kanal) < 0 && h`<label><input type="radio" name="kanal" value="${r.kanal}" checked><span>${r.kanal}</span></label>`}</fieldset>
      <div class="berdua sempit">${isian('Jumlah (pcs)', qtyInput('pcs', r.pcs, true))}${isian('Harga per pcs', uangInput('harga', r.harga, true))}</div>
      ${harga.length > 0 && h`<div class="cepat" aria-label="Harga yang sering dipakai">${harga.map(function (x) { return h`<button type="button" data-harga="${x}">${A.uang(x)}</button>`; })}</div>`}
      <details class="opsi" ${opsi ? 'open' : ''}><summary><span>Diskon, ongkir, dan potongan${A.ikon('turun')}</span></summary>
        <div class="berdua">${isian('Diskon', uangInput('diskon', r.diskon))}${isian('Ongkir', uangInput('ongkir', r.ongkir))}</div>
        <div class="berdua">${isian('Subsidi ongkir', uangInput('subsidi', r.subsidi), 'Ongkir yang Anda tanggung')}${isian('Potongan lain', uangInput('lain', r.lain), 'Misalnya admin Shopee')}</div></details>
      <details class="opsi" ${kms.length ? 'open' : ''}><summary><span>Kemasan yang dipakai${A.ikon('turun')}</span></summary><div id="barisKemasan"></div>
        <button type="button" class="tombol kedua" id="tambahKemasan">Tambah kemasan</button></details>
      ${isian('Catatan', h`<input name="cat" value="${r.cat}">`)}
      <dl class="total" aria-live="polite"><div><dt>Pembeli bayar</dt><dd class="angka" id="tBayar"></dd></div><div class="tebal"><dt>Anda terima bersih</dt><dd class="angka" id="tBersih"></dd></div></dl>
      ${kaki(ada)}`, function (v, f) {
      var pcs = wajibQty(v.pcs, 'Jumlah'), id = r.id || 'j' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      var baru = Object.assign({}, r, { id: id, tab: 'Penjualan', tgl: v.tgl, pembeli: v.pembeli, kanal: v.kanal || '', pcs: pcs, harga: n(A.baca(v.harga)),
        diskon: n(A.baca(v.diskon)), ongkir: n(A.baca(v.ongkir)), subsidi: n(A.baca(v.subsidi)), lain: n(A.baca(v.lain)), cat: v.cat });
      var daftar = [baru], sisa = kms.slice();
      f.querySelectorAll('.baris-barang').forEach(function (b) {
        var nama = b.querySelector('select').value, q = A.baca(b.querySelector('input').value); if (!nama) return;
        daftar.push(Object.assign({}, sisa.shift() || {}, { tab: 'Pemakaian', tgl: v.tgl, kel: 'kemasan', nama: nama, qty: wajibQty(q === null ? '' : A.tulisan(q), 'Jumlah ' + nama), cat: v.pembeli, jual: id }));
      });
      sisa.forEach(function (x) { daftar.push(Object.assign({}, x, { hapus: 1 })); });
      return Data.simpan(daftar).then(function () { selesai(v.tgl); return 'Penjualan tersimpan'; });
    }, function () { return [r.id].concat(kms.map(function (x) { return x.id; })); });

    function total() {
      var x = {}; ['pcs', 'harga', 'diskon', 'ongkir', 'subsidi', 'lain'].forEach(function (k) { x[k] = n(A.baca(f.elements[k].value)); });
      f.querySelector('#tBayar').textContent = A.rp(x.pcs * x.harga - x.diskon + x.ongkir - x.subsidi);
      f.querySelector('#tBersih').textContent = A.rp(Layar.bersihJual(x));
    }
    f.addEventListener('input', total); total();
    f.querySelectorAll('[data-harga]').forEach(function (b) { b.onclick = function () { f.elements.harga.value = A.tulisan(b.dataset.harga); total(); }; });
    function kemasan(x) {
      var d = document.createElement('div'); d.className = 'baris-barang';
      A.pasang(d, h`${pilihBarang('kemasan', x && x.nama, true)}<input data-angka="qty" inputmode="decimal" value="${A.tulisan(x ? x.qty : 1)}" aria-label="Jumlah kemasan"><button type="button" class="polos" aria-label="Hapus baris">${A.ikon('silang')}</button>`);
      d.querySelector('select').required = false; d.querySelector('select').name = ''; d.querySelector('button').onclick = function () { d.remove(); };
      f.querySelector('#barisKemasan').appendChild(d);
    }
    kms.forEach(kemasan); if (!kms.length) kemasan();
    f.querySelector('#tambahKemasan').onclick = function () { kemasan(); };
  }

  // -------------------------------------------------------------- belanja bahan / kemasan
  function beli(S, r) {
    var ada = !!r, kel = ada ? r.kel : S.kel.belanja; r = r || { tgl: tglAwal(S) };
    var f = buka((ada ? 'Ubah' : 'Catat') + ' belanja ' + kel, h`${tglInput(r.tgl)}${isian(kel === 'bahan' ? 'Bahan' : 'Kemasan', pilihBarang(kel, r.nama))}${kotakBaru(kel)}
      ${isian('Merk atau toko', h`<input name="merk" value="${r.merk}">`)}
      <div class="berdua">${isian(h`Isi <span id="sat"></span>`, qtyInput('qty', r.qty, true))}${isian('Total harga', uangInput('total', r.total))}</div>
      <p class="hint" id="perSatuan" aria-live="polite"></p>${isian('Catatan', h`<input name="cat" value="${r.cat}">`)}${kaki(ada)}`, function (v) {
      var q = wajibQty(v.qty, 'Isi'), daftar = [], nama = v.nama;
      if (nama === BARU) { var b = buatBarang(kel, v); daftar.push(b); nama = b.nama; }
      daftar.push(Object.assign({}, r, { tab: 'Pembelian', tgl: v.tgl, kel: kel, nama: nama, merk: v.merk, qty: q, total: n(A.baca(v.total)), cat: v.cat }));
      return Data.simpan(daftar).then(function () { selesai(v.tgl); return 'Belanja tersimpan'; });
    }, function () { return r.id; });
    function segar() {
      var nama = f.elements.nama.value, baru = nama === BARU, k = Hitung.kunci(kel, nama), b = Data.hitungan().barang[k];
      f.querySelector('.kotak-baru').hidden = !baru;
      var sat = baru ? f.elements.satuanBaru.value : b ? b.satuan : ''; f.querySelector('#sat').textContent = sat ? '(' + sat + ')' : '';
      var q = n(A.baca(f.elements.qty.value)), t = n(A.baca(f.elements.total.value));
      var lalu = Data.ambil('Pembelian').filter(function (x) { return Data.sah(x) && x.id !== r.id && n(x.total) && n(x.qty) && Hitung.kunci(x.kel, x.nama) === k; }).sort(function (a, c) { return a.tgl < c.tgl ? 1 : -1; })[0];
      f.querySelector('#perSatuan').textContent = [q && t ? 'Jadi ' + A.hargaSatuan(t / q) + ' per ' + (sat || 'satuan') + '.' : '', lalu ? 'Terakhir ' + A.hargaSatuan(n(lalu.total) / n(lalu.qty)) + '.' : ''].join(' ').trim();
    }
    f.addEventListener('input', segar); segar();
  }

  // -------------------------------------------------------------- biaya
  function biaya(S, r) {
    var ada = !!r; r = r || { tgl: tglAwal(S), jenis: 'biaya' };
    var J = [['biaya', 'Biaya usaha'], ['prive', 'Ambil pribadi'], ['setor', 'Setor modal']];
    buka(ada ? 'Ubah biaya' : 'Catat biaya', h`${tglInput(r.tgl)}
      <fieldset class="keping"><legend>Jenis</legend>${J.map(function (j) { return h`<label><input type="radio" name="jenis" value="${j[0]}" ${(r.jenis || 'biaya') === j[0] ? 'checked' : ''}><span>${j[1]}</span></label>`; })}</fieldset>
      <p class="hint">Ambil pribadi dan setor modal hanya mengubah kas di neraca, tidak mengurangi laba.</p>
      ${isian('Untuk apa', h`<input name="nama" value="${r.nama}" list="namaBiaya" required placeholder="Misalnya: gaji">`)}${usulan('namaBiaya', unik(Data.ambil('Biaya').map(function (x) { return x.nama; })))}
      ${isian('Merk atau toko', h`<input name="merk" value="${r.merk}">`)}
      <div class="berdua">${isian('Jumlah barang', qtyInput('qty', r.qty))}${isian('Total harga', uangInput('total', r.total, true))}</div>${kaki(ada)}`, function (v) {
      return Data.simpan(Object.assign({}, r, { tab: 'Biaya', tgl: v.tgl, jenis: v.jenis, nama: v.nama, merk: v.merk, qty: n(A.baca(v.qty)), total: wajibQty(v.total, 'Total harga') }))
        .then(function () { selesai(v.tgl); return 'Biaya tersimpan'; });
    }, function () { return r.id; });
  }

  // -------------------------------------------------------------- pemakaian
  function pakaiBanyak(S) {
    var kel = S.kel.pemakaian, sering = {};
    Data.ambil('Pemakaian').forEach(function (r) { if (r.kel === kel) { var k = Hitung.kunci(kel, r.nama); sering[k] = (sering[k] || 0) + 1; } });
    var d = barang(kel).sort(function (a, b) { return (sering[Hitung.kunci(kel, b.nama)] || 0) - (sering[Hitung.kunci(kel, a.nama)] || 0); });
    if (!d.length) { A.roti('Tambahkan daftar ' + kel + ' dulu di Pengaturan'); location.hash = '#/pengaturan'; return; }
    var f = buka('Catat pemakaian ' + kel, h`${tglInput(tglAwal(S))}${isian('Untuk produksi apa', h`<input name="cat" placeholder="Misalnya: matcha 20 pcs">`)}
      <ul class="opname isi-pakai">${d.map(function (r, i) {
        return h`<li><label for="p${i}"><span class="nama">${r.nama}</span><span class="ket" data-sisa="${Hitung.kunci(kel, r.nama)}"></span></label><input id="p${i}" name="q${i}" data-angka="qty" inputmode="decimal" placeholder="0"></li>`;
      })}</ul>${kaki(false, 'Simpan pemakaian')}`, function (v) {
      var daftar = d.map(function (r, i) { return { tab: 'Pemakaian', tgl: v.tgl, kel: kel, nama: r.nama, qty: n(A.baca(v['q' + i])), cat: v.cat, jual: '' }; }).filter(function (r) { return r.qty > 0; });
      if (!daftar.length) throw new Error('Isi jumlah minimal satu ' + kel + '.');
      return Data.simpan(daftar).then(function () { selesai(v.tgl); return daftar.length + ' pemakaian tersimpan'; });
    });
    function sisa() {
      var t = f.elements.tgl.value; if (!t) return; var s = Data.hitungan().bulan(t.slice(0, 7)).stok;
      f.querySelectorAll('[data-sisa]').forEach(function (el) { var x = s[el.dataset.sisa]; el.textContent = 'sisa ' + A.qty(x ? x.akhir : 0) + ' ' + (x ? x.satuan : ''); });
    }
    f.elements.tgl.addEventListener('change', sisa); sisa();
  }
  function pakai(S, r) {
    buka('Ubah pemakaian ' + r.kel, h`${tglInput(r.tgl)}${isian(r.kel === 'bahan' ? 'Bahan' : 'Kemasan', pilihBarang(r.kel, r.nama, true))}
      ${isian('Jumlah (' + Layar.satuan(r) + ')', qtyInput('qty', r.qty, true))}${isian('Untuk produksi apa', h`<input name="cat" value="${r.cat}">`)}${kaki(true)}`, function (v) {
      return Data.simpan(Object.assign({}, r, { tgl: v.tgl, nama: v.nama, qty: wajibQty(v.qty, 'Jumlah'), cat: v.cat })).then(function () { selesai(v.tgl); return 'Pemakaian tersimpan'; });
    }, function () { return r.id; });
  }

  // -------------------------------------------------------------- resep, hpp, dan harga jual
  function resep(r) {
    var ada = !!r; r = r || { hasil: '', margin: 40, dasar: 'jual', bulat: 500, bahan: [], kemasan: [] };
    function radio(nama, pilih, d) { return d.map(function (j) { return h`<label><input type="radio" name="${nama}" value="${j[0]}" ${String(pilih) === String(j[0]) ? 'checked' : ''}><span>${j[1]}</span></label>`; }); }
    var f = buka(ada ? 'Ubah resep' : 'Resep baru', h`${isian('Nama produk', h`<input name="nama" value="${r.nama}" required placeholder="Misalnya: cookies matcha">`)}
      ${isian('Satu resep jadi berapa pcs', qtyInput('hasil', r.hasil, true))}
      <section class="blok"><h3>Bahan untuk satu resep</h3><div data-daftar="bahan"></div><button type="button" class="tombol kedua" data-tambah="bahan">Tambah bahan</button></section>
      <section class="blok"><h3>Kemasan untuk satu pcs</h3><p class="hint">Kalau satu box untuk 5 pcs, isi 0,2.</p><div data-daftar="kemasan"></div><button type="button" class="tombol kedua" data-tambah="kemasan">Tambah kemasan</button></section>
      ${isian('Biaya lain satu resep', uangInput('lain', r.lain), 'Gas, listrik, tenaga. Boleh kosong.')}
      ${isian('Margin yang diinginkan (%)', qtyInput('margin', r.margin, true))}
      <fieldset class="keping"><legend>Persen dihitung dari</legend>${radio('dasar', r.dasar || 'jual', [['jual', 'Harga jual'], ['hpp', 'HPP']])}</fieldset>
      <fieldset class="keping"><legend>Bulatkan harga ke atas</legend>${radio('bulat', r.bulat, [[0, 'Tidak'], [500, 'Rp500'], [1000, 'Rp1.000']])}</fieldset>
      <div class="hasil-resep" aria-live="polite"></div>${kaki(ada)}`, function (v) {
      var x = baca(), t; wajibQty(v.hasil, 'Jumlah jadi');
      if (!x.bahan.length) throw new Error('Isi minimal satu bahan.');
      if (x.dasar === 'jual' && x.margin >= 100) throw new Error('Margin dari harga jual harus di bawah 100%.');
      t = Hitung.hitungResep(x, Data.hargaStok).tanpaHarga;
      if (t.length) throw new Error('Isi harga untuk ' + t.join(', ') + '.');
      return Data.simpan(Data.catatanResep(x)).then(function () { return 'Resep tersimpan'; });
    }, function () { return r.id; });

    function baca() {
      var x = { nama: f.elements.nama.value.trim(), hasil: n(A.baca(f.elements.hasil.value)), lain: n(A.baca(f.elements.lain.value)), margin: n(A.baca(f.elements.margin.value)),
        dasar: f.elements.dasar.value, bulat: n(f.elements.bulat.value) };
      if (r.id) x.id = r.id;
      ['bahan', 'kemasan'].forEach(function (kel) {
        x[kel] = Array.from(f.querySelectorAll('[data-daftar=' + kel + '] .baris-resep'), function (b) {
          return { nama: b.querySelector('select').value, qty: n(A.baca(b.querySelector('.q').value)), harga: n(A.baca(b.querySelector('.h').value)) };
        }).filter(function (y) { return y.nama && y.qty; });
      });
      return x;
    }
    function baris(kel, x) {
      var d = document.createElement('div'); d.className = 'baris-resep';
      A.pasang(d, h`<div class="baris-barang">${pilihBarang(kel, x && x.nama, true)}<input class="q" data-angka="qty" inputmode="decimal" value="${x ? A.tulisan(x.qty) : ''}" placeholder="0" aria-label="Jumlah ${kel}"><button type="button" class="polos" aria-label="Hapus baris">${A.ikon('silang')}</button></div>
        <div class="harga-baris"><span class="ket"></span><button type="button" class="tautan">Ubah harga</button><input class="h" data-angka="qty" inputmode="decimal" value="${x && x.harga ? A.tulisan(x.harga) : ''}" placeholder="Harga per satuan" aria-label="Harga per satuan"></div>`);
      var s = d.querySelector('select'); s.required = false; s.name = ''; s.setAttribute('aria-label', 'Nama ' + kel);
      d.querySelector('.polos').onclick = function () { d.remove(); segar(); };
      d.querySelector('.tautan').onclick = function () { d.dataset.manual = 1; segar(); d.querySelector('.h').focus(); };
      if (x && x.harga) d.dataset.manual = 1;
      f.querySelector('[data-daftar=' + kel + ']').appendChild(d);
    }
    function segar() {
      f.querySelectorAll('.baris-resep').forEach(function (d) {
        var kel = d.parentNode.dataset.daftar, nama = d.querySelector('select').value, b = Data.hitungan().barang[Hitung.kunci(kel, nama)], sat = b && b.satuan || 'satuan';
        var oto = nama ? Data.hargaStok(kel, nama) : 0, h1 = n(A.baca(d.querySelector('.h').value)), pakai = h1 || oto, q = n(A.baca(d.querySelector('.q').value));
        var tampil = !!nama && (!oto || !!d.dataset.manual);
        d.querySelector('.harga-baris').hidden = !nama; d.querySelector('.h').hidden = !tampil; d.querySelector('.tautan').hidden = tampil;
        d.querySelector('.ket').textContent = !pakai ? 'Belum ada harga per ' + sat : A.hargaSatuan(pakai) + '/' + sat + (q ? ' = ' + A.rp(q * pakai) : '');
      });
      var x = Hitung.hitungResep(baca(), Data.hargaStok), el = f.querySelector('.hasil-resep');
      if (!x.hasil || !x.hpp) { A.pasang(el, h`<p>Isi jumlah jadi dan bahannya untuk melihat harga jual.</p>`); return; }
      A.pasang(el, h`<dl><div><dt>Bahan${x.lain ? ' dan biaya lain' : ''}</dt><dd class="angka">${A.rp((x.bahan + x.lain) / x.hasil)}</dd></div>
        <div><dt>Kemasan</dt><dd class="angka">${A.rp(x.kemasan)}</dd></div><div class="garis"><dt>HPP per pcs</dt><dd class="angka">${A.rp(x.hpp)}</dd></div>
        <div class="jual"><dt>Harga jual</dt><dd class="angka">${A.rp(x.jual)}</dd></div></dl>
        <p>Untung ${A.rp(x.untung)} per pcs, ${A.persen(x.margin)} dari harga jual atau ${A.persen(x.markup)} dari HPP. Satu resep untung ${A.rp(x.untung * x.hasil)}.</p>`);
    }
    ['bahan', 'kemasan'].forEach(function (kel) {
      (r[kel] || []).forEach(function (x) { baris(kel, x); });
      f.querySelector('[data-tambah=' + kel + ']').onclick = function () { baris(kel); segar(); };
    });
    if (!r.bahan.length) baris('bahan');
    f.addEventListener('input', segar); f.addEventListener('change', segar); segar();
  }

  // -------------------------------------------------------------- daftar barang dan stok awal
  function master(kel, r) {
    var ada = !!r; r = r || { kel: kel }; kel = r.kel;
    var kunciLama = ada ? Hitung.kunci(kel, r.nama) : null;
    var dipakai = ada ? ['StokAwal', 'Pembelian', 'Pemakaian', 'Opname'].reduce(function (a, t) {
      return a.concat(Data.ambil(t).filter(function (x) { return Hitung.kunci(x.kel, x.nama) === kunciLama; }));
    }, []) : [];
    var diResep = ada ? Data.resep().filter(function (x) { return (x[kel] || []).some(function (y) { return Hitung.kunci(kel, y.nama) === kunciLama; }); }) : [];
    buka((ada ? 'Ubah ' : 'Tambah ') + kel, h`${isian('Nama', h`<input name="nama" value="${r.nama}" required>`, ada && dipakai.length ? 'Nama ikut berubah di ' + dipakai.length + ' catatan.' : '')}
      ${isian('Satuan', h`<input name="satuan" value="${r.satuan}" list="satuan2" autocapitalize="off" required placeholder="gram, pcs, butir">`)}${usulan('satuan2', ['gram', 'ml', 'butir', 'pcs', 'lembar'])}${kaki(ada)}`, function (v) {
      var k = Hitung.kunci(kel, v.nama);
      if (Data.ambil('Master').some(function (x) { return x.id !== r.id && Hitung.kunci(x.kel, x.nama) === k; })) throw new Error(v.nama + ' sudah ada di daftar.');
      var daftar = [Object.assign({}, r, { tab: 'Master', kel: kel, nama: v.nama, satuan: v.satuan })];
      if (ada && r.nama !== v.nama) dipakai.forEach(function (x) { daftar.push(Object.assign({}, x, { nama: v.nama })); });
      if (ada && r.nama !== v.nama) diResep.forEach(function (x) {
        x[kel].forEach(function (y) { if (Hitung.kunci(kel, y.nama) === kunciLama) y.nama = v.nama; }); daftar.push(Data.catatanResep(x));
      });
      return Data.simpan(daftar).then(function () { return v.nama + ' tersimpan'; });
    }, function () {
      if (diResep.length) { A.roti(r.nama + ' dipakai di resep ' + diResep[0].nama + ', jadi tidak bisa dihapus'); return null; }
      if (dipakai.length) { A.roti(r.nama + ' dipakai di ' + dipakai.length + ' catatan, jadi tidak bisa dihapus'); return null; }
      return r.id;
    });
  }
  function awal(r) {
    var ada = !!r, H = Data.hitungan(); r = r || { kel: 'bahan', bulan: H.pertama || A.hariIni().slice(0, 7) };
    var f = buka(ada ? 'Ubah stok awal' : 'Tambah stok awal', h`
      ${isian('Awal bulan', h`<input type="month" name="bulan" value="${r.bulan}" pattern="\\d{4}-\\d{2}" placeholder="2027-01" required>`)}
      <fieldset class="keping"><legend>Kelompok</legend>${[['bahan', 'Bahan'], ['kemasan', 'Kemasan']].map(function (j) { return h`<label><input type="radio" name="kel" value="${j[0]}" ${r.kel === j[0] ? 'checked' : ''}><span>${j[1]}</span></label>`; })}</fieldset>
      <div id="pilihAwal">${isian('Nama', pilihBarang(r.kel, r.nama, true))}</div>
      <div class="berdua">${isian('Jumlah', qtyInput('qty', r.qty, true))}${isian('Total nilai', uangInput('nilai', r.nilai))}</div>${kaki(ada)}`, function (v) {
      return Data.simpan(Object.assign({}, r, { tab: 'StokAwal', bulan: v.bulan, kel: v.kel, nama: v.nama, qty: wajibQty(v.qty, 'Jumlah'), nilai: n(A.baca(v.nilai)) })).then(function () { return 'Stok awal tersimpan'; });
    }, function () { return r.id; });
    f.addEventListener('change', function (e) { if (e.target.name === 'kel') A.pasang(f.querySelector('#pilihAwal'), isian('Nama', pilihBarang(e.target.value, '', true))); });
  }

  window.Formulir = { jual: jual, beli: beli, biaya: biaya, pakaiBanyak: pakaiBanyak, pakai: pakai, resep: resep, master: master, awal: awal };
})();
