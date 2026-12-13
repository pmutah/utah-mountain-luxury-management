import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib';
import { CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map';
import { houseFacts, houseProfile } from './house-catalog';
import { publicHouse } from './house-page';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import { CURATED_TRACKS, generateUtahItinerary, type ItineraryTrackId } from './itinerary-studio';
import type { HouseId } from './market/types';
import { computeMountainLight } from './mountain-alpenglow';

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN_X = 46;
const BOTTOM = 56;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const SAMPLE_DATE = '2027-06-18';
const ORIGIN = 'https://wilhite-portfolio.pages.dev';
const FOOTER =
  'Prepared for trip planning only. Does not hold dates and nothing is charged. Request dates direct at Utah Mountain Luxury.';

const PINE = rgb(7 / 255, 17 / 255, 15 / 255);
const GOLD = rgb(212 / 255, 181 / 255, 106 / 255);
const GOLD_INK = rgb(140 / 255, 107 / 255, 47 / 255);
const CREAM = rgb(246 / 255, 241 / 255, 234 / 255);
const INK = rgb(28 / 255, 43 / 255, 39 / 255);
const MUTED = rgb(94 / 255, 111 / 255, 106 / 255);
const PAPER = rgb(1, 0.992, 0.973);

type Ink = ReturnType<typeof rgb>;

const HOUSES: readonly HouseId[] = ['river', 'ranch', 'lindon'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** Phrases that must never appear in a guest lookbook. */
const LEAK =
  /door\s*code|wi-?fi\s*password|wifi\s*password|801-|book now|instantly book|pay now|\$\s?\d/i;

export type BrochureAssignment = {
  room: string;
  guests: string;
};

export type LuxuryBrochureOptions = {
  house: HouseId | 'all';
  /** Trip title or group name, for example "Johnson Family Reunion 2027". */
  preparedFor?: string;
  /** Arrival day, YYYY-MM-DD. Omitted dates use a labeled sample, not a hold. */
  tripStart?: string;
  /** Optional end day, YYYY-MM-DD. */
  tripEnd?: string;
  track?: ItineraryTrackId;
  assignments?: readonly BrochureAssignment[];
};

type RoomLine = { name: string; beds: string; note: string };
type Wing = { where: string; rooms: RoomLine[] };
type AmenityBlock = { title: string; items: string[] };

type HousePacket = {
  id: HouseId;
  name: string;
  address: string;
  scale: string;
  tagline: string;
  setting: string;
  story: string[];
  highlights: { title: string; detail: string }[];
  facts: { label: string; value: string }[];
  wings: Wing[];
  amenities: AmenityBlock[];
  rules: string[];
  emergency: string;
  pageUrl: string;
  requestUrl: string;
};

type StyledLine = { text: string; font: PDFFont; size: number; color: Ink };

type Fonts = {
  serif: PDFFont;
  serifBold: PDFFont;
  sans: PDFFont;
  sansBold: PDFFont;
};

type Ctx = {
  doc: PDFDocument;
  fonts: Fonts;
  page: PDFPage;
  y: number;
  pageNo: number;
  runningTitle: string;
};

type BrochureModel = {
  scope: HouseId | 'all';
  houses: HousePacket[];
  preparedFor: string;
  dateLine: string;
  sample: boolean;
  start: string;
  trackId: ItineraryTrackId;
  trackLabel: string;
  trackSummary: string;
  assignments: BrochureAssignment[];
  anchor: HouseId;
};

/**
 * Map smart punctuation and anything outside printable ASCII to WinAnsi-safe text.
 * pdf-lib standard fonts throw when a glyph is missing from WinAnsi.
 */
export function sanitizePdfText(input: string): string {
  const mapped = input
    .replace(/[\u2018\u2019\u201A\u201B\u2032\u2035]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F\u2033\u2036]/g, '"')
    .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212\uFE58\uFE63\uFF0D]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u2022\u2023\u2043\u204C\u204D\u2219\u25E6\u25AA\u25CF\u00B7\u2027]/g, '*')
    .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '')
    .replace(/\u00D7/g, 'x')
    .replace(/[\u2192\u2794\u27A4]/g, '->')
    .replace(/[\r\n\t\f\v]+/g, ' ');

  let out = '';
  for (const ch of mapped) {
    const code = ch.charCodeAt(0);
    if (code >= 32 && code <= 126) out += ch;
  }
  return out.replace(/ {2,}/g, ' ').trim();
}

