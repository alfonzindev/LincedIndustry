import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { getConfig, session } from './store';
import type { Cliente, Comprobante, Cotizacion, Producto, Venta } from './types';
import { fmtDate, fmtDateTime, money, num } from './format';

type RGB = [number, number, number];
const NAVY: RGB = [6, 25, 54];
const BRASS: RGB = [32, 202, 235];
const SOFT: RGB = [226, 248, 255];

function cabecera(doc: jsPDF, titulo: string, subtitulo?: string) {
  const cfg = getConfig();
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor(...NAVY); doc.rect(0, 0, w, 26, 'F');
  doc.setFillColor(...BRASS); doc.rect(0, 26, w, 1.2, 'F');
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(14);
  doc.text(cfg.razonSocial, 14, 12);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
  doc.text(`RUC ${cfg.ruc}  ·  ${cfg.direccion}`, 14, 19);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
  doc.text(titulo, w - 14, 12, { align: 'right' });
  if (subtitulo) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(subtitulo, w - 14, 19, { align: 'right' }); }
  doc.setTextColor(22, 32, 46);
}

function pie(doc: jsPDF) {
  const n = doc.getNumberOfPages();
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setDrawColor(225, 229, 235); doc.line(14, h - 14, w - 14, h - 14);
    doc.setFontSize(8); doc.setTextColor(95, 107, 124);
    doc.text(`LincedIndustry ERP  ·  Generado el ${fmtDateTime(new Date().toISOString())} por ${session.user}`, 14, h - 9);
    doc.text(`Página ${i} de ${n}`, w - 14, h - 9, { align: 'right' });
  }
}

export interface ReporteData {
  titulo: string; subtitulo?: string; columnas: string[]; filas: (string | number)[][];
  resumen?: [string, string][]; derecha?: number[]; horizontal?: boolean; archivo: string;
}

