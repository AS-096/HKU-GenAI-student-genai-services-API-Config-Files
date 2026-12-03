import { useEffect, useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  Github,
  KeyRound,
  Moon,
  Sun,
  Trash2,
} from 'lucide-react';
import catalogData from './data/catalog.json';
import { ApiCatalog, EndpointSpec, ServiceSpec } from './types';
import { AllModelsPage } from './components/AllModelsPage';
import { SpecViewer } from './components/SpecViewer';
import { ModelRequestSpecs } from './components/ModelRequestSpecs';
import { Playground } from './components/Playground';
import { DownloadsPage } from './components/DownloadsPage';

const catalog = catalogData as ApiCatalog;

type PageTab = 'models' | 'specs' | 'playground' | 'downloads' | 'info';
type BrowseMode = 'provider' | 'model';

function initialBodyForEndpoint(
  endpoint: EndpointSpec,
  modelId: string
): string {
  const base = endpoint.requestExample
    ? structuredClone(endpoint.requestExample)
    : {};
  if (
    endpoint.modelPlacement === 'body' &&
    modelId &&
    typeof base === 'object' &&
    base !== null
  ) {
    (base as Record<string, unknown>).model = modelId;
  }
  return JSON.stringify(base, null, 2);
}

function defaultModelForEndpoint(endpoint: EndpointSpec): string {
  return endpoint.models[0]?.id || '';
}

function defaultQueryForEndpoint(endpoint: EndpointSpec): Record<string, string> {
  const out: Record<string, string> = {};
  for (const q of endpoint.queryParams) {
    out[q.name] = q.defaultValue;
  }
  return out;
}