export function luxuryBrochureFilename(house: HouseId | 'all'): string {
  return `utah-mountain-luxury-${house}-lookbook.pdf`;
}

function keep(text: string): string {
  const clean = sanitizePdfText(text);
  if (!clean || LEAK.test(clean)) return '';
  return clean;
}

function wrapPdfLines(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const clean = keep(text);
  if (!clean || maxWidth <= 0) return [];
  const lines: string[] = [];
  let current = '';
  for (const word of clean.split(' ')) {
    for (const piece of splitLongWord(word, font, size, maxWidth)) {
      const trial = current ? `${current} ${piece}` : piece;
      if (font.widthOfTextAtSize(trial, size) <= maxWidth) current = trial;
      else {
        if (current) lines.push(current);
        current = piece;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function splitLongWord(word: string, font: PDFFont, size: number, maxWidth: number): string[] {
  if (font.widthOfTextAtSize(word, size) <= maxWidth) return [word];
  const parts: string[] = [];
  let buf = '';
  for (const ch of word) {
    const next = buf + ch;
    if (buf && font.widthOfTextAtSize(next, size) > maxWidth) {
      parts.push(buf);
      buf = ch;
    } else buf = next;
  }
  if (buf) parts.push(buf);
  return parts;
}

function fitWidth(text: string, font: PDFFont, size: number, maxWidth: number): string {
  const clean = keep(text);
  if (!clean || maxWidth <= 0) return '';
  if (font.widthOfTextAtSize(clean, size) <= maxWidth) return clean;
  const ellipsis = '...';
  if (font.widthOfTextAtSize(ellipsis, size) > maxWidth) return '';
  let out = '';
  for (const ch of clean) {
    const next = out + ch;
    if (font.widthOfTextAtSize(`${next}${ellipsis}`, size) > maxWidth) break;
    out = next;
  }
  let cut = out.trimEnd();
  const space = cut.lastIndexOf(' ');
  if (space > 12) cut = cut.slice(0, space).trimEnd();
  const clipped = `${cut}${ellipsis}`;
  return font.widthOfTextAtSize(clipped, size) <= maxWidth ? clipped : `${out.trimEnd()}${ellipsis}`;
}

function isHouseId(value: string): value is HouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

function validIso(value: string | undefined): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  return value;
}

function formatIso(iso: string): string {
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  const year = iso.slice(0, 4);
  return `${MONTHS[month - 1] ?? 'Month'} ${day}, ${year}`;
}

function feet(value: number): string {
  return `${value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')} ft`;
}

function packet(id: HouseId): HousePacket {
  const profile = houseProfile(id);
  const pub = publicHouse(id);
  const wings: Wing[] = [];
  for (const room of profile.rooms) {
    const where = keep(room.where) || 'House';
    let wing = wings.find((item) => item.where === where);
    if (!wing) {
      wing = { where, rooms: [] };
      wings.push(wing);
    }
    const name = keep(room.name);
    const beds = keep(room.beds);
    if (!name || !beds) continue;
    wing.rooms.push({ name, beds, note: keep(room.note ?? '') });
  }
  return {
    id,
    name: keep(pub.name) || id,
    address: keep(pub.address),
    scale: keep(profile.scale),
    tagline: keep(profile.tagline),
    setting: keep(profile.setting),
    story: profile.story.map((paragraph) => keep(paragraph)).filter(Boolean),
    highlights: profile.highlights
      .map((item) => ({ title: keep(item.title), detail: keep(item.detail) }))
      .filter((item) => item.title && item.detail),
    facts: houseFacts(id)
      .map((fact) => ({ label: keep(fact.label), value: keep(fact.value) }))
      .filter((fact) => fact.label && fact.value),
    wings: wings.filter((wing) => wing.rooms.length > 0),
    amenities: profile.amenityGroups
      .map((group) => ({
        title: keep(group.title),
        items: group.items.map((item) => keep(item)).filter(Boolean),
      }))
      .filter((group) => group.title && group.items.length > 0),
    rules: pub.rules.map((rule) => keep(rule)).filter(Boolean),
    emergency: keep(pub.emergency),
    pageUrl: `${ORIGIN}${pub.pageHref}`,
    requestUrl: `${ORIGIN}${pub.quoteHref}`,
  };
}

function cleanAssignments(rows: readonly BrochureAssignment[] | undefined): BrochureAssignment[] {
  if (!rows) return [];
  const out: BrochureAssignment[] = [];
  for (const row of rows) {
    const room = keep(row.room ?? '').slice(0, 80);
    const guests = keep(row.guests ?? '').slice(0, 140);
    if (!room || !guests) continue;
    out.push({ room, guests });
    if (out.length >= 20) break;
  }
  return out;
}

function anchorHouse(scope: HouseId | 'all', track: ItineraryTrackId): HouseId {
  if (scope !== 'all') return scope;
  if (track === 'summer-lake') return 'lindon';
  if (track === 'reunion-celebration') return 'ranch';
  return 'river';
}

function buildModel(options: LuxuryBrochureOptions): BrochureModel {
  if (options.house !== 'all' && !isHouseId(options.house)) {
    throw new Error('Choose River, Ranch, Lindon, or the full portfolio.');
  }
  const track = CURATED_TRACKS.find((item) => item.id === options.track) ?? CURATED_TRACKS.find((item) => item.id === 'reunion-celebration') ?? CURATED_TRACKS[0];
  if (!track) throw new Error('No itinerary theme is available.');
  const start = validIso(options.tripStart);
  const sample = !start;
  const startIso = start ?? SAMPLE_DATE;
  const end = validIso(options.tripEnd);
  const dateLine = sample
    ? `Sample three-day plan from ${formatIso(startIso)}. This date is not held.`
    : end && end > startIso
      ? `${formatIso(startIso)} to ${formatIso(end)}`
      : `Three-day plan from ${formatIso(startIso)}`;
  const ids = options.house === 'all' ? HOUSES : [options.house];
  return {
    scope: options.house,
    houses: ids.map((id) => packet(id)),
    preparedFor: keep(options.preparedFor ?? '').slice(0, 140),
    dateLine,
    sample,
    start: startIso,
    trackId: track.id,
    trackLabel: keep(track.label),
    trackSummary: keep(track.summary),
    assignments: cleanAssignments(options.assignments),
    anchor: anchorHouse(options.house, track.id),
  };
}

function paintBase(page: PDFPage, fonts: Fonts): void {
  page.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: CREAM });
  page.drawRectangle({ x: 0, y: 0, width: 8, height: PAGE_H, color: GOLD });
  page.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: 48, color: PINE });
  page.drawRectangle({ x: 0, y: 48, width: PAGE_W, height: 2.5, color: GOLD });
  const lines = wrapPdfLines(FOOTER, fonts.sans, 7.5, CONTENT_W);
  const leading = 10;
  const block = lines.length * leading;
  const first = (48 + block) / 2 - 2;
  lines.forEach((line, index) => {
    page.drawText(line, {
      x: MARGIN_X,
      y: first - index * leading,
      size: 7.5,
      font: fonts.sans,
      color: CREAM,
    });
  });
}

