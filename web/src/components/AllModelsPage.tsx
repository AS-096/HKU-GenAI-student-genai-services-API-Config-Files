import { useMemo, useState } from 'react';
import { Play, Search } from 'lucide-react';
import { EndpointSpec, ModelSpec, ServiceSpec } from '../types';

interface AllModelsPageProps {
  services: ServiceSpec[];
  selectedModel: string;
  onUseModel: (service: ServiceSpec, endpoint: EndpointSpec, modelId: string) => void;
}

interface FlatModelRow {
  model: ModelSpec;
  service: ServiceSpec;
  endpoint: EndpointSpec;
  kind: 'chat' | 'embedding' | 'image';
}

type FilterKind = 'all' | 'vision' | 'tools' | 'reasoning' | 'embedding' | 'image';

function formatNum(n: number | null): string {
  return n === null ? '—' : n.toLocaleString();
}

export function AllModelsPage({
  services,
  selectedModel,
  onUseModel,
}: AllModelsPageProps) {
  const [query, setQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState<FilterKind>('all');

  const rows = useMemo<FlatModelRow[]>(() => {
    const seen = new Map<string, FlatModelRow>();
    for (const svc of services) {
      for (const ep of svc.endpoints) {
        const lowerPath = ep.path.toLowerCase();
        const isEmbedding = lowerPath.includes('embedding');
        const isImage = lowerPath.includes('image');
        for (const m of ep.models) {
          const isGeminiImage = m.id.includes('-image') || m.id.includes('banana');
          const kind: FlatModelRow['kind'] = isEmbedding
            ? 'embedding'
            : isImage || isGeminiImage
              ? 'image'
              : 'chat';

          // Prefer the primary chat/responses route if a model appears in multiple endpoints
          const existing = seen.get(m.id);
          const isPreferred =
            ep.path === '/v1/responses' ||
            ep.path === '/models/chat/completions' ||
            ep.path === '/chat/completions' ||
            ep.path.endsWith('/chat/completions');

          if (!existing || isPreferred) {
            seen.set(m.id, { model: m, service: svc, endpoint: ep, kind });
          }
        }
      }
    }
    return Array.from(seen.values());
  }, [services]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(({ model, service, kind }) => {
      if (providerFilter !== 'all' && service.id !== providerFilter) return false;
      if (kindFilter === 'vision' && !model.vision) return false;
      if (kindFilter === 'tools' && !model.toolCalling) return false;
      if (kindFilter === 'reasoning' && !model.supportsReasoningEffort) return false;
      if (kindFilter === 'embedding' && kind !== 'embedding') return false;
      if (kindFilter === 'image' && kind !== 'image') return false;
      if (q && !model.id.toLowerCase().includes(q) && !service.title.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [rows, query, providerFilter, kindFilter]);

  return (
    <div className="page-stack">
      <div className="filter-bar">
        <div className="search-box">
          <Search size={14} className="muted-icon" />
          <input
            type="text"
            placeholder="Filter models..."
            aria-label="Search models"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <select
          className="compact-select"
          aria-label="Filter by provider"
          value={providerFilter}
          onChange={(e) => setProviderFilter(e.target.value)}
        >
          <option value="all">All Providers</option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>

        <div className="chip-row">
          {(
            [
              ['all', 'All'],
              ['vision', 'Vision'],
              ['tools', 'Tools'],
              ['reasoning', 'Reasoning'],
              ['embedding', 'Embeddings'],
              ['image', 'Image'],
            ] as [FilterKind, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              className={`chip ${kindFilter === id ? 'active' : ''}`}
              aria-pressed={kindFilter === id}
              onClick={() => setKindFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="panel catalog-panel">
        <div className="catalog-heading">
          <div><h3>Available models</h3><p className="muted">Limits and capabilities reflect the checked-in configuration, not verified service guarantees.</p></div>
          <span className="count-badge" aria-live="polite">{filtered.length} models</span>
        </div>
        <div className="table-wrap">
          <table className="spec-table">
            <thead>
              <tr>
                <th>Model</th>
                <th>Provider</th>
                <th>Endpoint</th>
                <th>Max In</th>
                <th>Max Out</th>
                <th>Vision</th>
                <th>Tools</th>
                <th>Reasoning</th>
                <th>Limit</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(({ model, service, endpoint }) => (
                <tr
                  key={model.id}
                  className={model.id === selectedModel ? 'selected-row' : ''}
                >
                  <td>
                    <code>{model.id}</code>
                  </td>
                  <td>{service.title.replace(/ Service API.*$/i, '')}</td>
                  <td>
                    <code className="dim-code">{endpoint.path}</code>
                  </td>
                  <td>{formatNum(model.maxInputTokens)}</td>
                  <td>{formatNum(model.maxOutputTokens)}</td>
                  <td>{model.vision === null ? '—' : model.vision ? 'Yes' : 'No'}</td>
                  <td>{model.toolCalling === null ? '—' : model.toolCalling ? 'Yes' : 'No'}</td>
                  <td>
                    {model.supportsReasoningEffort
                      ? model.supportsReasoningEffort.join(', ')
                      : '—'}
                  </td>
                  <td>
                    {model.rateLimit}
                    {model.quota ? ` (${model.quota})` : ''}
                  </td>
                  <td className="action-cell">
                    <button
                      className="btn btn-secondary btn-sm"
                      aria-label={`Use ${model.id}`}
                      onClick={() => onUseModel(service, endpoint, model.id)}
                    >
                      <Play size={12} />
                      <span>Use</span>
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={10} className="empty-cell">
                    No matching models
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