function readStored(key: string): string {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

export function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('hku_theme') === 'light' ? 'light' : 'dark';
    } catch (error) {
      console.warn('Could not read the theme preference.', error);
      return 'dark';
    }
  });
  const [page, setPage] = useState<PageTab>(() => {
    const saved = readStored('hku_page') as PageTab;
    return ['models', 'specs', 'playground', 'downloads', 'info'].includes(saved)
      ? saved
      : 'models';
  });

  const [browseMode, setBrowseMode] = useState<BrowseMode>(() => {
    return readStored('hku_browse_mode') === 'model' ? 'model' : 'provider';
  });

  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    () => readStored('hku_service_id') || catalog.services[0]?.id || ''
  );

  const service: ServiceSpec = useMemo(
    () =>
      catalog.services.find((s) => s.id === selectedServiceId) ||
      catalog.services[0],
    [selectedServiceId]
  );

  const [selectedEndpointId, setSelectedEndpointId] = useState<string>(
    () =>
      readStored('hku_endpoint_id') ||
      catalog.services[0]?.endpoints[0]?.id ||
      ''
  );

  const endpoint: EndpointSpec = useMemo(
    () =>
      service.endpoints.find((e) => e.id === selectedEndpointId) ||
      service.endpoints[0],
    [service, selectedEndpointId]
  );

  const [selectedModel, setSelectedModel] = useState<string>(
    () => {
      const saved = readStored('hku_model_id');
      return endpoint.models.some((model) => model.id === saved)
        ? saved
        : defaultModelForEndpoint(endpoint);
    }
  );
  const [queryValues, setQueryValues] = useState<Record<string, string>>(() =>
    defaultQueryForEndpoint(endpoint)
  );
  const [bodyText, setBodyText] = useState<string>(
    () =>
      (readStored('hku_service_id') === service.id &&
        readStored('hku_endpoint_id') === endpoint.id &&
        readStored('hku_model_id') === selectedModel &&
        readStored('hku_body_text')) ||
      initialBodyForEndpoint(endpoint, selectedModel || defaultModelForEndpoint(endpoint))
  );

  const [persistKey, setPersistKey] = useState<boolean>(
    () => readStored('hku_persist_key') === '1'
  );
  const [apiKey, setApiKey] = useState<string>(() => {
    try {
      return (
        localStorage.getItem('hku_api_key') ||
        sessionStorage.getItem('hku_api_key') ||
        ''
      );
    } catch {
      return '';
    }
  });
  const [showKey, setShowKey] = useState(false);
  const [sidebarQuery, setSidebarQuery] = useState('');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('hku_theme', theme);
    } catch (error) {
      console.warn('Could not save the theme preference.', error);
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem('hku_page', page);
      localStorage.setItem('hku_browse_mode', browseMode);
      localStorage.setItem('hku_service_id', service.id);
      localStorage.setItem('hku_endpoint_id', endpoint.id);
      localStorage.setItem('hku_model_id', selectedModel);
      localStorage.setItem('hku_body_text', bodyText);
    } catch {
      // ignore storage errors
    }
  }, [page, browseMode, service.id, endpoint.id, selectedModel, bodyText]);

  useEffect(() => {
    try {
      localStorage.setItem('hku_persist_key', persistKey ? '1' : '0');
      if (!apiKey) {
        localStorage.removeItem('hku_api_key');
        sessionStorage.removeItem('hku_api_key');
      } else if (persistKey) {
        localStorage.setItem('hku_api_key', apiKey);
        sessionStorage.removeItem('hku_api_key');
      } else {
        sessionStorage.setItem('hku_api_key', apiKey);
        localStorage.removeItem('hku_api_key');
      }
    } catch {
      // ignore storage errors
    }
  }, [apiKey, persistKey]);

  const modelChoices = useMemo(() => {
    const map = new Map<
      string,
      { modelId: string; service: ServiceSpec; endpoint: EndpointSpec }
    >();
    for (const svc of catalog.services) {
      for (const ep of svc.endpoints) {
        const isPreferred =
          ep.path === '/v1/responses' ||
          ep.path === '/models/chat/completions' ||
          ep.path === '/chat/completions' ||
          ep.path.endsWith('/chat/completions');
        for (const m of ep.models) {
          const key = `${svc.id}:${m.id}`;
          if (!map.has(key) || isPreferred) {
            map.set(key, { modelId: m.id, service: svc, endpoint: ep });
          }
        }
      }
    }
    return Array.from(map.values());
  }, []);

  const selectEndpoint = (
    nextService: ServiceSpec,
    nextEndpoint: EndpointSpec,
    modelOverride?: string
  ) => {
    if (nextService.id === service.id && nextEndpoint.id === endpoint.id) {
      if (modelOverride && modelOverride !== selectedModel) {
        handleModelChange(modelOverride);
      }
      return;
    }
    const nextModel = modelOverride || defaultModelForEndpoint(nextEndpoint);
    setSelectedServiceId(nextService.id);
    setSelectedEndpointId(nextEndpoint.id);
    setSelectedModel(nextModel);
    setQueryValues(defaultQueryForEndpoint(nextEndpoint));
    setBodyText(initialBodyForEndpoint(nextEndpoint, nextModel));
  };

  const handleModelChange = (modelId: string) => {
    setSelectedModel(modelId);
    if (endpoint.modelPlacement === 'body') {
      try {
        const parsed = JSON.parse(bodyText);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          parsed.model = modelId;
          setBodyText(JSON.stringify(parsed, null, 2));
        }
      } catch {
        // leave invalid JSON untouched
      }
    }
  };

  const showSidebar = page === 'specs';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <h1>GenAI API Explorer</h1>
        </div>

        <nav className="nav-tabs" aria-label="Main navigation">
          <button
            className={`tab ${page === 'models' ? 'active' : ''}`}
            aria-current={page === 'models' ? 'page' : undefined}
            onClick={() => setPage('models')}
          >
            <span>Models</span>
          </button>
          <button
            className={`tab ${page === 'specs' ? 'active' : ''}`}
            aria-current={page === 'specs' ? 'page' : undefined}
            onClick={() => setPage('specs')}
          >
            <span>Request Specs</span>
          </button>
          <button
            className={`tab ${page === 'playground' ? 'active' : ''}`}
            aria-current={page === 'playground' ? 'page' : undefined}
            onClick={() => setPage('playground')}
          >
            <span>Playground</span>
          </button>
          <button
            className={`tab ${page === 'downloads' ? 'active' : ''}`}
            aria-current={page === 'downloads' ? 'page' : undefined}
            onClick={() => setPage('downloads')}
          >
            <span>Downloads</span>
          </button>
          <button
            className={`tab ${page === 'info' ? 'active' : ''}`}
            aria-current={page === 'info' ? 'page' : undefined}
            onClick={() => setPage('info')}
          >
            <span>Info</span>
          </button>
        </nav>

        <div className="top-actions">
          <div className="key-box">
            <div className="key-input-wrap">
              <KeyRound size={14} className="key-icon" />
              <input
                type={showKey ? 'text' : 'password'}
                placeholder="HKU API Key..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                aria-label="HKU API Key"
                autoComplete="off"
              />
              <button
                className="icon-btn"
                onClick={() => setShowKey((s) => !s)}
                title={showKey ? 'Hide' : 'Show'}
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
              >
                {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
              {apiKey && (
                <button
                  className="icon-btn"
                  onClick={() => setApiKey('')}
                  title="Clear"
                  aria-label="Clear API key"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
            <label className="remember-toggle">
              <input
                type="checkbox"
                checked={persistKey}
                onChange={(e) => setPersistKey(e.target.checked)}
              />
              <span title="Stores the key unencrypted in this browser">Remember key</span>
            </label>
          </div>
          <a
            className="header-link"
            href="https://github.com/AS-096/HKU-GenAI-student-genai-services-API-Config-Files"
          >
            <Github size={17} aria-hidden="true" />
            <span>GitHub</span>
          </a>
          <button
            className="theme-toggle"
            type="button"
            onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      <div className={showSidebar ? 'workspace' : 'workspace single-col'}>
        {showSidebar && (
          <aside className="sidebar" aria-label="Explore request specs" tabIndex={0}>
            <div className="sidebar-heading">EXPLORE <span>API REFERENCE</span></div>
            <div className="mode-switch">
              <button
                className={`mode-btn ${browseMode === 'provider' ? 'active' : ''}`}
                aria-pressed={browseMode === 'provider'}
                onClick={() => setBrowseMode('provider')}
              >
                By Provider
              </button>
              <button
                className={`mode-btn ${browseMode === 'model' ? 'active' : ''}`}
                aria-pressed={browseMode === 'model'}
                onClick={() => setBrowseMode('model')}
              >
                By Model
              </button>
            </div>
            <input
              className="sidebar-search"
              type="search"
              placeholder={browseMode === 'provider' ? 'Find an endpoint…' : 'Find a model…'}
              aria-label={browseMode === 'provider' ? 'Find an endpoint' : 'Find a model'}
              value={sidebarQuery}
              onChange={(event) => setSidebarQuery(event.target.value)}
            />

            {browseMode === 'provider' ? (
              catalog.services.filter((svc) => {
                const query = sidebarQuery.trim().toLowerCase();
                return !query || svc.title.toLowerCase().includes(query) ||
                  svc.endpoints.some((ep) => `${ep.summary} ${ep.path}`.toLowerCase().includes(query));
              }).map((svc) => (
                <div key={svc.id} className="service-group">
                  <div className="service-title">
                    {svc.title.replace(/ Service API.*$/i, '')}
                  </div>
                  <div className="endpoint-list">
                    {svc.endpoints.filter((ep) => {
                      const query = sidebarQuery.trim().toLowerCase();
                      return !query || `${svc.title} ${ep.summary} ${ep.path}`.toLowerCase().includes(query);
                    }).map((ep) => {
                      const active = svc.id === service.id && ep.id === endpoint.id;
                      return (
                        <button
                          key={ep.id}
                          className={`endpoint-item ${active ? 'active' : ''}`}
                          aria-current={active ? 'true' : undefined}
                          onClick={() => selectEndpoint(svc, ep)}
                        >
                          <span
                            className={`method-dot method-${ep.method.toLowerCase()}`}
                          >
                            {ep.method}
                          </span>
                          <span className="endpoint-name">{ep.summary}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            ) : (
              <div className="endpoint-list">
                {modelChoices.filter((item) =>
                  `${item.modelId} ${item.service.title}`.toLowerCase().includes(sidebarQuery.trim().toLowerCase())
                ).map((item) => {
                  const active =
                    item.modelId === selectedModel &&
                    item.service.id === service.id;
                  return (
                    <button
                      key={`${item.service.id}:${item.modelId}`}
                      className={`endpoint-item ${active ? 'active' : ''}`}
                      aria-current={active ? 'true' : undefined}
                      onClick={() =>
                        selectEndpoint(item.service, item.endpoint, item.modelId)
                      }
                    >
                      <span className="endpoint-name">
                        <code>{item.modelId}</code>
                        <small className="model-provider">{item.service.title.replace(/ Service API.*$/i, '')}</small>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>
        )}

        <main className="main-content" tabIndex={0}>
          <div className="page-heading">
            <div>
              <span className="eyebrow">{showSidebar || page === 'playground' ? service.title : 'HKU GENAI · STUDENT SERVICES'}</span>
              <h2>{page === 'models' ? 'Model catalog' : page === 'downloads' ? 'Downloads' : page === 'info' ? 'Info' : page === 'specs' ? (browseMode === 'model' ? 'Model endpoints' : endpoint.summary) : 'Request playground'}</h2>
              <p>{page === 'models' ? 'Find the right model for your next request.' :
                page === 'downloads' ? 'Client collections and configuration files, ready to use.' :
                page === 'info' ? 'About this explorer and its references.' :
                page === 'specs' ? (browseMode === 'model' ? 'Explore endpoints and examples for the selected model.' : 'Explore the endpoint and copy a request snippet.') :
                `${endpoint.summary} · ${service.title}`}</p>
            </div>
            {(showSidebar || page === 'playground') && (
              <button className="btn btn-secondary" onClick={() => setPage(page === 'specs' ? 'playground' : 'specs')}>
                {page === 'specs' ? 'Open playground →' : 'View request spec →'}
              </button>
            )}
          </div>
          {page === 'models' && (
            <AllModelsPage
              services={catalog.services}
              selectedModel={selectedModel}
              onUseModel={(svc, ep, modelId) => {
                selectEndpoint(svc, ep, modelId);
                setPage('playground');
              }}
            />
          )}

          {page === 'specs' && browseMode === 'provider' && (
            <SpecViewer
              service={service}
              endpoint={endpoint}
              selectedModel={selectedModel}
              onSelectModel={handleModelChange}
              queryValues={queryValues}
              bodyText={bodyText}
              onOpenPlayground={() => setPage('playground')}
            />
          )}

          {page === 'specs' && browseMode === 'model' && (
            <ModelRequestSpecs
              service={service}
              modelId={selectedModel}
              onTryEndpoint={(nextEndpoint) => {
                selectEndpoint(service, nextEndpoint, selectedModel);
                setPage('playground');
              }}
            />
          )}

          {page === 'playground' && (
            <Playground
              key={`${service.id}:${endpoint.id}:${selectedModel}`}
              services={catalog.services}
              service={service}
              endpoint={endpoint}
              apiKey={apiKey}
              selectedModel={selectedModel}
              onSelectService={(nextService) => {
                const nextEndpoint = nextService.endpoints[0];
                selectEndpoint(nextService, nextEndpoint);
              }}
              onSelectModel={(modelId) => {
                const nextEndpoint = service.endpoints.find((candidate) =>
                  candidate.id === endpoint.id && candidate.models.some((model) => model.id === modelId)
                ) || service.endpoints.find((candidate) =>
                  candidate.models.some((model) => model.id === modelId)
                );
                if (nextEndpoint) selectEndpoint(service, nextEndpoint, modelId);
              }}
              onSelectEndpoint={(nextEndpoint) => selectEndpoint(service, nextEndpoint, selectedModel)}
              queryValues={queryValues}
              onChangeQueryValue={(k, v) =>
                setQueryValues((prev) => ({ ...prev, [k]: v }))
              }
              bodyText={bodyText}
              onChangeBodyText={setBodyText}
              onResetBody={() =>
                setBodyText(initialBodyForEndpoint(endpoint, selectedModel))
              }
            />
          )}

          {page === 'downloads' && (
            <DownloadsPage downloads={catalog.downloads} />
          )}

          {page === 'info' && (
            <section className="panel info-page">
              <h3>No guarantee</h3>
              <p>This explorer, its examples, snippets, and downloadable files are provided as-is. They may be incomplete, outdated, or not work with the current API.</p>
              <h3>Verify with HKU</h3>
              <p>Models, endpoints, limits, and access can change. Check the <a href="https://developer.hku.hk">HKU developer portal</a> for current information and requirements.</p>
              <h3>Reference source</h3>
              <p>The OpenAPI 3 references were downloaded from the HKU developer portal. They are not owned by this repository; rights remain with HKU or the applicable rights holders.</p>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