function addPage(ctx: Ctx): PDFPage {
  const page = ctx.doc.addPage([PAGE_W, PAGE_H]);
  ctx.page = page;
  ctx.pageNo += 1;
  paintBase(page, ctx.fonts);
  return page;
}

function paintFolio(ctx: Ctx, baseline: number): void {
  const label = String(ctx.pageNo).padStart(2, '0');
  const width = ctx.fonts.sans.widthOfTextAtSize(label, 9);
  ctx.page.drawText(label, {
    x: PAGE_W - MARGIN_X - width,
    y: baseline,
    size: 9,
    font: ctx.fonts.sans,
    color: GOLD,
  });
}

function paintHeader(ctx: Ctx, title: string): void {
  const page = ctx.page;
  page.drawRectangle({ x: 0, y: PAGE_H - 58, width: PAGE_W, height: 58, color: PINE });
  page.drawRectangle({ x: 0, y: PAGE_H - 61, width: PAGE_W, height: 3, color: GOLD });
  page.drawRectangle({ x: 0, y: PAGE_H - 58, width: 8, height: 58, color: GOLD });
  page.drawText('UTAH MOUNTAIN LUXURY', {
    x: MARGIN_X,
    y: PAGE_H - 24,
    size: 8,
    font: ctx.fonts.sansBold,
    color: GOLD,
  });
  const heading = fitWidth(title, ctx.fonts.serifBold, 14, CONTENT_W - 36);
  if (heading) {
    page.drawText(heading, {
      x: MARGIN_X,
      y: PAGE_H - 44,
      size: 14,
      font: ctx.fonts.serifBold,
      color: CREAM,
    });
  }
  paintFolio(ctx, PAGE_H - 28);
  ctx.y = PAGE_H - 82;
}

