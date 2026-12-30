// Tests of what is a piece of a page, and of what is only a text in one.

import assert from "node:assert/strict";
import { test } from "node:test";
import { type Markup, markup } from "./markup.ts";

test("a text is escaped, and a piece that this made goes in as it is, alone or in a list", () => {
  const piece = markup`<b title="${`"'`}">${"<&>"}</b>`;
  assert.equal(piece.markup, '<b title="&quot;&#39;">&lt;&amp;&gt;</b>');
  assert.equal(markup`<p>${[piece, piece]}</p>`.markup, `<p>${piece.markup}\n${piece.markup}</p>`);
});

test("an object that came from elsewhere is no piece, though it has the same key", () => {
  const forged = JSON.parse('{ "markup": "<script>" }') as Markup;
  assert.doesNotMatch(markup`<p>${forged}${[forged]}</p>`.markup, /script/);
});
