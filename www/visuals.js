(function() {
  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function renderPassage(v) {
    const paras = Array.isArray(v.paragraphs)
      ? v.paragraphs.map(p => `<p>${esc(p)}</p>`).join('')
      : `<p>${esc(v.text || '').replace(/\n/g, '</p><p>')}</p>`;
    return `
      <div class="passage-box">
        <div class="passage-head">
          <div class="passage-title">📖 ${esc(v.title || 'Teks Bacaan')}</div>
          ${v.genre ? `<span class="passage-tag">${esc(v.genre)}</span>` : ''}
        </div>
        <div class="passage-body">${paras}</div>
      </div>
    `;
  }

  function renderTable(v) {
    const head = (v.headers || []).map(h => `<th>${esc(h)}</th>`).join('');
    const body = (v.rows || []).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('');
    return `
      <div class="stimulus-box">
        <div class="stimulus-title">📋 ${esc(v.title || 'Tabel Informasi')}</div>
        <div style="overflow-x:auto;">
          <table class="stimulus-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
        </div>
        ${v.caption ? `<div class="stimulus-caption">${esc(v.caption)}</div>` : ''}
      </div>
    `;
  }

  function renderPassageTable(v) {
    return renderPassage(v.passage || {}) + renderTable(v.table || {});
  }

  function renderFlowchart(v) {
    const steps = v.steps || [];
    const colors = [
      { bg: '#eff6ff', border: '#2563eb', text: '#1e3a8a' },
      { bg: '#fff7ed', border: '#ea580c', text: '#9a3412' },
      { bg: '#f0fdf4', border: '#16a34a', text: '#166534' },
      { bg: '#faf5ff', border: '#7c3aed', text: '#5b21b6' }
    ];
    const itemsHtml = steps.map((st, idx) => {
      const c = colors[idx % colors.length];
      const arrow = idx < steps.length - 1
        ? `<div style="text-align:center;color:#64748b;font-weight:900;font-size:15px;line-height:1;margin:3px 0;">↓</div>`
        : '';
      return `
        <div style="background:${c.bg};border:1.8px solid ${c.border};border-radius:11px;padding:8px 11px;">
          ${st.label ? `<div style="font-size:10.5px;font-weight:800;color:${c.border};text-transform:uppercase;letter-spacing:0.3px;">${esc(st.label)}</div>` : ''}
          <div style="font-size:13px;font-weight:700;color:${c.text};margin-top:2px;">${esc(st.text)}</div>
        </div>
        ${arrow}
      `;
    }).join('');

    return `
      <div class="stimulus-box">
        <div class="stimulus-title">🔀 ${esc(v.title || 'Bagan Alur')}</div>
        <div>${itemsHtml}</div>
        ${v.caption ? `<div class="stimulus-caption">${esc(v.caption)}</div>` : ''}
      </div>
    `;
  }

  function renderClueCards(v) {
    const clues = v.clues || [];
    const cols = clues.map((c, i) => {
      const pal = [
        { bg: '#eff6ff', bd: '#93c5fd', tc: '#1d4ed8' },
        { bg: '#f0fdf4', bd: '#86efac', tc: '#15803d' },
        { bg: '#fffbeb', bd: '#fcd34d', tc: '#b45309' },
        { bg: '#faf5ff', bd: '#d8b4fe', tc: '#7e22ce' }
      ][i % 4];
      return `
        <div style="flex:1;min-width:110px;background:${pal.bg};border:1.5px solid ${pal.bd};border-radius:11px;padding:8px 9px;text-align:center;">
          <div style="font-size:10px;font-weight:800;color:${pal.tc};text-transform:uppercase;">${esc(c.label)}</div>
          <div style="font-size:12.5px;font-weight:800;color:#0f172a;margin-top:3px;">${esc(c.value)}</div>
        </div>
      `;
    }).join('');

    return `
      <div class="stimulus-box">
        <div class="stimulus-title">🔎 ${esc(v.title || 'Peta Kata Ciri Objek')}</div>
        <div style="display:flex;flex-wrap:wrap;gap:7px;justify-content:center;">${cols}</div>
        ${v.caption ? `<div class="stimulus-caption">${esc(v.caption)}</div>` : ''}
      </div>
    `;
  }

  function renderCombo(v) {
    return (v.items || []).map(item => window.VisualRenderer.render(item)).join('');
  }


  // --- PUSMENDIK LITERACY VISUALS (v1.3) ---
  function renderPoem(v) {
    const stanzas = (v.stanzas || []).map(st =>
      `<div style="margin-bottom:10px;white-space:pre-line;">${esc(st)}</div>`
    ).join('');
    return `
      <div class="passage-box" style="background:linear-gradient(180deg,#fdf4ff,#fff);border-left-color:#9333ea;">
        <div class="passage-head">
          <div class="passage-title">✍️ ${esc(v.title || 'Puisi')}</div>
          <span class="passage-tag" style="background:#f3e8ff;color:#7e22ce;">Puisi</span>
        </div>
        <div class="passage-body" style="font-style:italic;padding-left:6px;line-height:1.7;">${stanzas}</div>
      </div>
    `;
  }

  function renderLetter(v) {
    const paras = (v.paragraphs || []).map(p => `<p>${esc(p)}</p>`).join('');
    return `
      <div class="passage-box" style="background:#f8fafc;border-color:#94a3b8;border-left-color:#0284c7;">
        <div class="passage-head">
          <div class="passage-title">✉️ ${esc(v.title || 'Surat')}</div>
          <span class="passage-tag">Surat / Biografi</span>
        </div>
        ${v.meta ? `<div style="font-size:11.5px;color:#475569;margin-bottom:8px;font-weight:700;">${esc(v.meta)}</div>` : ''}
        <div class="passage-body">${paras}</div>
        ${v.sign ? `<div style="margin-top:10px;text-align:right;font-weight:800;font-size:13px;color:#0f172a;">— ${esc(v.sign)}</div>` : ''}
      </div>
    `;
  }

  function renderInfographicCompare(v) {
    const left = v.left || { title: 'Air Putih', color: '#0284c7', bg: '#e0f2fe', points: [] };
    const right = v.right || { title: 'Air Mineral', color: '#0f766e', bg: '#ccfbf1', points: [] };
    const mkList = (pts) => pts.map(p => `<li style="margin-bottom:4px;">${esc(p)}</li>`).join('');
    return `
      <div class="stimulus-box" style="background:#fff;">
        <div class="stimulus-title" style="font-size:14px;">
          💧 <span style="color:#ea580c;background:#ffedd5;padding:2px 7px;border-radius:6px;font-weight:900;">${esc(v.highlightWord || 'BEDA')}</span> ${esc(v.title || 'Air Putih dan Air Mineral')}
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">
          <div style="background:${left.bg};border:1.5px solid ${left.color};border-radius:12px;padding:9px;">
            <div style="font-weight:900;font-size:12.5px;color:${left.color};text-align:center;margin-bottom:6px;">${esc(left.title)}</div>
            <ul style="margin:0;padding-left:15px;font-size:11.5px;line-height:1.45;color:#0f172a;">${mkList(left.points)}</ul>
          </div>
          <div style="background:${right.bg};border:1.5px solid ${right.color};border-radius:12px;padding:9px;">
            <div style="font-weight:900;font-size:12.5px;color:${right.color};text-align:center;margin-bottom:6px;">${esc(right.title)}</div>
            <ul style="margin:0;padding-left:15px;font-size:11.5px;line-height:1.45;color:#0f172a;">${mkList(right.points)}</ul>
          </div>
        </div>
        ${v.caption ? `<div class="stimulus-caption">${esc(v.caption)}</div>` : ''}
      </div>
    `;
  }

  function renderToothLayers(v) {
    return `
      <div class="stimulus-box">
        <div class="stimulus-title">🦷 ${esc(v.title || 'Lapisan-Lapisan Gigi Manusia')}</div>
        <svg viewBox="0 0 320 155" class="stimulus-svg">
          <!-- Enamel (outer) -->
          <path d="M90,25 C110,12 130,22 140,22 C150,22 170,12 190,25 C208,38 205,78 190,105 C182,122 178,142 166,142 C156,142 152,115 140,115 C128,115 124,142 114,142 C102,142 98,122 90,105 C75,78 72,38 90,25 Z" fill="#f8fafc" stroke="#0284c7" stroke-width="3"/>
          <!-- Dentin (middle) -->
          <path d="M100,36 C115,28 132,35 140,35 C148,35 165,28 180,36 C192,46 190,76 178,98 C172,110 168,124 162,124 C155,124 150,102 140,102 C130,102 125,124 118,124 C112,124 108,110 102,98 C90,76 88,46 100,36 Z" fill="#fef08a" stroke="#ca8a04" stroke-width="1.8"/>
          <!-- Pulpa (inner) -->
          <path d="M122,55 C132,48 148,48 158,55 C164,65 160,86 152,96 L140,86 L128,96 C120,86 116,65 122,55 Z" fill="#fca5a5" stroke="#dc2626" stroke-width="1.8"/>
          <!-- Arrows & Labels -->
          <line x1="194" y1="36" x2="232" y2="36" stroke="#0284c7" stroke-width="2" marker-end="url(#arr)"/>
          <text x="236" y="40" font-size="11.5" font-weight="800" fill="#0369a1">Enamel (Luar)</text>
          <line x1="184" y1="70" x2="232" y2="70" stroke="#ca8a04" stroke-width="2"/>
          <text x="236" y="74" font-size="11.5" font-weight="800" fill="#a16207">Dentin (Tengah)</text>
          <line x1="156" y1="98" x2="232" y2="108" stroke="#dc2626" stroke-width="2"/>
          <text x="236" y="112" font-size="11.5" font-weight="800" fill="#b91c1c">Pulpa (Saraf)</text>
        </svg>
        <div class="stimulus-caption">Tanda panah menunjukkan lapisan-lapisan gigi dari luar ke dalam.</div>
      </div>
    `;
  }

  function renderDiySteps(v) {
    const tools = (v.tools || []).join(', ');
    const stepsHtml = (v.steps || []).map((s, i) => `
      <div style="display:flex;gap:8px;align-items:flex-start;background:#fff;border:1px solid #cbd5e1;border-radius:10px;padding:7px 9px;margin-bottom:6px;">
        <span style="background:#0f766e;color:#fff;font-weight:900;font-size:11px;width:20px;height:20px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${i+1}</span>
        <span style="font-size:12.5px;color:#1e293b;line-height:1.45;">${esc(s)}</span>
      </div>
    `).join('');
    return `
      <div class="stimulus-box" style="background:#f0fdfa;border-color:#5eead4;">
        <div class="stimulus-title">🎨 ${esc(v.title || 'Langkah Kerajinan DIY')}</div>
        ${tools ? `<div style="font-size:11.8px;background:#fff;border-radius:9px;padding:7px 9px;margin-bottom:8px;border:1px dashed #0f766e;color:#115e59;"><strong>Alat &amp; Bahan:</strong> ${esc(tools)}</div>` : ''}
        ${stepsHtml}
      </div>
    `;
  }

  function renderKerupukInfo(v) {
    const items = [
      { icon: '🍘', name: 'Kerupuk Rambak', desc: 'Sudah dikonsumsi sejak abad ke-9 & ke-10' },
      { icon: '🍥', name: 'Kerupuk Melarat', desc: 'Digoreng menggunakan pasir panas' },
      { icon: '🍙', name: 'Rengginang', desc: 'Terbuat dari beras ketan kering' },
      { icon: '🥠', name: 'Kerupuk Gendar', desc: 'Olahan nasi berbumbu gurih' }
    ];
    const cards = items.map(it => `
      <div style="background:#fffbeb;border:1.5px solid #fcd34d;border-radius:11px;padding:8px;text-align:center;">
        <div style="font-size:20px;">${it.icon}</div>
        <div style="font-size:11.8px;font-weight:800;color:#92400e;margin-top:2px;">${it.name}</div>
        <div style="font-size:10.5px;color:#78350f;margin-top:2px;line-height:1.3;">${it.desc}</div>
      </div>
    `).join('');
    return `
      <div class="stimulus-box" style="background:#fff;">
        <div class="stimulus-title">🇮🇩 ${esc(v.title || 'Kriuk Renyah Kerupuk Nusantara')}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-bottom:9px;">${cards}</div>
        <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:10px;padding:8px 10px;font-size:11.8px;color:#166534;line-height:1.45;">
          <strong>Kerupuk Indonesia Mendunia:</strong><br>
          • Kerupuk sudah ada di Nusantara sejak abad ke-9 dan ke-10 (terutama kerupuk rambak).<br>
          • Ekspor ke luar negeri mencapai <strong>lebih dari 20 juta kilogram</strong> dengan nilai jual <strong>puluhan juta dolar</strong>.
        </div>
      </div>
    `;
  }

  window.VisualRenderer = {
    render(v) {
      if (!v) return '';
      if (v.type === 'passage') return renderPassage(v);
      if (v.type === 'table') return renderTable(v);
      if (v.type === 'passage_table') return renderPassageTable(v);
      if (v.type === 'flowchart') return renderFlowchart(v);
      if (v.type === 'clue_cards') return renderClueCards(v);
      if (v.type === 'combo') return renderCombo(v);
      if (v.type === 'poem') return renderPoem(v);
      if (v.type === 'letter') return renderLetter(v);
      if (v.type === 'infographic_compare') return renderInfographicCompare(v);
      if (v.type === 'tooth_layers') return renderToothLayers(v);
      if (v.type === 'diy_steps') return renderDiySteps(v);
      if (v.type === 'kerupuk_info') return renderKerupukInfo(v);
      return '';
    }
  };
})();
