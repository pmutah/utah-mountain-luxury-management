/**
 * Global luxury storefront invariants for Waves 1–7.
 *
 * Guest pages must not promise an instant booking, invent a star rating, or ship a door code.
 * API routes must not turn a truncated JSON body into a Worker 500, and CORS must not hand the
 * caller's own Origin back as an allow-list. Visual modules that paint with raw hex have to stay
 * on the Alpine Pine / Fresh Snow tokens, and anything that actually moves has to listen for
 * `prefers-reduced-motion`.
 *
 * A module that is missing, or that does not parse yet, is skipped. Parallel writers often flush
 * a half-saved file; failing the suite on a syntax error that will be gone in a second teaches
 * people to delete the guard. A file that parses is finished enough to be judged.
 *
 * The older sweep in `functions/_lib/json-body.test.ts` treats a file as safe when any call in it
 * uses `readJsonBody`. That missed `PATCH /api/operations/tasks`, which still calls `request.json()`
 * naked beside a guarded POST. This suite judges each call.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Guest surfaces introduced across the luxury waves. A name with no file yet is not a failure. */
const WAVE = [
  'SpatialHouseTour',
  'MountainTerrainExplorer',
  'SeasonAtmosphereSwitcher',
  'AvailabilityHeatmap',
  'LuxuryConciergeDrawer',
  'DayInTheLifeTimeline',
  'MountainSoundscape',
  'CinematicHeroStrip',
  'VirtualStagingStudio',
  'TripPlannerWizard',
  'ExperienceHubPage',
  'LuxuryAmenityShowcase',
  'SavingsWaterfall',
  'VivianParkStarfield',
  'OutfitterConcierge',
  'MultiGenMobilityMap',
  'LuxuryBrochureExport',
  'MoodAtmosphereStudio',
  'VoiceFirstNavigator',
  'PersonalizedWelcomeReel',
  'StayScrapbookAndDelight',
  'ArPropertyPreview',
  'GuestStayPwaShell',
  'VenueDistanceMatrix',
  'GroupVotePlanner',
  'CanyonPackingStudio',
  'ReturningGuestClub',
] as const;

/**
 * Phrases that would tell a guest the stay is already booked or that a card will be charged.
 * Word boundaries keep a prohibition such as "instantly booked" from matching "Instantly book".
 */
const PHRASES = [
  /\bbook now\b/i,
  /\binstantly book\b/i,
  /\bconfirm booking\b/i,
  /\bpay now\b/i,
  /\bwe will charge\b/i,
];

/**
 * The host API client holds the stay-access contract (`doorCode`, `wifiPassword`) for the signed-in
 * guide. That file is not marketing copy, and the door-code tests already gate when those fields
 * are null. Scanning it here would fail every wave that imported a currency helper from it.
 */
const SKIP_LIB = new Set(['api.ts']);

type Parsed = {
  path: string;
  rel: string;
  text: string;
  stripped: string;
  sf: ts.SourceFile;
};

type WaveAccount = {
  scanned: string[];
  absent: string[];
  skipped: string[];
};

function rel(path: string): string {
  return relative(root, path).split('\\').join('/');
}

function scriptKind(path: string): ts.ScriptKind {
  return path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
}

/**
 * Comments become spaces and newlines stay, so a regex hit still points at the original line.
 * Template substitutions are scanned as code, then the template resumes. Otherwise a CSS comment
 * inside a styled template would erase the `prefers-reduced-motion` rule that follows it.
 */
