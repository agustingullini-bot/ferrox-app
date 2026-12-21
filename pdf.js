// Ferrox Hornero — PDF generation (jsPDF). Cotización y Remito (Original + Duplicado).
(function (root) {
  const HL = root.HL;
  const BRAND = [123, 28, 42], RED = [161, 25, 22], INK = [25, 25, 25], GREY = [110, 110, 110], LIGHT = [242, 242, 242];
  const LOGO_W = 70, LOGO_H = 70 * 97 / 620;

  function bar(doc, x, y, w, text) {
    doc.setFillColor(...BRAND); doc.rect(x, y, w, 7, 'F');
    doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(9);
    doc.text(text, x + 3, y + 4.9);
    doc.setTextColor(...INK);
  }
  function field(doc, label, value, x, y, w) {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...GREY);
    doc.text(label, x, y);
    const lw = doc.getTextWidth(label) + 2;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(...INK);
    const lines = doc.splitTextToSize(String(value || '—'), Math.max(10, w - lw));
    doc.text(lines[0] || '', x + lw, y);
  }
  function footer(doc, text, pageW, pageH) {
    doc.setDrawColor(...BRAND); doc.setLineWidth(0.4); doc.line(15, pageH - 18, pageW - 15, pageH - 18);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...GREY);
    doc.text(doc.splitTextToSize(text || '', pageW - 30), pageW / 2, pageH - 13, { align: 'center' });
  }

  /* ---------- Cotización ---------- */
  function quotePDF(q, cfg) {
    const { jsPDF } = root.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const W = 210, H = 297, M = 15, CW = W - 2 * M;
    const t = HL.quoteTotals(q, cfg.iva);
    const mon = q.moneda;
    const header = () => {
      try { doc.addImage(root.FERROX_LOGO, 'PNG', M, 12, LOGO_W, LOGO_H); } catch (e) {}
      doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setTextColor(...BRAND);
      doc.text('COTIZACIÓN', W - M, 18, { align: 'right' });
      doc.setFontSize(12); doc.setTextColor(...RED);
      doc.text(HL.cotLabel(q.numero), W - M, 25, { align: 'right' });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...GREY);
      doc.text('Fecha: ' + HL.fmtDate(HL.todayISO(new Date(q.createdAt || Date.now()))) + '   ·   Moneda: ' + (mon === 'USD' ? 'Dólares (US$)' : 'Pesos ($)'), W - M, 30.5, { align: 'right' });
    };
    header();
    let y = 38;
    bar(doc, M, y, CW, 'DATOS DEL CLIENTE'); y += 12;
    const c = q.cliente || {}, half = CW / 2;
    field(doc, 'Empresa / Razón Social:', c.razon, M, y, CW); y += 6;
    field(doc, 'CUIT:', c.cuit, M, y, half - 4); field(doc, 'Contacto:', c.contacto, M + half, y, half); y += 6;
    field(doc, 'Tel / WhatsApp:', c.tel, M, y, half - 4); field(doc, 'E-mail:', c.email, M + half, y, half); y += 6;
    field(doc, 'Dirección:', c.direccion, M, y, half - 4); field(doc, 'Localidad:', c.localidad, M + half, y, half); y += 8;

    bar(doc, M, y, CW, 'DETALLE DE SERVICIOS'); y += 7;
    // columns
    const cols = [{ k: '#', w: 9 }, { k: 'Descripción', w: 78 }, { k: 'Unidad', w: 20 }, { k: 'Cant.', w: 16, r: 1 }, { k: 'P. Unit.', w: 28, r: 1 }, { k: 'Subtotal', w: 29, r: 1 }];
    const drawHead = () => {
      doc.setFillColor(...LIGHT); doc.rect(M, y, CW, 7, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...INK);
      let x = M; cols.forEach(col => { doc.text(col.k, col.r ? x + col.w - 2 : x + 2, y + 4.8, col.r ? { align: 'right' } : {}); x += col.w; });
      y += 7;
    };
    drawHead();
    const vw = HL.quoteView(q), items = vw.items.filter(it => String(it.desc || '').trim() || HL.num(it.precio)).concat(vw.extra ? [vw.extra] : []);
    items.forEach((it, i) => {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
      const d1 = doc.splitTextToSize(String(it.desc || ''), cols[1].w - 4);
      doc.setFontSize(8);
      const d2 = it.material ? doc.splitTextToSize('Material: ' + it.material, cols[1].w - 4) : [];
      const h = Math.max(7, 2.5 + d1.length * 4 + d2.length * 3.6 + 1.5);
      if (y + h > H - 70) { doc.addPage(); header(); y = 38; drawHead(); }
      let x = M;
      doc.setFontSize(9); doc.setTextColor(...INK);
      doc.text(String(i + 1), x + 2, y + 4.8); x += cols[0].w;
      doc.text(d1, x + 2, y + 4.8);
      if (d2.length) { doc.setFontSize(8); doc.setTextColor(...GREY); doc.text(d2, x + 2, y + 4.8 + d1.length * 4); doc.setTextColor(...INK); doc.setFontSize(9); }
      x += cols[1].w;
      doc.text(String(it.unidad || ''), x + 2, y + 4.8); x += cols[2].w;
      doc.text(HL.fmtQty(it.cantidad), x + cols[3].w - 2, y + 4.8, { align: 'right' }); x += cols[3].w;
      doc.text(HL.money(HL.num(it.precio), mon), x + cols[4].w - 2, y + 4.8, { align: 'right' }); x += cols[4].w;
      doc.text(HL.money(HL.num(it.cantidad) * HL.num(it.precio), mon), x + cols[5].w - 2, y + 4.8, { align: 'right' });
      y += h;
      doc.setDrawColor(220); doc.setLineWidth(0.2); doc.line(M, y, M + CW, y);
    });
    // totals
    y += 4;
    const tx = M + CW - 75;
    const row = (label, val, bold) => {
      doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(bold ? 12 : 9.5);
      doc.setTextColor(...(bold ? BRAND : INK));
      doc.text(label, tx, y); doc.text(val, M + CW - 2, y, { align: 'right' }); y += bold ? 7 : 5.5;
    };
    row('Subtotal servicios:', HL.money(t.subtotal, mon));
    if (t.descuento) row('Descuento / Ajuste:', '- ' + HL.money(t.descuento, mon));
    if (t.conIva) row(`IVA (${cfg.iva}%):`, HL.money(t.iva, mon)); else row('IVA:', 'No incluido');
    doc.setDrawColor(...BRAND); doc.setLineWidth(0.5); doc.line(tx, y - 3, M + CW, y - 3); y += 2;
    row(t.conIva ? 'TOTAL:' : 'TOTAL (sin IVA):', HL.money(t.total, mon), true);
    y += 3;
    const k = q.cond || {};
    if (y > H - 70) { doc.addPage(); header(); y = 38; }
    bar(doc, M, y, CW, 'CONDICIONES'); y += 12;
    field(doc, 'Forma de pago:', k.pago, M, y, half - 4); field(doc, 'Seña requerida:', k.sena, M + half, y, half); y += 6;
    field(doc, 'Plazo estimado:', k.plazo, M, y, half - 4); field(doc, 'Lugar de entrega:', k.lugar, M + half, y, half); y += 6;
    field(doc, 'Flete:', k.flete, M, y, CW); y += 8;
    if (String(q.obs || '').trim()) {
      bar(doc, M, y, CW, 'OBSERVACIONES'); y += 11;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
      const lines = doc.splitTextToSize(q.obs, CW - 4);
      doc.text(lines.slice(0, 14), M + 2, y);
    }
    const n = doc.getNumberOfPages();
    for (let p = 1; p <= n; p++) { doc.setPage(p); footer(doc, (cfg.pieCot || '') + (n > 1 ? `   ·   Página ${p} de ${n}` : ''), W, H); }
    return { doc, filename: `${HL.cotLabel(q.numero)}${q.cliente && q.cliente.razon ? '_' + HL.cleanFileName(q.cliente.razon) : ''}.pdf` };
  }

  /* ---------- Remito (mismo formato que Remito_Ferrox.xlsm) ---------- */
  function remitoPDF(r, cfg) {
    const { jsPDF } = root.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const W = 210, H = 297, M = 15, CW = W - 2 * M;
    const items = (r.items || []).filter(it => String(it.desc || '').trim() || String(it.cant || '').trim());
    const minRows = 8;
    ['ORIGINAL', 'DUPLICADO'].forEach((copia, pi) => {
      if (pi) doc.addPage();
      try { doc.addImage(root.FERROX_LOGO, 'PNG', M, 12, LOGO_W, LOGO_H); } catch (e) {}
      doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.setTextColor(...BRAND);
      doc.text('REMITO', W - M - 34, 19, { align: 'right' });
      doc.setFillColor(...BRAND); doc.rect(W - M - 31, 13, 31, 8, 'F');
      doc.setTextColor(255); doc.setFontSize(9); doc.text(copia, W - M - 15.5, 18.3, { align: 'center' });
      doc.setFont('helvetica', 'italic'); doc.setFontSize(8.5); doc.setTextColor(...GREY);
      doc.text('Documento no válido como factura', W - M, 26, { align: 'right' });
      // N° + fecha
      let y = 33;
      doc.setDrawColor(...BRAND); doc.setLineWidth(0.4);
      doc.rect(M, y, CW / 2 - 2, 15); doc.rect(M + CW / 2 + 2, y, CW / 2 - 2, 15);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...GREY);
      doc.text('N° REMITO', M + 3, y + 5); doc.text('Fecha de entrega:', M + CW / 2 + 5, y + 5);
      doc.setFontSize(14); doc.setTextColor(...RED); doc.text(HL.remLabel(r.numero), M + 3, y + 12);
      doc.setTextColor(...INK); doc.setFontSize(12); doc.text(HL.fmtDate(r.fecha) || '', M + CW / 2 + 5, y + 12);
      y += 21;
      bar(doc, M, y, CW, 'DATOS DEL CLIENTE'); y += 12;
      const c = r.cliente || {}, half = CW / 2;
      field(doc, 'Empresa / Razón Social:', c.razon, M, y, CW); y += 6.5;
      field(doc, 'CUIT:', c.cuit, M, y, half - 4); field(doc, 'Localidad:', c.localidad, M + half, y, half); y += 6.5;
      field(doc, 'Dirección de entrega:', c.direccion, M, y, half - 4); field(doc, 'Transporte:', r.transporte, M + half, y, half); y += 6.5;
      if (r.cotRef) { field(doc, 'Ref. cotización:', r.cotRef, M, y, half); y += 6.5; }
      y += 2;
      bar(doc, M, y, CW, 'DETALLE DE LA ENTREGA'); y += 7;
      const cI = 18, cQ = 38, cD = CW - cI - cQ;
      doc.setFillColor(...LIGHT); doc.rect(M, y, CW, 7, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...INK);
      doc.text('ÍTEM', M + cI / 2, y + 4.8, { align: 'center' }); doc.text('DESCRIPCIÓN DEL PRODUCTO', M + cI + 2, y + 4.8); doc.text('CANTIDAD', M + cI + cD + cQ / 2, y + 4.8, { align: 'center' });
      y += 7;
      const rows = Math.max(minRows, items.length);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
      const rowH = rows > 12 ? 6 : 7.5;
      for (let i = 0; i < rows; i++) {
        const it = items[i] || {};
        doc.setDrawColor(200); doc.setLineWidth(0.2); doc.rect(M, y, cI, rowH); doc.rect(M + cI, y, cD, rowH); doc.rect(M + cI + cD, y, cQ, rowH);
        doc.setTextColor(...INK);
        if (it.item) doc.text(String(it.item), M + cI / 2, y + rowH - 2.3, { align: 'center' });
        if (it.desc) doc.text(doc.splitTextToSize(String(it.desc), cD - 4)[0], M + cI + 2, y + rowH - 2.3);
        if (it.cant) doc.text(doc.splitTextToSize(String(it.cant), cQ - 4)[0], M + cI + cD + cQ / 2, y + rowH - 2.3, { align: 'center' });
        y += rowH;
      }
      // firmas
      y = Math.max(y + 22, H - 62);
      doc.setDrawColor(...INK); doc.setLineWidth(0.3);
      doc.line(M + 5, y, M + 75, y); doc.line(W - M - 85, y, W - M - 5, y);
      doc.setFontSize(8.5); doc.setTextColor(...GREY);
      doc.text('Firma y aclaración (entrega)', M + 40, y + 5, { align: 'center' });
      doc.text('Firma, aclaración y DNI (recepción conforme)', W - M - 45, y + 5, { align: 'center' });
      footer(doc, cfg.emisor, W, H);
    });
    return { doc, filename: `Remito_${HL.remLabel(r.numero)}${r.cliente && r.cliente.razon ? '_' + HL.cleanFileName(r.cliente.razon) : ''}.pdf` };
  }

  root.HornPDF = { quotePDF, remitoPDF };
})(this);
