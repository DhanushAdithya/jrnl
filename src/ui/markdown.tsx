import type { ComponentChildren } from "preact";
import { useMemo, useState } from "preact/hooks";

function isSafeHttpUrl(url: string): boolean {
  return /^https?:\/\/\S+$/i.test(url);
}

function splitTrailingUrlPunct(raw: string): { url: string; tail: string } {
  let url = raw;
  let tail = "";
  while (/[.,;:!?'"\])]/.test(url.slice(-1))) {
    const ch = url.slice(-1);
    if (
      ch === ")" &&
      (url.match(/\(/g)?.length ?? 0) >= (url.match(/\)/g)?.length ?? 0)
    ) {
      break;
    }
    tail = ch + tail;
    url = url.slice(0, -1);
  }
  return { url, tail };
}

function renderInline(
  text: string,
  keyPrefix: string,
  depth = 0,
): ComponentChildren[] {
  if (!text) return [];
  if (depth > 4) return [text];

  const out: ComponentChildren[] = [];
  let i = 0;
  let buf = "";
  let tok = 0;

  const flush = () => {
    if (buf) {
      out.push(buf);
      buf = "";
    }
  };

  while (i < text.length) {
    const rest = text.slice(i);

    // Inline code: `...`
    if (text[i] === "`") {
      const end = text.indexOf("`", i + 1);
      if (end > i + 1) {
        flush();
        out.push(
          <code key={`${keyPrefix}-c-${tok++}`} class="md-code">
            {text.slice(i + 1, end)}
          </code>,
        );
        i = end + 1;
        continue;
      }
    }

    // Markdown link: [label](https://...)
    if (text[i] === "[") {
      const m = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/.exec(rest);
      if (m && isSafeHttpUrl(m[2])) {
        flush();
        out.push(
          <a
            key={`${keyPrefix}-a-${tok++}`}
            class="md-link"
            href={m[2]}
            target="_blank"
            rel="noopener noreferrer"
          >
            {renderInline(m[1], `${keyPrefix}-la-${tok}`, depth + 1)}
          </a>,
        );
        i += m[0].length;
        continue;
      }
    }

    // Bare URL auto-link
    if (rest.startsWith("http://") || rest.startsWith("https://")) {
      const m = /^https?:\/\/[^\s<]+/.exec(rest);
      if (m) {
        const { url, tail } = splitTrailingUrlPunct(m[0]);
        if (isSafeHttpUrl(url)) {
          flush();
          out.push(
            <a
              key={`${keyPrefix}-u-${tok++}`}
              class="md-link"
              href={url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {url}
            </a>,
          );
          if (tail) out.push(tail);
          i += m[0].length;
          continue;
        }
      }
    }

    // Strikethrough: ~~...~~
    if (rest.startsWith("~~")) {
      const m = /^~~(?=\S)(.+?)(?<=\S)~~/.exec(rest);
      if (m) {
        flush();
        out.push(
          <del key={`${keyPrefix}-s-${tok++}`} class="md-del">
            {renderInline(m[1], `${keyPrefix}-ls-${tok}`, depth + 1)}
          </del>,
        );
        i += m[0].length;
        continue;
      }
    }

    // Bold: **...** or __...__
    if (rest.startsWith("**") || rest.startsWith("__")) {
      const marker = rest.slice(0, 2);
      const m =
        marker === "**"
          ? /^\*\*(?=\S)(.+?)(?<=\S)\*\*/.exec(rest)
          : /^__(?=\S)(.+?)(?<=\S)__/.exec(rest);
      if (m) {
        flush();
        out.push(
          <strong key={`${keyPrefix}-b-${tok++}`} class="md-strong">
            {renderInline(m[1], `${keyPrefix}-lb-${tok}`, depth + 1)}
          </strong>,
        );
        i += m[0].length;
        continue;
      }
    }

    // Italic: *...*
    if (text[i] === "*" && text[i + 1] !== "*") {
      const m = /^\*(?=\S)([^*]+?)(?<=\S)\*/.exec(rest);
      if (m) {
        flush();
        out.push(
          <em key={`${keyPrefix}-i-${tok++}`} class="md-em">
            {renderInline(m[1], `${keyPrefix}-li-${tok}`, depth + 1)}
          </em>,
        );
        i += m[0].length;
        continue;
      }
    }

    // Italic: _..._ (avoid breaking snake_case words)
    if (text[i] === "_" && text[i + 1] !== "_") {
      const prev = i === 0 ? "" : text[i - 1];
      if (!prev || /[\s([{"']/.test(prev)) {
        const m = /^_(?=\S)([^_]+?)(?<=\S)_/.exec(rest);
        if (m) {
          const next = text[i + m[0].length] ?? "";
          if (!next || /[\s.,;:!?)\]}"']/.test(next)) {
            flush();
            out.push(
              <em key={`${keyPrefix}-i2-${tok++}`} class="md-em">
                {renderInline(m[1], `${keyPrefix}-li2-${tok}`, depth + 1)}
              </em>,
            );
            i += m[0].length;
            continue;
          }
        }
      }
    }

    buf += text[i];
    i++;
  }

  flush();
  return out;
}

function renderLinesWithBreaks(lines: string[], keyPrefix: string) {
  const nodes: ComponentChildren[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (i > 0) nodes.push(<br key={`${keyPrefix}-br-${i}`} />);
    nodes.push(...renderInline(lines[i], `${keyPrefix}-l-${i}`));
  }
  return nodes;
}

function CodeBlock(props: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    navigator.clipboard
      .writeText(props.code)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1400);
      })
      .catch(() => {});
  };

  return (
    <div class="md-codeblock">
      <div class="md-codeblock-head">
        <span class="md-codeblock-lang">{props.lang || "code"}</span>
        <button
          type="button"
          class="md-codeblock-copy"
          onClick={handleCopy}
          aria-label="Copy code"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre class="md-pre">
        <code>{props.code}</code>
      </pre>
    </div>
  );
}

