import { lazy, Suspense } from 'react';

const ChatMarkdown = lazy(() => import('./ChatMarkdown'));

/**
 * Message body for the AI chats. AI replies are rendered as markdown + math (loaded on demand);
 * the user's own messages stay plain text.
 */
export function ChatText({ text, markdown }: { text: string; markdown: boolean }) {
  const plain = <div className="whitespace-pre-wrap break-words leading-relaxed">{text}</div>;
  if (!markdown) return plain;
  return (
    <Suspense fallback={plain}>
      <ChatMarkdown text={text} />
    </Suspense>
  );
}
