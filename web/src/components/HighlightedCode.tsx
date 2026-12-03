import { useMemo } from 'react';
import type { ReactNode } from 'react';
import Prism from 'prismjs';
import type { TokenStream } from 'prismjs';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-powershell';
import 'prismjs/components/prism-python';

export type CodeLanguage = 'bash' | 'javascript' | 'json' | 'powershell' | 'python';

function renderTokens(tokens: TokenStream): ReactNode {
  if (typeof tokens === 'string') return tokens;
  if (Array.isArray(tokens)) {
    return tokens.map((token, index) => (
      typeof token === 'string'
        ? token
        : <span className={`token ${token.type}`} key={index}>{renderTokens(token.content)}</span>
    ));
  }
  return <span className={`token ${tokens.type}`}>{renderTokens(tokens.content)}</span>;
}

export function HighlightedCode({ text, language }: { text: string; language: CodeLanguage }) {
  const content = useMemo(
    () => renderTokens(Prism.tokenize(text, Prism.languages[language])),
    [text, language]
  );
  return <code>{content}</code>;
}
