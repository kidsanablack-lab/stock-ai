/* eslint-disable @typescript-eslint/no-explicit-any */
// The placeholder engine. Text in a company content file can hold {{ ... }} placeholders.
// A placeholder is a small calculation over named values (no code is ever run, only + - * / ( ) and a few functions).
//
//   {{pe|1}}                      -> "47.2"            (1 decimal)
//   {{fcfRep|money}}              -> "$12.5B"
//   {{(n.Q4_REV / q.rev.1 - 1) * 100|1}}
//   {{round(49.6 - 15.8, 1)}}
//
// A string that is ONLY one placeholder becomes a NUMBER (for example "yearAgo": "{{q.yoy.1|1}}").
// A placeholder inside longer text becomes text.
// An unknown name, a missing value or a bad format stops the build and says which file and which text.

import { money, pct1, pts, signed } from "../company-data/format";
import { fixed } from "./util";

export type Vars = Record<string, any>;
type Tok = { t: "num"; v: number } | { t: "id"; v: string } | { t: "op"; v: string };

function tokenize(src: string, where: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(src[i + 1] ?? ""))) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      const v = Number(src.slice(i, j));
      if (!Number.isFinite(v)) throw new Error(`${where}: bad number "${src.slice(i, j)}" in {{${src}}}`);
      out.push({ t: "num", v });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_.]/.test(src[j])) j++;
      out.push({ t: "id", v: src.slice(i, j) });
      i = j;
      continue;
    }
    if ("+-*/(),".includes(ch)) {
      out.push({ t: "op", v: ch });
      i++;
      continue;
    }
    throw new Error(`${where}: unexpected "${ch}" in {{${src}}}`);
  }
  return out;
}

function lookup(vars: Vars, name: string, where: string): any {
  let cur: any = vars;
  for (const part of name.split(".")) {
    if (cur === null || cur === undefined || typeof cur !== "object" || !(part in cur)) {
      throw new Error(`${where}: "${name}" is not a known value (stopped at "${part}")`);
    }
    cur = cur[part];
  }
  if (cur === null || cur === undefined || (typeof cur === "number" && !Number.isFinite(cur))) {
    throw new Error(`${where}: "${name}" is missing or not a number, so the text that uses it cannot be written`);
  }
  return cur;
}

function callFn(name: string, a: number[], where: string): number {
  switch (name) {
    case "round": {
      const d = a[1] ?? 0;
      return Math.round(a[0] * 10 ** d) / 10 ** d;
    }
    case "abs":
      return Math.abs(a[0]);
    case "min":
      return Math.min(...a);
    case "max":
      return Math.max(...a);
    default:
      throw new Error(`${where}: unknown function "${name}"`);
  }
}

