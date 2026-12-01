const Xlsx = (() => {
  const enc = new TextEncoder();
  const table = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(bytes) { let c = 0xFFFFFFFF; for (let i = 0; i < bytes.length; i++) c = table[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  const esc = v => String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function colName(i) { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function sheetXml(rows) {
    const width = rows.reduce((m, r) => Math.max(m, r.length), 1);
    const cols = Array.from({ length: width }, (_, c) => { const w = Math.min(60, Math.max(8, ...rows.slice(0, 300).map(r => String(r[c] ?? '').length + 2))); return '<col min="' + (c + 1) + '" max="' + (c + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('');
    const body = rows.map((r, i) => '<row r="' + (i + 1) + '">' + r.map((v, c) => {
      const ref = colName(c) + (i + 1);
      const style = i === 0 ? ' s="1"' : '';
      if (typeof v === 'number' && Number.isFinite(v)) return '<c r="' + ref + '"' + style + '><v>' + v + '</v></c>';
      if (v === null || v === undefined || v === '') return '';
      return '<c r="' + ref + '" t="inlineStr"' + style + '><is><t xml:space="preserve">' + esc(String(v).slice(0, 32000)) + '</t></is></c>';
    }).join('') + '</row>').join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0" rightToLeft="1"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' + cols + '</cols><sheetData>' + body + '</sheetData></worksheet>';
  }
  function zip(files) {
    const parts = [], central = [];
    let offset = 0;
    const u16 = n => [n & 255, (n >>> 8) & 255], u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
    for (const f of files) {
      const name = enc.encode(f.name), data = enc.encode(f.data), crc = crc32(data);
      const head = new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0)]);
      parts.push(head, name, data);
      central.push(new Uint8Array([0x50, 0x4b, 0x01, 0x02, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset)]), name);
      offset += head.length + name.length + data.length;
    }
    const size = central.reduce((m, b) => m + b.length, 0);
    const end = new Uint8Array([0x50, 0x4b, 0x05, 0x06, ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(size), ...u32(offset), ...u16(0)]);
    return new Blob([...parts, ...central, end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function safeName(n, used) { let s = String(n || 'Sheet').replace(/[\[\]:*?/\\]/g, ' ').slice(0, 31).trim() || 'Sheet'; let x = s, i = 2; while (used.has(x)) x = s.slice(0, 28) + ' ' + i++; used.add(x); return x; }
  function build(sheets) {
    const used = new Set();
    const list = sheets.map(s => ({ name: safeName(s.name, used), rows: s.rows }));
    const files = [
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + list.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>' + list.map((s, i) => '<sheet name="' + esc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + list.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rId' + (list.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { name: 'xl/styles.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE0F7FE"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' },
      ...list.map((s, i) => ({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: sheetXml(s.rows) }))
    ];
    return zip(files);
  }
  function save(name, sheets) {
    const url = URL.createObjectURL(build(sheets));
    const a = document.createElement('a');
    a.href = url; a.download = name.endsWith('.xlsx') ? name : name + '.xlsx';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 8000);
  }
  async function inflate(data) {
    const stream = new Response(data).body.pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  function unzip(buf) {
    const u8 = new Uint8Array(buf), dv = new DataView(buf), dec = new TextDecoder();
    let end = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) throw new Error('zip');
    const files = new Map();
    let p = dv.getUint32(end + 16, true);
    for (let n = dv.getUint16(end + 10, true); n > 0; n--) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('zip');
      const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
      const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
      files.set(name, { method, data: u8.subarray(start, start + size) });
      p += 46 + nl + xl + cl;
    }
    return async name => {
      const f = files.get(name);
      if (!f) return null;
      if (f.method === 0) return dec.decode(f.data);
      if (f.method === 8) return dec.decode(await inflate(f.data));
      throw new Error('zip');
    };
  }
  const xml = t => new DOMParser().parseFromString(t, 'application/xml');
  const tags = (el, name) => [...el.getElementsByTagName(name)];
  const colIndex = ref => { const m = /^([A-Z]+)/.exec(ref || ''); if (!m) return -1; let n = 0; for (const ch of m[1]) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  async function read(file) {
    const get = unzip(await file.arrayBuffer());
    const wbText = await get('xl/workbook.xml');
    if (!wbText) throw new Error('xlsx');
    const wb = xml(wbText);
    const rels = new Map();
    const relText = await get('xl/_rels/workbook.xml.rels');
    if (relText) tags(xml(relText), 'Relationship').forEach(r => rels.set(r.getAttribute('Id'), r.getAttribute('Target') || ''));
    const shared = [];
    const sst = await get('xl/sharedStrings.xml');
    if (sst) tags(xml(sst), 'si').forEach(si => shared.push(tags(si, 't').map(t => t.textContent).join('')));
    const out = [];
    const list = tags(wb, 'sheet');
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const target = rels.get(s.getAttribute('r:id')) || 'worksheets/sheet' + (i + 1) + '.xml';
      const path = target.startsWith('/') ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '');
      const text = await get(path);
      if (!text) continue;
      const rows = [];
      tags(xml(text), 'row').forEach((row, ri) => {
        const at = Number(row.getAttribute('r')) - 1;
        const r = [];
        let next = 0;
        tags(row, 'c').forEach(c => {
          const ci = colIndex(c.getAttribute('r'));
          const col = ci === -1 ? next : ci;
          next = col + 1;
          const t = c.getAttribute('t') || 'n';
          const v = tags(c, 'v')[0];
          let val = '';
          if (t === 'inlineStr') val = tags(c, 't').map(x => x.textContent).join('');
          else if (t === 's') val = v ? shared[Number(v.textContent)] ?? '' : '';
          else if (t === 'b') val = v ? v.textContent === '1' : '';
          else if (t === 'str' || t === 'e') val = v ? v.textContent : '';
          else val = v && v.textContent !== '' ? Number(v.textContent) : '';
          r[col] = val;
        });
        for (let k = 0; k < r.length; k++) if (r[k] === undefined) r[k] = '';
        rows[Number.isInteger(at) && at >= 0 ? at : ri] = r;
      });
      for (let k = 0; k < rows.length; k++) if (!rows[k]) rows[k] = [];
      out.push({ name: s.getAttribute('name') || '', rows });
    }
    return out;
  }
  return { build, save, read, crc32 };
})();
