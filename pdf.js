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
  // Layout follows the project's full personality profile: header card, numbered sections, Big Five tables, method, sources.
  function blocks({ name, type, r, E, R, B, bf, quality, fast }) {
    const T = R.TYPES[type], st = E.TYPES[type], temp = R.TEMPS[R.tempOf(type)], style = R.styleOf(type), grip = R.GRIP[st[3]];
    const sub = R.subtype(r.dims, bf && bf.domains);
    const date = new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });
    const lvl = n => n >= 5 ? 'ชัดมาก' : n >= 3 ? 'ชัด' : n >= 1 ? 'เล็กน้อย' : 'ก้ำกึ่ง';
    const clarity = r.gap >= 0.08 ? 'ชัด' : r.gap >= 0.03 ? 'ค่อนข้างชัด' : 'ก้ำกึ่งกับไทป์ใกล้เคียง';
    const bar = pct => `<div class="pd-hb"><span style="width:${Math.max(2, pct)}%"></span></div>`;
    const pct = (v, lo, hi) => Math.round((v - lo) / (hi - lo) * 100);
    let n = 0; const H = t => `<h2>${++n}. ${t}</h2>`;
    const out = [];

    out.push(`<div class="pd-top"><span>PERSONALITY PROFILE · รายงานบุคลิกภาพ</span><span>จัดทำ ${esc(date)}</span></div>
      <div class="pd-name">${esc(name)}</div>
      <div class="pd-card"><div class="pd-l"><div class="pd-type">${type}</div><div class="pd-fns">${st.join(' – ')}</div><div class="pd-small">ความชัดของผล: ${clarity}</div></div>
        <div class="pd-r"><div class="pd-tname">${esc(T.name)}</div><p>${esc(E.DESC[type])}</p>
        <div class="pd-chips"><span>${esc(temp.name)}</span><span>${esc(style.name)}</span><span>${sub.main.name}</span>${bf ? B.ORDER.map(d => `<span>${d} ${B.domainLevel(bf.domains[d])}</span>`).join('') : ''}</div></div></div>`);

    out.push(`${H('ภาพรวม')}<p>${esc(T.core)}</p>
      <table><tr><th style="width:30%">กรอบแนวคิด</th><th style="width:26%">ผล</th><th>ความหมาย</th></tr>
      <tr><td>Temperament (Keirsey)</td><td>${esc(temp.name)}</td><td>${esc(temp.note)}</td></tr>
      <tr><td>Interaction Style (Berens)</td><td>${esc(style.name)}</td><td>${esc(style.note)}</td></tr>
      <tr><td>Subtype แบบ DCNH (Gulenko)</td><td>${sub.main.name} (รอง: ${sub.second.name})</td><td>${esc(sub.main.note)} ${sub.axes.map(a => esc(a.pair[0] + '/' + a.pair[1] + ': ' + a.label)).join(' · ')} ${sub.full ? 'เป็นการประเมินเบื้องต้น' : 'ผลเบื้องต้นจากส่วนที่ 1 เท่านั้น'}</td></tr>
      ${bf ? B.ORDER.map(d => `<tr><td>${esc(B.DOMAINS[d].th)}</td><td>${B.domainLevel(bf.domains[d])} · ${bf.domains[d]}/120</td><td>${esc(B.domainText(d, bf.domains[d]))}</td></tr>`).join('') : ''}</table>`);

    out.push(`${H('ลำดับฟังก์ชันการรู้คิด')}<p class="pd-muted">ทุกคนใช้ทั้ง 8 ฟังก์ชัน แต่แต่ละไทป์มี 4 ตัวหลักที่เรียงลำดับความถนัดไว้ ตัวแรกคือสิ่งที่ใช้เป็นธรรมชาติที่สุด ตัวที่สี่คือจุดที่เปราะบางเมื่อเครียด</p>
      <table><tr><th style="width:9%">ลำดับ</th><th style="width:27%">ฟังก์ชัน</th><th style="width:18%">บทบาท</th><th>ความหมาย</th></tr>
      ${st.map((f, i) => `<tr><td class="c">${i + 1}</td><td><b>${f}</b> ${esc(E.FNAME[f])}</td><td>${R.ROLE[i].name}</td><td>${esc(R.FN[f].what)}<br><span class="pd-muted">${esc(R.ROLE[i].note)}</span></td></tr>`).join('')}</table>`);

    const dims = [['EI', 'E', 'I', 'พลังงาน'], ['SN', 'S', 'N', 'การรับข้อมูล'], ['TF', 'T', 'F', 'การตัดสินใจ'], ['JP', 'J', 'P', 'การใช้ชีวิต']];
    const alts = r.ranked.map(x => x.type).filter(x => x !== type).slice(0, 3);
    out.push(`${H('แนวโน้มแต่ละมิติ')}
      <table><tr><th style="width:26%">มิติ</th><th style="width:10%">ผล</th><th>แนวโน้ม</th><th style="width:16%">ระดับ</th></tr>
      ${dims.map(([k, a, b, th]) => { const v = r.dims[k], w = Math.abs(v) / 5 * 50;
        return `<tr><td>${th} ${a} / ${b}</td><td class="c"><b>${v > 0 ? a : v < 0 ? b : a + '/' + b}</b></td><td><div class="pd-mid"><b>${a}</b><div class="pd-cb"><span style="${v >= 0 ? 'right:50%' : 'left:50%'};width:${w}%"></span></div><b>${b}</b></div></td><td>${lvl(Math.abs(v))}</td></tr>`; }).join('')}</table>
      <h3>ไทป์ที่ใกล้เคียง</h3>
      <table><tr><th style="width:24%">ไทป์</th><th>ต่างจากผลของคุณตรงไหน</th></tr>
      ${alts.map(o => { const ls = [0, 1, 2, 3].filter(i => o[i] !== type[i]).map(i => type[i] + '→' + o[i]).join(', ');
        return `<tr><td><b>${o}</b> ${esc(R.TYPES[o].name)}</td><td>ตัวอักษร ${ls} · ฟังก์ชันหลัก/เสริม ${E.TYPES[o][0]}-${E.TYPES[o][1]} (ของคุณคือ ${st[0]}-${st[1]})</td></tr>`; }).join('')}</table>`);

    out.push(`${H('จุดแข็งและจุดที่ควรระวัง')}<div class="pd-two"><div class="pd-box"><h3>จุดแข็ง</h3><ul>${T.str.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div class="pd-box"><h3>จุดที่ควรระวัง</h3><ul>${T.blind.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div>`);

    out.push(`${H('การทำงาน ความสัมพันธ์ และความสนใจ')}
      <table><tr><th style="width:22%">หัวข้อ</th><th>ลักษณะ</th></tr>
      <tr><td>การทำงาน</td><td>${esc(T.work)}</td></tr>
      <tr><td>ความสัมพันธ์และการสื่อสาร</td><td>${esc(T.rel)}</td></tr>
      <tr><td>งานที่คนไทป์นี้มักสนใจ</td><td>${T.careers.map(esc).join(' · ')}<br><span class="pd-muted">เป็นแนวโน้มทางสถิติ ไม่ใช่ข้อจำกัด ความสนใจและทักษะสำคัญกว่าไทป์</span></td></tr></table>`);

    out.push(`${H(`เมื่อเครียดจัด (ฟังก์ชัน ${st[3]} เข้าควบคุม)`)}<div class="pd-note"><b>สัญญาณเตือน:</b> ${esc(grip.looks)}</div>
      <p><b>ทางกลับสู่สมดุล:</b> ${esc(grip.back)}</p><p class="pd-muted">อาการเหล่านี้พบได้ทั่วไปเมื่อเหนื่อยล้าสะสม ถ้าความเครียดหนักหรือนานจนกระทบชีวิต การคุยกับผู้เชี่ยวชาญด้านสุขภาพจิตช่วยได้</p>`);

    out.push(`${H('แนวทางเติบโต')}<ol>${T.grow.map(x => `<li>${esc(x)}</li>`).join('')}</ol>`);

    if (bf) {
      out.push(`${H('Big Five (IPIP-NEO-120)')}<p>แบบวัด 120 ข้อ 5 ด้านหลัก 30 ด้านย่อย ด้านย่อยละ 4 ข้อ <span class="pd-muted">ระดับอ่านจากคะแนนดิบ: ด้านย่อย ต่ำ 4–9 · กลาง 10–14 · สูง 15–20 · ด้านหลัก 24–120 ไม่มีระดับไหนดีหรือแย่กว่ากัน</span></p>
        <table><tr><th style="width:34%">ด้านหลัก</th><th style="width:14%">ระดับ</th><th>คะแนน</th><th style="width:10%" class="r">24–120</th></tr>
        ${B.ORDER.map(d => `<tr><td>${esc(B.DOMAINS[d].th)}<br><span class="pd-muted">${B.DOMAINS[d].en}</span></td><td>${B.domainLevel(bf.domains[d])}</td><td>${bar(pct(bf.domains[d], 24, 120))}</td><td class="r">${bf.domains[d]}/120</td></tr>`).join('')}</table>
        ${fast ? `<p><b>ความไวในการตอบ:</b> ${esc(fast)} <span class="pd-muted">แต่ละข้อมีเวลา 6 วินาทีให้ตอบตามความรู้สึกแรก ใช้ดูประกอบเท่านั้น ไม่มีผลกับคะแนน</span></p>` : ''}`);
      B.ORDER.forEach(d => out.push(`<h3>${esc(B.DOMAINS[d].th)} <span class="pd-muted">${B.DOMAINS[d].en} · ${B.domainLevel(bf.domains[d])}</span></h3>
        <p class="pd-muted">${esc(B.DOMAINS[d].what)}</p>
        <table><tr><th style="width:30%">ด้านย่อย</th><th style="width:9%">ระดับ</th><th style="width:20%">คะแนน</th><th style="width:7%" class="r">4–20</th><th>ความหมายสำหรับคุณ</th></tr>
        ${[1, 2, 3, 4, 5, 6].map(k => { const f = d + k, v = bf.facets[f];
          return `<tr><td>${esc(B.FACETS[f][0])}<br><span class="pd-muted">${B.FACETS[f][1]}</span></td><td>${B.facetLevel(v)}</td><td>${bar(pct(v, 4, 20))}</td><td class="r">${v}</td><td>${esc(B.facetText(f, v))}</td></tr>`; }).join('')}</table>`));
      const cmp = B.compare(type, bf.domains), mark = { fit: 'สอดคล้องกัน', partial: 'Big Five อยู่ระดับกลาง', differ: 'ต่างกัน' };
      out.push(`${H('จุดเด่นจาก Big Five และการเทียบกับไทป์')}
        <h3>ด้านย่อยที่เด่นที่สุด</h3><ul>${B.standouts(bf.facets).map(f => `<li><b>${esc(B.FACETS[f][0])}</b> (${B.facetLevel(bf.facets[f])} ${bf.facets[f]}/20): ${esc(B.facetText(f, bf.facets[f]))}</li>`).join('')}</ul>
        <h3>ไทป์เทียบกับ Big Five</h3>
        <table><tr><th style="width:9%">ไทป์</th><th style="width:33%">Big Five ที่สัมพันธ์กัน</th><th style="width:20%">ผล</th><th>หมายเหตุ</th></tr>
        ${cmp.map(c => `<tr><td class="c"><b>${c.letter}</b></td><td>${esc(B.DOMAINS[c.d].th)} ${c.level}</td><td>${mark[c.status]}</td><td>${esc(c.note)}</td></tr>`).join('')}</table>
        <p class="pd-muted">ระบบ 16 ไทป์ไม่มีมิติที่ตรงกับ "ความไวต่ออารมณ์" ของ Big Five จึงเป็นข้อมูลที่ไทป์บอกไม่ได้ (McCrae &amp; Costa, 1989) การที่บางคู่ไม่สอดคล้องกันเป็นเรื่องปกติ เพราะสองระบบวัดคนละแบบ</p>`);
    } else {
      out.push(`${H('Big Five')}<div class="pd-note">รายงานฉบับนี้ยังไม่มีส่วน Big Five เพราะยังทำส่วนที่ 2 ไม่ครบ 120 ข้อ ทำต่อในหน้าแบบประเมินแล้วดาวน์โหลดใหม่ จะได้ 5 ด้านหลัก 30 ด้านย่อย และการเทียบกับไทป์ของคุณ</div>`);
    }

    out.push(`${H('วิธีการประเมินและข้อจำกัด')}<ul>
      <li><b>ส่วนที่ 1 ไทป์บุคลิกภาพ:</b> คำถามเขียนขึ้นใหม่ตามกรอบแนวคิดไทปของ Jung, ลำดับฟังก์ชัน, In the Grip, Interaction Styles และ Temperament ลำดับคำถามสุ่มสำหรับแต่ละคน และไม่บอกว่าข้อไหนวัดอะไร เพื่อลดการตอบให้ได้ไทป์ที่อยากเป็น ระบบถามต่อเฉพาะจุดที่ก้ำกึ่ง แล้วให้ผู้ตอบเลือกคำอธิบายที่ตรงที่สุดเอง (Best-Fit)</li>
      ${bf ? `<li><b>ส่วนที่ 2 Big Five:</b> ใช้ข้อคำถาม IPIP-NEO-120 (Johnson, 2014) ซึ่งเป็นสาธารณสมบัติ ค่าความเที่ยงของด้านย่อยในต้นฉบับภาษาอังกฤษเฉลี่ยประมาณ .76 ฉบับภาษาไทยแปลเพื่อโปรเจกต์นี้และยังไม่ผ่านการตรวจทางวิชาการ ระดับอ่านจากคะแนนดิบ เพราะยังไม่มีเกณฑ์เทียบกับกลุ่มคนไทย</li>` : ''}
      <li><b>Subtype แบบ DCNH:</b> คิดจาก 3 แกน คือเข้าหาคนหรือเว้นระยะ ผลักงานให้จบหรือเปิดกว้าง และเชื่อมกับคนหรือทำงานอิสระ ใช้ตัวอักษร E/I, J/P, T/F จากส่วนที่ 1${bf ? ' เฉลี่ยกับ Extraversion, Conscientiousness เทียบกับ Openness และ Agreeableness จากส่วนที่ 2' : ''} วิธีคิดนี้เป็นการตีความของโปรเจกต์เอง ระบบ DCNH ยังไม่มีงานวิจัยรองรับ และข้อมูลส่วนใหญ่มาจากแหล่งชุมชน</li>
      ${quality ? `<li><b>คุณภาพคำตอบ:</b> ${esc(quality)}</li>` : ''}
      <li><b>ข้อมูลที่ใช้:</b> คำตอบของผู้ทำเองทั้งหมด (Self-Report) คิดคะแนนอัตโนมัติในเบราว์เซอร์ของผู้ทำ ไม่มีการส่งคำตอบไปที่ไหน</li>
      <li><b>ข้อควรรู้ทางวิชาการ:</b> Big Five เป็นกรอบที่มีงานวิจัยรองรับมากที่สุด ส่วนทฤษฎีลำดับฟังก์ชันยังมีงานวิจัยรองรับไม่มาก และคนจำนวนมากได้ไทป์ต่างไปเมื่อทำซ้ำ ให้ใช้ไทป์เป็นภาษาสำหรับทำความเข้าใจตัวเอง ไม่ใช่ป้ายที่ตายตัว</li>
      <li><b>การใช้งาน:</b> เอกสารนี้มีไว้เพื่อทำความเข้าใจตัวเอง ไม่ใช่การวินิจฉัยทางการแพทย์หรือจิตวิทยา ไม่ใช่แบบทดสอบ MBTI® อย่างเป็นทางการ และไม่ควรใช้ตัดสินหรือคัดเลือกคน</li></ul>`);

    out.push(`${H('แหล่งที่มาของข้อมูล')}<h3>แบบวัดและงานวิจัย</h3><ol class="pd-refs">
      <li>Johnson, J. A. (2014). Measuring thirty facets of the Five Factor Model with a 120-item public domain inventory: Development of the IPIP-NEO-120. <i>Journal of Research in Personality, 51</i>, 78–89. https://doi.org/10.1016/j.jrp.2014.05.003</li>
      <li>Kajonius, P. J., &amp; Johnson, J. A. (2019). Assessing the structure of the Five Factor Model of Personality (IPIP-NEO-120) in the public domain. <i>Europe's Journal of Psychology, 15</i>(2), 260–275.</li>
      <li>Goldberg, L. R. (1999). A broad-bandwidth, public domain, personality inventory measuring the lower-level facets of several five-factor models. International Personality Item Pool: https://ipip.ori.org</li>
      <li>McCrae, R. R., &amp; Costa, P. T., Jr. (1989). Reinterpreting the Myers-Briggs Type Indicator from the perspective of the five-factor model of personality. <i>Journal of Personality, 57</i>(1), 17–40.</li>
      <li>Pittenger, D. J. (2005). Cautionary comments regarding the Myers-Briggs Type Indicator. <i>Consulting Psychology Journal: Practice and Research, 57</i>(3), 210–221.</li>
      <li>Meade, A. W., &amp; Craig, S. B. (2012). Identifying careless responses in survey data. <i>Psychological Methods, 17</i>(3), 437–455.</li></ol>
      <h3>กรอบแนวคิดไทปและทฤษฎีที่เกี่ยวข้อง</h3><ol class="pd-refs" start="7">
      <li>Jung, C. G. (1921/1971). <i>Psychological Types</i>. Princeton University Press.</li>
      <li>Beebe, J. (2017). <i>Energies and Patterns in Psychological Type</i>. Routledge.</li>
      <li>Quenk, N. L. (2002). <i>Was That Really Me? How Everyday Stress Brings Out Our Hidden Personality</i>. Davies-Black.</li>
      <li>Gulenko, V. DCNH subtypes. สรุปโดยแหล่งชุมชน: https://sites.google.com/view/mbti-dystopia/socionics/subtypes</li>
      <li>Berens, L. V. (2008). <i>Understanding Yourself and Others: An Introduction to Interaction Styles 2.0</i>. Radiance House.</li>
      <li>Keirsey, D. (1998). <i>Please Understand Me II: Temperament, Character, Intelligence</i>. Prometheus Nemesis.</li>
      <li>The Myers &amp; Briggs Foundation. Best-Fit Type. https://www.myersbriggs.org</li></ol>
      <div class="pd-foot">แบบประเมินบุคลิกภาพ 16 ไทป์ ต้นแบบเวอร์ชัน ${esc(E.version)} · ข้อมูลส่วนบุคคลในเอกสารนี้มาจากคำตอบของ ${esc(name)} เอง · ชื่อไทป์ภาษาไทยเป็นของโปรเจกต์นี้ ไม่ใช่ของ MBTI® หรือ 16Personalities · MBTI เป็นเครื่องหมายการค้าของ The Myers-Briggs Company</div>`);
    return out;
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
      const SCALE = 2, MINPIECE = 60; // css px: never leave a sliver smaller than this at a page end
      for (let i = 0; i < els.length; i++) {
        onStep && onStep(i + 1, els.length);
        const el = els[i], top = el.getBoundingClientRect().top;
        // Safe places to break inside a block: under a table row, list item, paragraph or box (never right under a heading)
        const cuts = [...el.querySelectorAll('tr, li, p, .pd-box, .pd-note, .pd-card')]
          .map(e => Math.round((e.getBoundingClientRect().bottom - top) * SCALE)).sort((a, b) => a - b);
        const c = await root.html2canvas(el, { scale: SCALE, backgroundColor: '#ffffff', logging: false });
        const ratio = CW / c.width; let sy = 0;
        cuts.push(c.height);
        while (sy < c.height) {
          const room = (M + maxH - y) / ratio; // canvas px left on this page
          let end = c.height - sy <= room ? c.height : 0;
          if (!end) { // the rest does not fit: break at the last safe place that fits, if it is worth it
            const fit = cuts.filter(k => k > sy + MINPIECE * SCALE && k <= sy + room).pop();
            if (fit) end = fit;
            else if (y > M) { doc.addPage(); y = M; continue; }
            else end = Math.min(c.height, sy + Math.floor(room)); // taller than a page with no safe break: hard cut
          }
          const part = document.createElement('canvas'); part.width = c.width; part.height = end - sy;
          part.getContext('2d').drawImage(c, 0, sy, c.width, part.height, 0, 0, c.width, part.height);
          doc.addImage(part.toDataURL('image/jpeg', 0.88), 'JPEG', M, y, CW, part.height * ratio);
          y += part.height * ratio; sy = end;
          if (sy < c.height) { doc.addPage(); y = M; }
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