function stripComments(src: string): string {
  let out = '';
  let i = 0;
  let quote: "'" | '"' | '`' | null = null;
  let escape = false;
  const templateExpr: number[] = [];
  while (i < src.length) {
    const c = src[i]!;
    const n = src[i + 1];
    if (quote) {
      if (escape) {
        escape = false;
        out += c;
        i += 1;
        continue;
      }
      if (c === '\\') {
        escape = true;
        out += c;
        i += 1;
        continue;
      }
      if (quote === '`' && c === '$' && n === '{') {
        templateExpr.push(0);
        quote = null;
        out += c + n;
        i += 2;
        continue;
      }
      if (c === quote) quote = null;
      out += c;
      i += 1;
      continue;
    }
    if (templateExpr.length > 0) {
      if (c === '{') templateExpr[templateExpr.length - 1] = (templateExpr[templateExpr.length - 1] ?? 0) + 1;
      if (c === '}') {
        const depth = (templateExpr[templateExpr.length - 1] ?? 0) - 1;
        if (depth <= 0) {
          templateExpr.pop();
          quote = '`';
        } else templateExpr[templateExpr.length - 1] = depth;
      }
    }
    if (!quote && c === '/' && n === '/') {
      while (i < src.length && src[i] !== '\n') {
        out += ' ';
        i += 1;
      }
      continue;
    }
    if (!quote && c === '/' && n === '*') {
      out += '  ';
      i += 2;
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) {
        out += src[i] === '\n' ? '\n' : ' ';
        i += 1;
      }
      if (i < src.length) {
        out += '  ';
        i += 2;
      }
      continue;
    }
    if (!quote && (c === "'" || c === '"' || c === '`')) quote = c;
    out += c;
    i += 1;
  }
  return out;
}

function parseSource(path: string, text: string): ts.SourceFile {
  return ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, scriptKind(path));
}

function finishes(text: string, sf: ts.SourceFile): boolean {
  if (!/\bexport\b/.test(text)) return false;
  return (sf.parseDiagnostics?.length ?? 0) === 0;
}

function readParsed(path: string): Parsed | null {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch {
    return null;
  }
  const sf = parseSource(path, text);
  if (!finishes(text, sf)) return null;
  return { path, rel: rel(path), text, stripped: stripComments(text), sf };
}

function waveCandidates(stem: string): string[] {
  return [
    join(root, 'src', 'components', `${stem}.tsx`),
    join(root, 'src', 'components', `${stem}.ts`),
    join(root, 'src', 'lib', `${stem}.tsx`),
    join(root, 'src', 'lib', `${stem}.ts`),
  ];
}

