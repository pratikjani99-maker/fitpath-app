/* FitPath native bridge – loaded after the main app script.
   On a phone (Android / iOS app) it swaps the web fallbacks for native features:
   hardware step counter, Gujarati/English voice, reminders, keep-awake and the back button.
   In a browser it does nothing. */
(function(){
  const Cap = window.Capacitor;
  if (!Cap || !Cap.isNativePlatform || !Cap.isNativePlatform()) return;
  const P = Cap.Plugins || {};
  const platform = Cap.getPlatform(); // 'android' | 'ios'
  document.documentElement.classList.add('native', platform);
  // Keep content clear of the status bar / notch (the app draws edge to edge).
  const st = document.createElement('style');
  st.textContent = '.app{padding-top:env(safe-area-inset-top,0px)}.overlay .inner{padding-top:calc(16px + env(safe-area-inset-top,0px))}#pocket{padding-top:env(safe-area-inset-top,0px)}.trk{padding-top:calc(18px + env(safe-area-inset-top,0px))!important}';
  document.head.appendChild(st);

  /* ---------- status bar + splash ---------- */
  try { P.StatusBar && P.StatusBar.setBackgroundColor && P.StatusBar.setBackgroundColor({ color: '#F4F5EF' }); } catch (e) {}
  try { P.StatusBar && P.StatusBar.setStyle && P.StatusBar.setStyle({ style: 'LIGHT' }); } catch (e) {}
  try { P.SplashScreen && P.SplashScreen.hide(); } catch (e) {}

  /* ---------- voice coach: native text-to-speech (WebView has no speechSynthesis on Android) ---------- */
  if (P.TextToSpeech) {
    window.speak = function (t) {
      if (!S.voice) return;
      const text = (typeof trSpeech === 'function') ? trSpeech(t) : t;
      P.TextToSpeech.stop().catch(() => {}).finally(() =>
        P.TextToSpeech.speak({ text, lang: LANG === 'gu' ? 'gu-IN' : 'en-IN', rate: 1.0, pitch: 1.0, volume: 1.0, category: 'playback' }).catch(() => {}));
    };
  }

  /* ---------- keep the screen awake in Pocket mode ---------- */
  if (P.KeepAwake) {
    window.wakeOn = async function () { try { await P.KeepAwake.keepAwake(); } catch (e) {} };
    const _close = window.closePocket;
    window.closePocket = function () { try { if (!SC.users.size) P.KeepAwake.allowSleep(); } catch (e) {} _close(); };
  }

  /* ---------- hardware step counter ----------
     Android: our StepCounter plugin runs a foreground service on the phone's
              step-counter chip, so steps count with the screen off and the app closed.
     iOS:     Core Motion (CMPedometer) keeps the day's steps even when the app is closed. */
  const Steps = {
    ok: false, live: false, lastNative: null,
    async init() {
      try {
        if (platform === 'android' && P.StepCounter) {
          const perm = await P.StepCounter.requestPermissions();
          if (perm.activity === 'denied') return false;
          await P.StepCounter.start();
          P.StepCounter.addListener('steps', ev => this.apply(ev.today));
          this.ok = true;
        } else if (platform === 'ios' && P.CapacitorPedometer) {
          const av = await P.CapacitorPedometer.isAvailable();
          if (!av.stepCounting) return false;
          await P.CapacitorPedometer.requestPermissions().catch(() => {});
          await P.CapacitorPedometer.startMeasurementUpdates();
          P.CapacitorPedometer.addListener('measurement', () => this.refresh());
          this.ok = true;
        }
        if (this.ok) await this.refresh();
      } catch (e) { this.ok = false; }
      return this.ok;
    },
    async today() {
      if (platform === 'android') { const r = await P.StepCounter.getToday(); return r.steps || 0; }
      const start = new Date(); start.setHours(0, 0, 0, 0);
      const r = await P.CapacitorPedometer.getMeasurement({ start: start.getTime(), end: Date.now() });
      return r.numberOfSteps || 0;
    },
    async refresh() { if (!this.ok) return; try { this.apply(await this.today()); } catch (e) {} },
    apply(n) {
      const lg = L(); const prev = lg.native == null ? n : lg.native;
      if (n > prev) {
        const d = n - prev; addHour(lg, d); SC.lastMove = performance.now(); SC.times.push(Date.now());
        if (SC.times.length > 12) SC.times.shift();
        if (T.on && T.type !== 'cycle') T.steps += d;
        if (SC.users.has('day')) SC.session += d;
      }
      lg.native = n; if (++SC.saveCt % 10 === 0) save();
      const hc = document.getElementById('hourChart'); if (hc && SC.saveCt % 10 === 0) hc.innerHTML = hoursChart(lg);
      updLive();
    }
  };
  // Step counting is always on in the app: the Start/Stop buttons only show the live session.
  const webStart = window.scStart, webStop = window.scStop;
  window.scStart = async function (who) {
    if (!Steps.ok) await Steps.init();
    if (!Steps.ok) return webStart(who);            // no step chip: fall back to the motion sensor
    SC.users.add(who); if (who === 'day') SC.session = 0;
    if (SC.simOn || (who === 'track' && T.sim)) scSim(true);
    updLive();
  };
  window.scStop = function (who) {
    if (!Steps.ok) return webStop(who);
    SC.users.delete(who); if (!SC.users.size) scSim(false);
    try { if (!SC.users.size && P.KeepAwake) P.KeepAwake.allowSleep(); } catch (e) {}
    save(); updLive();
  };
  // Pocket-mode footer text is different in the app: the chip counts with the screen off.
  if (typeof GU_RAW !== 'undefined') {
    GU_RAW['Steps are counted by your phone\u2019s step chip, even with the screen off and the app closed.'] = 'પગલાં ફોનની સ્ટેપ ચિપ ગણે છે, સ્ક્રીન બંધ હોય અને ઍપ બંધ હોય ત્યારે પણ.';
    GU[GU_N('Steps are counted by your phone\u2019s step chip, even with the screen off and the app closed.')] = 'પગલાં ફોનની સ્ટેપ ચિપ ગણે છે, સ્ક્રીન બંધ હોય અને ઍપ બંધ હોય ત્યારે પણ.';
  }
  Steps.init().then(ok => { if (ok) { toast(LANG === 'gu' ? tr('Steps are counted by your phone\u2019s step chip, even with the screen off and the app closed.') : 'Steps are counted by your phone\u2019s step chip, even with the screen off and the app closed.'); render(); } });

  /* ---------- reminders: real scheduled notifications ---------- */
  async function scheduleReminders() {
    const LN = P.LocalNotifications; if (!LN) return false;
    const perm = await LN.requestPermissions(); if (perm.display !== 'granted') { toast(tr('Notifications were blocked')); return false; }
    const pending = await LN.getPending(); if (pending.notifications.length) await LN.cancel({ notifications: pending.notifications.map(n => ({ id: n.id })) });
    const gu = LANG === 'gu'; const list = [];
    [9, 11, 13, 15, 17, 19, 21].forEach((h, i) => list.push({ id: 100 + i, title: 'FitPath', body: gu ? 'પાણી પીવાનો સમય 💧' : 'Time for a glass of water 💧', schedule: { on: { hour: h, minute: 0 }, allowWhileIdle: true } }));
    list.push({ id: 200, title: 'FitPath', body: gu ? 'આજનું દૈનિક પૅક તૈયાર છે. 15 મિનિટ પણ ચાલે!' : 'Your daily pack is ready. Even 15 minutes counts!', schedule: { on: { hour: 7, minute: 0 }, allowWhileIdle: true } });
    list.push({ id: 201, title: 'FitPath', body: gu ? 'આજનાં પગલાં તપાસો અને લક્ષ્ય પૂરું કરો.' : 'Check your steps and finish today\u2019s goal.', schedule: { on: { hour: 18, minute: 30 }, allowWhileIdle: true } });
    await LN.schedule({ notifications: list });
    S.reminders = true; save();
    toast(gu ? 'રિમાઇન્ડર ચાલુ: પાણી દર 2 કલાકે, કસરત સવારે 7 વાગ્યે' : 'Reminders on: water every 2 hours, workout at 7 AM'); return true;
  }
  document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('#remind'); if (!b) return;
    ev.stopImmediatePropagation(); ev.preventDefault(); scheduleReminders();
  }, true);

  /* ---------- Android back button ---------- */
  if (P.App) {
    P.App.addListener('backButton', () => {
      const pk = document.getElementById('pocket'), pl = document.getElementById('player');
      if (pk && !pk.classList.contains('hide')) return; // pocket mode: exit only by press-and-hold
      if (pl && !pl.classList.contains('hide')) { closePlayer(); return; }
      if (tab !== 'today') { go('today'); return; }
      P.App.minimizeApp ? P.App.minimizeApp() : P.App.exitApp();
    });
    P.App.addListener('resume', () => { Steps.refresh(); if (tab === 'today') render(); });
  }

  /* ---------- AI report: the claude.ai AI connection is not available inside the app ---------- */
  // The report check falls back to the built-in text scan. To enable AI in the app, set
  // window.FITPATH_AI_ENDPOINT to your own server that calls the Claude API (never put an API key in the app).
})();
