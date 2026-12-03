import { Play } from 'lucide-react';
import { EndpointSpec, ServiceSpec } from '../types';
import { buildTargetUrl } from '../utils/snippets';
import { HighlightedCode } from './HighlightedCode';

interface ModelRequestSpecsProps {
  service: ServiceSpec;
  modelId: string;
  onTryEndpoint: (endpoint: EndpointSpec) => void;
}

export function ModelRequestSpecs({ service, modelId, onTryEndpoint }: ModelRequestSpecsProps) {
  const endpoints = service.endpoints.filter((endpoint) =>
    endpoint.models.some((model) => model.id === modelId)
  );

  return (
    <div className="page-stack">
      <div className="model-spec-summary">
        <div>
          <span className="eyebrow">{service.title}</span>
          <h3><code>{modelId}</code></h3>
          <p className="muted">Endpoints listed for this model in the reference catalog.</p>
        </div>
        <span className="count-badge">{endpoints.length} endpoints</span>
      </div>
      {endpoints.map((endpoint) => {
        const url = buildTargetUrl(service, endpoint, modelId, {});
        const example = endpoint.requestExample
          ? structuredClone(endpoint.requestExample)
          : null;
        if (example && endpoint.modelPlacement === 'body') {
          example.model = modelId;
        }

        return (
          <section className="panel" key={endpoint.id}>
            <div className="panel-header">
              <h3>{endpoint.summary}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => onTryEndpoint(endpoint)}>
                <Play size={14} /> Try endpoint
              </button>
            </div>
            <div className="url-bar">
              <span className={`method-badge method-${endpoint.method.toLowerCase()}`}>{endpoint.method}</span>
              <code className="url-text">{url}</code>
            </div>
            {example ? (
              <>
                <span className="meta-label">Example request body</span>
                <pre className="code-block"><HighlightedCode text={JSON.stringify(example, null, 2)} language="json" /></pre>
              </>
            ) : (
              <p className="muted">No request example in the reference.</p>
            )}
          </section>
        );
      })}
      {endpoints.length === 0 && <p className="muted">No endpoints listed for this model.</p>}
    </div>
  );
}
