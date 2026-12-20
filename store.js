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
    /* ---- Stock: productos + movimientos (compras / ventas / ajustes) ---- */
    const prodCol = db.collection('productos'), movCol = db.collection('movimientos'), jobCol = db.collection('seguimiento');
    const jobFrom = d => { const j = fromSnap(d); const et = {}; Object.entries(j.etapas || {}).forEach(([k, v]) => {
      const n = {}; Object.entries((v && v.notas) || {}).forEach(([nid, x]) => { if (x) n[nid] = Object.assign({}, x, { at: x.at ? ms(x.at) : null }); });
      et[k] = Object.assign({}, v, { at: v && v.at ? ms(v.at) : null, start: v && v.start ? ms(v.start) : null, notas: n }); }); j.etapas = et; return j; };
    const chCol = db.collection('chapas'), mediaCol = db.collection('media'), chatCol = db.collection('chat'), tokCol = db.collection('tokens'), cliCol = db.collection('clientes');
    const mediaFrom = d => { const x = d.data({ serverTimestamps: 'estimate' }); return Object.assign({}, x, { id: d.id, at: ms(x.at) }); };
    const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const movFrom = d => { const x = d.data({ serverTimestamps: 'estimate' }); return Object.assign({}, x, { id: d.id, at: ms(x.at), anuladoAt: x.anuladoAt ? ms(x.anuladoAt) : null }); };
    // Efecto de un movimiento sobre el producto (signo +1 = aplicar, -1 = revertir)
    const effect = (p, m, sign) => {
      const o = { comprasCant: HL.num(p.comprasCant), comprasTotal: HL.num(p.comprasTotal), ventasCant: HL.num(p.ventasCant), ajustesCant: HL.num(p.ajustesCant) };
      const c = HL.num(m.cantidad) * sign;
      if (m.tipo === 'compra') { o.comprasCant = HL.round2(o.comprasCant + c); o.comprasTotal = HL.round2(o.comprasTotal + c * HL.num(m.precioUnit)); }
      else if (m.tipo === 'venta') o.ventasCant = HL.round2(o.ventasCant + c);
      else o.ajustesCant = HL.round2(o.ajustesCant + c);
      o.stock = HL.round2(o.comprasCant - o.ventasCant + o.ajustesCant);
      return Object.assign(o, HL.costFields(p, m, sign, o));
    };
    const movDoc = (pid, p, m, after) => Object.assign({ productoId: pid, codigo: p.codigo || '', nombre: p.nombre || '', unidad: p.unidad || '', fecha: m.fecha || HL.todayISO(),
      tipo: m.tipo, cantidad: HL.round2(m.cantidad), precioUnit: m.precioUnit == null || m.precioUnit === '' ? null : HL.num(m.precioUnit),
      proveedor: m.proveedor || '', factura: m.factura || '', cliente: m.cliente || '', nota: m.nota || '', ref: m.ref || '', refLabel: m.refLabel || '',
      stockDespues: after.stock, anulado: false, at: FV.serverTimestamp(), by: me.uid, byName: me.name });
    // Remitos: cada producto que sale genera una venta (o devolución si se corrige/anula el remito)
    const readProducts = (tx, deltas) => Promise.all(Object.keys(deltas).map(pid => tx.get(prodCol.doc(pid))));
    const applyRemito = (tx, snaps, deltas, rem, refId, refLabel, motivo) => snaps.forEach(ps => {
      if (!ps.exists) return;
      const p = ps.data(), it = (rem.items || []).find(x => x.productoId === ps.id) || {};
      const m = { tipo: 'venta', cantidad: -deltas[ps.id], precioUnit: it.precio != null && it.moneda === (p.moneda || 'USD') ? it.precio : null,
        cliente: (rem.cliente && rem.cliente.razon) || '', fecha: rem.fecha, nota: motivo, ref: refId, refLabel };
      const after = effect(p, m, 1);
      tx.update(ps.ref, Object.assign(after, { version: (p.version || 0) + 1 }, stamp()));
      tx.set(movCol.doc(), movDoc(ps.id, p, m, after));
    });

    let netOn = true, netT = null;
    return {
      mode: 'firebase',
      // Corta/reanuda la conexión en vivo (app en segundo plano = sin gasto de batería)
      setNetwork(on, now) {
        clearTimeout(netT);
        const go = () => { if (on === netOn) return; netOn = on; (on ? db.enableNetwork() : db.disableNetwork()).catch(() => {}); };
        if (on || now) go(); else netT = setTimeout(go, 15000);
      },
      onAuth(cb) {
        return auth.onAuthStateChanged(async u => {
          if (!u) { me = null; cb(null); return; }
          me = { uid: u.uid, email: u.email, name: HL.displayName(u.email), rol: HL.rolBase(u.email) };
          {
            try { const r = await db.collection('roles').doc(String(u.email).toLowerCase()).get(); const x = r.exists ? r.data() : null;
              if (x && x.activo !== false && x.rol === 'socio') { me.rol = 'socio'; if (x.nombre) me.name = x.nombre; }
              else if (x && x.activo !== false && HL.ROLES[x.rol]) { me.rol = x.rol; me.permisos = Array.isArray(x.permisos) ? x.permisos : null; if (x.nombre) me.name = x.nombre; } else if (x && x.activo === false) me.rol = ''; }
            catch (e) { if (!me.rol) me.rol = ''; }
          }
          cb(me);
        });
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
        const deltas = col === 'remitos' ? HL.stockDeltas(null, data) : {};
        const numero = await db.runTransaction(async tx => {
          const c = await tx.get(cfgRef);
          const psnaps = await readProducts(tx, deltas);
          const conf = Object.assign({}, DEFAULT_CONFIG, c.exists ? c.data() : {});
          const n = Number(conf[key]) || 1;
          applyRemito(tx, psnaps, deltas, data, ref.id, 'Remito ' + HL.remLabel(n), 'Remito ' + HL.remLabel(n));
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
          if (col === 'remitos') {
            const next = Object.assign({}, cur, strip(data)), deltas = HL.stockDeltas(cur, next);
            const psnaps = await readProducts(tx, deltas), lbl = 'Remito ' + HL.remLabel(cur.numero);
            applyRemito(tx, psnaps, deltas, next.deleted ? cur : next, id, lbl, (next.deleted && !cur.deleted ? 'Devolución: remito anulado' : !next.deleted && cur.deleted ? 'Remito restaurado' : 'Remito corregido') + ' ' + HL.remLabel(cur.numero));
          }
          tx.update(ref, Object.assign(strip(data), { version: baseVersion + 1 }, stamp()));
          tx.set(ref.collection('historial').doc(), { at: FV.serverTimestamp(), by: me.uid, byName: me.name, accion: accion || 'Modificó' });
        });
      },
      async history(col, id) {
        const qs = await db.collection(col).doc(id).collection('historial').orderBy('at', 'desc').limit(30).get();
        return qs.docs.map(d => { const x = d.data({ serverTimestamps: 'estimate' }); return { at: ms(x.at), byName: x.byName, accion: x.accion }; });
      },
      watchProducts(cb, onErr) {
        return prodCol.onSnapshot({ includeMetadataChanges: true }, qs => cb(qs.docs.map(fromSnap).sort((a, b) => String(a.codigo).localeCompare(String(b.codigo), 'es', { numeric: true }))), onErr);
      },
      watchMovs(cb, onErr) {
        return movCol.orderBy('at', 'desc').limit(2000).onSnapshot(qs => cb(qs.docs.map(movFrom)), onErr);
      },
      // Producto nuevo (opcional: con su primera compra)
      async createProduct(data, compra) {
        const ref = prodCol.doc();
        return db.runTransaction(async tx => {
          const c = await tx.get(cfgRef);
          const conf = Object.assign({ nextProd: 1 }, DEFAULT_CONFIG, c.exists ? c.data() : {});
          const n = Number(conf.nextProd) || 1, codigo = String(data.codigo || '').trim() || HL.prodLabel(n);
          tx.set(cfgRef, { nextCot: Number(conf.nextCot) || 1, nextRem: Number(conf.nextRem) || 1, nextProd: n + 1 }, { merge: true });
          let p = Object.assign(strip(data), { codigo, moneda: data.moneda || 'USD', costo: HL.num(data.costo), precio: HL.num(data.precio), stock: 0, comprasCant: 0, comprasTotal: 0, ventasCant: 0, ajustesCant: 0, activo: true });
          if (compra && HL.num(compra.cantidad)) { const m = Object.assign({ tipo: 'compra' }, compra), after = effect(p, m, 1); tx.set(movCol.doc(), movDoc(ref.id, p, m, after)); p = Object.assign(p, after); }
          tx.set(ref, Object.assign(p, { version: 1, createdAt: FV.serverTimestamp(), createdBy: me.uid, createdByName: me.name }, stamp()));
          return { id: ref.id, codigo };
        });
      },
      async updateProduct(id, data, baseVersion) {
        const ref = prodCol.doc(id);
        await db.runTransaction(async tx => {
          const s = await tx.get(ref);
          if (!s.exists) throw Object.assign(new Error('missing'), { code: 'missing' });
          if (baseVersion != null && (s.data().version || 0) !== baseVersion) throw conflictError(fromSnap(s));
          const o = strip(data); ['stock', 'comprasCant', 'comprasTotal', 'ventasCant', 'ajustesCant', 'costo'].forEach(k => delete o[k]); // solo cambian con movimientos
          tx.update(ref, Object.assign(o, { version: (s.data().version || 0) + 1 }, stamp()));
        });
      },
      // Costo de referencia: 'ult' (última compra), 'prom' (promedio), id de una compra o 'manual'. Con margen, recalcula el precio.
      async setCostBasis(id, basis) {
        const ref = prodCol.doc(id);
        await db.runTransaction(async tx => {
          const s = await tx.get(ref);
          if (!s.exists) throw Object.assign(new Error('missing'), { code: 'missing' });
          const p = s.data(), o = { costoRef: basis.costoRef || 'ult', costo: HL.round2(basis.costo) };
          if (basis.margen != null) o.margen = HL.num(basis.margen);
          const mg = basis.margen != null ? HL.num(basis.margen) : HL.num(p.margen);
          if (mg > 0) { o.precio = HL.priceFor(o.costo, mg); o.precioFecha = new Date().toLocaleDateString('es-AR'); }
          tx.update(ref, Object.assign(o, { version: (p.version || 0) + 1 }, stamp()));
        });
      },
      // m = { tipo: 'compra'|'venta'|'ajuste', fecha, cantidad, precioUnit, proveedor, factura, cliente, nota }
      async addMovement(pid, m) {
        const ref = prodCol.doc(pid);
        await db.runTransaction(async tx => {
          const s = await tx.get(ref);
          if (!s.exists) throw Object.assign(new Error('missing'), { code: 'missing' });
          const p = s.data(), after = effect(p, m, 1);
          tx.update(ref, Object.assign(after, { version: (p.version || 0) + 1 }, stamp()));
          tx.set(movCol.doc(), movDoc(pid, p, m, after));
        });
      },
      // Anular una compra/venta cargada por error: revierte su efecto y queda tachada
      async voidMovement(movId) {
        const mref = movCol.doc(movId);
        await db.runTransaction(async tx => {
          const ms_ = await tx.get(mref); if (!ms_.exists) throw Object.assign(new Error('missing'), { code: 'missing' });
          const m = ms_.data(); if (m.anulado) return;
          if (m.ref) throw new Error('Este movimiento viene de un remito: corregí o eliminá el remito');
          const ps = await tx.get(prodCol.doc(m.productoId)), p = ps.data(), after = effect(p, m, -1);
          tx.update(ps.ref, Object.assign(after, { version: (p.version || 0) + 1 }, stamp()));
          tx.update(mref, { anulado: true, anuladoBy: me.uid, anuladoByName: me.name, anuladoAt: FV.serverTimestamp() });
        });
      },
      // Importación inicial de la planilla (HL.parseStockBook). Solo si no hay productos cargados.
      async importStock(book, onProgress) {
        if (!(await prodCol.limit(1).get()).empty) throw new Error('Ya hay productos cargados: la importación es solo para empezar.');
        const ops = [], ids = {};
        book.productos.forEach((p, i) => { const r = prodCol.doc(); ids[p.nombre] = { ref: r, p: Object.assign({ codigo: HL.prodLabel(i + 1) }, p) };
          ops.push(b => b.set(r, Object.assign({}, ids[p.nombre].p, { activo: true, version: 1, createdAt: FV.serverTimestamp(), createdBy: me.uid, createdByName: me.name }, stamp()))); });
        const run = {};
        const mv = (tipo, m) => { const x = ids[m.nombre]; const k = m.nombre; run[k] = HL.round2((run[k] || 0) + (tipo === 'compra' ? m.cantidad : -m.cantidad));
          const doc = { productoId: x.ref.id, codigo: x.p.codigo, nombre: m.nombre, unidad: x.p.unidad, fecha: m.fecha, fechaTxt: m.fechaTxt, tipo, cantidad: m.cantidad, precioUnit: m.precioUnit,
            proveedor: m.proveedor || '', factura: m.factura || '', cliente: m.cliente || '', nota: m.nota || '', ref: '', refLabel: '', stockDespues: run[k], anulado: false, importado: true,
            at: FV.serverTimestamp(), by: me.uid, byName: me.name };
          ops.push(b => b.set(movCol.doc(), doc)); };
        [...book.compras.map(m => ['compra', m]), ...book.ventas.map(m => ['venta', m])].sort((a, b) => String(a[1].fecha).localeCompare(String(b[1].fecha))).forEach(([t, m]) => mv(t, m));
        const cs = await cfgRef.get(), conf = Object.assign({}, DEFAULT_CONFIG, cs.exists ? cs.data() : {});
        ops.unshift(b => b.set(cfgRef, { nextCot: Number(conf.nextCot) || 1, nextRem: Number(conf.nextRem) || 1, nextProd: book.productos.length + 1 }, { merge: true }));
        for (let i = 0; i < ops.length; i += 400) { const b = db.batch(); ops.slice(i, i + 400).forEach(f => f(b)); await b.commit(); onProgress && onProgress(Math.min(ops.length, i + 400), ops.length); }
        return book.productos.length;
      },
      // ---- Seguimiento de producción ----
      watchJobs(cb, onErr) {
        return jobCol.onSnapshot({ includeMetadataChanges: true }, qs => cb(qs.docs.map(jobFrom)), onErr);
      },
      async createJob(data) {
        const ref = data.cotId ? jobCol.doc(data.cotId) : jobCol.doc();
        await db.runTransaction(async tx => {
          const s = await tx.get(ref);
          if (s.exists && !s.data().deleted) throw Object.assign(new Error('Esa cotización ya tiene seguimiento'), { code: 'exists' });
          tx.set(ref, Object.assign(strip(data), { deleted: false, createdAt: FV.serverTimestamp(), createdBy: me.uid, createdByName: me.name }, stamp()));
        });
        return { id: ref.id };
      },
      // Tildar / destildar una etapa (done) o marcarla como "no corresponde" (on); cambia solo ese campo
      async setStage(id, key, patch) {
        const o = Object.assign({}, stamp());
        if ('done' in patch) Object.assign(o, { [`etapas.${key}.done`]: !!patch.done, [`etapas.${key}.at`]: FV.serverTimestamp(), [`etapas.${key}.by`]: me.uid, [`etapas.${key}.byName`]: me.name });
        if ('on' in patch) o[`etapas.${key}.on`] = !!patch.on;
        await jobCol.doc(id).update(o);
      },
      async updateJob(id, patch) {
        const o = strip(patch); delete o.etapas;
        await jobCol.doc(id).update(Object.assign(o, stamp()));
      },
      // Etapa en curso: quién la inició, cuándo y cuántas horas estima
      async startStage(id, key, estH) {
        const e = `etapas.${key}.`;
        await jobCol.doc(id).update(Object.assign({ [e + 'start']: FV.serverTimestamp(), [e + 'estH']: HL.num(estH) > 0 ? HL.round2(HL.num(estH)) : null,
          [e + 'startBy']: me.uid, [e + 'startByName']: me.name, [e + 'done']: false, [e + 'on']: true }, stamp()));
      },
      async setStageEst(id, key, estH) { await jobCol.doc(id).update(Object.assign({ [`etapas.${key}.estH`]: HL.num(estH) > 0 ? HL.round2(HL.num(estH)) : null }, stamp())); },
      async cancelStart(id, key) { const e = `etapas.${key}.`; await jobCol.doc(id).update(Object.assign({ [e + 'start']: null, [e + 'estH']: null, [e + 'startBy']: null, [e + 'startByName']: null }, stamp())); },
      async addStageNote(id, key, text) {
        await jobCol.doc(id).update(Object.assign({ [`etapas.${key}.notas.${nid()}`]: { t: String(text).slice(0, 2000), at: FV.serverTimestamp(), by: me.uid, byName: me.name } }, stamp()));
      },
      async delStageNote(id, key, noteId) { await jobCol.doc(id).update(Object.assign({ [`etapas.${key}.notas.${noteId}`]: FV.delete() }, stamp())); },
      // ---- Stock de chapa ----
      watchChapas(cb, onErr) { return chCol.onSnapshot({ includeMetadataChanges: true }, qs => cb(qs.docs.map(fromSnap)), onErr); },
      async createChapa(data) {
        const ref = chCol.doc(); let codigo = '';
        await db.runTransaction(async tx => {
          const cs = await tx.get(cfgRef), conf = Object.assign({}, DEFAULT_CONFIG, cs.exists ? cs.data() : {}), n = Number(conf.nextChapa) || 1;
          codigo = HL.chapaLabel(data.tipo, n);
          tx.set(cfgRef, { nextCot: Number(conf.nextCot) || 1, nextRem: Number(conf.nextRem) || 1, nextChapa: n + 1 }, { merge: true });
          tx.set(ref, Object.assign(strip(data), { codigo, estado: data.estado || 'disponible', createdAt: FV.serverTimestamp(), createdBy: me.uid, createdByName: me.name }, stamp()));
        });
        return { id: ref.id, codigo };
      },
      async updateChapa(id, patch) {
        const o = strip(patch); ['codigo', 'createdAt', 'createdBy', 'createdByName'].forEach(k => delete o[k]);
        await chCol.doc(id).update(Object.assign(o, stamp()));
      },
      // ---- Colecciones simples: servicios, pedidos a proveedores, eventos del calendario, preferencias por usuario ----
      watchCol(name, cb, onErr) { return db.collection(name).onSnapshot({ includeMetadataChanges: true }, qs => cb(qs.docs.map(fromSnap)), onErr); },
      async addDoc(name, data) { const ref = db.collection(name).doc(); await ref.set(Object.assign(strip(data), { deleted: false, createdAt: FV.serverTimestamp(), createdBy: me.uid, createdByName: me.name }, stamp())); return { id: ref.id }; },
      async patchDoc(name, id, patch) { const o = strip(patch); await db.collection(name).doc(id).update(Object.assign(o, stamp())); },
      async createServicio(data) {
        const ref = db.collection('servicios').doc();
        return db.runTransaction(async tx => {
          const c = await tx.get(cfgRef); const conf = Object.assign({}, DEFAULT_CONFIG, c.exists ? c.data() : {});
          const n = Number(conf.nextSrv) || 1;
          tx.set(cfgRef, { nextCot: Number(conf.nextCot) || 1, nextRem: Number(conf.nextRem) || 1, nextSrv: n + 1 }, { merge: true });
          tx.set(ref, Object.assign(strip(data), { numero: n, deleted: false, createdAt: FV.serverTimestamp(), createdBy: me.uid, createdByName: me.name }, stamp()));
          return { id: ref.id, numero: n };
        });
      },
      watchUsers(cb, onErr) { return db.collection('usuarios').onSnapshot(qs => cb(qs.docs.map(d => Object.assign({}, d.data(), { id: d.id }))), onErr); },
      async setMine(patch) { await db.collection('usuarios').doc(me.uid).set(Object.assign({}, patch, { name: me.name }), { merge: true }); },
      async markRead(hilo, t) { await db.collection('usuarios').doc(me.uid).set({ name: me.name, leido: { [hilo]: t } }, { merge: true }); },
      async push(aviso) {
        if (!cfg.pushUrl) return;
        try { const tok = await auth.currentUser.getIdToken(); await fetch(cfg.pushUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ aviso }) }); } catch (e) {}
      },
      // ---- Clientes ----
      watchClientes(cb, onErr) { return cliCol.onSnapshot({ includeMetadataChanges: true }, qs => cb(qs.docs.map(fromSnap)), onErr); },
      async createCliente(data) { const ref = cliCol.doc(); await ref.set(Object.assign(strip(data), { deleted: false, createdAt: FV.serverTimestamp(), createdBy: me.uid, createdByName: me.name }, stamp())); return { id: ref.id }; },
      async updateCliente(id, patch) { const o = strip(patch); await cliCol.doc(id).update(Object.assign(o, stamp())); },
      async importClientes(list) {
        for (let i = 0; i < list.length; i += 400) { const b = db.batch(); list.slice(i, i + 400).forEach(c => b.set(cliCol.doc(), Object.assign(strip(c), { deleted: false, createdAt: FV.serverTimestamp(), createdBy: me.uid, createdByName: me.name }, stamp()))); await b.commit(); }
        return list.length;
      },
      // ---- Chat del equipo + avisos push ----
      watchChat(cb, onErr) {
        return chatCol.orderBy('at', 'desc').limit(300).onSnapshot({ includeMetadataChanges: true }, qs => cb(qs.docs.map(d => {
          const x = d.data({ serverTimestamps: 'estimate' }); return Object.assign({}, x, { id: d.id, at: ms(x.at), _pending: d.metadata.hasPendingWrites }); }).reverse()), onErr);
      },
      async sendChat(m) {
        const ref = chatCol.doc();
        await ref.set({ t: String(m.t || '').slice(0, 3900), refs: (m.refs || []).slice(0, 10), sys: !!m.sys, title: String(m.title || '').slice(0, 80), hilo: String(m.hilo || 'g').slice(0, 60), hiloLabel: String(m.hiloLabel || '').slice(0, 120), by: me.uid, byName: me.name, at: FV.serverTimestamp() });
        if (cfg.pushUrl) { try { const tok = await auth.currentUser.getIdToken(); fetch(cfg.pushUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ chatId: ref.id }) }).catch(() => {}); } catch (e) {} }
        return { id: ref.id };
      },
      async registerPush(token, platform) { if (token) await tokCol.doc(token).set({ uid: me.uid, name: me.name, platform: platform || '', at: FV.serverTimestamp() }); },
      // ---- Archivos (Firebase Storage): fotos de productos y Media ----
      async uploadFile(path, blob, onProgress) {
        const ref = firebase.storage().ref(path);
        const task = ref.put(blob, { contentType: blob.type || 'application/octet-stream', cacheControl: 'public,max-age=31536000' });
        await new Promise((ok, ko) => task.on('state_changed', s => onProgress && onProgress(s.totalBytes ? s.bytesTransferred / s.totalBytes : 0), ko, ok));
        return { url: await ref.getDownloadURL(), path };
      },
      async deleteFile(path) { if (!path) return; try { await firebase.storage().ref(path).delete(); } catch (e) { if (e.code !== 'storage/object-not-found') throw e; } },
      watchMedia(cb, onErr) { return mediaCol.orderBy('at', 'desc').onSnapshot(qs => cb(qs.docs.map(mediaFrom)), onErr); },
      async addMedia(d) { const ref = mediaCol.doc(); await ref.set(Object.assign(strip(d), { at: FV.serverTimestamp(), by: me.uid, byName: me.name })); return { id: ref.id }; },
      async updateMedia(id, patch) { const o = strip(patch); ['by', 'byName', 'at'].forEach(k => delete o[k]); await mediaCol.doc(id).update(o); },
      async deleteMedia(m) { await mediaCol.doc(m.id).delete(); for (const p of [m.path, m.thumbPath]) { try { await this.deleteFile(p); } catch (e) {} } },
      // ---- Planos ----
      watchPlanos(cb, onErr) { return db.collection('planos').orderBy('at', 'desc').onSnapshot(qs => cb(qs.docs.map(mediaFrom)), onErr); },
      async addPlano(d) { const ref = db.collection('planos').doc(); await ref.set(Object.assign(strip(d), { deleted: false, at: FV.serverTimestamp(), by: me.uid, byName: me.name })); return { id: ref.id }; },
      async delPlano(x) { await db.collection('planos').doc(x.id).update({ deleted: true, deletedBy: me.uid, deletedByName: me.name, deletedAt: FV.serverTimestamp() }); },
      // ---- Registro: accesos (solo admin) y acciones (socios + admin) ----
      async log(tipo, accion, detalle) {
        if (!me) return;
        const col = tipo === 'accion' ? 'registro' : 'accesos';
        try { await db.collection(col).add({ tipo, accion: String(accion || '').slice(0, 120), detalle: String(detalle || '').slice(0, 300), donde: String((this.where && this.where()) || '').slice(0, 60),
          disp: String(this.device || '').slice(0, 60), rol: me.rol || '', by: me.uid, byName: me.name, at: FV.serverTimestamp() }); } catch (e) {}
      },
      watchLog(col, cb, onErr) { return db.collection(col).orderBy('at', 'desc').limit(800).onSnapshot(qs => cb(qs.docs.map(mediaFrom)), onErr); },
      watchRoles(cb, onErr) { return db.collection('roles').onSnapshot(qs => cb(qs.docs.map(d => Object.assign({}, d.data(), { id: d.id }))), onErr); },
      async notify(payload) {
        if (!cfg.pushUrl) return;
        try { const tok = await auth.currentUser.getIdToken(); await fetch(cfg.pushUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify(payload) }); } catch (e) {}
      },
      async adminOp(a) {
        if (!cfg.pushUrl) throw new Error('Falta el servicio de usuarios');
        const tok = await auth.currentUser.getIdToken();
        const r = await fetch(cfg.pushUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ admin: a }) });
        let j = {}; try { j = await r.json(); } catch (e) {}
        if (!r.ok || !j.ok) throw new Error(j.error || 'No se pudo (error ' + r.status + ')');
        return j;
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
    const KEY = 'hornero-demo-v5';
    const USERS = { agustin: 'demo', usuario2: 'demo', usuario3: 'demo', admin: 'demo', procesos1: 'demo', ventas1: 'demo', compras1: 'demo', despacho1: 'demo', tecnico1: 'demo', jefe1: 'demo' };
    const demoRol = u => { const r = (load().roles || {})[u + '@ferrox.app']; if (r) return r.activo === false ? '' : r.rol; return u === 'admin' ? 'admin' : /^procesos/.test(u) ? 'produccion' : /^(ventas|compras|despacho|tecnico)\d/.test(u) ? u.replace(/\d+$/, '') : /^jefe\d/.test(u) ? 'jefe_servicio' : 'socio'; };
    const demoPerms = u => { const r = (load().roles || {})[u + '@ferrox.app']; return r && Array.isArray(r.permisos) ? r.permisos : null; };
    const demoName = u => { const r = (load().roles || {})[u + '@ferrox.app']; if (r && r.nombre) return r.nombre; const m = /^([a-z]+)(\d)$/.exec(u); return m && m[1] !== 'usuario' ? HL.displayName(m[1]) + ' ' + m[2] : HL.displayName(u); };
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
      const st = root.FERROX_STOCK_SEED ? demoImport(root.FERROX_STOCK_SEED, t) : { productos: {}, movimientos: [], n: 0 };
      const j1 = Object.assign(HL.newJob(c1, { plegado: true }, { titulo: 'Corte láser + plegado 50 piezas' }), { id: 'd1' }, mk('usuario2', 80));
      j1.etapas.diseno = { on: true, done: true, at: t - 70 * 60000, by: 'usuario2', byName: 'Usuario2' };
      j1.etapas.corte = { on: true, done: true, at: t - 25 * 60000, by: 'agustin', byName: 'Agustin' };
      j1.etapas.plegado = { on: true, done: false, start: t - 2 * 3600000, estH: 5, startBy: 'usuario2', startByName: 'Usuario2',
        notas: { n1: { t: 'Faltan 10 piezas por falta de matriz de 30 mm', at: t - 40 * 60000, by: 'usuario2', byName: 'Usuario2' } } };
      j1.etapas.diseno.notas = { n0: { t: 'Plano revisado con el cliente', at: t - 75 * 60000, by: 'usuario2', byName: 'Usuario2' } };
      const j2 = Object.assign(HL.newJob(c2, { pintura: true, armado: true }, { entrega: 'Transporte', nota: 'Pintura negro mate' }), { id: 'd2' }, mk('usuario3', 15));
      return { config: Object.assign({ nextProd: st.n + 1, nextChapa: 5 }, DEFAULT_CONFIG), productos: st.productos, movimientos: st.movimientos, seguimiento: { d1: j1, d2: j2 }, chapas: demoChapas(mk), chat: [
        { id: 'c1', t: '¿Ya está el plano de #313?', refs: [], by: 'usuario3', byName: 'Usuario3', at: t - 50 * 60000 },
        { id: 'c2', t: 'Sí, lo subo hoy. Arranco plegado de COT-312.', refs: [{ tipo: 'job', id: 'd1', label: 'COT-312 · Metalúrgica Ejemplo SA' }], by: 'usuario2', byName: 'Usuario2', at: t - 45 * 60000 }],
      cotizaciones: { d1: c1, d2: c2 }, remitos: { r1 }, historial: {
        d1: [{ at: c1.createdAt, byName: 'Usuario2', accion: 'Creó' }], d2: [{ at: c2.createdAt, byName: 'Usuario3', accion: 'Creó' }], r1: [{ at: r1.createdAt, byName: 'Agustin', accion: 'Creó' }] } };
    }
    const sub = f => { listeners.add(f); f(); return () => listeners.delete(f); };
    const stg = (id, key, fn) => {
      const j = (load().seguimiento || {})[id]; if (!j) throw Object.assign(new Error('missing'), { code: 'missing' });
      const e = j.etapas[key] = j.etapas[key] || { on: true, done: false }; fn(e);
      Object.assign(j, { updatedAt: Date.now(), updatedBy: me.uid, updatedByName: me.name }); persist();
    };
    function demoChapas(mk) {
      const c = (id, n, o, by, mins) => Object.assign({ id, codigo: HL.chapaLabel(o.tipo, n), estado: 'disponible', ubicacion: '', nota: '' }, o, mk(by, mins));
      return {
        ch1: c('ch1', 1, { tipo: 'entera', material: 'Hierro DD (decapado)', espesor: 2, largo: 3000, ancho: 1500, cantidad: 8, ubicacion: 'Rack 1' }, 'agustin', 300),
        ch2: c('ch2', 2, { tipo: 'entera', material: 'Inoxidable 304', espesor: 1.5, largo: 2440, ancho: 1220, cantidad: 3, ubicacion: 'Rack 2' }, 'agustin', 280),
        ch3: c('ch3', 3, { tipo: 'recorte', material: 'Hierro DD (decapado)', espesor: 2, pts: HL.flatPts([[0, 0], [1200, 0], [1200, 450], [700, 450], [700, 900], [0, 900]]), ubicacion: 'Rack recortes', nota: 'Sobró del pedido COT-312' }, 'usuario2', 60),
        ch4: c('ch4', 4, { tipo: 'recorte', material: 'Galvanizado', espesor: 1.25, pts: HL.flatPts([[0, 0], [900, 0], [900, 320], [0, 320]]), ubicacion: 'Rack recortes' }, 'usuario3', 30)
      };
    }
    function demoImport(book, t) {
      const productos = {}, movimientos = [], ids = {}, run = {};
      book.productos.forEach((p, i) => { const id = 'p' + (i + 1); ids[p.nombre] = id;
        productos[id] = Object.assign({ id, codigo: HL.prodLabel(i + 1) }, p, { activo: true, version: 1, createdAt: t, createdBy: 'agustin', createdByName: 'Agustin', updatedAt: t, updatedBy: 'agustin', updatedByName: 'Agustin' }); });
      [...book.compras.map(m => ['compra', m]), ...book.ventas.map(m => ['venta', m])].sort((a, b) => String(a[1].fecha).localeCompare(String(b[1].fecha))).forEach(([tipo, m], i) => {
        const id = ids[m.nombre], p = productos[id]; run[id] = HL.round2((run[id] || 0) + (tipo === 'compra' ? m.cantidad : -m.cantidad));
        movimientos.unshift({ id: 'm' + i, productoId: id, codigo: p.codigo, nombre: m.nombre, unidad: p.unidad, fecha: m.fecha, fechaTxt: m.fechaTxt, tipo, cantidad: m.cantidad, precioUnit: m.precioUnit,
          proveedor: m.proveedor || '', factura: m.factura || '', cliente: m.cliente || '', nota: m.nota || '', ref: '', refLabel: '', stockDespues: run[id], anulado: false, importado: true, at: t - 86400000 + i, by: 'agustin', byName: 'Agustin' });
      });
      return { productos, movimientos, n: book.productos.length };
    }
    const ensureStock = m => { m.productos = m.productos || {}; m.movimientos = m.movimientos || []; return m; };
    const effect = (p, mv, sign) => {
      const o = { comprasCant: HL.num(p.comprasCant), comprasTotal: HL.num(p.comprasTotal), ventasCant: HL.num(p.ventasCant), ajustesCant: HL.num(p.ajustesCant) };
      const c = HL.num(mv.cantidad) * sign;
      if (mv.tipo === 'compra') { o.comprasCant = HL.round2(o.comprasCant + c); o.comprasTotal = HL.round2(o.comprasTotal + c * HL.num(mv.precioUnit)); }
      else if (mv.tipo === 'venta') o.ventasCant = HL.round2(o.ventasCant + c); else o.ajustesCant = HL.round2(o.ajustesCant + c);
      o.stock = HL.round2(o.comprasCant - o.ventasCant + o.ajustesCant); return Object.assign(o, HL.costFields(p, mv, sign, o));
    };
    const addMov = (m, pid, mv) => {
      const p = m.productos[pid]; if (!p) return; const after = effect(p, mv, 1);
      Object.assign(p, after, { version: (p.version || 0) + 1, updatedAt: Date.now(), updatedBy: me.uid, updatedByName: me.name });
      m.movimientos.unshift({ id: uid(), productoId: pid, codigo: p.codigo, nombre: p.nombre, unidad: p.unidad, fecha: mv.fecha || HL.todayISO(), tipo: mv.tipo, cantidad: HL.round2(mv.cantidad),
        precioUnit: mv.precioUnit == null || mv.precioUnit === '' ? null : HL.num(mv.precioUnit), proveedor: mv.proveedor || '', factura: mv.factura || '', cliente: mv.cliente || '', nota: mv.nota || '',
        ref: mv.ref || '', refLabel: mv.refLabel || '', stockDespues: after.stock, anulado: false, at: Date.now(), by: me.uid, byName: me.name });
    };
    const applyRemito = (m, deltas, rem, refId, refLabel, motivo) => Object.entries(deltas).forEach(([pid, dlt]) => {
      const p = m.productos[pid]; if (!p) return; const it = (rem.items || []).find(x => x.productoId === pid) || {};
      addMov(m, pid, { tipo: 'venta', cantidad: -dlt, precioUnit: it.precio != null && it.moneda === (p.moneda || 'USD') ? it.precio : null, cliente: (rem.cliente && rem.cliente.razon) || '', fecha: rem.fecha, nota: motivo, ref: refId, refLabel });
    });
    const hist = (id, accion) => { const h = load().historial; (h[id] = h[id] || []).unshift({ at: Date.now(), byName: me.name, accion }); };
    let authCb = null;
    return {
      mode: 'demo',
      setNetwork() {},
      onAuth(cb) {
        authCb = cb;
        let saved = null; try { saved = sessionStorage.getItem('hornero-demo-user'); } catch (e) {}
        me = saved ? { uid: saved, email: saved + '@demo', name: demoName(saved), rol: demoRol(saved), permisos: demoPerms(saved) } : null;
        setTimeout(() => cb(me), 0);
        return () => {};
      },
      async login(user, pass) {
        const u = String(user || '').trim().toLowerCase();
        const extra = (load().demoPass || {})[u];
        if (!(USERS[u] === pass || extra === pass)) throw new Error('Usuario o contraseña incorrectos');
        me = { uid: u, email: u + '@demo', name: demoName(u), rol: demoRol(u), permisos: demoPerms(u) };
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
        if (col === 'remitos') applyRemito(ensureStock(m), HL.stockDeltas(null, data), data, id, 'Remito ' + HL.remLabel(numero), 'Remito ' + HL.remLabel(numero));
        m[col][id] = Object.assign(clone(data), { id, numero, version: 1, deleted: false, createdAt: t, createdBy: me.uid, createdByName: me.name, updatedAt: t, updatedBy: me.uid, updatedByName: me.name });
        hist(id, 'Creó'); persist();
        return { id, numero };
      },
      async update(col, id, data, baseVersion, accion) {
        const m = load(); const cur = m[col][id];
        if (!cur) throw Object.assign(new Error('missing'), { code: 'missing' });
        if (cur.version !== baseVersion) throw conflictError(clone(cur));
        const keep = { id, numero: cur.numero, createdAt: cur.createdAt, createdBy: cur.createdBy, createdByName: cur.createdByName };
        if (col === 'remitos') {
          const next = Object.assign({}, cur, data), lbl = 'Remito ' + HL.remLabel(cur.numero);
          applyRemito(ensureStock(m), HL.stockDeltas(cur, next), next.deleted ? cur : next, id, lbl, (next.deleted && !cur.deleted ? 'Devolución: remito anulado' : !next.deleted && cur.deleted ? 'Remito restaurado' : 'Remito corregido') + ' ' + HL.remLabel(cur.numero));
        }
        m[col][id] = Object.assign(clone(data), keep, { version: baseVersion + 1, updatedAt: Date.now(), updatedBy: me.uid, updatedByName: me.name });
        hist(id, accion || 'Modificó'); persist();
      },
      async history(col, id) { return clone(load().historial[id] || []); },
      onConnection(cb) { cb(true); },
      watchJobs(cb) { return sub(() => cb(Object.values(load().seguimiento || {}).map(clone))); },
      async createJob(data) {
        const m = load(); m.seguimiento = m.seguimiento || {}; const id = data.cotId || uid(), t = Date.now();
        if (m.seguimiento[id] && !m.seguimiento[id].deleted) throw Object.assign(new Error('Esa cotización ya tiene seguimiento'), { code: 'exists' });
        m.seguimiento[id] = Object.assign(clone(data), { id, deleted: false, createdAt: t, createdBy: me.uid, createdByName: me.name, updatedAt: t, updatedBy: me.uid, updatedByName: me.name });
        persist(); return { id };
      },
      async setStage(id, key, patch) {
        const j = (load().seguimiento || {})[id]; if (!j) throw Object.assign(new Error('missing'), { code: 'missing' });
        const e = j.etapas[key] = j.etapas[key] || { on: true, done: false };
        if ('done' in patch) Object.assign(e, { done: !!patch.done, at: Date.now(), by: me.uid, byName: me.name });
        if ('on' in patch) e.on = !!patch.on;
        Object.assign(j, { updatedAt: Date.now(), updatedBy: me.uid, updatedByName: me.name }); persist();
      },
      async updateJob(id, patch) {
        const j = (load().seguimiento || {})[id]; if (!j) throw Object.assign(new Error('missing'), { code: 'missing' });
        const o = clone(patch); ['etapas', 'id', 'createdAt', 'createdBy', 'createdByName'].forEach(k => delete o[k]);
        Object.assign(j, o, { updatedAt: Date.now(), updatedBy: me.uid, updatedByName: me.name }); persist();
      },
      async startStage(id, key, estH) { stg(id, key, e => Object.assign(e, { on: true, done: false, start: Date.now(), estH: HL.num(estH) > 0 ? HL.round2(HL.num(estH)) : null, startBy: me.uid, startByName: me.name })); },
      async setStageEst(id, key, estH) { stg(id, key, e => { e.estH = HL.num(estH) > 0 ? HL.round2(HL.num(estH)) : null; }); },
      async cancelStart(id, key) { stg(id, key, e => Object.assign(e, { start: null, estH: null, startBy: null, startByName: null })); },
      async addStageNote(id, key, text) { stg(id, key, e => { e.notas = e.notas || {}; e.notas[uid()] = { t: String(text).slice(0, 2000), at: Date.now(), by: me.uid, byName: me.name }; }); },
      async delStageNote(id, key, noteId) { stg(id, key, e => { if (e.notas) delete e.notas[noteId]; }); },
      watchChapas(cb) { return sub(() => cb(Object.values(load().chapas || {}).map(clone))); },
      async createChapa(data) {
        const m = load(); m.chapas = m.chapas || {}; const n = Number(m.config.nextChapa) || 1; m.config.nextChapa = n + 1;
        const id = uid(), t = Date.now(), codigo = HL.chapaLabel(data.tipo, n);
        m.chapas[id] = Object.assign(clone(data), { id, codigo, estado: data.estado || 'disponible', createdAt: t, createdBy: me.uid, createdByName: me.name, updatedAt: t, updatedBy: me.uid, updatedByName: me.name });
        persist(); return { id, codigo };
      },
      watchChat(cb) { return sub(() => cb((load().chat || []).map(clone))); },
      watchClientes(cb) { return sub(() => cb(Object.values(load().clientes || {}).map(clone))); },
      watchCol(name, cb) { return sub(() => cb(Object.values(load()[name] || {}).map(clone))); },
      async addDoc(name, d) { const m = load(); m[name] = m[name] || {}; const id = uid(), t = Date.now(); m[name][id] = Object.assign(clone(d), { id, deleted: false, createdAt: t, createdBy: me.uid, createdByName: me.name, updatedAt: t, updatedBy: me.uid, updatedByName: me.name }); persist(); return { id }; },
      async patchDoc(name, id, patch) { const x = (load()[name] || {})[id]; if (!x) throw Object.assign(new Error('missing'), { code: 'missing' }); const o = clone(patch); ['id', 'createdAt', 'createdBy', 'createdByName', 'numero'].forEach(k => delete o[k]); Object.assign(x, o, { updatedAt: Date.now(), updatedBy: me.uid, updatedByName: me.name }); persist(); },
      async createServicio(d) { const m = load(); m.servicios = m.servicios || {}; const n = (m.config.nextSrv || 1); m.config.nextSrv = n + 1; const id = uid(), t = Date.now(); m.servicios[id] = Object.assign(clone(d), { id, numero: n, deleted: false, createdAt: t, createdBy: me.uid, createdByName: me.name, updatedAt: t, updatedBy: me.uid, updatedByName: me.name }); persist(); return { id, numero: n }; },
      watchUsers(cb) { return sub(() => cb(Object.entries(load().usuarios || {}).map(([id, u]) => Object.assign(clone(u), { id })))); },
      async setMine(patch) { const m = load(); m.usuarios = m.usuarios || {}; m.usuarios[me.uid] = Object.assign(m.usuarios[me.uid] || {}, clone(patch), { name: me.name }); persist(); },
      async markRead(hilo, t) { const m = load(); m.usuarios = m.usuarios || {}; const u = m.usuarios[me.uid] = m.usuarios[me.uid] || { name: me.name }; u.leido = Object.assign(u.leido || {}, { [hilo]: t }); persist(); },
      async push() {},
      async createCliente(d) { const m = load(); m.clientes = m.clientes || {}; const id = uid(), t = Date.now(); m.clientes[id] = Object.assign(clone(d), { id, deleted: false, createdAt: t, createdBy: me.uid, createdByName: me.name, updatedAt: t, updatedBy: me.uid, updatedByName: me.name }); persist(); return { id }; },
      async updateCliente(id, patch) { const c = (load().clientes || {})[id]; if (!c) throw Object.assign(new Error('missing'), { code: 'missing' }); const o = clone(patch); ['id', 'createdAt', 'createdBy', 'createdByName'].forEach(k => delete o[k]); Object.assign(c, o, { updatedAt: Date.now(), updatedBy: me.uid, updatedByName: me.name }); persist(); },
      async importClientes(list) { const m = load(); m.clientes = m.clientes || {}; const t = Date.now(); list.forEach(d => { const id = uid(); m.clientes[id] = Object.assign(clone(d), { id, deleted: false, createdAt: t, createdBy: me.uid, createdByName: me.name, updatedAt: t, updatedBy: me.uid, updatedByName: me.name }); }); persist(); return list.length; },
      async sendChat(x) { const m = load(); m.chat = m.chat || []; const id = uid(); m.chat.push({ id, t: String(x.t || ''), refs: x.refs || [], sys: !!x.sys, title: x.title || '', hilo: x.hilo || 'g', hiloLabel: x.hiloLabel || '', by: me.uid, byName: me.name, at: Date.now() }); persist(); return { id }; },
      async registerPush() {},
      async uploadFile(path, blob, onProgress) { onProgress && onProgress(1); return { url: URL.createObjectURL(blob), path }; },
      async deleteFile() {},
      watchMedia(cb) { return sub(() => cb(Object.values(load().media || {}).map(clone).sort((a, b) => b.at - a.at))); },
      async addMedia(d) { const m = load(); m.media = m.media || {}; const id = uid(); m.media[id] = Object.assign(clone(d), { id, at: Date.now(), by: me.uid, byName: me.name }); persist(); return { id }; },
      async updateMedia(id, patch) { const x = (load().media || {})[id]; if (!x) return; const o = clone(patch); ['id', 'by', 'byName', 'at'].forEach(k => delete o[k]); Object.assign(x, o); persist(); },
      async deleteMedia(x) { const m = load(); if (m.media) delete m.media[x.id]; persist(); },
      watchPlanos(cb) { return sub(() => cb(Object.values(load().planos || {}).map(clone).sort((a, b) => b.at - a.at))); },
      async addPlano(d) { const m = load(); m.planos = m.planos || {}; const id = uid(); m.planos[id] = Object.assign(clone(d), { id, deleted: false, at: Date.now(), by: me.uid, byName: me.name }); persist(); return { id }; },
      async delPlano(x) { const p = (load().planos || {})[x.id]; if (p) { Object.assign(p, { deleted: true, deletedBy: me.uid, deletedByName: me.name, deletedAt: Date.now() }); persist(); } },
      async log(tipo, accion, detalle) {
        if (!me) return; const m = load(), col = tipo === 'accion' ? 'registro' : 'accesos'; m[col] = m[col] || [];
        m[col].unshift({ id: uid(), tipo, accion, detalle: detalle || '', donde: (this.where && this.where()) || '', disp: this.device || '', rol: me.rol || '', by: me.uid, byName: me.name, at: Date.now() }); m[col] = m[col].slice(0, 800); persist();
      },
      watchLog(col, cb) { return sub(() => cb(clone(load()[col] || []))); },
      watchRoles(cb) { return sub(() => cb(Object.values(load().roles || {}).map(clone))); },
      async adminOp(a) {
        if (me.rol !== 'admin') throw new Error('Solo el admin');
        const m = load(); m.roles = m.roles || {}; const user = String(a.usuario || '').trim().toLowerCase(); if (!/^[a-z0-9._-]{3,30}$/.test(user)) throw new Error('Usuario inválido');
        const id = user + '@ferrox.app';
        m.demoPass = m.demoPass || {};
        if (a.op === 'socio') { const nu = String(a.nuevoUsuario || user).trim().toLowerCase(), nid = nu + '@ferrox.app', old = m.roles[id] || {}; delete m.roles[id]; m.roles[nid] = { id: nid, rol: 'socio', nombre: a.nombre, usuario: nu, uid: old.uid || user, activo: true, socioDe: old.socioDe || id }; persist(); return { ok: true }; }
        if (a.op === 'create') { if (!a.password || a.password.length < 6) throw new Error('La contraseña tiene que tener al menos 6 caracteres'); m.demoPass[user] = a.password; }
        if (a.op === 'password') { m.demoPass[user] = a.password; persist(); return { ok: true }; }
        m.roles[id] = Object.assign(m.roles[id] || {}, { id, rol: HL.ROLES[a.rol] ? a.rol : 'produccion', permisos: (a.permisos || []).filter(p => HL.PERM_KEYS.includes(p)), nombre: a.nombre || user, usuario: user, uid: user, activo: a.activo !== false, at: Date.now() }); persist(); return { ok: true };
      },
      async updateChapa(id, patch) {
        const c = (load().chapas || {})[id]; if (!c) throw Object.assign(new Error('missing'), { code: 'missing' });
        const o = clone(patch); ['id', 'codigo', 'createdAt', 'createdBy', 'createdByName'].forEach(k => delete o[k]);
        Object.assign(c, o, { updatedAt: Date.now(), updatedBy: me.uid, updatedByName: me.name }); persist();
      },
      watchProducts(cb) { return sub(() => cb(Object.values(ensureStock(load()).productos).map(clone).sort((a, b) => String(a.codigo).localeCompare(String(b.codigo), 'es', { numeric: true })))); },
      watchMovs(cb) { return sub(() => cb(clone(ensureStock(load()).movimientos))); },
      async createProduct(data, compra) {
        const m = ensureStock(load()); const n = Number(m.config.nextProd) || 1; m.config.nextProd = n + 1;
        const id = uid(), t = Date.now(), codigo = String(data.codigo || '').trim() || HL.prodLabel(n);
        m.productos[id] = Object.assign(clone(data), { id, codigo, moneda: data.moneda || 'USD', costo: HL.num(data.costo), precio: HL.num(data.precio), stock: 0, comprasCant: 0, comprasTotal: 0, ventasCant: 0, ajustesCant: 0,
          activo: true, version: 1, createdAt: t, createdBy: me.uid, createdByName: me.name, updatedAt: t, updatedBy: me.uid, updatedByName: me.name });
        if (compra && HL.num(compra.cantidad)) addMov(m, id, Object.assign({ tipo: 'compra' }, compra));
        persist(); return { id, codigo };
      },
      async updateProduct(id, data, baseVersion) {
        const m = ensureStock(load()), cur = m.productos[id];
        if (!cur) throw Object.assign(new Error('missing'), { code: 'missing' });
        if (baseVersion != null && cur.version !== baseVersion) throw conflictError(clone(cur));
        const o = clone(data); ['stock', 'comprasCant', 'comprasTotal', 'ventasCant', 'ajustesCant', 'costo', 'id', 'version', 'createdAt', 'createdBy', 'createdByName'].forEach(k => delete o[k]);
        Object.assign(cur, o, { version: cur.version + 1, updatedAt: Date.now(), updatedBy: me.uid, updatedByName: me.name }); persist();
      },
      async setCostBasis(id, basis) {
        const m = ensureStock(load()), p = m.productos[id]; if (!p) throw Object.assign(new Error('missing'), { code: 'missing' });
        const o = { costoRef: basis.costoRef || 'ult', costo: HL.round2(basis.costo) }; if (basis.margen != null) o.margen = HL.num(basis.margen);
        const mg = basis.margen != null ? HL.num(basis.margen) : HL.num(p.margen);
        if (mg > 0) { o.precio = HL.priceFor(o.costo, mg); o.precioFecha = new Date().toLocaleDateString('es-AR'); }
        Object.assign(p, o, { version: (p.version || 0) + 1, updatedAt: Date.now(), updatedBy: me.uid, updatedByName: me.name }); persist();
      },
      async addMovement(pid, mv) { const m = ensureStock(load()); if (!m.productos[pid]) throw Object.assign(new Error('missing'), { code: 'missing' }); addMov(m, pid, mv); persist(); },
      async voidMovement(movId) {
        const m = ensureStock(load()), mv = m.movimientos.find(x => x.id === movId); if (!mv || mv.anulado) return;
        if (mv.ref) throw new Error('Este movimiento viene de un remito: corregí o eliminá el remito');
        const p = m.productos[mv.productoId]; Object.assign(p, effect(p, mv, -1), { version: p.version + 1, updatedAt: Date.now(), updatedBy: me.uid, updatedByName: me.name });
        Object.assign(mv, { anulado: true, anuladoBy: me.uid, anuladoByName: me.name, anuladoAt: Date.now() }); persist();
      },
      async importStock(book) {
        const m = ensureStock(load()); if (Object.keys(m.productos).length) throw new Error('Ya hay productos cargados: la importación es solo para empezar.');
        const st = demoImport(book, Date.now()); m.productos = st.productos; m.movimientos = st.movimientos; m.config.nextProd = st.n + 1; persist(); return st.n;
      },
      resetDemo() { mem = seed(); persist(); },
      get me() { return me; }
    };
  }

  // Registro automático de acciones: quién cargó qué (y desde qué pantalla)
  const SL = { cotizaciones: n => 'cotización ' + HL.cotLabel(n), remitos: n => 'remito ' + HL.remLabel(n) };
  const cli = d => (d && d.cliente && (d.cliente.razon || d.cliente)) || '';
  const LOGS = {
    create: ([col, d], r) => ['Creó ' + SL[col](r && r.numero), cli(d)],
    update: ([col, , d, , ac]) => [(ac || 'Modificó') + ' · ' + SL[col](d && d.numero), [cli(d), d && d.estado ? 'estado ' + d.estado : '', d && d.deleted ? 'ELIMINADA' : ''].filter(Boolean).join(' · ')],
    createProduct: ([d], r) => ['Cargó producto ' + ((r && r.codigo) || ''), d && d.nombre],
    updateProduct: ([, d]) => ['Modificó producto', Object.keys(d || {}).map(k => HL.fieldName(k) + (typeof d[k] === 'object' ? '' : ': ' + d[k])).join(' · ')],
    setCostBasis: ([, b]) => ['Cambió costo / margen', `costo ${b.costo}${b.margen != null ? ' · margen ' + b.margen + ' %' : ''}`],
    addMovement: ([, m]) => ['Cargó ' + (m.tipo || 'movimiento'), [m.cantidad, m.precioUnit != null && m.precioUnit !== '' ? 'a ' + m.precioUnit : '', m.proveedor, m.cliente, m.nota].filter(Boolean).join(' · ')],
    voidMovement: () => ['Anuló un movimiento de stock', ''],
    createJob: ([d]) => ['Pasó a producción', [d.cotNumero ? HL.cotLabel(d.cotNumero) : '', d.cliente, d.titulo].filter(Boolean).join(' · ')],
    updateJob: ([, p]) => [p.deleted === true ? 'Quitó un trabajo de producción' : p.deleted === false ? 'Restauró un trabajo' : 'Editó un trabajo', Object.keys(p).filter(k => k !== 'deleted').map(HL.fieldName).join(', ')],
    setStage: ([, k, p]) => ['done' in p ? (p.done ? 'Terminó ' : 'Reabrió ') + HL.stageLabel(k) : 'Cambió etapas', ''],
    startStage: ([, k, h]) => ['Inició ' + HL.stageLabel(k), h ? h + ' h estimadas' : ''],
    cancelStart: ([, k]) => ['Canceló inicio de ' + HL.stageLabel(k), ''],
    addStageNote: ([, k, t]) => ['Nota en ' + HL.stageLabel(k), t],
    createChapa: ([d]) => ['Cargó chapa', [d.material, d.espesor ? d.espesor + ' mm' : ''].filter(Boolean).join(' ')],
    updateChapa: ([, p]) => ['Modificó chapa', Object.keys(p).join(', ')],
    addDoc: ([col, d]) => ['Cargó ' + ({ pedidos: 'pedido a proveedor', eventos: 'evento' }[col] || col), d.proveedor || d.titulo || ''],
    patchDoc: ([col, , p]) => ['Modificó ' + ({ servicios: 'servicio', pedidos: 'pedido', eventos: 'evento' }[col] || col), Object.keys(p).join(', ')],
    createServicio: ([d], r) => ['Creó servicio ' + HL.srvLabel(r && r.numero), d.cliente],
    createCliente: ([d]) => ['Cargó cliente', d.razon],
    updateCliente: ([, p]) => ['Modificó cliente', p.razon || Object.keys(p).join(', ')],
    addMedia: ([d]) => ['Subió ' + (d.tipo === 'video' ? 'un video' : 'una foto'), d.jobLabel || d.docLabel || ''],
    deleteMedia: () => ['Borró una foto / video', ''],
    addPlano: ([d]) => ['Subió plano', [d.nombre, d.label].filter(Boolean).join(' · ')],
    delPlano: ([x]) => ['Quitó plano', x && x.nombre],
    saveConfig: ([p]) => ['Cambió ajustes', Object.keys(p).join(', ')],
    adminOp: ([a]) => ['Usuarios: ' + ({ create: 'creó', update: 'modificó', password: 'cambió la contraseña de' }[a.op] || a.op) + ' ' + a.usuario, a.rol || '']
  };
  function withLog(st) {
    Object.keys(LOGS).forEach(k => {
      const f = st[k]; if (typeof f !== 'function') return;
      st[k] = async function (...a) { const r = await f.apply(st, a); try { const [ac, det] = LOGS[k](a, r); st.log('accion', ac, det); } catch (e) {} return r; };
    });
    return st;
  }
  root.HornStore = { create(cfg) { return withLog(cfg && cfg.firebase && root.firebase ? FirebaseStore(cfg) : DemoStore()); }, DEFAULT_CONFIG };
})(this);
