// Builds the personal report as an A4 PDF in the browser.
// The page renders each block with html2canvas (so Thai shaping is the browser's own) and packs blocks onto pages with jsPDF.
(function (root) {
  const LIBS = [
    'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  ];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let loading = null;
  function loadLibs() {
    if (root.html2canvas && root.jspdf) return Promise.resolve();
    return loading || (loading = Promise.all(LIBS.map(src => new Promise((ok, bad) => {
      const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => bad(new Error('load ' + src)); document.head.appendChild(s);
    }))).catch(e => { loading = null; throw e; }));
  }

  // One string of HTML per block; a block never splits across pages unless it is taller than a page.
  function blocks({ name, type, r, E, R }) {
    const T = R.TYPES[type], st = E.TYPES[type], temp = R.TEMPS[R.tempOf(type)], style = R.styleOf(type), grip = R.GRIP[st[3]];
    const date = new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });
    const lvl = n => n >= 5 ? 'ชัดมาก' : n >= 3 ? 'ชัด' : n >= 1 ? 'เล็กน้อย' : 'ก้ำกึ่ง';
    const dim = (k, a, b) => { const v = r.dims[k], w = Math.abs(v) / 5 * 50;
      return `<div class="pd-dim"><b>${a}</b><div class="pd-bar"><span style="${v >= 0 ? 'right:50%' : 'left:50%'};width:${w}%"></span></div><b>${b}</b><em>${v > 0 ? a : v < 0 ? b : a + '/' + b} · ${lvl(Math.abs(v))}</em></div>`; };
    const list = (h, xs, tag = 'ul') => `<h3>${h}</h3><${tag}>${xs.map(x => `<li>${esc(x)}</li>`).join('')}</${tag}>`;
    return [
      `<div class="pd-head"><div class="pd-kicker">รายงานบุคลิกภาพ 16 ไทป์</div>
        <div class="pd-name">${esc(name)}</div><div class="pd-date">วันที่ทำแบบประเมิน ${esc(date)}</div>
        <div class="pd-type">${type}</div><div class="pd-tname">${esc(T.name)}</div>
        <p>${esc(E.DESC[type])}</p>
        <div class="pd-chips"><span>${esc(temp.name)}</span><span>${esc(style.name)}</span><span>ลำดับฟังก์ชัน ${st.join(' – ')}</span></div></div>`,
      `<h3>ภาพรวม</h3><p>${esc(T.core)}</p>`,
      `<h3>ลำดับฟังก์ชันการรู้คิด</h3>${st.map((f, i) => `<div class="pd-fn"><div class="pd-code">${f}</div><div><b>${R.ROLE[i].name} · ${esc(E.FNAME[f])}</b><br>${esc(R.FN[f].what)}<br><small>${esc(R.ROLE[i].note)}</small></div></div>`).join('')}`,
      `<div class="pd-two"><div>${list('จุดแข็ง', T.str)}</div><div>${list('จุดที่ควรระวัง', T.blind)}</div></div>`,
      `<h3>เมื่อเครียดจัด (ฟังก์ชัน ${st[3]} เข้าควบคุม)</h3><p>${esc(grip.looks)}</p><p><b>ทางกลับสู่สมดุล:</b> ${esc(grip.back)}</p>`,
      `<h3>การทำงาน</h3><p>${esc(T.work)}</p>`,
      `<h3>ความสัมพันธ์และการสื่อสาร</h3><p>${esc(T.rel)}</p>`,
      `<h3>งานที่คนไทป์นี้มักสนใจ</h3><div class="pd-chips">${T.careers.map(x => `<span>${esc(x)}</span>`).join('')}</div><p><small>เป็นแนวโน้มทางสถิติ ไม่ใช่ข้อจำกัด ความสนใจและทักษะสำคัญกว่าไทป์</small></p>`,
      list('แนวทางเติบโต', T.grow, 'ol'),
      `<h3>แนวโน้มแต่ละมิติจากคำตอบ</h3>${dim('EI', 'E', 'I')}${dim('SN', 'S', 'N')}${dim('TF', 'T', 'F')}${dim('JP', 'J', 'P')}
        <p><small>ไทป์ใกล้เคียง: ${r.ranked.filter(x => x.type !== type).slice(0, 3).map(x => x.type + ' (' + esc(R.TYPES[x.type].name) + ')').join(', ')}</small></p>`,
      `<div class="pd-foot">แบบประเมินบุคลิกภาพ 16 ไทป์ ต้นแบบเวอร์ชัน ${esc(E.version)} · อิงทฤษฎีไทปของ C. G. Jung, ลำดับฟังก์ชันตามแบบจำลองของ J. Beebe, In the Grip (N. Quenk), Interaction Styles (L. Berens) และ Temperament (D. Keirsey)<br>
        ใช้เพื่อเข้าใจตัวเองและพัฒนาตนเอง ไม่ใช่การวินิจฉัยทางจิตวิทยา และไม่ใช่แบบทดสอบ MBTI® อย่างเป็นทางการ · MBTI เป็นเครื่องหมายการค้าของ The Myers-Briggs Company</div>`,
    ];
  }

  async function build(opts, onStep) {
    await loadLibs();
    const box = document.createElement('div'); box.className = 'pdf-src';
    box.innerHTML = blocks(opts).map(h => `<section>${h}</section>`).join('');
    document.body.appendChild(box);
    try {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const doc = new root.jspdf.jsPDF({ unit: 'pt', format: 'a4' });
      const PW = 595.28, PH = 841.89, M = 34, CW = PW - 2 * M, maxH = PH - 2 * M - 16;
      let y = M; const els = [...box.children];
      for (let i = 0; i < els.length; i++) {
        onStep && onStep(i + 1, els.length);
        const c = await root.html2canvas(els[i], { scale: 2, backgroundColor: '#ffffff', logging: false });
        const ratio = CW / c.width, h = c.height * ratio;
        if (h <= maxH) {
          if (y + h > M + maxH) { doc.addPage(); y = M; }
          doc.addImage(c.toDataURL('image/jpeg', 0.9), 'JPEG', M, y, CW, h); y += h;
        } else { // taller than a page: slice it
          const slice = Math.floor(maxH / ratio);
          for (let sy = 0; sy < c.height; sy += slice) {
            const part = document.createElement('canvas'); part.width = c.width; part.height = Math.min(slice, c.height - sy);
            part.getContext('2d').drawImage(c, 0, sy, c.width, part.height, 0, 0, c.width, part.height);
            if (y > M) { doc.addPage(); y = M; }
            doc.addImage(part.toDataURL('image/jpeg', 0.9), 'JPEG', M, y, CW, part.height * ratio); y += part.height * ratio;
          }
        }
      }
      const n = doc.getNumberOfPages();
      for (let p = 1; p <= n; p++) { doc.setPage(p); doc.setFontSize(8); doc.setTextColor(140); doc.text(p + ' / ' + n, PW - M, PH - 18, { align: 'right' }); }
      doc.setProperties({ title: '16-type personality report', creator: 'type16 prototype' });
      return doc.output('blob');
    } finally { box.remove(); }
  }

  root.ReportPDF = { build, loadLibs };
})(this);