type Block =
  | { type: "code"; lang: string; code: string }
  | { type: "heading"; level: 1 | 2 | 3; text: string }
  | { type: "quote"; lines: string[] }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "para"; lines: string[] };

function parseBlocks(src: string): Block[] {
  const rawLines = src.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < rawLines.length) {
    const line = rawLines[i];

    // Blank line separator
    if (line.trim() === "") {
      i++;
      continue;
    }

    // Fenced code block: ```lang
    const fenceMatch = /^```([^\s`]*)\s*$/.exec(line);
    if (fenceMatch) {
      const lang = fenceMatch[1];
      const codeLines: string[] = [];
      i++;
      while (i < rawLines.length && !/^```\s*$/.test(rawLines[i])) {
        codeLines.push(rawLines[i]);
        i++;
      }
      if (i < rawLines.length && /^```\s*$/.test(rawLines[i])) {
        i++;
      }
      blocks.push({ type: "code", lang, code: codeLines.join("\n") });
      continue;
    }

    // Heading: #, ##, ###
    const hMatch = /^(#{1,3})\s+(.+)$/.exec(line);
    if (hMatch) {
      blocks.push({
        type: "heading",
        level: hMatch[1].length as 1 | 2 | 3,
        text: hMatch[2],
      });
      i++;
      continue;
    }

    // Blockquote: > ...
    if (/^>\s?/.test(line)) {
      const qLines: string[] = [];
      while (i < rawLines.length && /^>\s?/.test(rawLines[i])) {
        qLines.push(rawLines[i].replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ type: "quote", lines: qLines });
      continue;
    }

    // Unordered list: - or *
    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < rawLines.length && /^[-*]\s+/.test(rawLines[i])) {
        items.push(rawLines[i].replace(/^[-*]\s+/, ""));
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    // Ordered list: 1. ...
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < rawLines.length && /^\d+\.\s+/.test(rawLines[i])) {
        items.push(rawLines[i].replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    // Paragraph (stop before blank lines or other block starters)
    const pLines: string[] = [];
    while (
      i < rawLines.length &&
      rawLines[i].trim() !== "" &&
      !/^```/.test(rawLines[i]) &&
      !/^#{1,3}\s+/.test(rawLines[i]) &&
      !/^>\s?/.test(rawLines[i]) &&
      !/^[-*]\s+/.test(rawLines[i]) &&
      !/^\d+\.\s+/.test(rawLines[i])
    ) {
      pLines.push(rawLines[i]);
      i++;
    }
    if (pLines.length > 0) {
      blocks.push({ type: "para", lines: pLines });
    }
  }

  return blocks;
}

export function MarkdownText(props: { text: string }) {
  const blocks = useMemo(() => parseBlocks(props.text), [props.text]);

  return (
    <div class="md-body">
      {blocks.map((block, idx) => {
        const key = `b-${idx}`;
        switch (block.type) {
          case "code":
            return <CodeBlock key={key} lang={block.lang} code={block.code} />;
          case "heading":
            return (
              <div key={key} class={`md-h md-h${block.level}`}>
                {renderInline(block.text, key)}
              </div>
            );
          case "quote":
            return (
              <blockquote key={key} class="md-quote">
                {renderLinesWithBreaks(block.lines, key)}
              </blockquote>
            );
          case "ul":
            return (
              <ul key={key} class="md-list">
                {block.items.map((item, j) => (
                  <li key={`${key}-${j}`}>
                    {renderInline(item, `${key}-${j}`)}
                  </li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={key} class="md-list">
                {block.items.map((item, j) => (
                  <li key={`${key}-${j}`}>
                    {renderInline(item, `${key}-${j}`)}
                  </li>
                ))}
              </ol>
            );
          case "para":
            return (
              <p key={key} class="md-p">
                {renderLinesWithBreaks(block.lines, key)}
              </p>
            );
        }
      })}
    </div>
  );
}
