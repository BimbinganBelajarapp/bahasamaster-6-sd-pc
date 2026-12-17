(function() {
  const FB_URL = 'https://mathmaster-affiliate-default-rtdb.asia-southeast1.firebasedatabase.app';
  let BASE_REF_URL = 'https://bimbinganbelajarapp.github.io/LinkReferal/?ref=';
  fetch(`${FB_URL}/settings/base_ref_url.json`).then(r => r.ok ? r.json() : null).then(u => { if (u && typeof u === 'string' && u.startsWith('http')) BASE_REF_URL = u; }).catch(() => {});
  const DEV_KEY = 'bahasamaster6_device_id_v1';
  const LIC_KEY = 'bahasamaster6_license_v1';
  const SEEN_KEY = 'bahasamaster6_last_seen_v1';
  const REF_KEY = 'bahasamaster6_locked_ref_v1';
  const DEMO_KEY = 'bahasamaster6_demo_used_v1';
  const SECRET = 'MM6_TKA2026_SECRET_KEY_973527_V3';
  const WA_PARTS = ['62813', '3297', '3527'];
  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  const PLANS = [
    { id: '1m',  label: '1 Bulan',  days: 30,  normalPrice: 'Rp25.000',  normalNum: 25000,  refPrice: 'Rp19.000',  refNum: 19000,  saveSub: 'Hemat Rp6rb',  normalSub: '30 Hari',  badge: '' },
    { id: '3m',  label: '3 Bulan',  days: 90,  normalPrice: 'Rp65.000',  normalNum: 65000,  refPrice: 'Rp49.000',  refNum: 49000,  saveSub: 'Hemat Rp16rb', normalSub: '90 Hari',  badge: 'Favorit' },
    { id: '6m',  label: '6 Bulan',  days: 180, normalPrice: 'Rp119.000', normalNum: 119000, refPrice: 'Rp89.000',  refNum: 89000,  saveSub: 'Hemat Rp30rb', normalSub: '180 Hari', badge: '' },
    { id: '12m', label: '12 Bulan', days: 365, normalPrice: 'Rp199.000', normalNum: 199000, refPrice: 'Rp149.000', refNum: 149000, saveSub: 'Hemat Rp50rb', normalSub: '365 Hari', badge: 'Terhemat' }
  ];

  let selectedPlanId = '1m';

  function getSelectedPlan() {
    return PLANS.find(p => p.id === selectedPlanId) || PLANS[0];
  }

  function getDeviceId() {
    let id = localStorage.getItem(DEV_KEY);
    if (!id) {
      const stableId = (window.NativeBridge && typeof window.NativeBridge.deriveStableDeviceId === 'function')
        ? window.NativeBridge.deriveStableDeviceId('BI6', ALPHABET)
        : null;
      if (stableId) {
        id = stableId;
      } else {
        const randChunk = (len) => {
          let out = '';
          for (let i = 0; i < len; i++) {
            out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
          }
          return out;
        };
        id = `BI6-${randChunk(4)}-${randChunk(4)}`;
      }
      localStorage.setItem(DEV_KEY, id);
    }
    return id;
  }

  function cleanCode(str) {
    return String(str || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  function getLockedRef() {
    return cleanCode(localStorage.getItem(REF_KEY) || '');
  }

  function setLockedRef(code) {
    const c = cleanCode(code);
    if (c && !getLockedRef()) {
      localStorage.setItem(REF_KEY, c);
    }
  }

  function getActiveRefCode() {
    const locked = getLockedRef();
    if (locked) return locked;
    const inp = document.getElementById('licRefInput');
    const typed = cleanCode(inp ? inp.value : '');
    return typed.length >= 3 ? typed : '';
  }

  function isDemoUsed() {
    return localStorage.getItem(DEMO_KEY) === '1';
  }

  function syncRefFromFirebase(deviceId) {
    if (!navigator.onLine) return;
    fetch(`${FB_URL}/devices/${encodeURIComponent(deviceId)}.json`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data && data.demoUsed && !isDemoUsed()) {
          localStorage.setItem(DEMO_KEY, '1');
          renderLicenseUI();
        }
        if (data && data.referrer) {
          localStorage.setItem(REF_KEY, cleanCode(data.referrer));
          updateRefInputUI();
          renderPlanGrid();
          return;
        }
        if (!getLockedRef()) {
          fetch('https://api.ipify.org?format=json')
            .then(r => r.ok ? r.json() : null)
            .then(d => {
              if (!d || !d.ip) return;
              const ipKey = d.ip.replace(/[^a-zA-Z0-9]/g, '_');
              fetch(`${FB_URL}/pending_refs/${ipKey}.json`)
                .then(r => r.ok ? r.json() : null)
                .then(p => {
                  if (p && p.ref && p.ts && (Date.now() - p.ts) < 7200000) {
                    const code = cleanCode(p.ref);
                    if (code.length >= 3) {
                      setLockedRef(code);
                      updateRefInputUI();
                      renderPlanGrid();
                      fetch(`${FB_URL}/devices/${encodeURIComponent(deviceId)}.json`, {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ deviceId, appCode: 'BI6', referrer: code, updatedAt: Date.now() })
                      }).catch(() => {});
                    }
                  }
                }).catch(() => {});
            }).catch(() => {});
        }
      })
      .catch(() => {});
  }

  function savePendingDeviceToFirebase(deviceId, refCode, plan) {
    if (!navigator.onLine) return;
    const payload = {
      deviceId,
      appCode: 'BI6',
      lastPlan: plan.label,
      lastPrice: refCode ? plan.refNum : plan.normalNum,
      updatedAt: Date.now()
    };
    if (refCode) payload.referrer = refCode;
    fetch(`${FB_URL}/devices/${encodeURIComponent(deviceId)}.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).catch(() => {});
  }

  function computeSignature(deviceId, yymmdd) {
    const input = `${deviceId.trim().toUpperCase()}|${yymmdd}|${SECRET}`;
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < input.length; i++) {
      const c = input.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 ^= (c + i * 17);
      h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
      h2 = ((h2 << 13) | (h2 >>> 19)) >>> 0;
    }
    let s1 = '', s2 = '';
    let v1 = h1, v2 = h2;
    for (let i = 0; i < 4; i++) {
      s1 += ALPHABET[v1 % ALPHABET.length];
      v1 = Math.floor(v1 / ALPHABET.length) + (i * 7 + 3);
      s2 += ALPHABET[v2 % ALPHABET.length];
      v2 = Math.floor(v2 / ALPHABET.length) + (i * 11 + 5);
    }
    return `${s1}-${s2}`;
  }

  function parseYYMMDD(str) {
    if (!/^\d{6}$/.test(str)) return null;
    const yy = 2000 + parseInt(str.slice(0, 2), 10);
    const mm = parseInt(str.slice(2, 4), 10) - 1;
    const dd = parseInt(str.slice(4, 6), 10);
    const d = new Date(yy, mm, dd, 23, 59, 59, 999);
    if (d.getFullYear() !== yy || d.getMonth() !== mm || d.getDate() !== dd) return null;
    return d;
  }

  function formatDateID(ts) {
    return new Date(ts).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function checkClockTamper() {
    const now = Date.now();
    const lastSeen = parseInt(localStorage.getItem(SEEN_KEY) || '0', 10);
    if (lastSeen && now < lastSeen - (24 * 60 * 60 * 1000)) return true;
    if (now > lastSeen) localStorage.setItem(SEEN_KEY, String(now));
    return false;
  }

  function getLicenseStatus() {
    const deviceId = getDeviceId();
    if (checkClockTamper()) {
      return { valid: false, clockTamper: true, reason: 'Tanggal/jam perangkat tidak sesuai. Mohon sesuaikan jam HP Anda.', deviceId };
    }
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(LIC_KEY) || 'null'); } catch {}
    if (!saved || !saved.key) {
      const demoDone = isDemoUsed();
      return {
        valid: false,
        freshInstall: true,
        demoUsed: demoDone,
        reason: demoDone
          ? 'Sesi Coba Gratis 10 Soal sudah selesai digunakan. Aktifkan lisensi untuk membuka seluruh bacaan, soal & fitur penuh!'
          : 'Pilih paket langganan untuk membuka akses penuh tanpa batas.',
        deviceId
      };
    }
    const res = verifyKey(saved.key, deviceId);
    if (!res.valid) {
      return { valid: false, expired: true, reason: res.reason, deviceId };
    }
    return { valid: true, expTs: res.expTs, expStr: formatDateID(res.expTs), deviceId };
  }

  function canUseDemo() {
    const st = getLicenseStatus();
    return !st.valid && !!st.freshInstall && !st.clockTamper && !isDemoUsed();
  }

  function verifyKey(rawKey, deviceId) {
    const clean = String(rawKey || '').trim().toUpperCase().replace(/\s+/g, '');
    const parts = clean.split('-');
    if (parts.length !== 3) {
      return { valid: false, reason: 'Format Aktivasi ID salah. Contoh: 270112-ABCD-EFGH' };
    }
    const [yymmdd, sig1, sig2] = parts;
    const expDate = parseYYMMDD(yymmdd);
    if (!expDate) {
      return { valid: false, reason: 'Tanggal masa aktif pada kode tidak valid.' };
    }
    const expected = computeSignature(deviceId, yymmdd);
    if (`${sig1}-${sig2}` !== expected) {
      return { valid: false, reason: 'Aktivasi ID tidak cocok dengan ID Perangkat ini.' };
    }
    if (Date.now() > expDate.getTime()) {
      return { valid: false, reason: `Masa aktif lisensi sudah berakhir pada ${formatDateID(expDate.getTime())}. Silakan perpanjang via WhatsApp.` };
    }
    return { valid: true, expTs: expDate.getTime(), cleanKey: clean };
  }

  function updateRefInputUI() {
    const refInput = document.getElementById('licRefInput');
    const refHint = document.getElementById('licRefLockedHint');
    if (!refInput) return;
    const locked = getLockedRef();
    if (locked) {
      refInput.value = locked;
      refInput.readOnly = true;
      refInput.style.background = '#f1f5f9';
      if (refHint) {
        refHint.textContent = `🔒 Terikat permanen ke Afiliator: ${locked}`;
        refHint.style.display = 'block';
      }
    }
  }

  function openWhatsApp(deviceId) {
    const plan = getSelectedPlan();
    const refInput = document.getElementById('licRefInput');
    const refCode = getLockedRef() || cleanCode(refInput ? refInput.value : '');
    if (refCode) setLockedRef(refCode);
    savePendingDeviceToFirebase(deviceId, refCode, plan);

    const waNumber = WA_PARTS.join('');
    const activePrice = refCode ? plan.refPrice : plan.normalPrice;
    let msg = `Halo Admin, saya ingin aktivasi aplikasi BahasaMaster 6 SD.\n\nPaket Dipilih: ${plan.label} (${plan.days} Hari)\nHarga: ${activePrice}${refCode ? ' (Promo Referral)' : ''}\nID Perangkat: ${deviceId}`;
    if (refCode) msg += `\nKode Referral: ${refCode}`;
    msg += `\n\nMohon info nomor rekening / QRIS untuk transfer aktivasi. Terima kasih.`;

    window.open(`https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`, '_blank');
  }

  function renderPlanGrid() {
    const grid = document.getElementById('licPlanGrid');
    const waBtnLabel = document.getElementById('btnWaActivateLabel');
    if (!grid) return;

    const hasRef = !!getActiveRefCode();
    grid.innerHTML = '';
    PLANS.forEach(p => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lic-plan-card' + (p.id === selectedPlanId ? ' active' : '');
      const showPrice = hasRef ? p.refPrice : p.normalPrice;
      const showSub = hasRef
        ? `<span class="lic-plan-strike">${p.normalPrice}</span> ${p.saveSub}`
        : p.normalSub;
      btn.innerHTML = `
        ${p.badge ? `<span class="lic-plan-badge">${p.badge}</span>` : ''}
        <div class="lic-plan-name">${p.label}</div>
        <div class="lic-plan-price">${showPrice}</div>
        <div class="lic-plan-sub">${showSub}</div>
      `;
      btn.onclick = () => {
        selectedPlanId = p.id;
        renderPlanGrid();
      };
      grid.appendChild(btn);
    });

    const cur = getSelectedPlan();
    if (waBtnLabel) {
      const curPrice = hasRef ? cur.refPrice : cur.normalPrice;
      waBtnLabel.textContent = `Aktivasi ${cur.label} (${curPrice}) via WhatsApp`;
    }
  }

  function emitLicenseEvent(status) {
    try {
      window.dispatchEvent(new CustomEvent('licenseStateChanged', {
        detail: {
          active: !!status.valid,
          canDemo: canUseDemo(),
          demoUsed: isDemoUsed()
        }
      }));
    } catch {}
  }

  function openModal(customReason) {
    const status = getLicenseStatus();
    const modal = document.getElementById('licenseModal');
    const devEl = document.getElementById('licDeviceId');
    const msgEl = document.getElementById('licStatusMsg');
    const closeBtn = document.getElementById('btnCloseLicDemo');

    if (devEl) devEl.textContent = status.deviceId;
    renderPlanGrid();
    updateRefInputUI();

    const demoAvail = canUseDemo();
    if (closeBtn) {
      closeBtn.style.display = demoAvail ? 'inline-flex' : 'none';
    }
    if (msgEl) {
      const txt = customReason || status.reason;
      msgEl.textContent = txt;
      msgEl.style.display = txt ? 'block' : 'none';
    }
    if (modal) modal.classList.add('open');
    if (window.NativeBridge) window.NativeBridge.setSecureScreen(false);
    try { window.dispatchEvent(new CustomEvent('modalStateChanged')); } catch {}
  }

  function renderLicenseUI(options = {}) {
    const status = getLicenseStatus();
    const modal = document.getElementById('licenseModal');
    const devEl = document.getElementById('licDeviceId');
    const msgEl = document.getElementById('licStatusMsg');
    const badgeEl = document.getElementById('headerLicenseBadge');
    const closeBtn = document.getElementById('btnCloseLicDemo');

    if (devEl) devEl.textContent = status.deviceId;
    renderPlanGrid();
    updateRefInputUI();

    if (status.valid) {
      document.body.classList.remove('demo-locked');
      if (modal) modal.classList.remove('open');
      if (closeBtn) closeBtn.style.display = 'none';
      if (badgeEl) {
        badgeEl.textContent = `Aktif s/d ${status.expStr}`;
        badgeEl.style.background = 'rgba(22, 163, 74, 0.35)';
        badgeEl.style.cursor = 'default';
        badgeEl.onclick = null;
      }
    } else {
      document.body.classList.add('demo-locked');
      const demoAvail = canUseDemo();
      if (closeBtn) closeBtn.style.display = demoAvail ? 'inline-flex' : 'none';

      if (demoAvail) {
        if (modal && !options.forceOpenModal) modal.classList.remove('open');
        if (badgeEl) {
          badgeEl.textContent = '🎁 Mode Demo';
          badgeEl.style.background = 'rgba(245, 158, 11, 0.85)';
          badgeEl.style.cursor = 'pointer';
          badgeEl.onclick = () => openModal('Sedang dalam Mode Coba Gratis (10 Soal). Aktifkan lisensi untuk membuka seluruh fitur!');
        }
      } else {
        if (modal && !options.skipModal) modal.classList.add('open');
        if (msgEl) {
          msgEl.textContent = status.reason;
          msgEl.style.display = status.reason ? 'block' : 'none';
        }
        if (badgeEl) {
          badgeEl.textContent = '🔒 Aktivasi';
          badgeEl.style.background = 'rgba(220, 38, 38, 0.55)';
          badgeEl.style.cursor = 'pointer';
          badgeEl.onclick = () => openModal();
        }
      }
    }
    emitLicenseEvent(status);
  }

  function initAffiliateModal() {
    const openBtn = document.getElementById('btnOpenAffiliate');
    const modal = document.getElementById('affiliateModal');
    const closeBtn = document.getElementById('btnCloseAffiliate');
    const submitBtn = document.getElementById('btnSubmitAffiliate');
    const statusBox = document.getElementById('affFormStatus');

    if (openBtn && modal) {
      openBtn.onclick = () => {
        if (statusBox) statusBox.style.display = 'none';
        modal.classList.add('open');
      };
    }
    if (closeBtn && modal) {
      closeBtn.onclick = () => modal.classList.remove('open');
    }
    if (modal) {
      modal.onclick = (e) => { if (e.target === modal) modal.classList.remove('open'); };
    }

    const bankSel = document.getElementById('affBankName');
    const bankOth = document.getElementById('affBankOther');
    if (bankSel && bankOth) {
      bankSel.onchange = () => {
        bankOth.style.display = bankSel.value === 'LAINNYA' ? 'block' : 'none';
        if (bankSel.value !== 'LAINNYA') bankOth.value = '';
      };
    }

    if (submitBtn) {
      submitBtn.onclick = async () => {
        const name = (document.getElementById('affName')?.value || '').trim();
        const wa = (document.getElementById('affWa')?.value || '').trim();
        const rawBankSel = bankSel ? bankSel.value : '';
        const bankName = rawBankSel === 'LAINNYA' ? (bankOth?.value || '').trim() : rawBankSel;
        const bank = (document.getElementById('affBank')?.value || '').trim();
        const code = cleanCode(document.getElementById('affCode')?.value || '');

        const showStatus = (msg, ok) => {
          if (!statusBox) return;
          statusBox.textContent = msg;
          statusBox.style.display = 'block';
          statusBox.style.background = ok ? '#dcfce7' : '#fee2e2';
          statusBox.style.color = ok ? '#15803d' : '#dc2626';
        };

        if (!name || !wa || !bankName || !bank || code.length < 3) {
          showStatus('Mohon lengkapi Nama, No. WA, Rekening/E-Wallet, dan Kode Unik (min. 3 huruf/angka).', false);
          return;
        }
        if (!navigator.onLine) {
          showStatus('Pendaftaran afiliator membutuhkan koneksi internet. Mohon aktifkan internet sebentar.', false);
          return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = 'Mengirim ke Server...';
        try {
          const checkRes = await fetch(`${FB_URL}/affiliates/${encodeURIComponent(code)}.json`);
          const existing = await checkRes.json();
          if (existing) {
            showStatus(`Kode "${code}" sudah dipakai orang lain. Silakan pilih kode lain.`, false);
            submitBtn.disabled = false;
            submitBtn.textContent = 'Daftar Jadi Afiliator 🚀';
            return;
          }

          const payload = {
            code,
            name,
            wa,
            bankName,
            bank,
            status: 'pending',
            createdAt: Date.now()
          };
          const saveRes = await fetch(`${FB_URL}/affiliates/${encodeURIComponent(code)}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (!saveRes.ok) throw new Error('Gagal menyimpan');

          showStatus(`✓ Pendaftaran berhasil! Kode "${code}" menunggu persetujuan Admin. Anda akan diarahkan ke WhatsApp Admin.`, true);
          const waNumber = WA_PARTS.join('');
          const refLink = BASE_REF_URL + encodeURIComponent(code);
          const msg = `Halo Admin, saya baru saja mendaftar Program Afiliator BahasaMaster 6 SD.\n\nNama: ${name}\nKode Pilihan: ${code}\nLink Referral: ${refLink}\nNo. WA: ${wa}\nBank/E-Wallet: ${bankName} - ${bank}\n\nMohon bantuannya untuk menyetujui kode saya. Terima kasih.`;
          setTimeout(() => {
            window.open(`https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`, '_blank');
          }, 900);
        } catch (err) {
          showStatus('Gagal terhubung ke server. Coba lagi beberapa saat.', false);
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Daftar Jadi Afiliator 🚀';
        }
      };
    }
  }

  function initLicenseGate() {
    const devId = getDeviceId();
    syncRefFromFirebase(devId);
    renderLicenseUI();
    initAffiliateModal();

    const btnCopy = document.getElementById('btnCopyDeviceId');
    const btnWa = document.getElementById('btnWaActivate');
    const btnActivate = document.getElementById('btnSubmitLicense');
    const btnCloseDemo = document.getElementById('btnCloseLicDemo');
    const inputKey = document.getElementById('licKeyInput');
    const errEl = document.getElementById('licErrorMsg');

    if (btnCloseDemo) {
      btnCloseDemo.onclick = () => {
        if (canUseDemo()) {
          const modal = document.getElementById('licenseModal');
          if (modal) modal.classList.remove('open');
          try { window.dispatchEvent(new CustomEvent('modalStateChanged')); } catch {}
        }
      };
    }

    if (btnCopy) {
      btnCopy.onclick = () => {
        const id = getDeviceId();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(id).then(() => {
            btnCopy.textContent = 'Tersalin ✓';
            setTimeout(() => { btnCopy.textContent = 'Salin ID'; }, 1600);
          }).catch(() => { prompt('Salin ID Perangkat:', id); });
        } else {
          prompt('Salin ID Perangkat:', id);
        }
      };
    }

    const refInp = document.getElementById('licRefInput');
    if (refInp) {
      refInp.addEventListener('input', () => renderPlanGrid());
    }

    if (btnWa) {
      btnWa.onclick = () => openWhatsApp(getDeviceId());
    }

    if (btnActivate) {
      btnActivate.onclick = () => {
        const val = inputKey ? inputKey.value : '';
        const res = verifyKey(val, getDeviceId());
        if (!res.valid) {
          if (window.NativeBridge) window.NativeBridge.hapticWarning();
          if (errEl) { errEl.textContent = '✗ ' + res.reason; errEl.style.display = 'block'; }
          return;
        }
        const refInput = document.getElementById('licRefInput');
        const refCode = getLockedRef() || cleanCode(refInput ? refInput.value : '');
        if (refCode) setLockedRef(refCode);

        localStorage.setItem(LIC_KEY, JSON.stringify({ key: res.cleanKey, activatedAt: Date.now() }));
        if (errEl) errEl.style.display = 'none';
        if (inputKey) inputKey.value = '';
        renderLicenseUI();
        if (window.NativeBridge) window.NativeBridge.hapticSuccess();
        try { window.dispatchEvent(new CustomEvent('modalStateChanged')); } catch {}
        alert(`Aktivasi berhasil! Lisensi BahasaMaster 6 SD aktif sampai ${formatDateID(res.expTs)}.`);
      };
    }
  }

  window.LicenseManager = {
    init: initLicenseGate,
    isActive: () => getLicenseStatus().valid,
    canUseDemo,
    isDemoUsed,
    markDemoUsed: (skipModal = false) => {
      localStorage.setItem(DEMO_KEY, '1');
      if (navigator.onLine) {
        const devId = getDeviceId();
        fetch(`${FB_URL}/devices/${encodeURIComponent(devId)}.json`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId: devId, appCode: 'BI6', demoUsed: true, updatedAt: Date.now() })
        }).catch(() => {});
      }
      renderLicenseUI({ skipModal });
    },
    openModal,
    check: (customMsg) => {
      const st = getLicenseStatus();
      if (!st.valid) openModal(customMsg);
      return st.valid;
    }
  };

  document.addEventListener('DOMContentLoaded', initLicenseGate);
})();