function openContentPage(ctx: Ctx, title: string): void {
  addPage(ctx);
  paintHeader(ctx, title);
}

function ensure(ctx: Ctx, needed: number): void {
  if (ctx.y - needed >= BOTTOM) return;
  const title = ctx.runningTitle.endsWith('continued') ? ctx.runningTitle : `${ctx.runningTitle}, continued`;
  openContentPage(ctx, title);
}

function drawLines(ctx: Ctx, lines: readonly StyledLine[], after = 0): void {
  for (const line of lines) {
    const leading = line.size * 1.38;
    ensure(ctx, leading);
    ctx.page.drawText(line.text, {
      x: MARGIN_X,
      y: ctx.y - line.size,
      size: line.size,
      font: line.font,
      color: line.color,
    });
    ctx.y -= leading;
  }
  if (lines.length) ctx.y -= after;
}

function drawWrapped(
  ctx: Ctx,
  text: string,
  font: PDFFont,
  size: number,
  color: Ink,
  after = 0,
  width = CONTENT_W,
): void {
  const lines = wrapPdfLines(text, font, size, width).map((line) => ({ text: line, font, size, color }));
  drawLines(ctx, lines, after);
}

function sectionLabel(ctx: Ctx, label: string, reserve = 24): void {
  const text = keep(label).toUpperCase();
  if (!text) return;
  ensure(ctx, 30 + reserve);
  ctx.y -= 4;
  ctx.page.drawText(text, {
    x: MARGIN_X,
    y: ctx.y - 8,
    size: 8,
    font: ctx.fonts.sansBold,
    color: GOLD_INK,
  });
  ctx.y -= 12;
  ctx.page.drawLine({
    start: { x: MARGIN_X, y: ctx.y },
    end: { x: MARGIN_X + 88, y: ctx.y },
    thickness: 1,
    color: GOLD,
  });
  ctx.y -= 8;
}

function drawFactPills(ctx: Ctx, facts: { label: string; value: string }[]): void {
  if (!facts.length) return;
  const gap = 6;
  const height = 42;
  const width = (CONTENT_W - gap * (facts.length - 1)) / facts.length;
  ensure(ctx, height + 4);
  const bottom = ctx.y - height;
  facts.forEach((fact, index) => {
    const x = MARGIN_X + index * (width + gap);
    ctx.page.drawRectangle({
      x,
      y: bottom,
      width,
      height,
      color: PAPER,
      borderColor: GOLD,
      borderWidth: 0.8,
    });
    const label = fitWidth(fact.label.toUpperCase(), ctx.fonts.sansBold, 6.5, width - 10);
    const value = fitWidth(fact.value, ctx.fonts.serifBold, 9, width - 10);
    if (label) {
      ctx.page.drawText(label, { x: x + 6, y: bottom + 26, size: 6.5, font: ctx.fonts.sansBold, color: GOLD_INK });
    }
    if (value) {
      ctx.page.drawText(value, { x: x + 6, y: bottom + 10, size: 9, font: ctx.fonts.serifBold, color: INK });
    }
  });
  ctx.y = bottom - 14;
}

function drawHouseBand(ctx: Ctx, name: string): void {
  ensure(ctx, 32);
  ctx.page.drawRectangle({ x: MARGIN_X, y: ctx.y - 20, width: CONTENT_W, height: 20, color: PINE });
  const label = fitWidth(name, ctx.fonts.serifBold, 11, CONTENT_W - 16);
  if (label) {
    ctx.page.drawText(label, { x: MARGIN_X + 8, y: ctx.y - 14, size: 11, font: ctx.fonts.serifBold, color: CREAM });
  }
  ctx.y -= 28;
}