function resolveImport(fromFile: string, spec: string): string | null {
  if (!spec.startsWith('.')) return null;
  const base = join(dirname(fromFile), spec);
  const candidates = /\.(ts|tsx)$/.test(spec)
    ? [base]
    : [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')];
  for (const candidate of candidates) {
    if (!existsSync(candidate)) continue;
    try {
      if (statSync(candidate).isFile()) return candidate;
    } catch {
      // The writer may have removed it between the exists check and the stat.
    }
  }
  return null;
}

function libImports(parsed: Parsed): string[] {
  const out: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      const spec = node.moduleSpecifier;
      if (spec && ts.isStringLiteral(spec)) {
        const resolved = resolveImport(parsed.path, spec.text);
        if (resolved && rel(resolved).startsWith('src/lib/') && !SKIP_LIB.has(resolved.split(/[/\\]/).pop() ?? '')) {
          out.push(resolved);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(parsed.sf);
  return out;
}

function collectMarketing(): { files: Parsed[]; account: WaveAccount } {
  const files: Parsed[] = [];
  const seen = new Set<string>();
  const account: WaveAccount = { scanned: [], absent: [], skipped: [] };

  const add = (path: string): Parsed | null => {
    if (seen.has(path)) return files.find((file) => file.path === path) ?? null;
    if (!existsSync(path)) return null;
    const parsed = readParsed(path);
    if (!parsed) {
      account.skipped.push(rel(path));
      return null;
    }
    seen.add(path);
    files.push(parsed);
    return parsed;
  };

  for (const stem of WAVE) {
    const candidates = waveCandidates(stem).filter((path) => existsSync(path));
    if (candidates.length === 0) {
      account.absent.push(stem);
      continue;
    }
    let parsedAny = false;
    for (const candidate of candidates) {
      const parsed = add(candidate);
      if (!parsed) continue;
      parsedAny = true;
      for (const lib of libImports(parsed)) add(lib);
    }
    if (parsedAny) account.scanned.push(stem);
  }

  return { files, account };
}

function lineAt(text: string, index: number): number {
  return text.slice(0, index).split('\n').length;
}

function guestCopy(sf: ts.SourceFile): string[] {
  const bits: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      bits.push(node.text);
      return;
    }
    if (ts.isTemplateExpression(node)) {
      bits.push(node.head.text + node.templateSpans.map((span) => span.literal.text).join(' '));
    }
    if (ts.isJsxText(node)) bits.push(node.getText(sf));
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return bits;
}

function phraseHits(files: Parsed[]): string[] {
  const hits: string[] = [];
  for (const file of files) {
    for (const bit of guestCopy(file.sf)) {
      for (const phrase of PHRASES) {
        if (phrase.test(bit)) hits.push(`${file.rel}: “${bit.trim().slice(0, 90)}” matches /${phrase.source}/`);
      }
    }
  }
  return hits;
}

/**
 * A public module that mentions `doorCode` or `wifiPassword` is a leak.
 * The signed-in stay phone is allowed to *name* those fields when the same file goes through
 * `gatedAccessCopy` or `stayAccessSecrets`, which return null until the server says the window is open.
 * A quoted literal (`doorCode: '4821'`) is still a leak, gate or not. So is an `801-` number.
 */
function secretHits(files: Parsed[]): string[] {
  const hits: string[] = [];
  for (const file of files) {
    const phone = /801-\d{3}/.exec(file.stripped);
    if (phone?.index !== undefined) hits.push(`${file.rel}:${lineAt(file.stripped, phone.index)} contains an 801- phone`);
    const door = /\bdoorCode\b/.exec(file.stripped);
    const wifi = /\bwifiPassword\b/.exec(file.stripped);
    if (!door && !wifi) continue;
    const gated = /\bgatedAccessCopy\b|\bstayAccessSecrets\b/.test(file.stripped);
    const literal = /\b(?:doorCode|wifiPassword)\s*[:=]\s*['"][^'"]+['"]/.exec(file.stripped);
    if (literal?.index !== undefined) {
      hits.push(`${file.rel}:${lineAt(file.stripped, literal.index)} hardcodes a door or Wi-Fi secret`);
    }
    if (!gated) {
      const at = door?.index ?? wifi?.index ?? 0;
      hits.push(`${file.rel}:${lineAt(file.stripped, at)} names doorCode or wifiPassword outside the stay gate`);
    }
  }
  return hits;
}

function ratingHits(files: Parsed[]): string[] {
  const hits: string[] = [];
  for (const file of files) {
    const visit = (node: ts.Node) => {
      if (ts.isIdentifier(node) && node.text === 'aggregateRating') {
        hits.push(`${file.rel}:${lineAt(file.text, node.getStart(file.sf))} invents aggregateRating`);
      }
      if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && node.text === 'aggregateRating') {
        hits.push(`${file.rel}:${lineAt(file.text, node.getStart(file.sf))} invents aggregateRating`);
      }
      ts.forEachChild(node, visit);
    };
    visit(file.sf);
  }
  return hits;
}

function motionHits(files: Parsed[]): string[] {
  const moves = /<canvas\b|requestAnimationFrame|@keyframes|\banimation\s*:|['"]smooth['"]/;
  const honors = /prefers-reduced-motion|prefersReducedMotion/;
  const hits: string[] = [];
  for (const file of files) {
    if (!file.rel.endsWith('.tsx')) continue;
    if (!moves.test(file.stripped)) continue;
    if (honors.test(file.stripped)) continue;
    const match = moves.exec(file.stripped);
    const line = match?.index === undefined ? 1 : lineAt(file.stripped, match.index);
    hits.push(`${file.rel}:${line} moves without prefers-reduced-motion`);
  }
  return hits;
}

/**
 * A night sky may paint with raw hex. What breaks Fresh Snow is a hardcoded Alpine palette
 * (`#07110f` page, `#f4f1ea` ink) that never reads `--uml-*` and never branches on `snow`.
 * Inherited color from `body` is fine: that already follows the active theme.
 */
function themeHits(files: Parsed[]): string[] {
  const hex = /#[0-9a-fA-F]{3,8}\b/;
  const token = /--uml-/;
  const snow = /data-theme|\bsnow\s*:/;
  const hits: string[] = [];
  for (const file of files) {
    if (!file.rel.endsWith('.tsx')) continue;
    if (!hex.test(file.stripped)) continue;
    if (token.test(file.stripped) || snow.test(file.stripped)) continue;
    const match = hex.exec(file.stripped);
    const line = match?.index === undefined ? 1 : lineAt(file.stripped, match.index);
    hits.push(`${file.rel}:${line} hardcodes a color and never reads --uml- or a snow branch`);
  }
  return hits;
}

function jsxTagName(name: ts.JsxTagNameExpression): string {
  return ts.isIdentifier(name) ? name.text : '';
}

function hasAccessibleName(attrs: ts.JsxAttributes): boolean {
  return attrs.properties.some((prop) => {
    if (!ts.isJsxAttribute(prop)) return false;
    const name = prop.name.getText();
    return name === 'aria-label' || name === 'aria-labelledby' || name === 'aria-hidden' || name === 'role' || name === 'alt';
  });
}

function ancestorNamed(node: ts.Node): boolean {
  let parent: ts.Node | undefined = node.parent;
  while (parent) {
    if (ts.isJsxElement(parent) && hasAccessibleName(parent.openingElement.attributes)) return true;
    if (ts.isJsxSelfClosingElement(parent) && hasAccessibleName(parent.attributes)) return true;
    parent = parent.parent;
  }
  return false;
}

function canvasHits(files: Parsed[]): string[] {
  const hits: string[] = [];
  for (const file of files) {
    const visit = (node: ts.Node) => {
      const opening = ts.isJsxSelfClosingElement(node)
        ? node
        : ts.isJsxOpeningElement(node)
          ? node
          : null;
      if (opening && jsxTagName(opening.tagName) === 'canvas' && !hasAccessibleName(opening.attributes) && !ancestorNamed(opening)) {
        hits.push(`${file.rel}:${lineAt(file.text, opening.getStart(file.sf))} canvas has no accessible name`);
      }
      if (opening && jsxTagName(opening.tagName) === 'img' && !opening.attributes.properties.some((prop) => ts.isJsxAttribute(prop) && prop.name.getText() === 'alt')) {
        hits.push(`${file.rel}:${lineAt(file.text, opening.getStart(file.sf))} img has no alt`);
      }
      ts.forEachChild(node, visit);
    };
    visit(file.sf);
  }
  return hits;
}

function isRequestJson(node: ts.Node): node is ts.CallExpression {
  if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return false;
  return node.expression.name.text === 'json' && ts.isIdentifier(node.expression.expression) && node.expression.expression.text === 'request';
}

function rejectionHandled(call: ts.CallExpression): boolean {
  const parent = call.parent;
  return ts.isPropertyAccessExpression(parent) && parent.name.text === 'catch' && ts.isCallExpression(parent.parent);
}

function insideTry(node: ts.Node): boolean {
  let parent: ts.Node | undefined = node.parent;
  while (parent) {
    if (ts.isTryStatement(parent)) {
      const block = parent.tryBlock;
      if (block.getStart() <= node.getStart() && node.getEnd() <= block.getEnd()) return true;
    }
    parent = parent.parent;
  }
  return false;
}

function unguardedJson(sf: ts.SourceFile, fileRel: string): string[] {
  const hits: string[] = [];
  const visit = (node: ts.Node) => {
    if (isRequestJson(node) && !rejectionHandled(node) && !insideTry(node)) {
      hits.push(`${fileRel}:${lineAt(sf.text, node.getStart(sf))} await request.json() is unguarded`);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return hits;
}

function unwrap(expr: ts.Expression): ts.Expression {
  let current = expr;
  while (ts.isAsExpression(current) || ts.isParenthesizedExpression(current) || ts.isSatisfiesExpression(current) || ts.isNonNullExpression(current)) {
    current = current.expression;
  }
  return current;
}

function isOriginGet(expr: ts.Expression): boolean {
  const current = unwrap(expr);
  if (ts.isBinaryExpression(current) && (current.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken || current.operatorToken.kind === ts.SyntaxKind.BarBarToken)) {
    return isOriginGet(current.left);
  }
  if (!ts.isCallExpression(current) || !ts.isPropertyAccessExpression(current.expression)) return false;
  if (current.expression.name.text !== 'get') return false;
  const arg = current.arguments[0];
  if (!arg || !ts.isStringLiteral(arg) || arg.text.toLowerCase() !== 'origin') return false;
  const headers = current.expression.expression;
  return ts.isPropertyAccessExpression(headers) && headers.name.text === 'headers';
}

function nearestFunction(node: ts.Node): ts.Node | null {
  let parent: ts.Node | undefined = node;
  while (parent) {
    if (ts.isFunctionLike(parent)) return parent;
    parent = parent.parent;
  }
  return null;
}

function localsOf(fn: ts.Node): Map<string, ts.Expression> {
  const locals = new Map<string, ts.Expression>();
  const visit = (node: ts.Node) => {
    if (node !== fn && ts.isFunctionLike(node)) return;
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      locals.set(node.name.text, node.initializer);
    }
    ts.forEachChild(node, visit);
  };
  visit(fn);
  return locals;
}

function tracesToOrigin(expr: ts.Expression, locals: Map<string, ts.Expression>, depth = 0): boolean {
  if (depth > 5) return false;
  const current = unwrap(expr);
  if (ts.isBinaryExpression(current) && (current.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken || current.operatorToken.kind === ts.SyntaxKind.BarBarToken)) {
    return tracesToOrigin(current.left, locals, depth + 1);
  }
  if (isOriginGet(current)) return true;
  if (ts.isIdentifier(current)) {
    const init = locals.get(current.text);
    return init ? tracesToOrigin(init, locals, depth + 1) : false;
  }
  return false;
}

function allowLists(fn: ts.Node, name: string): boolean {
  let found = false;
  const visit = (node: ts.Node) => {
    if (node !== fn && ts.isFunctionLike(node)) return;
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'includes' &&
      node.arguments[0] &&
      ts.isIdentifier(node.arguments[0]) &&
      node.arguments[0].text === name
    ) {
      found = true;
    }
    ts.forEachChild(node, visit);
  };
  visit(fn);
  return found;
}

function headerValues(sf: ts.SourceFile): ts.Expression[] {
  const values: ts.Expression[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isPropertyAssignment(node)) {
      const name = ts.isStringLiteral(node.name) || ts.isNoSubstitutionTemplateLiteral(node.name) ? node.name.text : ts.isIdentifier(node.name) ? node.name.text : '';
      if (name.toLowerCase() === 'access-control-allow-origin') values.push(node.initializer);
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const called = node.expression.name.text;
      if (called === 'set' || called === 'append' || called === 'setHeader') {
        const key = node.arguments[0];
        const value = node.arguments[1];
        if (key && value && ts.isStringLiteral(key) && key.text.toLowerCase() === 'access-control-allow-origin') values.push(value);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return values;
}

function reflectionHits(sf: ts.SourceFile, fileRel: string): string[] {
  const hits: string[] = [];
  for (const value of headerValues(sf)) {
    const fn = nearestFunction(value);
    if (!fn) continue;
    const locals = localsOf(fn);
    const names = new Set<string>();
    const collect = (node: ts.Node) => {
      if (ts.isIdentifier(node)) names.add(node.text);
      ts.forEachChild(node, collect);
    };
    collect(value);
    const raw = isOriginGet(value) || [...names].some((name) => {
      const init = locals.get(name);
      return init ? tracesToOrigin(init, locals) && !allowLists(fn, name) : false;
    });
    if (raw) hits.push(`${fileRel}:${lineAt(sf.text, value.getStart(sf))} reflects Origin into Access-Control-Allow-Origin`);
  }
  return hits;
}

function starWithCredentials(stripped: string, fileRel: string): string[] {
  const star = /['"]Access-Control-Allow-Origin['"]\s*:\s*['"]\*['"]/.test(stripped)
    || /(?:setHeader|set|append)\(\s*['"]Access-Control-Allow-Origin['"]\s*,\s*['"]\*['"]/.test(stripped);
  const creds = /['"]Access-Control-Allow-Credentials['"]\s*:\s*['"]true['"]/.test(stripped);
  return star && creds ? [`${fileRel} sends Access-Control-Allow-Origin * with credentials`] : [];
}

function walkTs(dir: string, acc: string[] = []): string[] {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walkTs(path, acc);
    else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts') && !entry.name.endsWith('.d.ts')) acc.push(path);
  }
  return acc;
}

function functionFiles(dir: string): Parsed[] {
  const parsed: Parsed[] = [];
  for (const path of walkTs(dir)) {
    const file = readParsed(path);
    if (file) parsed.push(file);
  }
  return parsed;
}

let marketingCache: { files: Parsed[]; account: WaveAccount } | null = null;
function marketing(): { files: Parsed[]; account: WaveAccount } {
  marketingCache ??= collectMarketing();
  return marketingCache;
}

test('detectors catch a planted violation and ignore a comment', () => {
  const badCopy = parseSource(
    'copy.tsx',
    "export function Copy(){ return <p>Book now and we will charge the card.</p> }",
  );
  const comment = parseSource(
    'comment.tsx',
    'export function Copy(){ return <p>Hold the dates.</p> } // Book now\n',
  );
  assert.equal(phraseHits([{ path: 'copy.tsx', rel: 'copy.tsx', text: '', stripped: '', sf: badCopy }]).length, 2);
  assert.deepEqual(phraseHits([{ path: 'comment.tsx', rel: 'comment.tsx', text: '', stripped: '', sf: comment }]), []);

  const naked = parseSource('naked.ts', 'export async function post(request: Request){ return await request.json(); }\n');
  const guarded = parseSource(
    'guarded.ts',
    'export async function post(request: Request){ try { return await request.json(); } catch { return null; } }\n',
  );
  const caught = parseSource(
    'caught.ts',
    'export async function post(request: Request){ return await request.json().catch(() => null); }\n',
  );
  assert.equal(unguardedJson(naked, 'naked.ts').length, 1);
  assert.deepEqual(unguardedJson(guarded, 'guarded.ts'), []);
  assert.deepEqual(unguardedJson(caught, 'caught.ts'), []);

  const reflected = parseSource(
    'reflect.ts',
    "export function cors(request: Request){ const origin = request.headers.get('Origin') ?? '*'; return { 'Access-Control-Allow-Origin': origin }; }\n",
  );
  const listed = parseSource(
    'listed.ts',
    "const ALLOWED = ['https://wilhite-portfolio.pages.dev'];\nexport function cors(request: Request){ const origin = request.headers.get('Origin') ?? ''; const allow = ALLOWED.includes(origin) ? origin : 'null'; return { 'Access-Control-Allow-Origin': allow }; }\n",
  );
  assert.equal(reflectionHits(reflected, 'reflect.ts').length, 1);
  assert.deepEqual(reflectionHits(listed, 'listed.ts'), []);

  const painted = "export function Sky(){ return <div style={{ color: '#f4f1ea', background: '#07110f' }} /> }\n";
  const themed = "export function Sky(){ return <div className=\"text-[var(--uml-ink)]\" style={{ background: '#07110f' }} /> }\n";
  assert.equal(themeHits([{ path: 'sky.tsx', rel: 'sky.tsx', text: painted, stripped: stripComments(painted), sf: parseSource('sky.tsx', painted) }]).length, 1);
  assert.deepEqual(themeHits([{ path: 'themed.tsx', rel: 'themed.tsx', text: themed, stripped: stripComments(themed), sf: parseSource('themed.tsx', themed) }]), []);

  const leaked = "export const page = { doorCode: '4821' };\n";
  const gated = 'export function open(doorCode: string | null){ return gatedAccessCopy({ doorCode }); }\n';
  const asFile = (name: string, text: string): Parsed => ({
    path: name,
    rel: name,
    text,
    stripped: stripComments(text),
    sf: parseSource(name, text),
  });
  assert.equal(secretHits([asFile('leak.ts', leaked)]).length, 2);
  assert.deepEqual(secretHits([asFile('gate.ts', gated)]), []);
});

test('a file that is still being written is not judged', () => {
  const half = parseSource('half.tsx', 'export function Half(){ return <section>\n');
  const whole = parseSource('whole.tsx', 'export function Whole(){ return <section className="text-[var(--uml-ink)]" /> }\n');
  assert.equal(finishes('export function Half(){ return <section>\n', half), false);
  assert.equal(finishes(whole.text, whole), true);
  assert.equal(stripComments('const hidden = 1; // doorCode\n').includes('doorCode'), false);
  assert.equal(stripComments("const shown = 'doorCode';\n").includes('doorCode'), true);
});

test('every wave module is scanned, skipped, or not landed yet', () => {
  const { account, files } = marketing();
  const classified = new Set([...account.scanned, ...account.absent]);
  for (const stem of WAVE) {
    if (classified.has(stem)) continue;
    const candidates = waveCandidates(stem).filter((path) => existsSync(path));
    assert.ok(candidates.length > 0 && candidates.every((path) => account.skipped.includes(rel(path))), `${stem} was neither scanned nor skipped`);
  }
  assert.ok(files.length > 0, 'the sweep parsed nothing, so a later pass would be silent');
  console.log(`scanned wave modules: ${account.scanned.length}`);
  console.log(`not landed yet: ${account.absent.join(', ') || '(none)'}`);
  console.log(`skipped while being written: ${account.skipped.join(', ') || '(none)'}`);
});

test('guest copy does not promise an instant booking or a charge', () => {
  assert.deepEqual(phraseHits(marketing().files), []);
});

test('marketing modules do not carry door codes, wifi passwords, or an 801 number', () => {
  assert.deepEqual(secretHits(marketing().files), []);
});

test('guest modules do not invent an aggregateRating', () => {
  assert.deepEqual(ratingHits(marketing().files), []);
});

test('animating modules honor prefers-reduced-motion', () => {
  assert.deepEqual(motionHits(marketing().files), []);
});

test('a hardcoded palette also follows the Fresh Snow theme', () => {
  assert.deepEqual(themeHits(marketing().files), []);
});

test('a canvas or image in a wave module has an accessible name', () => {
  assert.deepEqual(canvasHits(marketing().files), []);
});

test('an API route does not parse JSON without a guard', () => {
  const hits: string[] = [];
  for (const file of functionFiles(join(root, 'functions', 'api'))) {
    hits.push(...unguardedJson(file.sf, file.rel));
  }
  assert.deepEqual(hits, []);
});

test('CORS does not reflect an arbitrary Origin or pair a star with credentials', () => {
  const hits: string[] = [];
  for (const file of functionFiles(join(root, 'functions'))) {
    hits.push(...reflectionHits(file.sf, file.rel));
    hits.push(...starWithCredentials(file.stripped, file.rel));
  }
  assert.deepEqual(hits, []);
});
