// A small DOM, so React's client renderer can run in a test (#145). The project has no DOM library.
// shortcut: it has only what React, the planner board and the pages' catalog states use (no layout: sizes, ResizeObserver, scroll;
// for scroll, only the element that focus scrolled into view);
// use a DOM library (such as jsdom) when a test needs layout or scroll, for example the map canvas (React Flow).

import type { TestContext } from "node:test";

const HTML_NS = "http://www.w3.org/1999/xhtml";
const FOCUSABLE = new Set(["A", "BUTTON", "INPUT", "SELECT", "SUMMARY", "TEXTAREA"]);
type Listener = (event: object) => void;
type ListenerOptions = boolean | { capture?: boolean };
const listenerKey = (type: string, options?: ListenerOptions) => `${type}:${typeof options === "object" ? Boolean(options.capture) : Boolean(options)}`;
type Match = (element: FakeElement) => boolean;

/** A compound selector: an optional tag name, then `.class`, `[attribute]` and `:not([attribute])` parts, such as `button:not([data-keep-open])`. */
const COMPOUND = /^([a-z][\w-]*)?((?:\.[\w-]+|\[[\w-]+\]|:not\(\[[\w-]+\]\))*)$/i;
const PART = /\.([\w-]+)|\[([\w-]+)\]|:not\(\[([\w-]+)\]\)/g;
function compoundMatch(selector: string): Match {
  const parsed = COMPOUND.exec(selector);
  // A selector that the fake DOM reads wrongly could pass a test by mistake, so it stops the test.
  if (!parsed) throw new Error(`The fake DOM cannot read the selector "${selector}". Add what it needs to tests/fake-dom.ts.`);
  const tag = parsed[1]?.toUpperCase();
  const parts = [...parsed[2].matchAll(PART)];
  return (element) => (!tag || element.nodeName === tag) && parts.every(([, className, attribute, absent]) =>
    className ? (element.getAttribute("class") ?? "").split(/\s+/).includes(className)
      : attribute ? element.hasAttribute(attribute)
        : !element.hasAttribute(absent));
}
/** Selectors as a browser reads them, for the parts that the components use: compound selectors joined by spaces (descendant) and commas (any one). */
function selectorMatch(selectors: string): Match {
  const lists = selectors.split(",").map((selector) => selector.trim().split(/\s+/).map(compoundMatch));
  // The last compound matches the element. Each compound before it matches an ancestor, in order.
  const under = (node: FakeNode | null, list: Match[], index: number): boolean =>
    index < 0 || (node instanceof FakeElement && under(node.parentNode, list, list[index](node) ? index - 1 : index));
  return (element) => lists.some((list) => list.at(-1)!(element) && under(element.parentNode, list, list.length - 2));
}

class FakeNode {
  parentNode: FakeNode | null = null;
  childNodes: FakeNode[] = [];
  readonly listeners = new Map<string, Listener[]>();
  constructor(readonly nodeType: number, readonly nodeName: string, readonly ownerDocument: FakeDocument | null) {}
  get firstChild(): FakeNode | null { return this.childNodes[0] ?? null; }
  get lastChild(): FakeNode | null { return this.childNodes.at(-1) ?? null; }
  get nextSibling(): FakeNode | null {
    const siblings = this.parentNode?.childNodes ?? [];
    return siblings[siblings.indexOf(this) + 1] ?? null;
  }
  insertBefore<T extends FakeNode>(child: T, before: FakeNode | null): T {
    child.parentNode?.removeChild(child);
    this.childNodes.splice(before ? this.childNodes.indexOf(before) : this.childNodes.length, 0, child);
    child.parentNode = this;
    return child;
  }
  appendChild<T extends FakeNode>(child: T): T { return this.insertBefore(child, null); }
  removeChild<T extends FakeNode>(child: T): T {
    this.childNodes.splice(this.childNodes.indexOf(child), 1);
    child.parentNode = null;
    return child;
  }
  contains(node: FakeNode | null): boolean { return node !== null && (node === this || this.contains(node.parentNode)); }
  get textContent(): string { return this.childNodes.map((child) => child.textContent).join(""); }
  set textContent(text: string) {
    for (const child of this.childNodes) child.parentNode = null;
    this.childNodes = [];
    if (text) this.appendChild(new FakeText(text, this.ownerDocument));
  }
  addEventListener(type: string, listener: Listener, options?: ListenerOptions) {
    const key = listenerKey(type, options);
    this.listeners.set(key, [...(this.listeners.get(key) ?? []), listener]);
  }
  removeEventListener(type: string, listener: Listener, options?: ListenerOptions) {
    const key = listenerKey(type, options);
    this.listeners.set(key, (this.listeners.get(key) ?? []).filter((item) => item !== listener));
  }
  /** The elements below this node, in document order. */
  *elements(): Generator<FakeElement> {
    for (const child of this.childNodes) {
      if (child instanceof FakeElement) yield child;
      yield* child.elements();
    }
  }
  /** The first element below this node that matches `selectors`, such as "main h1" (see selectorMatch). */
  querySelector(selectors: string): FakeElement | null {
    const match = selectorMatch(selectors);
    for (const element of this.elements()) if (match(element)) return element;
    return null;
  }
}