function buildReportePDF(r: ReporteData) {
  const doc = new jsPDF({ orientation: r.horizontal ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  cabecera(doc, r.titulo, r.subtitulo);
  let y = 36;
  if (r.resumen?.length) {
    const w = doc.internal.pageSize.getWidth() - 28;
    const cw = w / r.resumen.length;
    doc.setFillColor(...SOFT); doc.rect(14, y, w, 16, 'F');
    r.resumen.forEach(([k, v], i) => {
      doc.setFontSize(8); doc.setTextColor(95, 107, 124); doc.text(k, 18 + i * cw, y + 6);
      doc.setFontSize(12); doc.setFont('helvetica', 'bold'); doc.setTextColor(...NAVY); doc.text(v, 18 + i * cw, y + 12.5);
      doc.setFont('helvetica', 'normal');
    });
    y += 22;
  }
  const alignRight: Record<number, { halign: 'right' }> = {};
  (r.derecha ?? []).forEach((i) => (alignRight[i] = { halign: 'right' }));
  autoTable(doc, {
    startY: y, head: [r.columnas], body: r.filas.map((f) => f.map(String)),
    styles: { fontSize: 8.5, cellPadding: 2.2, textColor: [22, 32, 46] },
    headStyles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [247, 248, 250] },
    columnStyles: alignRight, margin: { left: 14, right: 14, bottom: 18 },
    didParseCell: (d) => { if (d.section === 'head' && alignRight[d.column.index]) d.cell.styles.halign = 'right'; },
  });
  pie(doc);
  return doc;
}

export function reportePDF(r: ReporteData) { buildReportePDF(r).save(r.archivo); }
export function reportePDFBlob(r: ReporteData): Blob { return buildReportePDF(r).output('blob'); }

function buildComprobantePDF(c: Comprobante, v: Venta, cli: Cliente | undefined, productos: Producto[]) {
  const cfg = getConfig();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  cabecera(doc, c.tipo === 'factura' ? 'FACTURA INTERNA' : 'BOLETA INTERNA', c.numero);
  if (c.estado === 'anulado') { doc.setTextColor(155, 44, 44); doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text('DOCUMENTO ANULADO', w / 2, 36, { align: 'center' }); doc.setTextColor(22, 32, 46); }
  doc.setFontSize(9);
  const datos: [string, string][] = [
    ['Cliente', cli?.nombre ?? '—'], [cli?.tipoDoc ?? 'Documento', cli?.numDoc ?? '—'],
    ['Dirección', cli?.direccion ?? '—'], ['Fecha de emisión', fmtDate(v.fecha)],
    ['Condición de pago', v.formaPago === 'credito' ? `Crédito a ${v.diasCredito} días` : 'Contado'], ['Venta interna', v.numero],
  ];
  let y = 44;
  datos.forEach(([k, val], i) => {
    const x = i % 2 === 0 ? 14 : w / 2 + 4;
    doc.setFont('helvetica', 'bold'); doc.text(k + ':', x, y); doc.setFont('helvetica', 'normal'); doc.text(val, x + 34, y);
    if (i % 2 === 1) y += 6;
  });
  autoTable(doc, {
    startY: y + 4, head: [['Cant.', 'Código', 'Descripción', 'P. unit.', 'Importe']],
    body: v.items.map((l) => {
      const p = productos.find((x) => x.id === l.productoId);
      return [num(l.cantidad), p?.sku ?? '', p?.nombre ?? '', money(l.precio), money(l.cantidad * l.precio)];
    }),
    styles: { fontSize: 9, cellPadding: 2.4 }, headStyles: { fillColor: NAVY, textColor: 255 },
    columnStyles: { 0: { halign: 'right', cellWidth: 18 }, 3: { halign: 'right' }, 4: { halign: 'right' } },
    didParseCell: (d) => { if (d.section === 'head' && [0, 3, 4].includes(d.column.index)) d.cell.styles.halign = 'right'; },
    margin: { left: 14, right: 14 },
  });
  let fy = (doc as any).lastAutoTable.finalY + 8;
  const x = w - 14;
  doc.setFontSize(10);
  doc.text('Subtotal', x - 60, fy); doc.text(money(v.subtotal), x, fy, { align: 'right' }); fy += 6;
  doc.text(`IGV (${cfg.igv}%)`, x - 60, fy); doc.text(money(v.igv), x, fy, { align: 'right' }); fy += 6;
  if (v.costoEnvio && v.costoEnvio > 0) {
    doc.text('Costo de envío', x - 60, fy); doc.text(money(v.costoEnvio), x, fy, { align: 'right' }); fy += 6;
  }
  doc.setDrawColor(...BRASS); doc.line(x - 60, fy, x, fy); fy += 6;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...NAVY);
  doc.text('TOTAL', x - 60, fy); doc.text(money(v.total), x, fy, { align: 'right' });
  doc.setTextColor(95, 107, 124); doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
  doc.text('Documento de representación interna. No tiene validez tributaria ni sustituye un comprobante electrónico autorizado por SUNAT.', 14, fy + 14);
  pie(doc);
  return doc;
}

export function comprobantePDF(c: Comprobante, v: Venta, cli: Cliente | undefined, productos: Producto[]) { buildComprobantePDF(c, v, cli, productos).save(`${c.numero}.pdf`); }
export function comprobantePDFBlob(c: Comprobante, v: Venta, cli: Cliente | undefined, productos: Producto[]): Blob { return buildComprobantePDF(c, v, cli, productos).output('blob'); }

