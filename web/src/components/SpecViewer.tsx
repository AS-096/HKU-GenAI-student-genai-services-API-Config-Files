import { Check, Copy, Play } from 'lucide-react';
import { useState } from 'react';
import { EndpointSpec, ServiceSpec } from '../types';
import { SnippetPanel } from './SnippetPanel';
import { HighlightedCode } from './HighlightedCode';

interface SpecViewerProps {
  service: ServiceSpec;
  endpoint: EndpointSpec;
  selectedModel: string;
  onSelectModel: (modelId: string) => void;
  queryValues: Record<string, string>;
  bodyText: string;
  onOpenPlayground: () => void;
}

export function SpecViewer({
  service,
  endpoint,
  selectedModel,
  onSelectModel,
  queryValues,
  bodyText,
  onOpenPlayground,
}: SpecViewerProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);

  const fullTemplateUrl = `${service.baseUrl}${endpoint.path}`;

  const copyUrl = async () => {
    await navigator.clipboard.writeText(fullTemplateUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1600);
  };

  return (
    <div className="page-stack">
      <div className="panel">
        <div className="panel-header">
          <div className="url-bar flex-1">
            <span className={`method-badge method-${endpoint.method.toLowerCase()}`}>
              {endpoint.method}
            </span>
            <code className="url-text">{fullTemplateUrl}</code>
            <button className="btn btn-ghost" onClick={copyUrl} title="Copy URL" aria-label="Copy endpoint URL">
              {copiedUrl ? <Check size={14} /> : <Copy size={14} />}
            </button>
          </div>
          <button className="btn btn-primary" onClick={onOpenPlayground}>
            <Play size={14} />
            <span>Try</span>
          </button>
        </div>

        <div className="meta-grid">
          <div className="meta-card">
            <span className="meta-label">Auth Header</span>
            <code>api-key: &lt;KEY&gt;</code>
          </div>
          <div className="meta-card">
            <span className="meta-label">Model Param</span>
            <span>
              {endpoint.modelPlacement === 'path'
                ? 'Path ({deployment-id})'
                : endpoint.modelPlacement === 'body'
                  ? 'Body (model)'
                  : 'Fixed'}
            </span>
          </div>
          {endpoint.models.length > 0 && (
            <div className="meta-card">
              <span className="meta-label">Active Model</span>
              <select
                className="inline-select"
                aria-label="Active model"
                value={selectedModel}
                onChange={(e) => onSelectModel(e.target.value)}
              >
                {endpoint.models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.id}
                  </option>
                ))}
              </select>
            </div>
          )}
          {endpoint.queryParams.length > 0 && (
            <div className="meta-card">
              <span className="meta-label">Query</span>
              <code>
                {endpoint.queryParams
                  .map((q) => `${q.name}=${q.defaultValue}`)
                  .join('&')}
              </code>
            </div>
          )}
        </div>
      </div>

      {endpoint.schemaFields.length > 0 && (
        <div className="panel">
          <h3>Request Schema</h3>
          <div className="table-wrap">
            <table className="spec-table">
              <thead>
                <tr>
                  <th>Field</th>
                  <th>Type</th>
                  <th>Required</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                {endpoint.schemaFields.map((field) => (
                  <tr key={field.name}>
                    <td>
                      <code>{field.name}</code>
                    </td>
                    <td>
                      <code>{field.type}</code>
                    </td>
                    <td>{field.required ? 'Yes' : 'No'}</td>
                    <td>{field.description || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="two-col">
        {endpoint.requestExample && (
          <div className="panel">
            <h3>Example Request</h3>
            <pre className="code-block">
              <HighlightedCode text={JSON.stringify(endpoint.requestExample, null, 2)} language="json" />
            </pre>
          </div>
        )}
        {endpoint.responseExample && (
          <div className="panel">
            <h3>Example Response</h3>
            <pre className="code-block">
              <HighlightedCode text={JSON.stringify(endpoint.responseExample, null, 2)} language="json" />
            </pre>
          </div>
        )}
      </div>

      <SnippetPanel
        service={service}
        endpoint={endpoint}
        selectedModel={selectedModel}
        queryValues={queryValues}
        bodyText={bodyText}
      />
    </div>
  );
}
