import { useMemo } from "react";
import Prism from "prismjs";
import "prismjs/components/prism-clike";
import "prismjs/components/prism-javascript";
import "prismjs/components/prism-typescript";
import "prismjs/components/prism-jsx";
import "prismjs/components/prism-tsx";
import "prismjs/components/prism-rust";
import "prismjs/components/prism-python";
import "prismjs/components/prism-json";
import "prismjs/components/prism-sql";
import "prismjs/components/prism-css";
import "prismjs/components/prism-scss";
import "prismjs/components/prism-bash";
import "prismjs/components/prism-go";
import "prismjs/components/prism-java";
import "prismjs/components/prism-csharp";
import "prismjs/components/prism-yaml";
import "prismjs/components/prism-markdown";

const GRAMMAR: Record<string, string> = {
  rust: "rust",
  typescript: "typescript",
  javascript: "javascript",
  python: "python",
  json: "json",
  sql: "sql",
  html: "markup",
  css: "css",
  scss: "scss",
  csharp: "csharp",
  java: "java",
  go: "go",
  bash: "bash",
  yaml: "yaml",
  markdown: "markdown",
  plain: "markup",
};

export default function CodeBlock({ code, language }: { code: string; language: string | null }) {
  const key = GRAMMAR[language ?? ""] ?? "markup";
  const grammar = Prism.languages[key] ?? Prism.languages.markup;

  const html = useMemo(() => {
    try {
      return Prism.highlight(code, grammar, key);
    } catch {
      return code.replace(/[<>&]/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[char] ?? char);
    }
  }, [code, grammar, key]);

  return (
    <pre
      dir="ltr"
      className="max-h-[320px] overflow-auto rounded-xl border border-line/70 bg-[rgb(var(--c-bg))] p-3 text-left text-[12px] leading-[1.65]"
    >
      <code
        className="font-mono text-ink/90 [white-space:pre]"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </pre>
  );
}