function drawRequestBox(ctx: Ctx, houses: HousePacket[]): void {
  const lines: StyledLine[] = wrapPdfLines(
    'Request dates direct. Nothing is charged and no dates are held.',
    ctx.fonts.serif,
    10,
    CONTENT_W - 20,
  ).map((text) => ({ text, font: ctx.fonts.serif, size: 10, color: INK }));
  for (const house of houses) {
    lines.push({ text: house.name, font: ctx.fonts.serifBold, size: 10, color: INK });
    for (const text of wrapPdfLines(`House page  ${house.pageUrl}`, ctx.fonts.sans, 8.5, CONTENT_W - 20)) {
      lines.push({ text, font: ctx.fonts.sans, size: 8.5, color: MUTED });
    }
    for (const text of wrapPdfLines(`Request dates  ${house.requestUrl}`, ctx.fonts.sans, 8.5, CONTENT_W - 20)) {
      lines.push({ text, font: ctx.fonts.sans, size: 8.5, color: MUTED });
    }
  }
  const leading = 12;
  const height = 16 + lines.length * leading;
  ensure(ctx, height);
  const bottom = ctx.y - height;
  ctx.page.drawRectangle({
    x: MARGIN_X,
    y: bottom,
    width: CONTENT_W,
    height,
    color: PAPER,
    borderColor: GOLD,
    borderWidth: 1,
  });
  let cursor = ctx.y - 8;
  for (const line of lines) {
    ctx.page.drawText(line.text, {
      x: MARGIN_X + 10,
      y: cursor - line.size,
      size: line.size,
      font: line.font,
      color: line.color,
    });
    cursor -= leading;
  }
  ctx.y = bottom - 14;
}

function paintCoverHero(ctx: Ctx, model: BrochureModel): void {
  const page = ctx.page;
  const heroH = 208;
  page.drawRectangle({ x: 0, y: PAGE_H - heroH, width: PAGE_W, height: heroH, color: PINE });
  page.drawRectangle({ x: 0, y: PAGE_H - heroH - 3, width: PAGE_W, height: 3, color: GOLD });
  page.drawRectangle({ x: 0, y: PAGE_H - heroH, width: 8, height: heroH, color: GOLD });
  paintFolio(ctx, PAGE_H - 40);
  page.drawText('UTAH MOUNTAIN LUXURY', {
    x: MARGIN_X,
    y: PAGE_H - 42,
    size: 9,
    font: ctx.fonts.sansBold,
    color: GOLD,
  });
  page.drawRectangle({ x: MARGIN_X, y: PAGE_H - 50, width: 36, height: 1.5, color: GOLD });

  let y = PAGE_H - 86;
  const floor = PAGE_H - heroH + 16;
  const title = model.scope === 'all' ? 'Three Houses' : model.houses[0]?.name ?? 'Lookbook';
  for (const line of wrapPdfLines(title, ctx.fonts.serifBold, 28, CONTENT_W).slice(0, 2)) {
    if (y < floor) break;
    page.drawText(line, { x: MARGIN_X, y, size: 28, font: ctx.fonts.serifBold, color: CREAM });
    y -= 32;
  }
  const tagline =
    model.scope === 'all'
      ? 'A side-by-side lookbook for groups deciding between River, Ranch, and Lindon.'
      : model.houses[0]?.tagline ?? '';
  for (const line of wrapPdfLines(tagline, ctx.fonts.serif, 12, CONTENT_W).slice(0, model.preparedFor ? 2 : 3)) {
    if (y < floor) break;
    page.drawText(line, { x: MARGIN_X, y, size: 12, font: ctx.fonts.serif, color: CREAM });
    y -= 16;
  }
  if (model.preparedFor && y >= floor) {
    y -= 2;
    const prepared = fitWidth(`Prepared for ${model.preparedFor}`, ctx.fonts.serifBold, 11, CONTENT_W);
    if (prepared) page.drawText(prepared, { x: MARGIN_X, y, size: 11, font: ctx.fonts.serifBold, color: GOLD });
    y -= 16;
  }
  if (y >= floor) {
    const dates = fitWidth(model.dateLine, ctx.fonts.sans, 9, CONTENT_W);
    if (dates) page.drawText(dates, { x: MARGIN_X, y, size: 9, font: ctx.fonts.sans, color: CREAM });
  }
  ctx.y = PAGE_H - heroH - 16;
  ctx.runningTitle = 'Architectural Overview';
}

