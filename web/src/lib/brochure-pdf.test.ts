import assert from 'node:assert/strict';
import test from 'node:test';
import { inflateSync } from 'node:zlib';
import { PDFDocument } from 'pdf-lib';
import { buildLuxuryBrochurePdf, luxuryBrochureFilename, sanitizePdfText } from './brochure-pdf.ts';

const HOUSES = ['river', 'ranch', 'lindon', 'all'] as const;
const DIRTY = '\u201CHello\u201D \u2014 family\u2019s \u2018week\u2019 \u2022 canyon';
const FORBIDDEN = [/door\s*code/i, /wifi password/i, /801-/, /book now/i, /instantly book/i, /pay now/i];

function unescapePdfLiteral(value: string): string {
  return value
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\([()\\])/g, '$1')
    .replace(/\\([0-7]{1,3})/g, (_, oct: string) => String.fromCharCode(Number.parseInt(oct, 8)));
}

/** pdf-lib flate-compresses page streams. Inflate them, then read the text literals. */
function pdfLiteralText(bytes: Uint8Array): string {
  const raw = Buffer.from(bytes);
  const chunks: string[] = [];
  const re = /\((?:\\.|[^\\)])*\)/g;
  let cursor = 0;
  while (cursor < raw.length) {
    const idx = raw.indexOf('stream', cursor);
    if (idx < 0) break;
    const prev = idx > 0 ? raw[idx - 1] : 0;
    if (prev !== 0x0a && prev !== 0x0d && prev !== 0x20) {
      cursor = idx + 6;
      continue;
    }
    let dataStart = idx + 6;
    if (raw[dataStart] === 0x0d && raw[dataStart + 1] === 0x0a) dataStart += 2;
    else if (raw[dataStart] === 0x0a || raw[dataStart] === 0x0d) dataStart += 1;
    const dict = raw.subarray(Math.max(0, idx - 240), idx).toString('latin1');
    const lengthMatch = dict.match(/\/Length\s+(\d+)/);
    if (!lengthMatch) {
      cursor = dataStart;
      continue;
    }
    const length = Number(lengthMatch[1]);
    const slice = raw.subarray(dataStart, dataStart + length);
    let decoded: Buffer = slice;
    if (dict.includes('/FlateDecode')) {
      try {
        decoded = inflateSync(slice);
      } catch {
        cursor = dataStart + length;
        continue;
      }
    }
    const source = decoded.toString('latin1');
    for (const match of source.matchAll(re)) chunks.push(unescapePdfLiteral(match[0].slice(1, -1)));
    for (const match of source.matchAll(/<([0-9A-Fa-f]+)>/g)) {
      const hex = match[1] ?? '';
      if (hex.length < 4 || hex.length % 2 !== 0) continue;
      let decodedHex = '';
      for (let i = 0; i < hex.length; i += 2) {
        decodedHex += String.fromCharCode(Number.parseInt(hex.slice(i, i + 2), 16));
      }
      if (/[A-Za-z]/.test(decodedHex)) chunks.push(decodedHex);
    }
    cursor = dataStart + length;
  }
  return chunks.join('\n');
}

test('sanitizePdfText maps smart quotes, em dashes, and curly apostrophes to ASCII', () => {
  assert.equal(sanitizePdfText(DIRTY), '"Hello" - family\'s \'week\' * canyon');
  assert.equal(/[^\x20-\x7E]/.test(sanitizePdfText(DIRTY)), false);
});

test('luxury lookbooks are real multi-page PDFs with no secrets or instant-booking copy', async () => {
  for (const house of HOUSES) {
    const bytes = await buildLuxuryBrochurePdf({
      house,
      preparedFor: `Johnson ${DIRTY}`,
      tripStart: '2027-06-18',
      tripEnd: '2027-06-21',
      track: 'reunion-celebration',
      assignments: [{ room: 'Master bedroom', guests: `Alex ${DIRTY}` }],
    });
    assert.equal(Buffer.from(bytes.subarray(0, 5)).toString('ascii'), '%PDF-', house);
    assert.ok(bytes.byteLength > 0, house);
    const pdf = await PDFDocument.load(bytes);
    const pages = pdf.getPageCount();
    assert.ok(pages >= 3 && pages <= 16, `${house} pages ${pages}`);
    const text = pdfLiteralText(bytes);
    assert.match(text, /UTAH MOUNTAIN LUXURY/, house);
    assert.match(text, /Does not hold dates and nothing is charged/, house);
    assert.match(text, /family's/, house);
    assert.equal(text.includes('\u2014'), false, house);
    assert.equal(text.includes('\u2019'), false, house);
    for (const pattern of FORBIDDEN) {
      assert.equal(pattern.test(text), false, `${house} text ${pattern.source}`);
    }
    assert.equal(luxuryBrochureFilename(house), `utah-mountain-luxury-${house}-lookbook.pdf`);
  }
});
