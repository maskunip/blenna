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
      <p class="hint" id="perSatuan" aria-live="polite"></p><label class="patok"><input type="checkbox" name="patok" value="1"><span>Pakai harga ini untuk semua stok barang ini</span></label>${isian('Catatan', h`<input name="cat" value="${r.cat}">`)}${kaki(ada)}`, function (v) {
      var q = wajibQty(v.qty, 'Isi'), daftar = [], nama = v.nama;
      if (nama === BARU) { var b = buatBarang(kel, v); daftar.push(b); nama = b.nama; }
      daftar.push(Object.assign({}, r, { tab: 'Pembelian', tgl: v.tgl, kel: kel, nama: nama, merk: v.merk, qty: q, total: n(A.baca(v.total)), cat: v.cat }));
      if (v.patok && n(A.baca(v.total)) > 0) daftar.push(Data.catatanHarga(v.tgl.slice(0, 7), kel, nama, Math.round(n(A.baca(v.total)) / q * 1e4) / 1e4));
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

  // -------------------------------------------------------------- belanja banyak barang sekaligus, manual atau dari foto
  // Harga stok dari belanja. Dicentang: seluruh stok memakai harga belanja ini.
  // Tidak dicentang, tetapi harga bulan itu pernah diganti: harga gantinya dirata-rata dengan belanja baru.
  function hargaDariBelanja(tgl, baris) {
    var b = tgl.slice(0, 7), stok = Data.hitungan().bulan(b).stok, g = {};
    baris.forEach(function (x) {
      if (!(x.total > 0)) return;
      var k = Hitung.kunci(x.kel, x.nama), y = g[k] || (g[k] = { kel: x.kel, nama: x.nama, q: 0, t: 0, pq: 0, pt: 0 });
      y.q += x.qty; y.t += x.total; if (x.patok) { y.pq += x.qty; y.pt += x.total; }
    });
    return Object.keys(g).map(function (k) {
      var y = g[k], s = stok[k], ada = s ? Math.max(0, s.akhir) : 0, h1 = 0;
      if (y.pq) h1 = y.pt / y.pq; else if (s && s.hargaBaru) h1 = (ada * s.hargaBaru + y.t) / (ada + y.q);
      return h1 ? Data.catatanHarga(b, y.kel, y.nama, Math.round(h1 * 1e4) / 1e4) : null;
    }).filter(Boolean);
  }
  function beliBanyak(S, foto) {
    var utama = S.kel.belanja === 'kemasan' ? 'kemasan' : 'bahan', totalStruk = 0;
    var f = buka('Catat belanja', h`<div class="berdua">${tglInput(tglAwal(S))}${isian('Toko', h`<input name="toko">`)}</div>
      <button type="button" class="tombol kedua" id="ambilFoto">${A.ikon('foto')}<span>Isi dari foto struk</span></button><p class="kabar" role="status" hidden></p>
      <div id="barisBeli"></div><button type="button" class="tombol kedua" id="tambahBaris">${A.ikon('tambah')}Tambah barang</button>
      <dl class="total"><div class="tebal"><dt>Total</dt><dd class="angka" id="tBeli"></dd></div></dl>${kaki(false, 'Simpan belanja')}`, function (v) {
      var daftar = [], baru = {}, jumlah = 0, harga = [];
      f.querySelectorAll('.baris-beli').forEach(function (b, i) {
        var x = baca(b), ke = 'Baris ' + (i + 1); if (!x.pilih && !x.qty && !x.total && !x.nama) return;
        if (!x.pilih) throw new Error(ke + ': pilih barangnya.');
        var kel = x.pilih.split('|')[0], nama = x.pilih.slice(kel.length + 1); jumlah++;
        if (kel === 'biaya') {
          if (!x.nama) throw new Error(ke + ': isi nama biayanya.');
          daftar.push({ tab: 'Biaya', tgl: v.tgl, jenis: 'biaya', nama: x.nama, merk: x.merk || v.toko, qty: x.qty, total: wajibQty(A.tulisan(x.total), ke + ': harga') }); return;
        }
        if (nama === BARU) {
          var k = Hitung.kunci(kel, x.nama);
          if (!x.nama || !(x.satuan || baru[k])) throw new Error(ke + ': isi nama dan satuan ' + kel + ' baru.');
          if (!baru[k]) { baru[k] = 1; daftar.push(buatBarang(kel, { namaBaru: x.nama, satuanBaru: x.satuan })); }
          nama = x.nama;
        }
        if (!(x.qty > 0)) throw new Error(ke + ' (' + nama + '): isi jumlahnya.');
        if (!x.total && !b.dataset.gratis) { b.dataset.gratis = 1; throw new Error(ke + ' (' + nama + '): harganya kosong. Tekan Simpan sekali lagi kalau memang gratis.'); }
        daftar.push({ tab: 'Pembelian', tgl: v.tgl, kel: kel, nama: nama, merk: x.merk || v.toko, qty: x.qty, total: x.total, cat: '' });
        harga.push({ kel: kel, nama: nama, qty: x.qty, total: x.total, patok: x.patok });
      });
      if (!jumlah) throw new Error('Isi minimal satu barang.');
      return Data.simpan(daftar.concat(hargaDariBelanja(v.tgl, harga))).then(function () { selesai(v.tgl); return jumlah + ' barang tersimpan'; });
    });
    f.closest('dialog').classList.add('lebar');
    f.closest('dialog').addEventListener('close', function () { this.classList.remove('lebar'); }, { once: true });
    var kabar = f.querySelector('.kabar'), wadah = f.querySelector('#barisBeli');

    function baca(b) {
      function a(k) { return b.querySelector('[data-k=' + k + ']').value.trim(); }
      var kel = b.dataset.kel, isi = a('nama') || a('qty') || a('total');
      return { pilih: kel === 'biaya' ? (isi ? 'biaya|' : '') : a('pilih'), nama: a('nama'), satuan: a('satuan'), merk: a('merk'), qty: n(A.baca(a('qty'))), total: n(A.baca(a('total'))), patok: !b.querySelector('.patok').hidden && b.querySelector('.patok input').checked };
    }
    function baris(x) {
      x = x || {}; var d = document.createElement('div'), akhir = wadah.lastElementChild; d.className = 'baris-beli';
      d.dataset.kel = x.pilih ? x.pilih.split('|')[0] : akhir ? akhir.dataset.kel : utama;
      A.pasang(d, h`<div class="b-kepala"><div class="pilihan" role="group" aria-label="Masuk ke">${[['bahan', 'Bahan'], ['kemasan', 'Kemasan'], ['biaya', 'Biaya']].map(function (k) { return h`<button type="button" data-ke="${k[0]}">${k[1]}</button>`; })}</div>
          <button type="button" class="polos" aria-label="Hapus baris">${A.ikon('silang')}</button></div>
        ${x.struk && h`<p class="ket struk">Di struk: ${x.struk}</p>`}
        <label class="b-pilih"><span>Barang</span><select data-k="pilih"></select></label><p class="status-stok" hidden></p>
        <div class="b-baru"><label><span>Nama</span><input data-k="nama" value="${x.nama}"></label><label class="b-satuan"><span>Satuan</span><input data-k="satuan" value="${x.satuan}" autocapitalize="off" placeholder="gram, pcs"></label></div>
        <label class="b-merk"><span>Merk</span><input data-k="merk" value="${x.merk}"></label>
        <label><span data-sat>Isi</span><input data-k="qty" data-angka="qty" inputmode="decimal" value="${A.tulisan(x.qty || '')}" placeholder="0"></label>
        <label><span>Total harga</span><input data-k="total" data-angka="uang" inputmode="numeric" value="${A.tulisan(x.total || '')}" placeholder="0"></label><p class="hint"></p>
        <label class="patok" hidden><input type="checkbox"><span></span></label>`);
      function isiPilihan(nilai) {
        var kel = d.dataset.kel; if (kel === 'biaya') { A.pasang(d.querySelector('select'), ''); return; }
        A.pasang(d.querySelector('select'), h`<option value="">Pilih ${kel}</option><option value="${kel}|${BARU}" ${nilai === kel + '|' + BARU ? 'selected' : ''}>Tambah ${kel} baru…</option>
          ${barang(kel).map(function (r) { var p = kel + '|' + r.nama, s = Data.stokKini(kel, r.nama), an = Data.anomali(s);
            return h`<option value="${p}" ${p === nilai ? 'selected' : ''}>${an ? '🔴 ' : ''}${r.nama}${an === 'minus' ? ' (minus ' + A.qty(-s.akhir) + ')' : an ? ' (tanpa harga)' : ''}</option>`; })}`);
      }
      d.querySelectorAll('[data-ke]').forEach(function (t) { t.onclick = function () { if (d.dataset.kel === t.dataset.ke) return; d.dataset.kel = t.dataset.ke; isiPilihan(''); segar(); }; });
      isiPilihan(x.pilih);
      d.querySelector('.polos').onclick = function () { d.remove(); segar(); };
      wadah.appendChild(d); return d;
    }
    function segar() {
      var t = 0, H = Data.hitungan();
      wadah.querySelectorAll('.baris-beli').forEach(function (b) {
        var x = baca(b), kel = b.dataset.kel, nama = x.pilih.slice(kel.length + 1), baru = nama === BARU, r = H.barang[Hitung.kunci(kel, nama)]; t += x.total;
        b.querySelectorAll('[data-ke]').forEach(function (t) { t.setAttribute('aria-pressed', t.dataset.ke === kel); });
        b.querySelector('.b-pilih').hidden = kel === 'biaya';
        var ss = b.querySelector('.status-stok'), sk = r && Data.stokKini(kel, nama), an = Data.anomali(sk); ss.hidden = !sk; ss.classList.toggle('merah', !!an);
        if (sk) ss.textContent = an === 'minus' ? 'Stok minus ' + A.qty(-sk.akhir) + ' ' + sk.satuan + '. Belanja ini menutup kekurangan itu dulu.'
          : an ? 'Stok ' + A.qty(sk.akhir) + ' ' + sk.satuan + ' belum ada harga (Rp0), jadi rata-ratanya akan lebih rendah dari harga beli ini.'
          : 'Stok sekarang ' + A.qty(sk.akhir) + ' ' + sk.satuan + (sk.harga ? ', rata-rata ' + A.hargaSatuan(sk.harga) + '/' + sk.satuan : '') + '.';
        b.querySelector('.b-baru').hidden = !(baru || kel === 'biaya'); b.querySelector('.b-satuan').hidden = !baru;
        var sat = baru ? x.satuan : r ? r.satuan : ''; b.querySelector('[data-sat]').textContent = kel === 'biaya' ? 'Jumlah' : 'Isi' + (sat ? ' (' + sat + ')' : '');
        var h1 = x.qty && x.total && kel !== 'biaya' ? x.total / x.qty : 0, lama = r ? Data.hargaRata(kel, nama) : 0, jauh = h1 && lama && (h1 > lama * 2 || h1 < lama / 2);
        var p = b.querySelector('.hint'); p.classList.toggle('jauh', !!jauh);
        p.textContent = h1 ? 'Jadi ' + A.hargaSatuan(h1) + '/' + (sat || 'satuan') + '' + (jauh ? '. Beda jauh, cek lagi isi dan harganya.' : '') : '';
        var pt = b.querySelector('.patok'); pt.hidden = !(h1 && sk && sk.akhir > 0);
        if (!pt.hidden) pt.querySelector('span').textContent = 'Pakai ' + A.hargaSatuan(h1) + '/' + sat + ' untuk semua stok barang ini (stok lama ' + A.qty(sk.akhir) + ' ' + sat + ' ikut)';
        b.classList.toggle('kurang', !!x.pilih && b.dataset.foto === '1' && (!x.qty && kel !== 'biaya' || !x.total));
      });
      f.querySelector('#tBeli').textContent = A.rp(t) + (totalStruk && Math.abs(totalStruk - t) > 1 ? ' (di struk ' + A.rp(totalStruk) + ')' : '');
    }
    f.addEventListener('input', segar); f.addEventListener('change', segar);
    f.querySelector('#tambahBaris').onclick = function () { baris(); segar(); wadah.lastElementChild.scrollIntoView({ block: 'center' }); };
    baris(); baris(); baris(); segar();

    function kecilkan(file) {
      return createImageBitmap(file, { imageOrientation: 'from-image' }).then(function (g) {
        var s = Math.min(1, 2000 / Math.max(g.width, g.height)), c = document.createElement('canvas');
        c.width = Math.round(g.width * s); c.height = Math.round(g.height * s); c.getContext('2d').drawImage(g, 0, 0, c.width, c.height);
        return c.toDataURL('image/jpeg', 0.82).split(',')[1];
      }, function () { throw new Error('Foto ini tidak bisa dibuka. Coba format JPG atau tangkapan layar'); });
    }
    function terapkan(j) {
      var x = j.hasil, hari = A.hariIni();
      if (/^\d{4}-\d{2}-\d{2}$/.test(x.tanggal) && x.tanggal <= hari && !isNaN(Date.parse(x.tanggal))) f.elements.tgl.value = x.tanggal;
      if (x.toko && !f.elements.toko.value) f.elements.toko.value = x.toko;
      wadah.querySelectorAll('.baris-beli').forEach(function (b) { var y = baca(b); if (!y.pilih && !y.qty && !y.total) b.remove(); });
      x.item.forEach(function (i) {
        var kel = ['bahan', 'kemasan', 'biaya'].indexOf(i.kel) < 0 ? 'bahan' : i.kel, r = null;
        ['bahan', 'kemasan'].forEach(function (k) { if (!r && i.nama) r = barang(k).filter(function (m) { return Hitung.kunci(k, m.nama) === Hitung.kunci(k, i.nama); })[0]; });
        var d = baris({ pilih: r ? r.kel + '|' + r.nama : kel === 'biaya' ? 'biaya|' : kel + '|' + BARU, nama: r ? '' : i.nama_struk, satuan: r ? '' : i.satuan, merk: i.merk, struk: i.nama_struk, qty: Math.max(0, n(i.jumlah)), total: Math.max(0, Math.round(n(i.total))) });
        d.dataset.foto = '1';
      });
      totalStruk += Math.max(0, n(x.total_bayar)); if (!wadah.children.length) baris(); segar();
      return x.item.length ? x.item.length + ' barang terbaca' + (j.oleh === 'Claude' ? '' : ' oleh ' + j.oleh) + '. Cek dulu isi dan harganya sebelum disimpan.' : 'Tidak ada barang yang terbaca. Coba foto lebih dekat dan terang, atau isi manual.';
    }
    var tombol = f.querySelector('#ambilFoto');
    function pilihFoto() {
      var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
      i.onchange = function () {
        if (!i.files[0]) return; tombol.disabled = true; kabar.hidden = false; kabar.className = 'kabar'; kabar.textContent = 'Membaca foto, biasanya beberapa detik…';
        kecilkan(i.files[0]).then(Data.bacaFoto).then(function (j) { if (!f.isConnected) return; kabar.textContent = terapkan(j); tombol.querySelector('span').textContent = 'Tambah foto lain'; })
          .catch(function (e) { kabar.className = 'kabar salah'; kabar.textContent = 'Foto belum terbaca: ' + e.message + '. Anda tetap bisa mengisi manual.'; }).then(function () { tombol.disabled = false; });
      };
      i.click();
    }
    tombol.onclick = pilihFoto; if (foto) pilihFoto();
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
  var SATUAN = ['pcs', 'gram', 'ml', 'loyang', 'box', 'toples', 'cup', 'porsi'], LAIN = '__lain__';
  function resep(r, gabung) {
    var ada = !!r; r = r || { hasil: gabung ? 1 : '', margin: 40, dasar: 'jual', bulat: 500, komponen: [], bahan: [], kemasan: [] };
    var sat0 = r.satuanHasil || 'pcs', bakuan = SATUAN.indexOf(sat0) >= 0, semua = Data.resep(), peta = {};
    semua.forEach(function (x) { peta[x.id] = x; });
    // Resep yang sudah memuat resep ini tidak boleh dipilih, supaya tidak berputar.
    function memuat(x) { return !!r.id && (x.id === r.id || (x.komponen || []).some(function (k) { return peta[k.id] && memuat(peta[k.id]); })); }
    var bisa = semua.filter(function (x) { return !memuat(x); });
    function radio(nama, pilih, d) { return d.map(function (j) { return h`<label><input type="radio" name="${nama}" value="${j[0]}" ${String(pilih) === String(j[0]) ? 'checked' : ''}><span>${j[1]}</span></label>`; }); }
    var f = buka(ada ? 'Ubah resep' : gabung ? 'Produk dari gabungan resep' : 'Resep baru', h`${isian('Nama produk', h`<input name="nama" value="${r.nama}" required placeholder="Misalnya: cookies matcha">`)}
      <div class="berdua">${isian('Satu resep jadi', qtyInput('hasil', r.hasil, true))}${isian('Satuan', h`<select name="satuanHasil">${SATUAN.map(function (s) { return h`<option ${s === sat0 ? 'selected' : ''}>${s}</option>`; })}<option value="${LAIN}" ${bakuan ? '' : 'selected'}>Lainnya…</option></select>`)}</div>
      <label class="isian" id="satuanLain" hidden><span>Nama satuan</span><input name="satuanLain" value="${bakuan ? '' : sat0}" autocapitalize="off" placeholder="Misalnya: slice"></label>
      ${(bisa.length > 0 || (r.komponen || []).length > 0) && h`<section class="blok"><h3>Resep lain yang dipakai</h3><p class="hint">Misalnya crust 50 gram dan adonan 1 pcs. Yang dihitung HPP-nya.</p><div data-olahan></div><button type="button" class="tombol kedua" id="tambahOlahan">Tambah resep lain</button></section>`}
      <section class="blok"><h3>Bahan untuk satu resep</h3><div data-daftar="bahan"></div><button type="button" class="tombol kedua" data-tambah="bahan">Tambah bahan</button></section>
      <section class="blok"><h3>Kemasan untuk satu <span data-sat>pcs</span></h3><p class="hint">Kalau satu box untuk 5 <span data-sat>pcs</span>, isi 0,2.</p><div data-daftar="kemasan"></div><button type="button" class="tombol kedua" data-tambah="kemasan">Tambah kemasan</button></section>
      ${isian('Biaya lain satu resep', uangInput('lain', r.lain), 'Gas, listrik, tenaga. Boleh kosong.')}
      ${isian('Margin yang diinginkan (%)', qtyInput('margin', r.margin), 'Boleh kosong untuk resep yang tidak dijual sendiri.')}
      <fieldset class="keping"><legend>Persen dihitung dari</legend>${radio('dasar', r.dasar || 'jual', [['jual', 'Harga jual'], ['hpp', 'HPP']])}</fieldset>
      <fieldset class="keping"><legend>Bulatkan harga ke atas</legend>${radio('bulat', r.bulat, [[0, 'Tidak'], [500, 'Rp500'], [1000, 'Rp1.000']])}</fieldset>
      <div class="hasil-resep" aria-live="polite"></div>${kaki(ada)}`, function (v) {
      var x = baca(), t; wajibQty(v.hasil, 'Jumlah jadi');
      if (!x.satuanHasil) throw new Error('Isi nama satuannya.');
      if (!x.bahan.length && !x.komponen.length) throw new Error('Isi minimal satu bahan atau satu resep.');
      if (x.dasar === 'jual' && x.margin >= 100) throw new Error('Margin dari harga jual harus di bawah 100%.');
      t = Data.hppResep(x).tanpaHarga;
      if (t.length) throw new Error('Isi harga untuk ' + t.join(', ') + '.');
      var daftar = [];
      ['bahan', 'kemasan'].forEach(function (kel) { x[kel].forEach(function (y) {
        if (y.harga && !y.tetap) { daftar.push(Data.catatanAcuan(kel, y.nama, y.harga)); y.harga = 0; }   // berlaku untuk semua resep
      }); });
      return Data.simpan(daftar.concat(Data.catatanResep(x))).then(function () { return 'Resep tersimpan'; });
    }, function () {
      var p = Data.pemakaiResep(r.id); if (!p.length) return r.id;
      A.roti(r.nama + ' dipakai di ' + p[0].nama + ', jadi tidak bisa dihapus'); return null;
    });

    function satuanKini() { var s = f.elements.satuanHasil.value; return s === LAIN ? f.elements.satuanLain.value.trim() : s; }
    function olahan(x) {
      var d = document.createElement('div'), hilang = x && x.id && !peta[x.id]; d.className = 'baris-olahan';
      A.pasang(d, h`<div class="baris-barang"><select aria-label="Resep lain"><option value="">Pilih resep</option>${hilang && h`<option value="${x.id}" selected>${x.nama || 'Resep'} (terhapus)</option>`}
        ${bisa.map(function (b) { return h`<option value="${b.id}" ${x && x.id === b.id ? 'selected' : ''}>${b.nama}</option>`; })}</select>
        <input class="q" data-angka="qty" inputmode="decimal" value="${x ? A.tulisan(x.qty) : ''}" placeholder="0" aria-label="Jumlah resep"><button type="button" class="polos" aria-label="Hapus baris">${A.ikon('silang')}</button></div><p class="ket"></p>`);
      d.querySelector('.polos').onclick = function () { d.remove(); segar(); };
      f.querySelector('[data-olahan]').appendChild(d);
    }
    function baca() {
      var x = { nama: f.elements.nama.value.trim(), hasil: n(A.baca(f.elements.hasil.value)), lain: n(A.baca(f.elements.lain.value)), margin: n(A.baca(f.elements.margin.value)),
        dasar: f.elements.dasar.value, bulat: n(f.elements.bulat.value) };
      if (r.id) x.id = r.id;
      x.satuanHasil = satuanKini();
      x.komponen = Array.from(f.querySelectorAll('.baris-olahan'), function (b) {
        var id = b.querySelector('select').value; return { id: id, nama: peta[id] ? peta[id].nama : '', qty: n(A.baca(b.querySelector('.q').value)) };
      }).filter(function (y) { return y.id && y.qty; });
      ['bahan', 'kemasan'].forEach(function (kel) {
        x[kel] = Array.from(f.querySelectorAll('[data-daftar=' + kel + '] .baris-resep'), function (b) {
          var y = { nama: b.querySelector('select').value, qty: n(A.baca(b.querySelector('.q').value)), harga: n(A.baca(b.querySelector('.h').value)) };
          if (y.harga && y.nama && Data.hargaRata(kel, y.nama)) y.tetap = 1;
          return y;
        }).filter(function (y) { return y.nama && y.qty; });
      });
      return x;
    }
    function baris(kel, x) {
      var d = document.createElement('div'); d.className = 'baris-resep';
      A.pasang(d, h`<div class="baris-barang">${pilihBarang(kel, x && x.nama, true)}<input class="q" data-angka="qty" inputmode="decimal" value="${x ? A.tulisan(x.qty) : ''}" placeholder="0" aria-label="Jumlah ${kel}"><button type="button" class="polos" aria-label="Hapus baris">${A.ikon('silang')}</button></div>
        <div class="harga-baris"><span class="ket"></span><button type="button" class="tautan">Ubah harga</button><input class="h" data-angka="qty" inputmode="decimal" value="${x && x.harga ? A.tulisan(x.harga) : ''}" placeholder="Rp per satuan" aria-label="Harga per satuan"></div>`);
      var s = d.querySelector('select'); s.required = false; s.name = ''; s.setAttribute('aria-label', 'Nama ' + kel);
      d.querySelector('.polos').onclick = function () { d.remove(); segar(); };
      d.querySelector('.tautan').onclick = function () {
        if (d.dataset.manual) { delete d.dataset.manual; d.querySelector('.h').value = ''; segar(); return; }
        d.dataset.manual = 1; segar(); d.querySelector('.h').focus();
      };
      if (x && x.tetap) d.dataset.manual = 1; else d.querySelector('.h').value = '';
      f.querySelector('[data-daftar=' + kel + ']').appendChild(d);
    }
    function segar() {
      var sat = satuanKini() || 'satuan'; f.querySelector('#satuanLain').hidden = f.elements.satuanHasil.value !== LAIN;
      f.querySelectorAll('[data-sat]').forEach(function (e) { e.textContent = sat; });
      f.querySelectorAll('.baris-olahan').forEach(function (d) {
        var x = peta[d.querySelector('select').value], q = n(A.baca(d.querySelector('.q').value)), s = x && x.satuanHasil || 'pcs', y = x && Data.hppResep(x);
        d.querySelector('.ket').textContent = !x ? '' : A.hargaSatuan(y.hpp) + '/' + s + (q ? ' x ' + A.qty(q) + ' ' + s + ' = ' + A.rp(q * y.hpp) : '. Isi berapa ' + s + '.');
      });
      f.querySelectorAll('.baris-resep').forEach(function (d) {
        var kel = d.parentNode.dataset.daftar, nama = d.querySelector('select').value, b = Data.hitungan().barang[Hitung.kunci(kel, nama)], sat = b && b.satuan || 'satuan';
        var rata = nama ? Data.hargaRata(kel, nama) : 0, oto = rata || (nama ? Data.acuan(kel, nama) : 0), h1 = n(A.baca(d.querySelector('.h').value)), pakai = h1 || oto, q = n(A.baca(d.querySelector('.q').value));
        var tampil = !!nama && (!oto || !!d.dataset.manual);
        d.querySelector('.harga-baris').hidden = !nama; d.querySelector('.h').hidden = !tampil; d.querySelector('.tautan').hidden = !oto;
        d.querySelector('.tautan').textContent = !d.dataset.manual ? 'Ubah harga' : rata ? 'Ikuti harga stok' : 'Batal';
        d.querySelector('.ket').textContent = !pakai ? 'Belum pernah ada harga beli. Isi sekali, berlaku di semua resep.' : A.hargaSatuan(pakai) + '/' + sat + (q ? ' = ' + A.rp(q * pakai) : '') + (rata || h1 ? '' : ' (harga acuan)');
      });
      var x = Data.hppResep(baca()), el = f.querySelector('.hasil-resep');
      if (!x.hasil || !x.hpp) { A.pasang(el, h`<p>Isi jumlah jadi dan bahannya untuk melihat harga jual.</p>`); return; }
      A.pasang(el, h`<dl>${x.rincian.map(function (k) { return h`<div><dt>${k.nama}, ${A.qty(k.qty)} ${k.satuan}</dt><dd class="angka">${A.hargaSatuan(k.nilai / x.hasil)}</dd></div>`; })}
        ${x.bahan + x.lain > 0 && h`<div><dt>Bahan${x.lain ? ' dan biaya lain' : ''}</dt><dd class="angka">${A.hargaSatuan((x.bahan + x.lain) / x.hasil)}</dd></div>`}
        ${x.kemasan > 0 && h`<div><dt>Kemasan</dt><dd class="angka">${A.hargaSatuan(x.kemasan)}</dd></div>`}<div class="garis"><dt>HPP per ${sat}</dt><dd class="angka">${A.hargaSatuan(x.hpp)}</dd></div>
        <div class="jual"><dt>Harga jual</dt><dd class="angka">${A.rp(x.jual)}</dd></div></dl>
        <p>Untung ${A.hargaSatuan(x.untung)} per ${sat}, ${A.persen(x.margin)} dari harga jual atau ${A.persen(x.markup)} dari HPP. Satu resep untung ${A.rp(x.untung * x.hasil)}.</p>`);
    }
    ['bahan', 'kemasan'].forEach(function (kel) {
      (r[kel] || []).forEach(function (x) { baris(kel, x); });
      f.querySelector('[data-tambah=' + kel + ']').onclick = function () { baris(kel); segar(); };
    });
    (r.komponen || []).forEach(olahan);
    var to = f.querySelector('#tambahOlahan'); if (to) to.onclick = function () { olahan(); segar(); };
    if (gabung) { olahan(); olahan(); } else if (!r.bahan.length && !(r.komponen || []).length) baris('bahan');
    f.addEventListener('input', segar); f.addEventListener('change', segar); segar();
  }

  // -------------------------------------------------------------- batas stok minimum
  function minimum(kel) {
    var d = barang(kel);
    buka('Batas minimum ' + kel, h`<p class="hint" style="margin:0">Bahan yang ada di resep sudah diingatkan otomatis. Isi di sini kalau ingin diingatkan lebih awal, atau untuk barang di luar resep.</p><ul class="opname isi-pakai">${d.map(function (r, i) {
      var s = Data.stokKini(kel, r.nama);
      return h`<li><label for="m${i}"><span class="nama">${r.nama}</span><span class="ket">stok ${A.qty(s ? s.akhir : 0)} ${r.satuan}${Data.kebutuhan(Hitung.kunci(kel, r.nama)) > 0 && ', satu resep butuh ' + A.qty(Data.kebutuhan(Hitung.kunci(kel, r.nama)))}</span></label><input id="m${i}" name="m${i}" data-angka="qty" inputmode="decimal" value="${A.tulisan(Data.minimum(Hitung.kunci(kel, r.nama)) || '')}" placeholder="-"></li>`;
    })}</ul>${kaki(false)}`, function (v) {
      var daftar = d.map(function (r, i) { var k = Hitung.kunci(kel, r.nama), x = n(A.baca(v['m' + i])); return x === Data.minimum(k) ? null : Data.catatanMinimum(k, x); }).filter(Boolean);
      return (daftar.length ? Data.simpan(daftar) : Promise.resolve()).then(function () { return 'Batas minimum tersimpan'; });
    });
  }

  // -------------------------------------------------------------- harga baru untuk stok yang ada
  function hargaBaru(S, s) {
    buka('Harga ' + s.nama, h`<p class="hint" style="margin:0">Stok ${A.qty(s.akhir)} ${s.satuan} di akhir ${A.namaBulan(S.bulan)} dinilai dengan harga ini, lalu dipakai untuk bulan berikutnya dan resep. Laba tidak berubah.</p>
      ${isian('Harga per ' + (s.satuan || 'satuan'), qtyInput('harga', s.harga, true), s.hargaBaru ? 'Rata-rata sebelum diganti ' + A.hargaSatuan(s.hargaRata) + '. Hapus untuk kembali ke rata-rata.' : '')}${kaki(!!s.hargaBaru)}`, function (v) {
      return Data.simpan(Data.catatanHarga(S.bulan, s.kel, s.nama, wajibQty(v.harga, 'Harga'))).then(function () { return 'Harga ' + s.nama + ' diganti'; });
    }, function () { return Data.catatanHarga(S.bulan, s.kel, s.nama, 0).id; });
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
      ${isian('Satuan', h`<input name="satuan" value="${r.satuan}" list="satuan2" autocapitalize="off" required placeholder="gram, pcs, butir">`)}${isian('Harga acuan per satuan', h`<input name="acuan" data-angka="qty" inputmode="decimal" value="${ada ? A.tulisan(Data.acuan(kel, r.nama) || '') : ''}" placeholder="0">`, 'Untuk hitung HPP resep kalau barang ini belum pernah dibeli dengan harga.')}${usulan('satuan2', ['gram', 'ml', 'butir', 'pcs', 'lembar'])}${kaki(ada)}`, function (v) {
      var k = Hitung.kunci(kel, v.nama);
      if (Data.ambil('Master').some(function (x) { return x.id !== r.id && Hitung.kunci(x.kel, x.nama) === k; })) throw new Error(v.nama + ' sudah ada di daftar.');
      var daftar = [Object.assign({}, r, { tab: 'Master', kel: kel, nama: v.nama, satuan: v.satuan })];
      if (ada && r.nama !== v.nama) dipakai.forEach(function (x) { daftar.push(Object.assign({}, x, { nama: v.nama })); });
      if (ada && r.nama !== v.nama) diResep.forEach(function (x) {
        x[kel].forEach(function (y) { if (Hitung.kunci(kel, y.nama) === kunciLama) y.nama = v.nama; }); daftar.push(Data.catatanResep(x));
      });
      var ac = n(A.baca(v.acuan)), lamaAc = ada ? Data.acuan(kel, r.nama) : 0, ganti = ada && Hitung.kunci(kel, r.nama) !== k;
      if (ac !== lamaAc || ganti && ac) daftar.push(Data.catatanAcuan(kel, v.nama, ac));
      if (ganti && Data.minimum(kunciLama)) daftar.push(Data.catatanMinimum(k, Data.minimum(kunciLama)), Data.catatanMinimum(kunciLama, 0));
      if (ganti) Data.hargaBaru().forEach(function (x) {
        if (Hitung.kunci(x.kel, x.nama) === kunciLama) daftar.push(Data.catatanHarga(x.bulan, kel, v.nama, x.harga), Data.catatanHarga(x.bulan, kel, r.nama, 0));
      });
      if (ganti && lamaAc) daftar.push(Data.catatanAcuan(kel, r.nama, 0));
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

  window.Formulir = { jual: jual, beli: beli, beliBanyak: beliBanyak, biaya: biaya, pakaiBanyak: pakaiBanyak, pakai: pakai, resep: resep, hargaBaru: hargaBaru, minimum: minimum, master: master, awal: awal };
})();
