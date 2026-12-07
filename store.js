// Ferrox Hornero — data layer. Two backends with the same API:
//  - FirebaseStore: Firestore (real time) + Firebase Auth (usuario/contraseña)
//  - DemoStore: localStorage + BroadcastChannel (para probar sin configurar nada)
(function (root) {
  const HL = root.HL;
  const DEFAULT_CONFIG = {
    nextCot: 314,
    nextRem: 14,
    iva: 21,
    emisor: 'Emitido por: Gullini Maximiliano Andrés  ·  CUIT 20-36337149-4  ·  Responsable Inscripto  ·  Intendente Witcomb 2447, Piso 6, Dpto. C, Villa Ballester, Buenos Aires (1653)',
    pieCot: 'Ferrox SRL · Billinghurst, San Martín, Buenos Aires'
  };
  const COLS = { cotizaciones: 'nextCot', remitos: 'nextRem' };
  const conflictError = current => Object.assign(new Error('conflict'), { code: 'conflict', current });
  const sortDocs = arr => arr.sort((a, b) => (b.numero || 0) - (a.numero || 0));

  /* ---------------- Firebase ---------------- */
  function FirebaseStore(cfg) {
    const app = firebase.initializeApp(cfg.firebase);
    const auth = firebase.auth();
    const db = firebase.firestore();
    try { db.enablePersistence({ synchronizeTabs: true }).catch(() => {}); } catch (e) {}
    const FV = firebase.firestore.FieldValue;
    const domain = cfg.userDomain || 'ferrox.app';
    let me = null;
    const ms = v => (v && v.toMillis ? v.toMillis() : (typeof v === 'number' ? v : Date.now()));
    const fromSnap = s => {
      const d = s.data({ serverTimestamps: 'estimate' });
      return Object.assign({}, d, { id: s.id, createdAt: ms(d.createdAt), updatedAt: ms(d.updatedAt), _pending: s.metadata.hasPendingWrites });
    };
    const cfgRef = db.collection('config').doc('general');
    const strip = data => { const o = Object.assign({}, data); ['id', 'numero', 'version', 'createdAt', 'createdBy', 'createdByName', 'updatedAt', 'updatedBy', 'updatedByName', '_pending'].forEach(k => delete o[k]); return o; };
    const stamp = () => ({ updatedAt: FV.serverTimestamp(), updatedBy: me.uid, updatedByName: me.name });

    return {
      mode: 'firebase',
      onAuth(cb) {
        return auth.onAuthStateChanged(u => { me = u ? { uid: u.uid, email: u.email, name: HL.displayName(u.email) } : null; cb(me); });
      },
      async login(user, pass) {
        try { await auth.signInWithEmailAndPassword(HL.userToEmail(user, domain), pass); }
        catch (e) {
          const c = e.code || '';
          if (/invalid-credential|wrong-password|user-not-found|invalid-email|invalid-login/.test(c)) throw new Error('Usuario o contraseña incorrectos');
          if (/too-many-requests/.test(c)) throw new Error('Demasiados intentos. Esperá unos minutos.');
          if (/network/.test(c)) throw new Error('Sin conexión a internet');
          throw new Error('No se pudo ingresar (' + c + ')');
        }
      },
      logout: () => auth.signOut(),
      async changePassword(oldPass, newPass) {
        const u = auth.currentUser;
        const cred = firebase.auth.EmailAuthProvider.credential(u.email, oldPass);
        await u.reauthenticateWithCredential(cred);
        await u.updatePassword(newPass);
      },
      watchList(col, cb, onErr) {
        return db.collection(col).orderBy('numero', 'desc').limit(500)
          .onSnapshot({ includeMetadataChanges: true }, qs => cb(qs.docs.map(fromSnap)), onErr);
      },
      watchDoc(col, id, cb) {
        return db.collection(col).doc(id).onSnapshot(s => cb(s.exists ? fromSnap(s) : null));
      },
      watchConfig(cb) {
        return cfgRef.onSnapshot(s => cb(Object.assign({}, DEFAULT_CONFIG, s.exists ? s.data() : {})));
      },
      async saveConfig(patch) {
        await cfgRef.set(Object.assign({}, patch, stamp()), { merge: true });
      },
      async create(col, data) {
        const ref = db.collection(col).doc();
        const key = COLS[col];
        const numero = await db.runTransaction(async tx => {
          const c = await tx.get(cfgRef);
          const conf = Object.assign({}, DEFAULT_CONFIG, c.exists ? c.data() : {});
          const n = Number(conf[key]) || 1;
          tx.set(cfgRef, { nextCot: Number(conf.nextCot) || 1, nextRem: Number(conf.nextRem) || 1, [key]: n + 1 }, { merge: true });
          tx.set(ref, Object.assign(strip(data), {
            numero: n, version: 1, deleted: false,
            createdAt: FV.serverTimestamp(), createdBy: me.uid, createdByName: me.name
          }, stamp()));
          tx.set(ref.collection('historial').doc(), { at: FV.serverTimestamp(), by: me.uid, byName: me.name, accion: 'Creó' });
          return n;
        });
        return { id: ref.id, numero };
      },
      async update(col, id, data, baseVersion, accion) {
        const ref = db.collection(col).doc(id);
        await db.runTransaction(async tx => {
          const s = await tx.get(ref);
          if (!s.exists) throw Object.assign(new Error('missing'), { code: 'missing' });
          const cur = s.data();
          if ((cur.version || 0) !== baseVersion) throw conflictError(fromSnap(s));
          tx.update(ref, Object.assign(strip(data), { version: baseVersion + 1 }, stamp()));
          tx.set(ref.collection('historial').doc(), { at: FV.serverTimestamp(), by: me.uid, byName: me.name, accion: accion || 'Modificó' });
        });
      },
      async history(col, id) {
        const qs = await db.collection(col).doc(id).collection('historial').orderBy('at', 'desc').limit(30).get();
        return qs.docs.map(d => { const x = d.data({ serverTimestamps: 'estimate' }); return { at: ms(x.at), byName: x.byName, accion: x.accion }; });
      },
      onConnection(cb) {
        const f = () => cb(navigator.onLine);
        addEventListener('online', f); addEventListener('offline', f); f();
      },
      get me() { return me; }
    };
  }

  /* ---------------- Demo ---------------- */
  function DemoStore() {
    const KEY = 'hornero-demo-v1';
    const USERS = { agustin: 'demo', usuario2: 'demo', usuario3: 'demo' };
    let mem = null, me = null;
    const listeners = new Set();
    let bc = null; try { bc = new BroadcastChannel('hornero-demo'); } catch (e) {}
    const load = () => {
      if (mem) return mem;
      try { mem = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
      if (!mem) mem = seed();
      return mem;
    };
    const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) {} bc && bc.postMessage('x'); emit(); };
    const emit = () => listeners.forEach(f => f());
    const reload = () => { mem = null; try { mem = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} if (!mem) mem = seed(); emit(); };
    if (bc) bc.onmessage = reload;
    addEventListener('storage', e => { if (e.key === KEY) reload(); });
    const uid = () => Math.random().toString(36).slice(2, 10);
    const clone = o => JSON.parse(JSON.stringify(o));
    function seed() {
      const t = Date.now();
      const mk = (by, mins) => ({ createdBy: by, createdByName: HL.displayName(by), createdAt: t - mins * 60000, updatedBy: by, updatedByName: HL.displayName(by), updatedAt: t - mins * 60000, version: 1, deleted: false });
      const c1 = Object.assign({ id: 'd1', numero: 312, moneda: 'ARS', estado: 'Enviada', descuento: 0,
        cliente: { razon: 'Metalúrgica Ejemplo SA', cuit: '30-00000000-0', contacto: 'Compras', tel: '', email: '', direccion: 'Av. Ejemplo 123', localidad: 'San Martín' },
        items: [{ desc: 'Corte láser de chapa según plano', material: 'Chapa SAE 1010 2 mm', unidad: 'piezas', cantidad: 50, precio: 3800 },
                { desc: 'Plegado 2 pliegues', material: '', unidad: 'piezas', cantidad: 50, precio: 1200 }],
        cond: { pago: '50% seña / 50% entrega', sena: '50%', plazo: '7 días hábiles', lugar: 'Retira en planta', flete: '' }, obs: '' }, mk('usuario2', 95));
      const c2 = Object.assign({ id: 'd2', numero: 313, moneda: 'USD', estado: 'Pendiente', descuento: 50,
        cliente: { razon: 'Constructora Modelo SRL', cuit: '', contacto: 'Arq. Modelo', tel: '', email: '', direccion: '', localidad: 'CABA' },
        items: [{ desc: 'Panel decorativo calado', material: 'Chapa 1,6 mm pintada negro', unidad: 'unidades', cantidad: 12, precio: 85 }],
        cond: { pago: 'Contado', sena: '', plazo: '15 días', lugar: 'Obra', flete: 'A cargo del cliente' }, obs: 'Medidas a confirmar en obra.' }, mk('usuario3', 20));
      const r1 = Object.assign({ id: 'r1', numero: 13, fecha: HL.todayISO(new Date(t - 86400000)), transporte: 'Propio', cotRef: 'COT-312', cotId: 'd1',
        cliente: { razon: 'Metalúrgica Ejemplo SA', cuit: '30-00000000-0', localidad: 'San Martín', direccion: 'Av. Ejemplo 123' },
        items: [{ item: '1', desc: 'Corte láser de chapa según plano — Chapa SAE 1010 2 mm', cant: '50 piezas' }] }, mk('agustin', 60 * 24));
      return { config: Object.assign({}, DEFAULT_CONFIG), cotizaciones: { d1: c1, d2: c2 }, remitos: { r1 }, historial: {
        d1: [{ at: c1.createdAt, byName: 'Usuario2', accion: 'Creó' }], d2: [{ at: c2.createdAt, byName: 'Usuario3', accion: 'Creó' }], r1: [{ at: r1.createdAt, byName: 'Agustin', accion: 'Creó' }] } };
    }
    const sub = f => { listeners.add(f); f(); return () => listeners.delete(f); };
    const hist = (id, accion) => { const h = load().historial; (h[id] = h[id] || []).unshift({ at: Date.now(), byName: me.name, accion }); };
    let authCb = null;
    return {
      mode: 'demo',
      onAuth(cb) {
        authCb = cb;
        let saved = null; try { saved = sessionStorage.getItem('hornero-demo-user'); } catch (e) {}
        me = saved ? { uid: saved, email: saved + '@demo', name: HL.displayName(saved) } : null;
        setTimeout(() => cb(me), 0);
        return () => {};
      },
      async login(user, pass) {
        const u = String(user || '').trim().toLowerCase();
        if (!USERS[u] || USERS[u] !== pass) throw new Error('Usuario o contraseña incorrectos');
        me = { uid: u, email: u + '@demo', name: HL.displayName(u) };
        try { sessionStorage.setItem('hornero-demo-user', u); } catch (e) {}
        authCb && authCb(me);
      },
      async logout() { me = null; try { sessionStorage.removeItem('hornero-demo-user'); } catch (e) {} authCb && authCb(null); },
      async changePassword() { throw new Error('En modo demo las contraseñas son fijas'); },
      watchList(col, cb) { return sub(() => cb(sortDocs(Object.values(load()[col]).map(clone)))); },
      watchDoc(col, id, cb) { return sub(() => { const d = load()[col][id]; cb(d ? clone(d) : null); }); },
      watchConfig(cb) { return sub(() => cb(Object.assign({}, DEFAULT_CONFIG, load().config))); },
      async saveConfig(patch) { Object.assign(load().config, patch); persist(); },
      async create(col, data) {
        const m = load(); const key = COLS[col];
        const numero = Number(m.config[key]) || 1; m.config[key] = numero + 1;
        const id = uid(); const t = Date.now();
        m[col][id] = Object.assign(clone(data), { id, numero, version: 1, deleted: false, createdAt: t, createdBy: me.uid, createdByName: me.name, updatedAt: t, updatedBy: me.uid, updatedByName: me.name });
        hist(id, 'Creó'); persist();
        return { id, numero };
      },
      async update(col, id, data, baseVersion, accion) {
        const m = load(); const cur = m[col][id];
        if (!cur) throw Object.assign(new Error('missing'), { code: 'missing' });
        if (cur.version !== baseVersion) throw conflictError(clone(cur));
        const keep = { id, numero: cur.numero, createdAt: cur.createdAt, createdBy: cur.createdBy, createdByName: cur.createdByName };
        m[col][id] = Object.assign(clone(data), keep, { version: baseVersion + 1, updatedAt: Date.now(), updatedBy: me.uid, updatedByName: me.name });
        hist(id, accion || 'Modificó'); persist();
      },
      async history(col, id) { return clone(load().historial[id] || []); },
      onConnection(cb) { cb(true); },
      resetDemo() { mem = seed(); persist(); },
      get me() { return me; }
    };
  }

  root.HornStore = { create(cfg) { return cfg && cfg.firebase && root.firebase ? FirebaseStore(cfg) : DemoStore(); }, DEFAULT_CONFIG };
})(this);