function drawComparisonTable(ctx: Ctx, houses: HousePacket[]): void {
  const labels = houses[0]?.facts.map((fact) => fact.label) ?? [];
  if (!labels.length) return;
  const nameW = 108;
  const colW = (CONTENT_W - nameW) / houses.length;
  const rowH = 16;
  const header = ['', ...houses.map((house) => house.name.replace(/^The /, ''))];
  const widths = [nameW, ...houses.map(() => colW)];
  const paintRow = (cells: string[], bold: boolean, fill: Ink | null) => {
    ensure(ctx, rowH);
    const bottom = ctx.y - rowH;
    if (fill) {
      ctx.page.drawRectangle({ x: MARGIN_X, y: bottom, width: CONTENT_W, height: rowH, color: fill });
    }
    let x = MARGIN_X;
    cells.forEach((cell, index) => {
      const font = bold || index === 0 ? ctx.fonts.sansBold : ctx.fonts.sans;
      const color = fill ? CREAM : INK;
      const text = fitWidth(cell, font, 8, widths[index]! - 8);
      if (text) ctx.page.drawText(text, { x: x + 4, y: bottom + 4, size: 8, font, color });
      x += widths[index]!;
    });
    ctx.y = bottom;
  };
  paintRow(header, true, PINE);
  labels.forEach((label, rowIndex) => {
    const cells = [label, ...houses.map((house) => house.facts.find((fact) => fact.label === label)?.value ?? '')];
    paintRow(cells, false, rowIndex % 2 === 0 ? rgb(1, 0.98, 0.95) : null);
  });
  ctx.y -= 12;
}

function drawCover(ctx: Ctx, model: BrochureModel): void {
  addPage(ctx);
  paintCoverHero(ctx, model);
  if (model.scope === 'all') {
    sectionLabel(ctx, 'Side by side');
    drawWrapped(
      ctx,
      `River sleeps ${SLEEPS.river}. Ranch sleeps ${SLEEPS.ranch}. Together they sleep ${SLEEPS_TOGETHER}. Lindon sleeps ${SLEEPS.lindon}.`,
      ctx.fonts.serif,
      11,
      INK,
      8,
    );
    drawComparisonTable(ctx, model.houses);
    for (const house of model.houses) {
      drawWrapped(ctx, house.name, ctx.fonts.serifBold, 13, INK, 2);
      if (house.scale) drawWrapped(ctx, house.scale, ctx.fonts.sans, 9, MUTED, 2);
      if (house.address) drawWrapped(ctx, house.address, ctx.fonts.sans, 9, MUTED, 3);
      const lead = house.story[0];
      if (lead) drawWrapped(ctx, lead, ctx.fonts.serif, 10, INK, 8);
    }
  } else {
    const house = model.houses[0];
    if (!house) return;
    drawFactPills(ctx, house.facts);
    if (house.scale) drawWrapped(ctx, house.scale, ctx.fonts.sans, 9, MUTED, 2);
    if (house.address) drawWrapped(ctx, house.address, ctx.fonts.sans, 9, MUTED, 2);
    if (house.setting) drawWrapped(ctx, house.setting, ctx.fonts.serif, 10, INK, 8);
    sectionLabel(ctx, 'The house', 48);
    for (const paragraph of house.story) drawWrapped(ctx, paragraph, ctx.fonts.serif, 10, INK, 4);
    sectionLabel(ctx, 'Highlights', 48);
    for (const item of house.highlights) {
      drawWrapped(ctx, `${item.title} - ${item.detail}`, ctx.fonts.serif, 10, INK, 2);
    }
  }
  sectionLabel(ctx, 'Direct request', 72);
  drawRequestBox(ctx, model.houses);
}

function drawRooms(ctx: Ctx, house: HousePacket): void {
  drawHouseBand(ctx, house.name);
  drawWrapped(
    ctx,
    `Sleeps ${SLEEPS[house.id]}. ${house.scale}`,
    ctx.fonts.sans,
    9,
    MUTED,
    6,
  );
  for (const wing of house.wings) {
    drawWrapped(ctx, wing.where, ctx.fonts.sansBold, 8.5, GOLD_INK, 2);
    for (const room of wing.rooms) {
      const note = room.note ? `  ${room.note}` : '';
      drawWrapped(ctx, `${room.name} - ${room.beds}.${note}`, ctx.fonts.serif, 10, INK, 1);
    }
    ctx.y -= 3;
  }
  for (const group of house.amenities) {
    drawWrapped(ctx, group.title, ctx.fonts.sansBold, 9, GOLD_INK, 1);
    drawWrapped(ctx, group.items.join('  *  '), ctx.fonts.serif, 9.5, INK, 4);
  }
}

function drawSleep(ctx: Ctx, model: BrochureModel): void {
  ctx.runningTitle = 'Sleeping Layout & Amenities';
  openContentPage(ctx, ctx.runningTitle);
  drawWrapped(
    ctx,
    'Rooms are grouped by floor or wing, from the published layout. Assignments below are your notes for the group. They do not change a reservation.',
    ctx.fonts.serif,
    10,
    INK,
    8,
  );
  for (const house of model.houses) drawRooms(ctx, house);
  if (model.assignments.length) {
    sectionLabel(ctx, 'Your sleeping assignments');
    for (const row of model.assignments) {
      drawWrapped(ctx, row.room, ctx.fonts.serifBold, 11, INK, 1);
      drawWrapped(ctx, row.guests, ctx.fonts.serif, 10, INK, 4);
    }
  }
}

