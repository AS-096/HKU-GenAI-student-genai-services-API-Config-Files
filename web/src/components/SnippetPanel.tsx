import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { EndpointSpec, ModelSpec, ServiceSpec } from '../types';
import { HighlightedCode } from './HighlightedCode';
import type { CodeLanguage } from './HighlightedCode';
import {
  buildCurlBash,
  buildJavaScript,
  buildPowerShell,
  buildPython,
  buildTargetUrl,
  buildVsCodeEntry,
} from '../utils/snippets';

interface SnippetPanelProps {
  service: ServiceSpec;
  endpoint: EndpointSpec;
  selectedModel: string;
  queryValues: Record<string, string>;
  bodyText: string;
}

type SnippetTab = 'curl' | 'powershell' | 'javascript' | 'python' | 'vscode';

export function SnippetPanel({
  service,
  endpoint,
  selectedModel,
  queryValues,
  bodyText,
}: SnippetPanelProps) {
  const [activeTab, setActiveTab] = useState<SnippetTab>('curl');
  const [copied, setCopied] = useState(false);

  const url = buildTargetUrl(service, endpoint, selectedModel, queryValues);
  const modelObj: ModelSpec | undefined = endpoint.models.find(
    (m) => m.id === selectedModel
  );
  const vscodeSnippet = buildVsCodeEntry(url, modelObj);

  const effectiveTab =
    activeTab === 'vscode' && !vscodeSnippet ? 'curl' : activeTab;

  const snippetMap: Record<SnippetTab, string> = {
    curl: buildCurlBash(url, endpoint.method, bodyText),
    powershell: buildPowerShell(url, endpoint.method, bodyText),
    javascript: buildJavaScript(url, endpoint.method, bodyText),
    python: buildPython(url, endpoint.method, bodyText),
    vscode: vscodeSnippet || '',
  };

  const currentCode = snippetMap[effectiveTab];
  const languages: Record<SnippetTab, CodeLanguage> = {
    curl: 'bash',
    powershell: 'powershell',
    javascript: 'javascript',
    python: 'python',
    vscode: 'json',
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(currentCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const tabs: { id: SnippetTab; label: string; hidden?: boolean }[] = [
    { id: 'curl', label: 'cURL (Bash)' },
    { id: 'powershell', label: 'PowerShell' },
    { id: 'javascript', label: 'JavaScript (fetch)' },
    { id: 'python', label: 'Python (requests)' },
    { id: 'vscode', label: 'VS Code Copilot', hidden: !vscodeSnippet },
  ];

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h3>Code Snippets</h3>
          <p className="muted">
            Generated for <code>{endpoint.method} {url}</code> using environment
            placeholders (never embeds your API key).
          </p>
        </div>
        <button className="btn btn-primary" onClick={handleCopy}>
          {copied ? <Check size={15} /> : <Copy size={15} />}
          <span>{copied ? 'Copied' : 'Copy Snippet'}</span>
        </button>
      </div>

      <div className="subtabs">
        {tabs
          .filter((t) => !t.hidden)
          .map((tab) => (
            <button
              key={tab.id}
              className={`subtab ${effectiveTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
      </div>

      <pre className="code-block">
        <HighlightedCode text={currentCode} language={languages[effectiveTab]} />
      </pre>
    </div>
  );
}
