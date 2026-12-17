(function() {
  const REM_KEY = 'bahasamaster6_reminder_v1';
  const REM_ID = 'bi6-daily-study';
  const HAPTIC_KEY = 'bahasamaster6_haptics_v1';

  let secureActive = false;

  function hasWebToApk() {
    return typeof window.WebToApk !== 'undefined' && window.WebToApk !== null;
  }

  function hasAppMint() {
    return typeof window.AppMint !== 'undefined' && window.AppMint !== null;
  }

  function isNative() {
    return hasWebToApk() || hasAppMint();
  }

  // ------------------------------------------------------------------
  // 1. ID INSTALASI STABIL (WebToApk.getInstallId)
  // ------------------------------------------------------------------
  function getRawInstallId() {
    try {
      if (hasWebToApk() && typeof window.WebToApk.getInstallId === 'function') {
        const raw = String(window.WebToApk.getInstallId() || '').trim();
        if (raw.length >= 6) return raw;
      }
    } catch {}
    return '';
  }

  function deriveStableDeviceId(prefix, alphabet) {
    const raw = getRawInstallId();
    if (!raw) return null;
    const alpha = alphabet || 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const input = `${prefix}|${raw}|APPWRIGHT_INSTALL_V1`;
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < input.length; i++) {
      const c = input.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 ^= (c + i * 31);
      h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
      h2 = ((h2 << 13) | (h2 >>> 19)) >>> 0;
    }
    let c1 = '', c2 = '';
    let v1 = h1, v2 = h2;
    for (let i = 0; i < 4; i++) {
      c1 += alpha[v1 % alpha.length];
      v1 = (Math.floor(v1 / alpha.length) ^ (i * 17 + 11)) >>> 0;
      c2 += alpha[v2 % alpha.length];
      v2 = (Math.floor(v2 / alpha.length) ^ (i * 23 + 7)) >>> 0;
    }
    return `${prefix}-${c1}-${c2}`;
  }

  // ------------------------------------------------------------------
  // 2. KENDALI TOMBOL BACK ANDROID (appmint:back + AppMint.setBackHandler)
  // ------------------------------------------------------------------
  let backListenerInstalled = false;
  let activeBackHandler = null;
  let lastBackHandledAt = 0;

  function runBackHandlerOnce() {
    if (typeof activeBackHandler !== 'function') return false;
    const now = Date.now();
    if (now - lastBackHandledAt < 140) return true;
    lastBackHandledAt = now;
    try {
      return !!activeBackHandler();
    } catch {
      return false;
    }
  }

  function bindShellBackHandler() {
    if (hasAppMint() && typeof window.AppMint.setBackHandler === 'function') {
      try {
        window.AppMint.setBackHandler(runBackHandlerOnce);
        return true;
      } catch {}
    }
    return false;
  }

  function initBackHandler(handlerFn) {
    if (typeof handlerFn !== 'function') return;
    activeBackHandler = handlerFn;

    if (!backListenerInstalled) {
      backListenerInstalled = true;
      window.addEventListener('appmint:back', (e) => {
        if (runBackHandlerOnce()) {
          e.preventDefault();
        }
      });
    }

    if (!bindShellBackHandler()) {
      // Retry in case AppMint bridge is injected after DOMContentLoaded on older WebViews
      window.addEventListener('load', bindShellBackHandler, { once: true });
      setTimeout(bindShellBackHandler, 300);
    }
  }

  // ------------------------------------------------------------------
  // 3. BLOKIR SCREENSHOT PER HALAMAN (WebToApk.setSecureScreen)
  // ------------------------------------------------------------------
  function setSecureScreen(enabled) {
    const next = !!enabled;
    secureActive = next;
    try {
      if (hasWebToApk() && typeof window.WebToApk.setSecureScreen === 'function') {
        window.WebToApk.setSecureScreen(next);
      }
    } catch {}
  }

  function isSecureScreenActive() {
    try {
      if (hasWebToApk() && typeof window.WebToApk.isSecureScreen === 'function') {
        return !!window.WebToApk.isSecureScreen();
      }
    } catch {}
    return secureActive;
  }

  // ------------------------------------------------------------------
  // 4. EFEK SENTUHAN NATIVE & STATUS BAR (playClick / vibrate / statusBar)
  // ------------------------------------------------------------------
  function isHapticEnabled() {
    return localStorage.getItem(HAPTIC_KEY) !== '0';
  }

  function setHapticEnabled(on) {
    localStorage.setItem(HAPTIC_KEY, on ? '1' : '0');
  }

  function tap(ms) {
    if (!isHapticEnabled()) return;
    try {
      if (hasWebToApk() && typeof window.WebToApk.playClick === 'function') {
        window.WebToApk.playClick();
      }
    } catch {}
    try {
      if ('vibrate' in navigator && typeof navigator.vibrate === 'function') {
        navigator.vibrate(typeof ms === 'number' ? ms : 10);
      }
    } catch {}
  }

  function hapticSuccess() {
    if (!isHapticEnabled()) return;
    try {
      if ('vibrate' in navigator && typeof navigator.vibrate === 'function') {
        navigator.vibrate([18, 45, 35]);
      }
    } catch {}
  }

  function hapticWarning() {
    if (!isHapticEnabled()) return;
    try {
      if ('vibrate' in navigator && typeof navigator.vibrate === 'function') {
        navigator.vibrate([40, 35, 40]);
      }
    } catch {}
  }

  function setStatusBar(hexColor, darkIcons) {
    try {
      if (hasWebToApk() && typeof window.WebToApk.setStatusBarColor === 'function') {
        window.WebToApk.setStatusBarColor(hexColor, !!darkIcons);
      }
    } catch {}
  }

  function exitApp() {
    try {
      if (hasWebToApk() && typeof window.WebToApk.closeWindow === 'function') {
        window.WebToApk.closeWindow();
        return true;
      }
    } catch {}
    try {
      if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App && typeof window.Capacitor.Plugins.App.exitApp === 'function') {
        window.Capacitor.Plugins.App.exitApp();
        return true;
      }
    } catch {}
    try {
      window.close();
      return true;
    } catch {}
    return false;
  }

  function initGlobalTapFeedback() {
    document.addEventListener('click', (e) => {
      const target = e.target && e.target.closest
        ? e.target.closest('button, .topic-item, .chip, .option-btn, .cat-btn, .num-cell, .nav-btn, .seg-btn, .lic-plan-card')
        : null;
      if (!target || target.disabled) return;
      tap(10);
    }, { passive: true });
  }

  // ------------------------------------------------------------------
  // 5. PENGINGAT BELAJAR HARIAN 100% OFFLINE (Local Notifications)
  // ------------------------------------------------------------------
  function getReminderConfig() {
    const def = {
      enabled: false,
      time: '19:00',
      message: 'Yuk latihan 10 soal TKA Bahasa Indonesia hari ini agar makin mahir membaca & siap ujian!'
    };
    try {
      const saved = JSON.parse(localStorage.getItem(REM_KEY) || 'null');
      return saved ? { ...def, ...saved } : def;
    } catch { return def; }
  }

  function saveReminderConfig(cfg) {
    localStorage.setItem(REM_KEY, JSON.stringify(cfg));
  }

  function computeNextTrigger(hhmm) {
    const parts = String(hhmm || '19:00').split(':');
    const hh = Math.max(0, Math.min(23, parseInt(parts[0], 10) || 19));
    const mm = Math.max(0, Math.min(59, parseInt(parts[1], 10) || 0));
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0, 0);
    if (target.getTime() <= now.getTime() + 30000) {
      target.setDate(target.getDate() + 1);
    }
    return target.getTime();
  }

  async function getNotificationState() {
    try {
      if (hasAppMint() && typeof window.AppMint.getNotificationState === 'function') {
        return await window.AppMint.getNotificationState();
      }
      if (hasWebToApk() && typeof window.WebToApk.getNotificationState === 'function') {
        return String(window.WebToApk.getNotificationState() || 'unavailable');
      }
      if (typeof Notification !== 'undefined') {
        if (Notification.permission === 'granted') return 'granted';
        if (Notification.permission === 'denied') return 'blocked';
        return 'prompt';
      }
    } catch {}
    return 'unavailable';
  }

  async function ensureNotificationPermission() {
    try {
      if (hasAppMint() && typeof window.AppMint.enableNotifications === 'function') {
        const res = await window.AppMint.enableNotifications();
        return res && res.state ? res.state : await getNotificationState();
      }
      if (hasWebToApk() && typeof window.WebToApk.requestNotificationPermission === 'function') {
        window.WebToApk.requestNotificationPermission();
        return 'prompt';
      }
      if (typeof Notification !== 'undefined' && typeof Notification.requestPermission === 'function') {
        const p = await Notification.requestPermission();
        return p === 'granted' ? 'granted' : (p === 'denied' ? 'blocked' : 'prompt');
      }
    } catch {}
    return 'unavailable';
  }

  function getAlarmPrecision() {
    try {
      if (hasWebToApk() && typeof window.WebToApk.getAlarmPrecision === 'function') {
        return String(window.WebToApk.getAlarmPrecision() || 'unavailable');
      }
    } catch {}
    return 'unavailable';
  }

  function requestExactAlarms() {
    try {
      if (hasWebToApk() && typeof window.WebToApk.requestExactAlarms === 'function') {
        window.WebToApk.requestExactAlarms();
        return true;
      }
    } catch {}
    return false;
  }

  async function applyDailyReminder(cfg) {
    saveReminderConfig(cfg);
    const b = hasWebToApk() ? window.WebToApk : null;

    if (!cfg.enabled) {
      try {
        if (b && typeof b.cancelNotification === 'function') {
          b.cancelNotification(REM_ID);
        }
      } catch {}
      return { ok: true, enabled: false, native: !!b };
    }

    const perm = await ensureNotificationPermission();
    const triggerAt = computeNextTrigger(cfg.time);
    const title = '⏰ Waktunya Latihan BahasaMaster 6 SD!';
    const body = (cfg.message || '').trim() || 'Yuk latihan 10 soal TKA Bahasa Indonesia hari ini agar makin mahir membaca & siap ujian!';

    if (b && typeof b.scheduleNotificationEx === 'function') {
      try {
        b.scheduleNotificationEx(REM_ID, JSON.stringify({
          at: triggerAt,
          repeat: 'daily',
          title,
          body,
          channel: 'default',
          actions: [{ id: 'start_latihan', label: 'Mulai Latihan' }]
        }));
        return { ok: true, enabled: true, native: true, perm, triggerAt };
      } catch {}
    }

    if (b && typeof b.scheduleNotification === 'function') {
      try {
        b.scheduleNotification(REM_ID, title, body, String(triggerAt), 'daily');
        return { ok: true, enabled: true, native: true, perm, triggerAt };
      } catch {}
    }

    return { ok: true, enabled: true, native: false, perm, triggerAt };
  }

  async function sendTestNotification(customBody) {
    const perm = await ensureNotificationPermission();
    const title = '🔔 Tes Pengingat BahasaMaster 6 SD';
    const body = (customBody || '').trim() || 'Pengingat belajar harian berhasil aktif dan siap berbunyi 100% offline!';
    const b = hasWebToApk() ? window.WebToApk : null;

    if (b && typeof b.notify === 'function') {
      try {
        b.notify(JSON.stringify({
          title,
          body,
          channel: 'urgent',
          tag: 'bi6-test-reminder'
        }));
        return { ok: true, native: true, perm };
      } catch {}
    }
    if (b && typeof b.showNotification === 'function') {
      try {
        b.showNotification(title, body, '', 'bi6-test-reminder');
        return { ok: true, native: true, perm };
      } catch {}
    }
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(title, { body, tag: 'bi6-test-reminder' });
        return { ok: true, native: false, perm: 'granted' };
      } catch {}
    }
    return { ok: false, native: !!b, perm };
  }

  // ------------------------------------------------------------------
  // 6. SIMPAN & BAGIKAN FILE DENGAN NAMA RAPI (downloadFile / saveBlob / shareFiles)
  // ------------------------------------------------------------------
  function saveBlob(blob, fileName) {
    try {
      if (hasAppMint() && typeof window.AppMint.saveBlob === 'function') {
        window.AppMint.saveBlob(blob, fileName);
        return true;
      }
      if (hasAppMint() && typeof window.AppMint.downloadFile === 'function') {
        window.AppMint.downloadFile(blob, fileName);
        return true;
      }
    } catch {}
    // Standard browser fallback
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 1500);
      return true;
    } catch { return false; }
  }

  function saveDataUrl(dataUrl, fileName) {
    try {
      if (hasAppMint() && typeof window.AppMint.downloadFile === 'function') {
        return !!window.AppMint.downloadFile(dataUrl, fileName);
      }
    } catch {}
    try {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => document.body.removeChild(a), 1000);
      return true;
    } catch { return false; }
  }

  function saveTextFile(text, fileName, mimeType) {
    const mime = mimeType || 'text/plain;charset=utf-8';
    try {
      if (hasAppMint() && typeof window.AppMint.downloadFile === 'function') {
        const b64 = btoa(unescape(encodeURIComponent(text)));
        return !!window.AppMint.downloadFile(b64, fileName, mime.split(';')[0]);
      }
    } catch {}
    const blob = new Blob([text], { type: mime });
    return saveBlob(blob, fileName);
  }

  async function sharePngCanvas(canvas, fileName, title, text) {
    const dataUrl = canvas.toDataURL('image/png');
    const base64 = dataUrl.split(',')[1] || '';

    // 1. Direct Appwright native FileProvider share (most reliable on Android WebView)
    if (hasWebToApk() && typeof window.WebToApk.shareFiles === 'function') {
      try {
        const filesJson = JSON.stringify([{
          name: fileName,
          mimeType: 'image/png',
          base64
        }]);
        const opened = window.WebToApk.shareFiles(filesJson, title || 'Rapor BahasaMaster 6 SD', text || '');
        if (opened) return { ok: true, method: 'shareFiles' };
      } catch {}
    }

    // 2. Standard Web Share API with File (polyfilled in Appwright & supported on mobile Chrome)
    try {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (blob && typeof File !== 'undefined' && navigator.share) {
        const file = new File([blob], fileName, { type: 'image/png' });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: title || 'Rapor BahasaMaster 6 SD', text: text || '' });
          return { ok: true, method: 'webShareFiles' };
        }
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return { ok: true, method: 'cancelled' };
    }

    // 3. Fallback: Save PNG file + share summary text if possible
    saveDataUrl(dataUrl, fileName);
    try {
      if (hasWebToApk() && typeof window.WebToApk.shareNative === 'function') {
        window.WebToApk.shareNative(title || 'Rapor BahasaMaster 6 SD', text || '', '');
        return { ok: true, method: 'saveAndShareText' };
      }
    } catch {}
    return { ok: true, method: 'savedOnly' };
  }

  // Boot status bar & tap feedback once DOM is ready
  document.addEventListener('DOMContentLoaded', () => {
    setStatusBar('#0f766e', false);
    initGlobalTapFeedback();
  });

  window.NativeBridge = {
    isNative,
    getRawInstallId,
    deriveStableDeviceId,
    initBackHandler,
    setSecureScreen,
    isSecureScreenActive,
    tap,
    hapticSuccess,
    hapticWarning,
    isHapticEnabled,
    setHapticEnabled,
    setStatusBar,
    exitApp,
    reminder: {
      getConfig: getReminderConfig,
      saveConfig: saveReminderConfig,
      getNotificationState,
      ensureNotificationPermission,
      getAlarmPrecision,
      requestExactAlarms,
      apply: applyDailyReminder,
      test: sendTestNotification
    },
    files: {
      saveBlob,
      saveDataUrl,
      saveTextFile,
      sharePngCanvas
    }
  };
})();