function drawFitLine(ctx: Ctx, text: string, font: PDFFont, size: number, color: Ink): void {
  const line = fitWidth(text, font, size, CONTENT_W);
  if (!line) return;
  const leading = size + 3.5;
  ensure(ctx, leading);
  ctx.page.drawText(line, { x: MARGIN_X, y: ctx.y - size, size, font, color });
  ctx.y -= leading;
}

function drawMinuteTable(
  ctx: Ctx,
  headers: string[],
  rows: string[][],
): void {
  const rowH = 12;
  const widths = headers.map((_, index) => (index === 0 ? CONTENT_W - 72 * (headers.length - 1) : 72));
  const paint = (cells: string[], bold: boolean, fill: Ink | null) => {
    ensure(ctx, rowH);
    const bottom = ctx.y - rowH;
    if (fill) ctx.page.drawRectangle({ x: MARGIN_X, y: bottom, width: CONTENT_W, height: rowH, color: fill });
    let x = MARGIN_X;
    cells.forEach((cell, index) => {
      const font = bold ? ctx.fonts.sansBold : ctx.fonts.sans;
      const text = fitWidth(cell, font, 8, widths[index]! - 6);
      if (text) {
        ctx.page.drawText(text, {
          x: x + 3,
          y: bottom + 4,
          size: 8,
          font,
          color: fill ? CREAM : INK,
        });
      }
      x += widths[index]!;
    });
    ctx.y = bottom;
  };
  paint(headers, true, PINE);
  rows.forEach((row, index) => paint(row, false, index % 2 === 0 ? rgb(1, 0.98, 0.95) : null));
  ctx.y -= 8;
}

