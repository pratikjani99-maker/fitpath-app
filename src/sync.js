/* FitPath – optional family dashboard sync (Firebase)
 *
 * Nothing leaves the phone unless:
 *   1. firebase-config.js has a config, AND
 *   2. the user turns on "Share with family dashboard" in Profile.
 * Body stats and medical details each need their own extra switch.
 *
 * Firestore layout (one document per person, keyed by the anonymous sign-in uid):
 *   users/{uid}                    name, lastActive, today summary, streak, [body], [medical]
 *   users/{uid}/days/{YYYY-MM-DD}  daily summary
 *   users/{uid}/workouts/{date_id} one document per exercise completed
 */
(function () {
  const CFG = window.FITPATH_FIREBASE;
  const SK = 'fitpath_sync_v1';
  let SY = {};
  try { SY = JSON.parse(localStorage.getItem(SK) || '{}'); } catch (e) { SY = {}; }
  SY.hash = SY.hash || {}; SY.wk = SY.wk || {};
  const keep = () => { try { localStorage.setItem(SK, JSON.stringify(SY)); } catch (e) {} };
  const ready = () => !!(CFG && window.firebase && firebase.initializeApp);
  const st = { status: 'off', err: '', last: SY.last || 0 };

  let db = null, auth = null, uid = null, timer = null, busy = false, again = false;

  function init() {
    if (db || !ready()) return !!db;
    try {
      const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(CFG);
      auth = firebase.auth(app);
      db = firebase.firestore(app);
      try { db.settings({ experimentalAutoDetectLongPolling: true, merge: true }); } catch (e) {}
      try { db.enablePersistence({ synchronizeTabs: true }).catch(() => {}); } catch (e) {}
      return true;
    } catch (e) { st.status = 'error'; st.err = String(e.message || e); return false; }
  }

  async function signIn() {
    if (uid) return uid;
    if (!init()) throw new Error('Firebase not configured');
    if (auth.currentUser) { uid = auth.currentUser.uid; return uid; }
    const u = await new Promise(res => { const off = auth.onAuthStateChanged(x => { off(); res(x); }); });
    if (u) { uid = u.uid; return uid; }
    const cred = await auth.signInAnonymously();
    uid = cred.user.uid; return uid;
  }

  const condLabel = c => { const f = (typeof CONDS !== 'undefined') ? CONDS.find(x => x[0] === c) : null; return f ? f[1] : c; };
  const num = x => (typeof x === 'number' && isFinite(x)) ? Math.round(x * 10) / 10 : null;
  const h = o => JSON.stringify(o);

  function dayDoc(k) {
    const s = dayStats(k); const lg = S.logs[k] || {};
    return {
      date: k, steps: Math.round(s.steps || 0), activeMin: Math.round(s.activeMin || 0), kcal: Math.round(s.kcalMove || 0),
      done: s.doneCount || 0, total: s.total || 0, workoutDone: !!s.workoutDone, stepsOk: !!s.stepsOk, achieved: !!s.achieved,
      water: lg.water || 0, mode: lg.mode || 'full', plan: (s.plan && s.plan.title) || '',
      acts: (lg.acts || []).slice(0, 20).map(a => ({ type: a.type || 'walk', mins: Math.round((a.secs || 0) / 60), km: num(a.km), steps: a.steps || 0 }))
    };
  }

  function userDoc() {
    const p = S.profile || {}; const t = dayDoc(TODAY());
    const d = {
      name: String(p.name || 'No name').slice(0, 60), consent: true, lang: (typeof LANG !== 'undefined' ? LANG : 'en'),
      platform: (window.Capacitor && Capacitor.getPlatform) ? Capacitor.getPlatform() : 'web',
      lastActive: firebase.firestore.FieldValue.serverTimestamp(), lastActiveLocal: new Date().toISOString(),
      today: { date: t.date, steps: t.steps, activeMin: t.activeMin, kcal: t.kcal, done: t.done, total: t.total, achieved: t.achieved, workoutDone: t.workoutDone, plan: t.plan },
      streak: (typeof streak === 'function') ? streak() : 0, where: S.where || '',
      body: null, medical: null
    };
    if (SY.body && S.profile) {
      const m = (typeof M === 'function') ? M() : null;
      d.body = { age: p.age || null, sex: p.sex || null, heightCm: num(p.height), weightKg: num(p.weight), waistCm: num(p.waist), goalWeightKg: num(p.goalWeight), bmi: m ? num(m.bmi) : null,
        weights: (S.weights || []).slice(-30).map(w => ({ d: w.d, w: num(w.w) })) };
    }
    if (SY.medical) {
      const r = S.report;
      d.medical = { conditions: (S.conds || []).map(condLabel),
        report: r ? { date: r.date || '', type: r.reportType || '', summary: (r.summary || '').slice(0, 600), conditions: (r.conditions || []).map(condLabel), avoid: (r.avoid || []).map(id => { const e = exById(id); return e ? e.name : id; }), seeDoctorFirst: !!r.seeDoctorFirst } : null };
    }
    return d;
  }

  async function push() {
    if (!SY.on || !ready()) return;
    if (busy) { again = true; return; }
    busy = true; st.status = 'syncing'; paint();
    try {
      await signIn();
      const U = db.collection('users').doc(uid);
      const ud = userDoc();
      await U.set(ud, { merge: false });
      const keys = []; const d = new Date();
      for (let i = 0; i < 14; i++) { keys.push(dkey(d)); d.setDate(d.getDate() - 1); }
      const batch = db.batch(); let n = 0;
      for (const k of keys) {
        if (!S.logs[k]) continue;
        const dd = dayDoc(k); const hh = h(dd);
        if (SY.hash[k] !== hh) { batch.set(U.collection('days').doc(k), dd); SY.hash[k] = hh; n++; }
        const now = (S.logs[k].done || []).filter(x => x !== 'cardio');
        const prev = SY.wk[k] || [];
        for (const id of now) if (!prev.includes(id)) {
          const e = exById(id); if (!e) continue; const it = (typeof packItem === 'function') ? packItem(k, id) : null;
          batch.set(U.collection('workouts').doc(k + '_' + id), { date: k, exId: id, name: e.name, group: e.group || '', yoga: e.yoga || '', sets: it ? it.sets || 1 : 1, reps: it ? it.reps || null : null, secs: it ? it.secs || null : null, at: firebase.firestore.FieldValue.serverTimestamp() }); n++;
        }
        for (const id of prev) if (!now.includes(id)) { batch.delete(U.collection('workouts').doc(k + '_' + id)); n++; }
        SY.wk[k] = now.slice();
      }
      if (n) await batch.commit();
      SY.last = Date.now(); st.last = SY.last; st.status = 'ok'; st.err = ''; keep();
    } catch (e) {
      st.status = 'error'; st.err = String((e && e.message) || e).slice(0, 160);
      SY.hash = {}; SY.wk = {}; keep(); // resend everything next time
    } finally {
      busy = false; paint();
      if (again) { again = false; schedule(1500); }
    }
  }

  function schedule(ms) { if (!SY.on) return; clearTimeout(timer); timer = setTimeout(push, ms == null ? 4000 : ms); }

  async function wipe() {
    await signIn();
    const U = db.collection('users').doc(uid);
    for (const sub of ['days', 'workouts']) {
      const q = await U.collection(sub).get();
      let b = db.batch(), n = 0;
      for (const doc of q.docs) { b.delete(doc.ref); if (++n === 400) { await b.commit(); b = db.batch(); n = 0; } }
      if (n) await b.commit();
    }
    await U.delete();
  }

  /* ---------- UI card on the Profile page ---------- */
  function ago(t) { if (!t) return 'never'; const s = Math.round((Date.now() - t) / 1000); if (s < 60) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' h ago'; return new Date(t).toLocaleDateString(); }
  function cardHTML() {
    if (!CFG) return `<div class="card stack" id="syncCard"><h3 style="margin:0">Family dashboard</h3><p class="small muted" style="margin:0">Not set up yet. When Firebase is added to this app, you can choose to share your daily activity with your family dashboard. Until then everything stays on this phone.</p></div>`;
    const on = !!SY.on;
    const line = !on ? 'Off – nothing is shared.' : st.status === 'syncing' ? 'Sharing… sending now' : st.status === 'error' ? 'Could not send: ' + esc(st.err) + ' — will retry.' : 'Shared. Last sent ' + ago(st.last) + '.';
    return `<div class="card stack" id="syncCard">
<div class="row between"><h3 style="margin:0">Family dashboard</h3><span class="chip ${on ? (st.status === 'error' ? 'warn' : 'ok') : ''}">${on ? 'On' : 'Off'}</span></div>
<p class="small muted" style="margin:0">Share your progress with the family dashboard. Only the dashboard admin can see it. You can turn it off and delete what was shared at any time.</p>
<label class="syl" style=""><input type="checkbox" id="syOn" ${on ? 'checked' : ''}><span><b>Share my name and activity</b><br><span class="tiny muted">Steps, active minutes, workouts done, daily goal and streak.</span></span></label>
<label class="syl" style=";${on ? '' : 'opacity:.5'}"><input type="checkbox" id="syBody" ${SY.body ? 'checked' : ''} ${on ? '' : 'disabled'}><span><b>Also share body stats</b><br><span class="tiny muted">Age, height, weight, waist, BMI and weight history.</span></span></label>
<label class="syl" style=";${on ? '' : 'opacity:.5'}"><input type="checkbox" id="syMed" ${SY.medical ? 'checked' : ''} ${on ? '' : 'disabled'}><span><b>Also share medical details</b><br><span class="tiny muted">Health conditions you selected and your medical report summary. This is sensitive health information – share it only if you are comfortable.</span></span></label>
<p class="tiny muted" style="margin:0" id="syLine">${line}</p>
${on ? '<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" type="button" id="syNow">Send now</button><button class="btn" type="button" id="syDel">Stop and delete shared data</button></div>' : ''}
</div>`;
  }
  function paint() {
    const c = document.getElementById('syncCard'); if (!c) return;
    const l = document.getElementById('syLine'); if (!l) return;
    const t = document.createElement('div'); t.innerHTML = cardHTML();
    const nl = t.querySelector('#syLine'); if (nl) l.innerHTML = nl.innerHTML;
    const chip = c.querySelector('.chip'), nchip = t.querySelector('.chip'); if (chip && nchip) chip.className = nchip.className;
  }
  function mount() {
    if (typeof tab === 'undefined' || tab !== 'profile' || !S.profile) return;
    const v = document.getElementById('view'); if (!v || document.getElementById('syncCard')) return;
    const w = v.querySelector('.wrap') || v;
    if (!document.getElementById('sylCss')) { const c = document.createElement('style'); c.id = 'sylCss'; c.textContent = '#syncCard .syl{display:flex!important;flex-direction:row!important;gap:12px;align-items:flex-start;font-weight:400}#syncCard .syl input{width:22px!important;height:22px!important;min-height:0!important;flex:none;margin:2px 0 0;padding:0;accent-color:#14170F}#syncCard .syl span{flex:1}'; document.head.appendChild(c); }
    const box = document.createElement('div'); box.style.marginTop = '16px'; box.innerHTML = cardHTML(); w.appendChild(box);
  }

  document.addEventListener('change', async e => {
    const id = e.target && e.target.id;
    if (id === 'syOn') {
      if (e.target.checked) {
        if (!confirm('Share your name and daily activity with the family dashboard?\n\nOnly the dashboard admin can see it. You can stop and delete it any time in Profile.')) { e.target.checked = false; return; }
        SY.on = true; SY.consentAt = new Date().toISOString(); keep(); render(); push(); toast('Sharing on');
      } else { e.target.checked = true; askDelete(); }
    }
    if (id === 'syBody') { SY.body = e.target.checked; keep(); schedule(500); }
    if (id === 'syMed') {
      if (e.target.checked && !confirm('Share your health conditions and medical report summary with the dashboard admin?\n\nThis is sensitive health information.')) { e.target.checked = false; return; }
      SY.medical = e.target.checked; keep(); schedule(500);
    }
  });
  async function askDelete() {
    if (!confirm('Stop sharing and delete everything this phone has sent to the family dashboard?')) return;
    try { st.status = 'syncing'; paint(); await wipe(); } catch (err) { toast('Could not delete now – check the internet and try again'); st.status = 'error'; st.err = String(err.message || err); paint(); return; }
    SY = { hash: {}, wk: {}, on: false }; keep(); st.status = 'off'; render(); toast('Sharing off – shared data deleted');
  }
  document.addEventListener('click', e => {
    const id = e.target && e.target.id;
    if (id === 'syNow') { SY.hash = {}; keep(); push(); }
    if (id === 'syDel') askDelete();
  });

  // Hook into the app: send after every save, show the card on Profile.
  const _save = save; save = function () { _save.apply(this, arguments); schedule(); };
  const _render = render; render = function () { const r = _render.apply(this, arguments); try { mount(); } catch (e) {} return r; };
  window.addEventListener('online', () => schedule(1000));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(2000); });
  setInterval(() => schedule(0), 15 * 60 * 1000);
  if (SY.on) { st.status = 'ok'; schedule(3000); }
  try { mount(); } catch (e) {}
  window.FitSync = { push, status: () => Object.assign({}, st, { on: !!SY.on, body: !!SY.body, medical: !!SY.medical }) };
})();
