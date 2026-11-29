import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC_DIR = path.join(ROOT_DIR, "src");

function listJsFiles(dir) {
  const results = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      results.push(...listJsFiles(full));
    } else if (entry.endsWith(".js") || entry.endsWith(".mjs")) {
      results.push(full);
    }
  }
  return results.sort();
}

function classifyPath(relPosix) {
  const parts = relPosix.split("/");
  if (parts.length < 3 || parts[0] !== "src") return null;
  if (parts[1] === "apps") {
    return { context: "apps", module: parts.length >= 4 ? parts[2] : null, layer: "app" };
  }
  if (parts[1] !== "contexts") return null;
  if (parts.length >= 4 && parts[2] === "shared") {
    return { context: "shared", module: null, layer: parts[3] };
  }
  if (parts.length >= 5 && parts[3] === "shared") {
    return { context: parts[2], module: "shared", layer: parts[4] };
  }
  if (parts.length >= 5) {
    return { context: parts[2], module: parts[3], layer: parts[4] };
  }
  return null;
}

// Keep regex literals opaque just like quoted strings. Slashes in character
// classes and escaped slashes are part of the literal.
const REGEX_LITERAL = /\/(?:\\[^\n\r]|\[(?:\\[^\n\r]|[^\]\\\n\r])*\]|[^/\\[\n\r])+\/[a-z]*/y;
const EXPRESSION_KEYWORDS = new Set(["return", "throw", "case", "delete", "void", "typeof", "in", "instanceof", "new", "await", "yield", "else", "do", "of"]);
const CONTROL_PARENS = new Set(["if", "while", "for", "with"]);

function maskNonCode(source) {
  let out = "";
  let i = 0;
  const n = source.length;
  let quote = null;
  let canStartRegex = true;
  let previousWord = "";
  const controlParens = [];
  const templateExpressions = [];
  while (i < n) {
    const ch = source[i];
    if (quote !== null) {
      if (ch === "\\" && i + 1 < n) {
        out += source[i + 1] === "\n" ? " \n" : "  ";
        i += 2;
      } else if (ch === quote) {
        quote = null;
        canStartRegex = false;
        out += ch;
        i += 1;
      } else if (quote === "`" && source.startsWith("${", i)) {
        // The interpolated expression is executable JavaScript.
        templateExpressions.push(1);
        canStartRegex = true;
        quote = null;
        out += "${";
        i += 2;
      } else {
        out += ch === "\n" ? "\n" : " ";
        i += 1;
      }
      continue;
    }
    if (source.startsWith("//", i)) {
      const nl = source.indexOf("\n", i);
      const end = nl === -1 ? n : nl;
      out += " ".repeat(end - i);
      i = end;
      continue;
    }
    if (source.startsWith("/*", i)) {
      const close = source.indexOf("*/", i + 2);
      const end = close === -1 ? n : close + 2;
      out += source.slice(i, end).replace(/[^\n]/g, " ");
      i = end;
      continue;
    }
    if (/\s/.test(ch)) {
      out += ch;
      i += 1;
      continue;
    }
    if (ch === "/" && canStartRegex) {
      REGEX_LITERAL.lastIndex = i;
      const literal = REGEX_LITERAL.exec(source);
      if (literal) {
        out += "/".padEnd(literal[0].length, " ");
        i = REGEX_LITERAL.lastIndex;
        canStartRegex = false;
        previousWord = "";
        continue;
      }
    }
    if (/[\w$]/.test(ch)) {
      const start = i++;
      while (i < n && /[\w$]/.test(source[i])) i += 1;
      previousWord = source.slice(start, i);
      out += previousWord;
      canStartRegex = EXPRESSION_KEYWORDS.has(previousWord);
      continue;
    }
    if (source.startsWith("++", i) || source.startsWith("--", i)) {
      out += source.slice(i, i + 2);
      i += 2;
      canStartRegex = false;
      previousWord = "";
      continue;
    }
    if (ch === "(") controlParens.push(CONTROL_PARENS.has(previousWord));
    canStartRegex = ch === ")" ? controlParens.pop() === true : "([{,;:=!?&|^~+%<>-*/}".includes(ch);
    previousWord = "";
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
    } else if (templateExpressions.length > 0) {
      const last = templateExpressions.length - 1;
      if (ch === "{") templateExpressions[last] += 1;
      if (ch === "}" && --templateExpressions[last] === 0) {
        templateExpressions.pop();
        quote = "`";
      }
    }
    out += ch;
    i += 1;
  }
  return out;
}

