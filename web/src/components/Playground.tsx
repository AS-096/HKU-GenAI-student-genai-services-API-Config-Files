import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  Play,
  RotateCcw,
} from 'lucide-react';
import { EndpointSpec, ServiceSpec } from '../types';
import { buildCurlBash, buildTargetUrl } from '../utils/snippets';
import { JsonEditor } from './JsonEditor';

interface PlaygroundProps {
  services: ServiceSpec[];
  service: ServiceSpec;
  endpoint: EndpointSpec;
  apiKey: string;
  selectedModel: string;
  onSelectService: (service: ServiceSpec) => void;
  onSelectModel: (modelId: string) => void;
  onSelectEndpoint: (endpoint: EndpointSpec) => void;
  queryValues: Record<string, string>;
  onChangeQueryValue: (key: string, value: string) => void;
  bodyText: string;
  onChangeBodyText: (text: string) => void;
  onResetBody: () => void;
}

interface ResponseState {
  status: number | null;
  statusText: string;
  latencyMs: number;
  body: string;
  isError: boolean;
  isCorsLikely?: boolean;
}

function safeParseJson(text: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function Playground({
  services,
  service,
  endpoint,
  apiKey,
  selectedModel,
  onSelectService,
  onSelectModel,
  onSelectEndpoint,
  queryValues,
  onChangeQueryValue,
  bodyText,
  onChangeBodyText,
  onResetBody,
}: PlaygroundProps) {
  const [showRawJson, setShowRawJson] = useState(false);
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<ResponseState | null>(null);
  const [copiedResp, setCopiedResp] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);

  const targetUrl = buildTargetUrl(service, endpoint, selectedModel, queryValues);
  const parsedBody = useMemo(() => safeParseJson(bodyText), [bodyText]);
  const modelMeta = useMemo(
    () => endpoint.models.find((m) => m.id === selectedModel),
    [endpoint.models, selectedModel]
  );
  const providerModels = useMemo(
    () => Array.from(new Map(
      service.endpoints.flatMap((item) => item.models.map((model) => [model.id, model] as const))
    ).values()),
    [service]
  );
  const modelEndpoints = service.endpoints.filter((item) =>
    item.models.some((model) => model.id === selectedModel)
  );
  const modelMismatch = endpoint.modelPlacement === 'body' &&
    parsedBody !== null && parsedBody.model !== selectedModel;

  const updateField = (updater: (draft: Record<string, unknown>) => void) => {
    const base = safeParseJson(bodyText) ?? {};
    const draft = structuredClone(base);
    updater(draft);
    onChangeBodyText(JSON.stringify(draft, null, 2));
  };

  // Extract structured prompt values from the current JSON
  const promptInfo = useMemo(() => {
    if (!parsedBody) return { kind: 'none' as const, system: '', user: '' };

    if (Array.isArray(parsedBody.messages)) {
      const msgs = parsedBody.messages as Array<{ role?: string; content?: unknown }>;
      const sysMsg = msgs.find((m) => m.role === 'system');
      const userMsg = [...msgs].reverse().find((m) => m.role === 'user');
      const readContent = (c: unknown): string => {
        if (typeof c === 'string') return c;
        if (Array.isArray(c) && c[0] && typeof c[0] === 'object' && 'text' in c[0]) {
          return String((c[0] as { text?: unknown }).text ?? '');
        }
        return '';
      };
      return {
        kind: 'messages' as const,
        system: sysMsg ? readContent(sysMsg.content) : '',
        user: userMsg ? readContent(userMsg.content) : '',
      };
    }

    if ('input' in parsedBody) {
      return {
        kind: 'input' as const,
        system: '',
        user: typeof parsedBody.input === 'string' ? parsedBody.input : '',
      };
    }

    if ('prompt' in parsedBody) {
      return {
        kind: 'prompt' as const,
        system: '',
        user: typeof parsedBody.prompt === 'string' ? parsedBody.prompt : '',
      };
    }

    if (Array.isArray(parsedBody.contents)) {
      const first = parsedBody.contents[0] as { parts?: Array<{ text?: string }> } | undefined;
      return {
        kind: 'contents' as const,
        system: '',
        user: first?.parts?.[0]?.text ?? '',
      };
    }

    return { kind: 'none' as const, system: '', user: '' };
  }, [parsedBody]);

  const setUserPrompt = (text: string) => {
    updateField((draft) => {
      if (promptInfo.kind === 'messages' && Array.isArray(draft.messages)) {
        const msgs = draft.messages as Array<{ role?: string; content?: unknown }>;
        let idx = -1;
        for (let i = msgs.length - 1; i >= 0; i--) {
          if (msgs[i]?.role === 'user') {
            idx = i;
            break;
          }
        }
        if (idx >= 0) {
          const cur = msgs[idx];
          if (Array.isArray(cur.content) && cur.content[0] && typeof cur.content[0] === 'object') {
            (cur.content[0] as { text: string }).text = text;
          } else {
            cur.content = text;
          }
        } else {
          msgs.push({ role: 'user', content: text });
        }
      } else if (promptInfo.kind === 'input') {
        draft.input = text;
      } else if (promptInfo.kind === 'prompt') {
        draft.prompt = text;
      } else if (promptInfo.kind === 'contents' && Array.isArray(draft.contents)) {
        const first = draft.contents[0] as { parts?: Array<{ text?: string }> } | undefined;
        if (first?.parts?.[0]) {
          first.parts[0].text = text;
        }
      }
    });
  };

  const setSystemPrompt = (text: string) => {
    updateField((draft) => {
      if (!Array.isArray(draft.messages)) return;
      const msgs = draft.messages as Array<{ role?: string; content?: unknown }>;
      const idx = msgs.findIndex((m) => m.role === 'system');
      if (!text.trim()) {
        if (idx >= 0) msgs.splice(idx, 1);
      } else if (idx >= 0) {
        msgs[idx].content = text;
      } else {
        msgs.unshift({ role: 'system', content: text });
      }
    });
  };

  const isChatLike =
    endpoint.path.includes('chat') ||
    endpoint.path.includes('responses') ||
    endpoint.path.includes('converse') ||
    endpoint.path.includes('generateContent');

  const maxTokensKey = endpoint.path.includes('responses')
    ? 'max_output_tokens'
    : 'max_tokens';

  const sendRequest = async () => {
    if (!apiKey.trim()) {
      setResponse({
        status: null,
        statusText: 'Missing API Key',
        latencyMs: 0,
        body: 'Enter your HKU API key in the top bar.',
        isError: true,
      });
      return;
    }

    if (modelMismatch) {
      setResponse({
        status: null,
        statusText: 'Model mismatch',
        latencyMs: 0,
        body: 'The model in the JSON body must match the selected model.',
        isError: true,
      });
      return;
    }

    let payload: string | undefined;
    if (endpoint.method !== 'GET') {
      try {
        JSON.parse(bodyText);
        payload = bodyText;
      } catch (err) {
        setResponse({
          status: null,
          statusText: 'Invalid JSON',
          latencyMs: 0,
          body: err instanceof Error ? err.message : 'Invalid JSON body.',
          isError: true,
        });
        return;
      }
    }

    setLoading(true);
    const start = performance.now();
    try {
      const res = await fetch(targetUrl, {
        method: endpoint.method,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'api-key': apiKey.trim(),
        },
        body: payload,
      });
      const latencyMs = Math.round(performance.now() - start);
      const rawText = await res.text();
      let formatted = rawText;
      try {
        formatted = JSON.stringify(JSON.parse(rawText), null, 2);
      } catch {
        // plain text
      }
      setResponse({
        status: res.status,
        statusText: res.statusText,
        latencyMs,
        body: formatted,
        isError: !res.ok,
      });
    } catch (err) {
      const latencyMs = Math.round(performance.now() - start);
      const message = err instanceof Error ? err.message : String(err);
      const isCorsLikely =
        message.toLowerCase().includes('failed to fetch') ||
        message.toLowerCase().includes('networkerror') ||
        message.toLowerCase().includes('cors');
      setResponse({
        status: null,
        statusText: 'Network / CORS Error',
        latencyMs,
        body: message,
        isError: true,
        isCorsLikely,
      });
    } finally {
      setLoading(false);
    }
  };

  const copyResponse = async () => {
    if (!response) return;
    await navigator.clipboard.writeText(response.body);
    setCopiedResp(true);
    setTimeout(() => setCopiedResp(false), 1600);
  };

  const copyCurlFallback = async () => {
    await navigator.clipboard.writeText(
      buildCurlBash(targetUrl, endpoint.method, bodyText)
    );
    setCopiedCurl(true);
    setTimeout(() => setCopiedCurl(false), 1600);
  };

  return (
    <div className="playground-grid">
      <div className="panel">
        <div className="section-heading">
          <div><span className="eyebrow">REQUEST</span><h3>Compose your request</h3></div>
          <span className="count-badge">JSON</span>
        </div>
        <div className="controls-row">
          <label className="field">
            <span>Provider</span>
            <select
              value={service.id}
              onChange={(event) => {
                const next = services.find((item) => item.id === event.target.value);
                if (next) onSelectService(next);
              }}
            >
              {services.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Model</span>
            <select value={selectedModel} onChange={(event) => onSelectModel(event.target.value)}>
              {providerModels.map((model) => <option key={model.id} value={model.id}>{model.id}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Endpoint</span>
            <select
              value={endpoint.id}
              onChange={(event) => {
                const next = modelEndpoints.find((item) => item.id === event.target.value);
                if (next) onSelectEndpoint(next);
              }}
            >
              {modelEndpoints.map((item) => (
                <option key={item.id} value={item.id}>{item.summary} - {item.path}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="panel-header">
          <div className="url-bar flex-1">
            <span className={`method-badge method-${endpoint.method.toLowerCase()}`}>
              {endpoint.method}
            </span>
            <code className="url-text">{targetUrl}</code>
          </div>
          <button
            className="btn btn-primary"
            onClick={sendRequest}
            disabled={loading}
          >
            <Play size={14} />
            <span>{loading ? 'Sending...' : 'Send'}</span>
          </button>
        </div>

        <div className="controls-row">
          {endpoint.queryParams.map((q) => (
            <label className="field" key={q.name}>
              <span>{q.name}</span>
              <input
                type="text"
                value={queryValues[q.name] ?? q.defaultValue}
                onChange={(e) => onChangeQueryValue(q.name, e.target.value)}
              />
            </label>
          ))}
        </div>

        {promptInfo.kind === 'messages' && (
          <label className="field">
            <span>System</span>
            <input
              type="text"
              placeholder="Optional system instruction..."
              value={promptInfo.system}
              onChange={(e) => setSystemPrompt(e.target.value)}
            />
          </label>
        )}

        {promptInfo.kind !== 'none' && (
          <label className="field">
            <span>{promptInfo.kind === 'input' ? 'Input' : 'Prompt'}</span>
            <textarea
              className="prompt-box"
              rows={3}
              value={promptInfo.user}
              onChange={(e) => setUserPrompt(e.target.value)}
            />
          </label>
        )}

        {!parsedBody && (
          <div className="inline-notice" role="alert">Invalid or non-object JSON. Edit the raw JSON to use the form controls.</div>
        )}
        {modelMismatch && (
          <div className="inline-notice" role="alert">The model in Raw JSON must match the selected model.</div>
        )}
        {parsedBody && promptInfo.kind === 'none' && (
          <div className="inline-notice">This request uses a custom body. Open Raw JSON to edit it.</div>
        )}
        {isChatLike && parsedBody && (
          <>
          <div className="section-divider"><span>PARAMETERS</span><span>Optional</span></div>
          <div className="params-grid">
            <label className="field">
              <span>Temperature</span>
              <input
                type="number"
                step="0.1"
                min="0"
                max="2"
                placeholder="default"
                value={
                  typeof parsedBody.temperature === 'number'
                    ? parsedBody.temperature
                    : ''
                }
                onChange={(e) =>
                  updateField((draft) => {
                    if (e.target.value === '') delete draft.temperature;
                    else draft.temperature = Number(e.target.value);
                  })
                }
              />
            </label>

            <label className="field">
              <span>{maxTokensKey}</span>
              <input
                type="number"
                step="128"
                min="1"
                placeholder="default"
                value={
                  typeof parsedBody[maxTokensKey] === 'number'
                    ? (parsedBody[maxTokensKey] as number)
                    : ''
                }
                onChange={(e) =>
                  updateField((draft) => {
                    if (e.target.value === '') delete draft[maxTokensKey];
                    else draft[maxTokensKey] = Number(e.target.value);
                  })
                }
              />
            </label>

            <label className="field">
              <span>Top P</span>
              <input
                type="number"
                step="0.05"
                min="0"
                max="1"
                placeholder="default"
                value={
                  typeof parsedBody.top_p === 'number' ? parsedBody.top_p : ''
                }
                onChange={(e) =>
                  updateField((draft) => {
                    if (e.target.value === '') delete draft.top_p;
                    else draft.top_p = Number(e.target.value);
                  })
                }
              />
            </label>

            {modelMeta?.supportsReasoningEffort && (
              <label className="field">
                <span>Reasoning Effort</span>
                <select
                  value={
                    typeof parsedBody.reasoning_effort === 'string'
                      ? parsedBody.reasoning_effort
                      : ''
                  }
                  onChange={(e) =>
                    updateField((draft) => {
                      if (!e.target.value) delete draft.reasoning_effort;
                      else draft.reasoning_effort = e.target.value;
                    })
                  }
                >
                  <option value="">default</option>
                  {modelMeta.supportsReasoningEffort.map((level) => (
                    <option key={level} value={level}>
                      {level}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="toggle-field">
              <input
                type="checkbox"
                checked={Boolean(parsedBody.stream)}
                onChange={(e) =>
                  updateField((draft) => {
                    if (e.target.checked) draft.stream = true;
                    else delete draft.stream;
                  })
                }
              />
              <span>Stream</span>
            </label>
          </div>
          </>
        )}

        <div className="editor-toolbar">
          <button
            className="btn btn-ghost"
            onClick={() => setShowRawJson((s) => !s)}
            aria-expanded={showRawJson}
          >
            <Code2 size={14} />
            <span>{showRawJson ? 'Hide JSON' : 'Edit Raw JSON'}</span>
          </button>
          <div className="toolbar-actions">
            <button className="btn btn-ghost" onClick={copyCurlFallback}>
              {copiedCurl ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedCurl ? 'Copied cURL' : 'cURL'}</span>
            </button>
            <button className="btn btn-ghost" onClick={onResetBody}>
              <RotateCcw size={13} />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {showRawJson && (
          <JsonEditor value={bodyText} onChange={onChangeBodyText} />
        )}
      </div>

      <div className="panel">
        <div className="panel-header">
          <div className="response-meta">
            <h3>Response</h3>
            {response && (
              <>
                <span
                  className={`status-pill ${
                    response.isError ? 'status-err' : 'status-ok'
                  }`}
                >
                  {response.status
                    ? `${response.status} ${response.statusText}`
                    : response.statusText}
                </span>
                <span className="muted">{response.latencyMs} ms</span>
              </>
            )}
          </div>
          {response && (
            <button className="btn btn-ghost" onClick={copyResponse}>
              {copiedResp ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedResp ? 'Copied' : 'Copy'}</span>
            </button>
          )}
        </div>

        {response?.isCorsLikely && (
          <div className="cors-banner">
            <AlertTriangle size={16} />
            <div>
              <strong>Could not reach the API.</strong>
              <p>A network error or browser CORS policy may be responsible. Try cURL:</p>
              <button className="btn btn-secondary btn-sm" onClick={copyCurlFallback}>
                {copiedCurl ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedCurl ? 'Copied' : 'Copy cURL'}</span>
              </button>
            </div>
          </div>
        )}

        {!response ? (
          <div className="empty-response">
            <div className="empty-icon"><Code2 size={20} aria-hidden="true" /></div>
            <strong>Ready when you are</strong>
            <p className="muted">Send a request to see the response here.</p>
          </div>
        ) : (
          <pre className="code-block response-block">
            <code>{response.body}</code>
          </pre>
        )}
      </div>
    </div>
  );
}
