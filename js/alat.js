/* Alat bantu tampilan: template aman, format angka dan tanggal, lembar isian, pesan. */
(function () {
  'use strict';
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

  // ---------- template: semua nilai otomatis di-escape ----------
  function Html(s) { this.s = s; }
  function esc(x) {
    return String(x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function jadi(x) {
    if (x instanceof Html) return x.s;
    if (Array.isArray(x)) return x.map(jadi).join('');
    return x === null || x === undefined || x === false ? '' : esc(x);
  }
  function h(teks) {
    var s = teks[0];
    for (var i = 1; i < arguments.length; i++) s += jadi(arguments[i]) + teks[i];
    return new Html(s);
  }
  function pasang(el, isi) { el.innerHTML = jadi(isi); }

  // ---------- angka ----------
  var f0 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
  var f2 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
  function tanda(x, s) { return x < 0 ? '−' + s : s; }
  function uang(x) { x = Math.round(x) || 0; return tanda(x, f0.format(Math.abs(x))); }
  function rp(x) { x = Math.round(x) || 0; return tanda(x, 'Rp' + f0.format(Math.abs(x))); }
  function qty(x) { x = Math.round(x * 100) / 100 || 0; return tanda(x, f2.format(Math.abs(x))); }
  function hargaSatuan(x) { return x > 0 && x < 1000 ? 'Rp' + new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(x) : rp(x); }
  function persen(x) { return tanda(x, new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(Math.abs(x * 100)) + '%'); }
  function baca(s) {
    s = String(s === undefined || s === null ? '' : s).trim();
    if (!s) return null;
    var n = Number(s.replace(/\./g, '').replace(',', '.'));
    return isFinite(n) ? n : null;
  }
  function tulisan(n) { return n === '' || n === null || n === undefined ? '' : String(Math.round(n * 1000) / 1000).replace('.', ',').replace(/^\d+/, ribu); }
  function ribu(s) { return s.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

  // Kotak angka: titik ribuan muncul sendiri. Untuk qty, tombol titik dianggap koma desimal.
  document.addEventListener('input', function (e) {
    var t = e.target, jenis = t.dataset && t.dataset.angka;
    if (!jenis) return;
    var v = t.value, kanan = v.length - (t.selectionEnd === null ? v.length : t.selectionEnd);
    if (jenis === 'qty' && e.data === '.') { var p = v.length - kanan; v = v.slice(0, p - 1) + ',' + v.slice(p); }
    var b = v.replace(jenis === 'qty' ? /[^\d,]/g : /\D/g, '').split(',');
    var bulat = b[0].replace(/^0+(?=\d)/, '');
    v = ribu(bulat) + (b.length > 1 ? (bulat ? '' : '0') + ',' + b.slice(1).join('').slice(0, 3) : '');
    t.value = v;
    var pos = Math.max(0, v.length - kanan);
    if (t === document.activeElement) t.setSelectionRange(pos, pos);
  }, true);

  // ---------- tanggal ----------
  function dua(n) { return String(n).padStart(2, '0'); }
  function hariIni() { var d = new Date(); return d.getFullYear() + '-' + dua(d.getMonth() + 1) + '-' + dua(d.getDate()); }
  function namaBulan(b, pendek) { var n = BULAN[Number(b.slice(5, 7)) - 1]; return (pendek ? n.slice(0, 3) : n) + ' ' + b.slice(0, 4); }
  function tglPanjang(t) {
    var p = t.split('-'), d = new Date(+p[0], p[1] - 1, +p[2]);
    return HARI[d.getDay()] + ', ' + d.getDate() + ' ' + BULAN[d.getMonth()];
  }

  // ---------- lembar isian ----------
  var lembar = document.getElementById('lembar');
  function bukaLembar(judul, isi) {
    pasang(lembar, h`<div class="lembar-kepala"><h2>${judul}</h2>
      <button type="button" class="polos tutup" data-aksi="tutup" aria-label="Tutup">${ikon('silang')}</button></div>${isi}`);
    if (!lembar.open) lembar.showModal();
    lembar.scrollTop = 0;
    return lembar;
  }
  function tutupLembar() { if (lembar.open) lembar.close(); }
  lembar.addEventListener('click', function (e) { if (e.target === lembar) tutupLembar(); });
  lembar.addEventListener('close', function () { lembar.innerHTML = ''; });

  function tanya(judul, pesan, tombol, bahaya) {
    return new Promise(function (ok) {
      bukaLembar(judul, h`<p class="lembar-teks">${pesan}</p><div class="tombol-baris">
        <button type="button" class="tombol kedua" data-j="0">Batal</button>
        <button type="button" class="tombol ${bahaya ? 'bahaya' : ''}" data-j="1">${tombol}</button></div>`);
      var hasil = false;
      lembar.querySelectorAll('[data-j]').forEach(function (b) {
        b.onclick = function () { hasil = b.dataset.j === '1'; tutupLembar(); };
      });
      lembar.addEventListener('close', function () { ok(hasil); }, { once: true });
    });
  }

  var timerRoti;
  function roti(pesan, tombol, aksi) {
    var el = document.getElementById('roti');
    pasang(el, h`<div class="roti"><span>${pesan}</span>${tombol && h`<button type="button">${tombol}</button>`}</div>`);
    if (tombol) el.querySelector('button').onclick = function () { el.innerHTML = ''; aksi(); };
    clearTimeout(timerRoti);
    timerRoti = setTimeout(function () { el.innerHTML = ''; }, tombol ? 7000 : 3500);
  }

  // ---------- ikon ----------
  var GAMBAR = {
    laporan: '<path d="M4 20h16M7 16v-5M12 16V5M17 16V9"/>',
    jual: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',
    belanja: '<path d="M4 9h16l-1.6 10H5.600zM8 9l3-5M16 9l-3-5M10 13v3M14 13v3"/>',
    pakai: '<path d="M4 12h16a8 8 0 0 1-5 7.400V21H9v-1.600A8 8 0 0 1 4 12zM13 12l5-8"/>',
    stok: '<path d="M8 3h8v3H8zM7 6h10c1.500 1 2 2.500 2 4v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-8c0-1.500.5-3 2-4zM5 13h14"/>',
    resep: '<path d="M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01"/>',
    opname: '<path d="M6 5h12v16H6zM9 3h6v4H9zM9 14l2 2 4-4"/>',
    atur: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    kiri: '<path d="M15 5l-7 7 7 7"/>', kanan: '<path d="M9 5l7 7-7 7"/>', silang: '<path d="M6 6l12 12M18 6L6 18"/>',
    foto: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>',
    tambah: '<path d="M12 5v14M5 12h14"/>', turun: '<path d="M6 9l6 6 6-6"/>'
  };
  function ikon(n) { return new Html('<svg class="ikon" viewBox="0 0 24 24" aria-hidden="true">' + GAMBAR[n] + '</svg>'); }

  window.Alat = {
    h: h, pasang: pasang, uang: uang, rp: rp, qty: qty, hargaSatuan: hargaSatuan, persen: persen, baca: baca, tulisan: tulisan,
    hariIni: hariIni, namaBulan: namaBulan, tglPanjang: tglPanjang, BULAN: BULAN,
    bukaLembar: bukaLembar, tutupLembar: tutupLembar, tanya: tanya, roti: roti, ikon: ikon
  };
})();