class FakeText extends FakeNode {
  constructor(public nodeValue: string, ownerDocument: FakeDocument | null) { super(3, "#text", ownerDocument); }
  override get textContent(): string { return this.nodeValue; }
  override set textContent(text: string) { this.nodeValue = text; }
}

export class FakeElement extends FakeNode {
  readonly attributes = new Map<string, string>();
  readonly style: Record<string, string> = {};
  constructor(readonly namespaceURI: string, localName: string, ownerDocument: FakeDocument) {
    super(1, namespaceURI === HTML_NS ? localName.toUpperCase() : localName, ownerDocument);
  }
  get tagName(): string { return this.nodeName; }
  /** The options below a select. React reads them to mark the selected option (#147, #149). */
  get options(): FakeElement[] { return [...this.elements()].filter((element) => element.nodeName === "OPTION"); }
  getAttribute(name: string): string | null { return this.attributes.get(name) ?? null; }
  hasAttribute(name: string): boolean { return this.attributes.has(name); }
  setAttribute(name: string, value: unknown) { this.attributes.set(name, String(value)); }
  removeAttribute(name: string) { this.attributes.delete(name); }
  get tabIndex(): number { return Number(this.getAttribute("tabindex") ?? (FOCUSABLE.has(this.nodeName) ? 0 : -1)); }
  set tabIndex(value: number) { this.setAttribute("tabindex", value); }
  /** A control takes focus unless it is disabled. Any other element, such as a heading, takes focus only with tabindex -1.
   *  Stricter than a browser, which also focuses tabindex 0: a test fails if code puts a heading in the Tab order (#145).
   *  Like a browser, focus scrolls the element into view unless `preventScroll` is set (see FakeDocument.scrolledIntoView, #303). */
  focus(options?: { preventScroll?: boolean }) {
    if (!(FOCUSABLE.has(this.nodeName) ? !this.hasAttribute("disabled") : this.getAttribute("tabindex") === "-1")) return;
    this.ownerDocument!.focused = this;
    if (!options?.preventScroll) this.ownerDocument!.scrolledIntoView = this;
  }
  /** Like a browser: the focused element loses focus, so the body has focus, and it fires focusout, which React reads as onBlur.
   *  An element without focus does nothing. Enter in the semester name blurs the field to save the name (#298). */
  blur() {
    if (this.ownerDocument!.focused !== this) return;
    this.ownerDocument!.focused = null;
    this.dispatch("focusout", { relatedTarget: null });
  }
  /** This element, or the nearest element above it, that matches `selectors` (see selectorMatch). The plan menu closes with it (#162). */
  closest(selectors: string): FakeElement | null {
    const match = selectorMatch(selectors);
    for (let node: FakeNode | null = this; node instanceof FakeElement; node = node.parentNode) if (match(node)) return node;
    return null;
  }
  click() { this.dispatch("click"); }
  /** The fake DOM has no CSS, so an element has no animations. A test can give the loading boxes their fade-in (animateLoadingBoxes, #249). */
  getAnimations(): FakeAnimation[] { return []; }
  /** Like a browser: capture listeners from the top down, then bubble listeners from this element up.
   *  A test sends "change" after it sets the value of a select (#156). `fields` go on the event, such as the key of a keydown (#255). */
  dispatch(type: string, fields: object = {}) {
    const path: FakeNode[] = [];
    for (let node: FakeNode | null = this; node; node = node.parentNode) path.push(node);
    const event = { type, target: this, timeStamp: Date.now(), defaultPrevented: false, preventDefault() { event.defaultPrevented = true; }, stopPropagation() {}, ...fields };
    for (const node of [...path].reverse()) for (const listener of node.listeners.get(`${type}:true`) ?? []) listener(event);
    for (const node of path) for (const listener of node.listeners.get(`${type}:false`) ?? []) listener(event);
  }
}