function drawGuide(ctx: Ctx, model: BrochureModel): void {
  ctx.runningTitle = 'Provo Canyon & Utah Valley';
  openContentPage(ctx, ctx.runningTitle);
  const anchor = model.houses.find((house) => house.id === model.anchor) ?? model.houses[0];
  sectionLabel(ctx, 'Drive times');
  drawWrapped(
    ctx,
    'Typical planning times, not live traffic. US-189 up the canyon is plowed. SR-92 above Sundance needs winter tires in storms.',
    ctx.fonts.serif,
    9,
    INK,
    4,
  );
  if (model.scope === 'all') {
    drawMinuteTable(
      ctx,
      ['From', 'River', 'Ranch', 'Lindon'],
      TRAVEL_ORIGINS.map((origin) => [
        origin.code ? `${origin.label} (${origin.code})` : origin.label,
        `${origin.minutesTo.river} min`,
        `${origin.minutesTo.ranch} min`,
        `${origin.minutesTo.lindon} min`,
      ]),
    );
    sectionLabel(ctx, 'Canyon landmarks', 40);
    drawMinuteTable(
      ctx,
      ['Landmark', 'River', 'Ranch', 'Lindon'],
      CANYON_PINS.map((pin) => [
        pin.name,
        `${pin.minutes.river} min`,
        `${pin.minutes.ranch} min`,
        `${pin.minutes.lindon} min`,
      ]),
    );
  } else if (anchor) {
    drawMinuteTable(
      ctx,
      ['From', 'Time', 'Miles'],
      TRAVEL_ORIGINS.map((origin) => [
        origin.code ? `${origin.label} (${origin.code})` : origin.label,
        `${origin.minutesTo[anchor.id]} min`,
        `${origin.milesTo[anchor.id]} mi`,
      ]),
    );
    sectionLabel(ctx, 'Canyon landmarks', 28);
    drawMinuteTable(
      ctx,
      ['Landmark', 'Time', 'Elevation'],
      CANYON_PINS.map((pin) => [pin.name, `${pin.minutes[anchor.id]} min`, feet(pin.elevationFt)]),
    );
  }

  sectionLabel(ctx, 'Alpenglow and stargazing', 36);
  const primary = computeMountainLight(model.start, model.anchor);
  const when = model.sample ? `Sample date ${formatIso(model.start)}` : formatIso(model.start);
  const houseName = model.houses.find((house) => house.id === model.anchor)?.name ?? 'The house';
  if (!primary) {
    drawWrapped(ctx, `${when}. Light times need a calendar date in YYYY-MM-DD form.`, ctx.fonts.serif, 10, INK, 4);
  } else {
    drawWrapped(
      ctx,
      `${houseName}, ${when}. Sunrise ${primary.sunrise}. Alpenglow ${primary.goldenHourStart}. Sunset ${primary.sunset}. Stars ${primary.stargazingStart}. ${primary.daylightHours} hours of daylight.`,
      ctx.fonts.serif,
      9,
      INK,
      2,
    );
    drawFitLine(
      ctx,
      `Moon: ${primary.moon.name}, ${primary.moon.illuminationPct}% lit. ${primary.moon.stargazingNote}.`,
      ctx.fonts.serif,
      9,
      INK,
    );
    if (model.scope === 'all') {
      for (const house of model.houses) {
        if (house.id === model.anchor) continue;
        const light = computeMountainLight(model.start, house.id);
        if (!light) continue;
        drawFitLine(
          ctx,
          `${house.name}: alpenglow ${light.goldenHourStart}, sunset ${light.sunset}, stars ${light.stargazingStart}.`,
          ctx.fonts.sans,
          8,
          MUTED,
        );
      }
    }
  }

  sectionLabel(ctx, 'Sample itinerary', 48);
  const anchorName = model.houses.find((house) => house.id === model.anchor)?.name ?? 'the house';
  drawFitLine(
    ctx,
    `${model.trackLabel} for ${anchorName}. ${model.trackSummary} Not a reserved schedule.`,
    ctx.fonts.serif,
    8.5,
    INK,
  );
  const days = generateUtahItinerary({
    house: model.anchor,
    track: model.trackId,
    days: 3,
    startDate: model.start,
  });
  for (const day of days) {
    drawFitLine(ctx, `Day ${day.dayNumber} - ${day.dateLabel} - ${day.headline}`, ctx.fonts.serifBold, 10, INK);
    for (const stop of day.stops) {
      drawFitLine(ctx, `${stop.slot} ${stop.timeHint} - ${stop.title}. ${stop.detail}`, ctx.fonts.serif, 8, INK);
    }
  }

  sectionLabel(ctx, 'House notes', 12);
  for (const house of model.houses) {
    if (model.scope === 'all') drawFitLine(ctx, house.name, ctx.fonts.serifBold, 10, INK);
    for (const rule of house.rules) drawWrapped(ctx, `*  ${rule}`, ctx.fonts.serif, 9, INK, 0);
  }
  const emergency = model.houses.find((house) => house.emergency)?.emergency;
  if (emergency) drawWrapped(ctx, emergency, ctx.fonts.serif, 9, INK, 0);
}

/** A letter-size luxury lookbook. Bytes only — nothing is uploaded and no dates are held. */
export async function buildLuxuryBrochurePdf(options: LuxuryBrochureOptions): Promise<Uint8Array> {
  const model = buildModel(options);
  const doc = await PDFDocument.create();
  const fonts: Fonts = {
    serif: await doc.embedFont(StandardFonts.TimesRoman),
    serifBold: await doc.embedFont(StandardFonts.TimesRomanBold),
    sans: await doc.embedFont(StandardFonts.Helvetica),
    sansBold: await doc.embedFont(StandardFonts.HelveticaBold),
  };
  const titleHouse = model.scope === 'all' ? 'River, Ranch, and Lindon' : model.houses[0]?.name ?? 'Lookbook';
  const title = model.preparedFor
    ? `Utah Mountain Luxury ${titleHouse} lookbook for ${model.preparedFor}`
    : `Utah Mountain Luxury ${titleHouse} lookbook`;
  doc.setTitle(keep(title) || 'Utah Mountain Luxury lookbook');
  doc.setAuthor('Utah Mountain Luxury');
  doc.setSubject('Trip planning lookbook. Does not hold dates and nothing is charged.');
  doc.setCreator('Utah Mountain Luxury');
  doc.setProducer('Utah Mountain Luxury');
  doc.setKeywords(['Utah Mountain Luxury', 'Provo Canyon', 'lookbook']);

  const ctx: Ctx = {
    doc,
    fonts,
    page: undefined as unknown as PDFPage,
    y: PAGE_H,
    pageNo: 0,
    runningTitle: 'Lookbook',
  };
  drawCover(ctx, model);
  drawSleep(ctx, model);
  drawGuide(ctx, model);
  return doc.save({ useObjectStreams: false });
}