/** Evaluates one expression (no braces, no format). A single name may give text or a flag, everything else gives a number. */
export function evaluate(src: string, vars: Vars, where: string): number | string | boolean {
  const toks = tokenize(src, where);
  if (toks.length === 0) throw new Error(`${where}: empty {{ }}`);
  if (toks.length === 1 && toks[0].t === "id") return lookup(vars, toks[0].v, where);

  let p = 0;
  const peekOp = (v: string) => toks[p] !== undefined && toks[p].t === "op" && toks[p].v === v;
  const expect = (v: string) => {
    if (!peekOp(v)) throw new Error(`${where}: expected "${v}" in {{${src}}}`);
    p++;
  };
  const num = (name: string): number => {
    const v = lookup(vars, name, where);
    if (typeof v !== "number") throw new Error(`${where}: "${name}" is text, but {{${src}}} needs a number`);
    return v;
  };
  function expr(): number {
    let v = term();
    while (peekOp("+") || peekOp("-")) {
      const op = (toks[p++] as { v: string }).v;
      const r = term();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }
  function term(): number {
    let v = unary();
    while (peekOp("*") || peekOp("/")) {
      const op = (toks[p++] as { v: string }).v;
      const r = unary();
      if (op === "/" && r === 0) throw new Error(`${where}: division by zero in {{${src}}}`);
      v = op === "*" ? v * r : v / r;
    }
    return v;
  }
  function unary(): number {
    if (peekOp("-")) {
      p++;
      return -unary();
    }
    return primary();
  }
  function primary(): number {
    const t = toks[p++];
    if (!t) throw new Error(`${where}: {{${src}}} ends too early`);
    if (t.t === "num") return t.v;
    if (t.t === "op" && t.v === "(") {
      const v = expr();
      expect(")");
      return v;
    }
    if (t.t === "id") {
      if (peekOp("(")) {
        p++;
        const args: number[] = [];
        if (!peekOp(")")) {
          args.push(expr());
          while (peekOp(",")) {
            p++;
            args.push(expr());
          }
        }
        expect(")");
        return callFn(t.v, args, where);
      }
      return num(t.v);
    }
    throw new Error(`${where}: unexpected "${t.v}" in {{${src}}}`);
  }
  const v = expr();
  if (p !== toks.length) throw new Error(`${where}: could not read all of {{${src}}}`);
  if (!Number.isFinite(v)) throw new Error(`${where}: {{${src}}} is not a finite number`);
  return v;
}

function applyFormat(v: any, fmt: string | undefined, whole: boolean, where: string, src: string): any {
  if (!fmt) {
    if (whole) return v;
    return typeof v === "number" ? String(Math.round(v * 100) / 100) : String(v);
  }
  if (typeof v !== "number") throw new Error(`${where}: format "${fmt}" needs a number, but {{${src}}} is not one`);
  if (/^\d$/.test(fmt)) {
    const d = Number(fmt);
    return whole ? Number(fixed(v, d)) : fixed(v, d);
  }
  switch (fmt) {
    case "round":
      return whole ? Math.round(v) : String(Math.round(v));
    case "money":
      return money(v);
    case "money2":
      return money(v, 2);
    case "pct1":
      return pct1(v);
    case "signed":
      return signed(v);
    case "pts":
      return pts(v);
    default:
      throw new Error(`${where}: unknown format "${fmt}" in {{${src}}}. Use 0-9, round, money, money2, pct1, signed or pts.`);
  }
}

function evalPlaceholder(inner: string, vars: Vars, where: string, whole: boolean): any {
  const [expr, fmt] = inner.split("|").map((s) => s.trim());
  const v = evaluate(expr, vars, where);
  return applyFormat(v, fmt, whole, where, inner);
}

const WHOLE = /^\{\{([^{}]+)\}\}$/;
const ANY = /\{\{([^{}]+)\}\}/g;

export function interpolateString(s: string, vars: Vars, where: string): any {
  const m = WHOLE.exec(s);
  if (m) return evalPlaceholder(m[1], vars, where, true);
  return s.replace(ANY, (_, inner: string) => String(evalPlaceholder(inner, vars, where, false)));
}

/**
 * Walks any JSON value and fills every placeholder.
 * An object with exactly the two keys "above" and "below" is a choice: the first is used when the share price is above
 * Scope's base-case fair value, the second when it is below. It needs vars.flags.aboveFair.
 */
export function deepInterpolate(value: any, vars: Vars, where: string): any {
  if (typeof value === "string") return interpolateString(value, vars, where);
  if (Array.isArray(value)) return value.map((v, i) => deepInterpolate(v, vars, `${where}[${i}]`));
  if (value !== null && typeof value === "object") {
    const keys = Object.keys(value).sort();
    if (keys.length === 2 && keys[0] === "above" && keys[1] === "below") {
      const above = vars.flags?.aboveFair;
      if (typeof above !== "boolean") {
        throw new Error(`${where}: has an above/below choice, but there is no fair value to compare the price with`);
      }
      return deepInterpolate(above ? value.above : value.below, vars, `${where}.${above ? "above" : "below"}`);
    }
    // {"if": "<expression>", "then": ..., "else": ...}: "then" when the expression is above 0, otherwise "else".
    if (keys.length === 3 && keys[0] === "else" && keys[1] === "if" && keys[2] === "then") {
      if (typeof value.if !== "string") throw new Error(`${where}: "if" must be an expression in text`);
      const c = evaluate(value.if, vars, `${where}.if`);
      const yes = typeof c === "number" ? c > 0 : Boolean(c);
      return deepInterpolate(yes ? value.then : value.else, vars, `${where}.${yes ? "then" : "else"}`);
    }
    const out: Record<string, any> = {};
    for (const k of Object.keys(value)) out[k] = deepInterpolate(value[k], vars, `${where}.${k}`);
    return out;
  }
  return value;
}

/** Runs the "calc" block of a content file in order. Each result is stored as vars.c.<name> and can be used by the next one. */
export function runCalc(calc: Record<string, string> | undefined, vars: Vars, where: string): void {
  vars.c = {};
  for (const [name, src] of Object.entries(calc ?? {})) {
    const v = evaluate(src, vars, `${where}.calc.${name}`);
    if (typeof v !== "number") throw new Error(`${where}.calc.${name}: a calc must give a number`);
    vars.c[name] = v;
  }
}