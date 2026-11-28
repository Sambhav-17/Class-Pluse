import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

// Gemini sometimes writes math as \( … \) or \[ … \]; remark-math only knows $ … $ and $$ … $$.
// Inside a table row, a "|" in math (like |det(A)|) would split the cell, so it becomes \vert.
function protectTablePipes(text: string) {
  return text
    .split('\n')
    .map((line) =>
      line.trimStart().startsWith('|')
        ? line.replace(/\$([^$\n]+)\$/g, (_, body: string) => `$${body.replace(/\\?\|/g, '\\vert ')}$`)
        : line
    )
    .join('\n');
}

function normaliseMath(text: string) {
  return protectTablePipes(
    text
      .replace(/\\\[([\s\S]+?)\\\]/g, (_, body: string) => `\n$$\n${body.trim()}\n$$\n`)
      .replace(/\\\(([\s\S]+?)\\\)/g, (_, body: string) => `$${body.trim()}$`)
  );
}

const components: Components = {
  a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
  table: ({ node: _node, ...props }) => (
    <div className="cp-md-table">
      <table {...props} />
    </div>
  ),
};

/** Renders an AI reply: GitHub-flavoured markdown plus KaTeX math. Raw HTML is never rendered. */
export default function ChatMarkdown({ text }: { text: string }) {
  return (
    <div className="cp-md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, [remarkMath, { singleDollarTextMath: true }]]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: 'ignore' }]]}
        components={components}
      >
        {normaliseMath(text)}
      </ReactMarkdown>
    </div>
  );
}