export class FakeDocument extends FakeNode {
  focused: FakeElement | null = null;
  /** The element that focus last scrolled into view. The fake DOM has no layout, so this one element stands for the scroll position.
   *  A test sets it to say where the user scrolled: a wheel or a swipe scrolls with no focus (#303). */
  scrolledIntoView: FakeElement | null = null;
  defaultView: object | null = null;
  readonly documentElement: FakeElement;
  readonly body: FakeElement;
  constructor() {
    super(9, "#document", null);
    this.documentElement = this.appendChild(this.createElement("html"));
    this.body = this.documentElement.appendChild(this.createElement("body"));
  }
  /** Like a browser: when the focused element leaves the document, the body has focus. */
  get activeElement(): FakeElement { return this.focused && this.contains(this.focused) ? this.focused : this.body; }
  createElement(name: string) { return new FakeElement(HTML_NS, name, this); }
  createElementNS(namespace: string, name: string) { return new FakeElement(namespace, name, this); }
  createTextNode(text: string) { return new FakeText(text, this); }
  getElementById(id: string): FakeElement | null {
    for (const element of this.elements()) if (element.getAttribute("id") === id) return element;
    return null;
  }
}

/**
 * Window timers on a test clock: a timer runs only when the test moves the clock with `tick` (#226).
 * A test of the loading delay (300 ms) does not wait in real time, and a slow test machine cannot end the delay early.
 * `pending`: the timers that did not run and were not stopped, by id.
 */
export function createFakeClock() {
  let now = 0;
  let last = 0;
  const pending = new Map<number, { at: number; run: () => void }>();
  const earliest = () => [...pending].sort(([, a], [, b]) => a.at - b.at)[0];
  return {
    pending,
    /** The time on the test clock, in ms from its start. */
    now: () => now,
    // A browser takes the delay as a whole number of ms (WebIDL long), so it drops the fraction. The timer can then run before the time it was set for.
    setTimeout: (run: () => void, ms = 0) => { pending.set(++last, { at: now + Math.trunc(ms), run }); return last; },
    clearTimeout: (id: number) => { pending.delete(id); },
    /** Moves the clock `ms` forward. Each timer that is due runs, in time order. */
    tick(ms: number) {
      const end = now + ms;
      for (let next = earliest(); next && next[1].at <= end; next = earliest()) {
        pending.delete(next[0]);
        now = next[1].at;
        next[1].run();
      }
      now = end;
    },
  };
}

/** A CSS animation as the loading state reads it: its start time on the document timeline, in ms. */
export type FakeAnimation = { startTime: number | null };

/**
 * Gives each loading box the fade-in of globals.css (#249). It starts when the box mounts, on the test clock, as when the browser paints the box at once.
 * performance.now reads the test clock too, so the time that the box shows and the time of the page move together.
 * shortcut: a box starts at its mount, not at the next frame; give it a null start first if a test needs a box that never painted.
 */
export function animateLoadingBoxes(t: TestContext, clock: ReturnType<typeof createFakeClock>) {
  const animations = new WeakMap<FakeElement, FakeAnimation>();
  t.mock.method(FakeElement.prototype, "getAnimations", function (this: FakeElement) {
    if (!(this.getAttribute("class") ?? "").split(/\s+/).includes("loading-state")) return [];
    if (!animations.has(this)) animations.set(this, { startTime: clock.now() });
    return [animations.get(this)!];
  });
  t.mock.method(performance, "now", () => clock.now());
}

/** A document, and a window with it and an in-memory localStorage. */
export function createFakeDom() {
  const document = new FakeDocument();
  const items = new Map<string, string>();
  const window = {
    document,
    HTMLIFrameElement: class {}, // React looks for iframes around the focused element.
    localStorage: {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => { items.set(key, String(value)); },
      removeItem: (key: string) => { items.delete(key); },
    },
    addEventListener() {},
    removeEventListener() {},
    // A link (next/link) waits for an idle moment through self.setTimeout; in a browser, self is the window (#147).
    setTimeout,
    clearTimeout,
  };
  document.defaultView = window;
  return { document, window };
}
