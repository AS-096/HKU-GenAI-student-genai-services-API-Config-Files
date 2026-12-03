import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { DownloadItem } from '../types';

interface DownloadsPageProps {
  downloads: DownloadItem[];
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function DownloadsPage({ downloads }: DownloadsPageProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');

  const categories = useMemo(
    () => Array.from(new Set(downloads.map((d) => d.category))),
    [downloads]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return downloads.filter((d) => {
      if (category !== 'all' && d.category !== category) return false;
      if (q && !d.name.toLowerCase().includes(q) && !d.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [downloads, query, category]);

  const grouped = useMemo(() => {
    const map = new Map<string, DownloadItem[]>();
    for (const item of filtered) {
      const list = map.get(item.category) || [];
      list.push(item);
      map.set(item.category, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <div className="page-stack">
      <div className="filter-bar">
        <div className="search-box">
          <Search size={14} className="muted-icon" />
          <input
            type="text"
            placeholder="Filter files..."
            aria-label="Search downloads"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="chip-row">
          <button
            className={`chip ${category === 'all' ? 'active' : ''}`}
            aria-pressed={category === 'all'}
            onClick={() => setCategory('all')}
          >
            All ({downloads.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              className={`chip ${category === cat ? 'active' : ''}`}
              aria-pressed={category === cat}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {grouped.length === 0 && (
        <div className="panel empty-results">
          <Search size={20} aria-hidden="true" />
          <h3>No matching files</h3>
          <p className="muted">Try another search or category.</p>
          <button className="btn btn-secondary" onClick={() => { setQuery(''); setCategory('all'); }}>Clear filters</button>
        </div>
      )}
      {grouped.map(([cat, items]) => (
        <div key={cat} className="panel">
          <div className="panel-header">
            <h3>{cat}</h3>
            <span className="muted">{items.length} files</span>
          </div>
          <div className="download-grid">
            {items.map((item) => {
              const fileName = item.name.split('/').pop() || item.name;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  download={fileName}
                  className="download-card"
                  title={item.name}
                >
                  <div className="download-info">
                    <code className="download-name">{item.name}</code>
                    <span className="muted">{formatSize(item.sizeBytes)}</span>
                  </div>
                  <Download size={15} className="download-icon" />
                </a>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