function buildCotizacionPDF(cot: Cotizacion, cli: Cliente | undefined, productos: Producto[]) {
  const cfg = getConfig();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  cabecera(doc, 'COTIZACIÓN COMERCIAL', cot.numero);
  if (cot.estado === 'anulada') {
    doc.setTextColor(155, 44, 44); doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
    doc.text('COTIZACIÓN ANULADA', w / 2, 36, { align: 'center' }); doc.setTextColor(22, 32, 46);
  } else if (cot.estado === 'convertida') {
    doc.setTextColor(16, 120, 60); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5);
    doc.text(`COTIZACIÓN CONVERTIDA A VENTA (${cot.ventaNumero ?? 'EMITIDA'})`, w / 2, 36, { align: 'center' }); doc.setTextColor(22, 32, 46);
  }

  doc.setFontSize(9);
  const datos: [string, string][] = [
    ['Cliente', cli?.nombre ?? '—'],
    [cli?.tipoDoc ?? 'Documento', cli?.numDoc ?? '—'],
    ['Dirección', cli?.direccion ?? '—'],
    ['Fecha de emisión', fmtDate(cot.fecha)],
    ['Validez de la oferta', '15 días calendario'],
    ['Estado comercial', cot.estado === 'convertida' ? `Convertida (${cot.ventaNumero ?? ''})` : cot.estado === 'anulada' ? 'Anulada' : 'Pendiente'],
  ];
  let y = 44;
  datos.forEach(([k, val], i) => {
    const x = i % 2 === 0 ? 14 : w / 2 + 4;
    doc.setFont('helvetica', 'bold'); doc.text(k + ':', x, y);
    doc.setFont('helvetica', 'normal'); doc.text(val, x + 34, y);
    if (i % 2 === 1) y += 6;
  });

  autoTable(doc, {
    startY: y + 4,
    head: [['Cant.', 'Código', 'Descripción', 'P. unit.', 'Importe']],
    body: cot.items.map((l) => {
      const p = productos.find((x) => x.id === l.productoId);
      return [num(l.cantidad), p?.sku ?? '', p?.nombre ?? '', money(l.precio), money(l.cantidad * l.precio)];
    }),
    styles: { fontSize: 9, cellPadding: 2.4 },
    headStyles: { fillColor: NAVY, textColor: 255 },
    columnStyles: { 0: { halign: 'right', cellWidth: 18 }, 3: { halign: 'right' }, 4: { halign: 'right' } },
    didParseCell: (d) => { if (d.section === 'head' && [0, 3, 4].includes(d.column.index)) d.cell.styles.halign = 'right'; },
    margin: { left: 14, right: 14 },
  });

  let fy = (doc as any).lastAutoTable.finalY + 8;
  const x = w - 14;
  doc.setFontSize(10);
  doc.text('Subtotal', x - 60, fy); doc.text(money(cot.subtotal), x, fy, { align: 'right' }); fy += 6;
  doc.text(`IGV (${cfg.igv}%)`, x - 60, fy); doc.text(money(cot.igv), x, fy, { align: 'right' }); fy += 6;
  if (cot.costoEnvio > 0) {
    doc.text('Costo de envío', x - 60, fy); doc.text(money(cot.costoEnvio), x, fy, { align: 'right' }); fy += 6;
  }
  doc.setDrawColor(...BRASS); doc.line(x - 60, fy, x, fy); fy += 6;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...NAVY);
  doc.text('TOTAL COTIZADO', x - 60, fy); doc.text(money(cot.total), x, fy, { align: 'right' });

  if (cot.observaciones) {
    fy += 10;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...NAVY);
    doc.text('Observaciones comerciales:', 14, fy);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(60, 70, 85);
    doc.text(cot.observaciones, 14, fy + 5, { maxWidth: w - 28 });
    fy += 12;
  }

  doc.setTextColor(95, 107, 124); doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
  doc.text('Documento de propuesta comercial informativa. Esta cotización no constituye comprobante de pago ni reserva de stock hasta su emisión formal.', 14, fy + 12);
  pie(doc);
  return doc;
}

export function cotizacionPDF(cot: Cotizacion, cli: Cliente | undefined, productos: Producto[]) {
  buildCotizacionPDF(cot, cli, productos).save(`${cot.numero}.pdf`);
}

export function cotizacionPDFBlob(cot: Cotizacion, cli: Cliente | undefined, productos: Producto[]): Blob {
  return buildCotizacionPDF(cot, cli, productos).output('blob');
}