function extractImportSpecifiers(source, masked) {
  // maskNonCode preserves offsets and string delimiters, so examples in strings
  // and comments cannot be mistaken for dependencies.
  const specs = [];
  const staticImport = /\b(?:import|from)\s*(["'])(\s*)\1/dg;
  for (const match of masked.matchAll(staticImport)) {
    specs.push(source.slice(...match.indices[2]));
  }

  const dynamicImport = /\b(?:import|require)\s*\(\s*(?:(["'`])(\s*)\1\s*(?=[,)]))?/dg;
  for (const match of masked.matchAll(dynamicImport)) {
    const span = match.indices[2];
    // A computed dependency has no fixed target for the layer checks.
    specs.push(span ? source.slice(...span) : null);
  }
  return specs;
}

function findDefaultParams(masked) {
  const hits = [];
  const paramAssignRe = /(?<![=!<>])=(?![=>])/;
  const nonFuncKeywords = new Set([
    "if", "for", "while", "switch", "catch", "with", "return", "throw", "typeof", "void", "delete", "await", "yield", "new", "case", "else", "do", "extends",
  ]);
  for (let i = 0; i < masked.length; i += 1) {
    if (masked[i] !== "(") continue;
    let depth = 1;
    let j = i + 1;
    while (j < masked.length && depth > 0) {
      if (masked[j] === "(") depth += 1;
      else if (masked[j] === ")") depth -= 1;
      j += 1;
    }
    if (depth !== 0) continue;
    const closeIdx = j - 1;
    let k = j;
    while (k < masked.length && /\s/.test(masked[k])) k += 1;
    const isArrow = masked.slice(k, k + 2) === "=>";
    const isBrace = masked[k] === "{";
    if (!isArrow && !isBrace) continue;

    let isParamList = isArrow;
    if (!isParamList && isBrace) {
      let p = i - 1;
      while (p >= 0 && /\s/.test(masked[p])) p -= 1;
      if (p >= 0 && /[\w$]/.test(masked[p])) {
        const end = p + 1;
        while (p >= 0 && /[\w$]/.test(masked[p])) p -= 1;
        const word = masked.slice(p + 1, end);
        if (!nonFuncKeywords.has(word)) {
          isParamList = true;
        }
      }
    }
    if (!isParamList) continue;

    const params = masked.slice(i + 1, closeIdx);
    if (paramAssignRe.test(params)) {
      hits.push(params.trim());
    }
    i = closeIdx;
  }
  return hits;
}

const violations = [];
const srcFiles = listJsFiles(SRC_DIR);

for (const file of srcFiles) {
  const rel = path.relative(ROOT_DIR, file).split(path.sep).join("/");
  const cls = classifyPath(rel);
  const raw = readFileSync(file, "utf8");
  const masked = maskNonCode(raw);
  const specs = extractImportSpecifiers(raw, masked);

  // 1. Default parameters in src/
  for (const params of findDefaultParams(masked)) {
    violations.push(`${rel}: default parameter (${params}) is forbidden in src/ — pass all arguments explicitly.`);
  }

  // 2. Forbidden class names / suffixes
  for (const m of masked.matchAll(/\bclass\s+(Application\w+)\b/g)) {
    violations.push(`${rel}: forbidden adapter name '${m[1]}' — use 'InProcess*' prefix for cross-context adapters.`);
  }
  for (const m of masked.matchAll(/\bclass\s+([A-Za-z_$][\w$]*(?:Service|Manager|Helper|Util|Impl))\b/g)) {
    violations.push(`${rel}: forbidden generic suffix in '${m[1]}' — name classes by domain role or agent noun.`);
  }

  // 3. No DomainError outside domain/ and no DomainError references in apps/
  if (cls && cls.layer !== "domain") {
    if (/\bclass\s+[A-Za-z_$][\w$]*\s+extends\s+DomainError\b/.test(masked)) {
      violations.push(`${rel}: DomainError subclass outside domain/ — move business errors to domain/<ErrorName>.js or use plain Error at the edge.`);
    }
    if (cls.layer === "app" && /\bDomainError\b/.test(masked)) {
      violations.push(`${rel}: src/apps/ must not import or reference DomainError directly — map concrete error classes in ErrorStatusMapper.`);
    }
  }

  if (!cls) continue;

  // 4. One exported class per file in domain/ matching filename
  if (cls.layer === "domain") {
    const expectedName = path.basename(file, ".js");
    const exportedClasses = [...masked.matchAll(/\bexport\s+class\s+([A-Za-z_$][\w$]*)\b/g)].map((m) => m[1]);
    if (exportedClasses.length !== 1 || exportedClasses[0] !== expectedName) {
      violations.push(`${rel}: each domain/ file must export exactly one class named '${expectedName}' (one file per port, error, aggregate, or VO).`);
    }
  }

  // 5. Dependency rules per import specifier
  let hasCrossContextAppImport = false;
  const innerLayer = cls.layer === "domain" || cls.layer === "application";
  if (innerLayer && /\bcreateRequire\s*\(/.test(masked)) {
    violations.push(`${rel}: ${cls.layer}/ cannot use 'createRequire' to load dependencies.`);
  }
  for (const spec of specs) {
    if (spec === null) {
      if (innerLayer) violations.push(`${rel}: ${cls.layer}/ imports must use a literal module specifier.`);
      continue;
    }
    if (!spec.startsWith(".")) {
      const allowedCrypto = rel === "src/contexts/shared/domain/DomainEvent.js" && spec === "node:crypto";
      if (innerLayer && !allowedCrypto) {
        violations.push(`${rel}: ${cls.layer}/ cannot import external or node built-in '${spec}' (only DomainEvent.js may import node:crypto).`);
      }
      continue;
    }

    const resolved = path.resolve(path.dirname(file), spec);
    const tgtRel = path.relative(ROOT_DIR, resolved).split(path.sep).join("/");
    const tgtCls = classifyPath(tgtRel);

    if (!tgtCls) {
      violations.push(`${rel}: invalid relative import '${spec}' -> '${tgtRel}' outside src/.`);
      continue;
    }

    // 5a. domain -> only domain
    if (cls.layer === "domain" && tgtCls.layer !== "domain") {
      violations.push(`${rel}: domain/ cannot import ${tgtCls.layer}/ ('${tgtRel}') — declare a port in domain/ and implement in infrastructure/.`);
    }

    // 5b. shared context cannot import bounded contexts
    if (cls.context === "shared" && tgtCls.context !== "shared") {
      violations.push(`${rel}: shared kernel cannot import bounded context '${tgtCls.context}' ('${tgtRel}').`);
    }

    // 5c. No cross-context domain/ or infrastructure/
    if (
      cls.context !== "apps" &&
      cls.context !== "shared" &&
      tgtCls.context !== "shared" &&
      tgtCls.context !== "apps" &&
      tgtCls.context !== cls.context
    ) {
      if (tgtCls.layer === "domain" || tgtCls.layer === "infrastructure") {
        violations.push(`${rel}: cross-context ${tgtCls.layer}/ import ('${tgtRel}') is forbidden — use ECST domain events or a consumer-owned port + InProcess* adapter.`);
      }
      if (cls.layer === "infrastructure" && tgtCls.layer === "application") {
        hasCrossContextAppImport = true;
      }
    }

    // 5d. No cross-module domain/ imports inside same context (except <context>/shared)
    if (
      cls.context !== "shared" &&
      cls.context !== "apps" &&
      cls.module !== null &&
      tgtCls.context === cls.context &&
      tgtCls.module !== null &&
      tgtCls.module !== "shared" &&
      tgtCls.module !== cls.module &&
      tgtCls.layer === "domain"
    ) {
      violations.push(`${rel}: cross-module domain/ import ('${tgtRel}') — move shared VOs to ${cls.context}/shared/domain/ or collaborate via port + InProcess* adapter.`);
    }

    // 5e. application -> never infrastructure, application, or apps
    if (cls.layer === "application" && (tgtCls.layer === "infrastructure" || tgtCls.layer === "application" || tgtCls.layer === "app")) {
      violations.push(`${rel}: application/ cannot import ${tgtCls.layer}/ ('${tgtRel}') — use a domain service in domain/ or a port + InProcess* adapter.`);
    }
  }

  // 6. Cross-context infrastructure adapter rules
  if (hasCrossContextAppImport) {
    const fileName = path.basename(file);
    if (!fileName.startsWith("InProcess")) {
      violations.push(`${rel}: cross-context infrastructure adapter must be named with 'InProcess*' prefix.`);
    }
    if (/\bDomainError\b/.test(masked)) {
      violations.push(`${rel}: InProcess* adapter must not import or reference DomainError — use an optional provider query to map missing data to null.`);
    }
  }
}

if (violations.length > 0) {
  console.error(`Architecture check failed with ${violations.length} violation(s):\n`);
  for (const v of violations) {
    console.error(`  - ${v}`);
  }
  process.exit(1);
}

console.log(`Architecture check passed (${srcFiles.length} source files verified).`);
