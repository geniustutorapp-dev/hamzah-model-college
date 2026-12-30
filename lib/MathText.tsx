import React from 'react';

type Part = { node: React.ReactNode; bare: React.ReactNode; end: number; maths: boolean };
const SUP = /^[⁰¹²³⁴⁵⁶⁷⁸⁹ⁿˣ⁺⁻]+/;

function closing(s: string, i: number) {
  let depth = 0;
  for (let k = i; k < s.length; k++) {
    if (s[k] === '(') depth++;
    if (s[k] === ')' && --depth === 0) return k;
  }
  return -1;
}

function factor(s: string, i: number, afterNumber: boolean): Part | null {
  const rest = s.slice(i);
  const root = /^(sqrt|√|∛)/.exec(rest);
  if (root) {
    const j = i + root[0].length;
    let inner: React.ReactNode = null;
    let end = j;
    if (s[j] === '(' && closing(s, j) > 0) {
      end = closing(s, j) + 1;
      inner = render(s.slice(j + 1, end - 1));
    } else {
      const m = /^(\d+(\.\d+)?|[A-Za-z])/.exec(s.slice(j));
      if (!m) return null;
      inner = m[0];
      end = j + m[0].length;
    }
    const node = (
      <span className="whitespace-nowrap">
        {root[0] === '∛' ? '∛' : '√'}
        <span style={{ borderTop: '1px solid', padding: '0 2px' }}>{inner}</span>
      </span>
    );
    return { node, bare: node, end, maths: true };
  }
  if (s[i] === '(') {
    const k = closing(s, i);
    if (k < 0) return null;
    const inner = s.slice(i + 1, k);
    const content = render(inner);
    const maths = !/[A-Za-z]{3,}/.test(inner.replace(/sqrt/g, ''));
    return { node: <>({content})</>, bare: content, end: k + 1, maths };
  }
  const num = /^\d+(\.\d+)?/.exec(rest);
  if (num) return { node: num[0], bare: num[0], end: i + num[0].length, maths: true };
  const word = /^[A-Za-z]+/.exec(rest);
  if (!word) return null;
  const w = word[0];
  const maths = w.length === 1 || s[i + w.length] === '^' || (afterNumber && w.length <= 2);
  return { node: w, bare: w, end: i + w.length, maths };
}

function term(s: string, i: number): Part | null {
  let part = factor(s, i, false);
  if (!part || !part.maths) return part;
  const nodes: React.ReactNode[] = [];
  let end = i;
  let count = 0;
  let powered = false;
  let only: React.ReactNode = null;
  while (part && part.maths) {
    nodes.push(<React.Fragment key={nodes.length}>{part.node}</React.Fragment>);
    only = part.bare;
    count++;
    end = part.end;
    if (s[end] === '^') {
      const j = end + 1;
      let power: React.ReactNode = null;
      if (s[j] === '(' && closing(s, j) > 0) {
        end = closing(s, j) + 1;
        power = render(s.slice(j + 1, end - 1));
      } else {
        const m = /^-?(\d+(\/\d+)?|[A-Za-z])/.exec(s.slice(j));
        if (m) {
          power = m[0];
          end = j + m[0].length;
        }
      }
      if (power) {
        nodes.push(<sup key={nodes.length}>{power}</sup>);
        powered = true;
      }
    }
    const sup = SUP.exec(s.slice(end));
    if (sup) {
      nodes.push(<React.Fragment key={nodes.length}>{sup[0]}</React.Fragment>);
      end += sup[0].length;
      powered = true;
    }
    part = factor(s, end, /\d$/.test(s.slice(0, end)));
  }
  const node = <>{nodes}</>;
  return { node, bare: count === 1 && !powered ? only : node, end, maths: true };
}

function render(s: string): React.ReactNode {
  const out: React.ReactNode[] = [];
  let i = 0;
  while (i < s.length) {
    const top = term(s, i);
    if (!top) {
      out.push(s[i]);
      i++;
      continue;
    }
    if (top.maths && s[top.end] === '/' && s[i - 1] !== '/') {
      const low = term(s, top.end + 1);
      const unit = /(m|km|cm)$/.test(s.slice(i, top.end)) && /^(s|h)\b/.test(s.slice(top.end + 1));
      if (low && low.maths && s[low.end] !== '/' && !unit) {
        out.push(
          <span key={i} className="mx-0.5 inline-flex flex-col items-center align-middle leading-tight">
            <span className="px-1" style={{ borderBottom: '1px solid' }}>{top.bare}</span>
            <span className="px-1">{low.bare}</span>
          </span>
        );
        i = low.end;
        continue;
      }
    }
    out.push(<React.Fragment key={i}>{top.node}</React.Fragment>);
    i = top.end;
  }
  return <>{out}</>;
}

export default function MathText({ text }: { text: string | null | undefined }) {
  return <>{render(text || '')}</>;
}
