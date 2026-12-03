import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(webRoot, '..');
const openApiDir = path.join(repoRoot, 'OpenAPI3-reference');
const copilotPath = path.join(repoRoot, 'vscode-copilot', 'chatLanguageModels.json');
const directClientsDir = path.join(repoRoot, 'direct-clients');
const downloadsPublicDir = path.join(webRoot, 'public', 'downloads');
const outputPath = path.join(webRoot, 'src', 'data', 'catalog.json');

function readJson(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(raw);
}

function stripHtml(html) {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseRateLimitTable(html) {
  const rows = [];
  const trMatches = html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi);
  let currentGroup = '';
  for (const tr of trMatches) {
    const cells = [...tr[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((m) =>
      stripHtml(m[1])
    );
    if (cells.length < 2) continue;
    // Skip header row
    if (cells[0].toLowerCase().includes('api / operation')) continue;
    if (cells[0]) currentGroup = cells[0];
    const model = cells[1];
    if (!model) continue;
    rows.push({
      operationGroup: currentGroup,
      model,
      rateLimit: cells[2] || '',
      quota: cells[3] || '',
    });
  }
  return rows;
}

function normalizeLabel(value) {
  const n = value.toLowerCase().replace(/[^a-z0-9]/g, '');
  return n.endsWith('s') ? n.slice(0, -1) : n;
}

function matchOperationModels(tableRows, summary) {
  const target = normalizeLabel(summary || '');
  if (!target) return [];
  const matched = [];
  for (const row of tableRows) {
    const labels = row.operationGroup.split('/').map((s) => s.trim());
    if (labels.length > 1) {
      const prefix = labels[0].split(/\s+/).slice(0, -1);
      for (const part of labels.slice(1)) {
        const firstWord = part.split(/\s+/)[0];
        if (firstWord) labels.push([...prefix, firstWord].join(' '));
      }
    }
    if (
      labels.some((label) => {
        const nl = normalizeLabel(label);
        return nl === target || target.includes(nl);
      })
    ) {
      matched.push(row);
    }
  }
  return matched;
}

function resolveRef(doc, schema, depth = 0) {
  if (!schema || depth > 4) return schema;
  if (schema.$ref && typeof schema.$ref === 'string') {
    const refPath = schema.$ref.replace(/^#\//, '').split('/');
    let cur = doc;
    for (const part of refPath) {
      cur = cur?.[part];
    }
    return cur ? resolveRef(doc, cur, depth + 1) : schema;
  }
  return schema;
}

function extractExample(operation) {
  const content = operation.requestBody?.content || {};
  for (const mediaType of ['application/json', 'application/*+json']) {
    const media = content[mediaType];
    if (!media) continue;
    if (media.example !== undefined) return media.example;
    if (media.examples) {
      for (const ex of Object.values(media.examples)) {
        if (ex?.value !== undefined) return ex.value;
      }
    }
  }
  return null;
}

function extractResponseExample(operation) {
  const res200 = operation.responses?.['200'] || operation.responses?.['201'];
  const content = res200?.content || {};
  for (const mediaType of ['application/json', 'application/*+json']) {
    const media = content[mediaType];
    if (!media) continue;
    if (media.example !== undefined) return media.example;
  }
  return null;
}

function extractSchemaFields(doc, operation) {
  const content = operation.requestBody?.content || {};
  const media = content['application/json'] || content['application/*+json'];
  if (!media?.schema) return [];
  const resolved = resolveRef(doc, media.schema);
  const props = resolved?.properties;
  if (!props) return [];
  const required = new Set(resolved.required || []);
  return Object.entries(props).map(([name, prop]) => {
    const p = resolveRef(doc, prop);
    return {
      name,
      type: p.type || (p.oneOf ? 'oneOf' : 'any'),
      required: required.has(name),
      description: p.description || '',
      enum: p.enum || null,
    };
  });
}

function buildCopilotMap() {
  const groups = readJson(copilotPath);
  const map = new Map();
  for (const group of groups) {
    for (const m of group.models || []) {
      map.set(m.id, {
        providerGroup: group.name,
        apiType: group.apiType,
        url: m.url,
        maxInputTokens: m.maxInputTokens ?? null,
        maxOutputTokens: m.maxOutputTokens ?? null,
        vision: Boolean(m.vision),
        toolCalling: Boolean(m.toolCalling),
        supportsReasoningEffort: m.supportsReasoningEffort || null,
      });
    }
  }
  return map;
}

function collectFilesRecursive(dir, baseDir = dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFilesRecursive(full, baseDir));
    } else if (entry.isFile()) {
      out.push({
        fullPath: full,
        relPath: path.relative(baseDir, full).replace(/\\/g, '/'),
      });
    }
  }
  return out;
}

function syncDownloads() {
  fs.rmSync(downloadsPublicDir, { recursive: true, force: true });
  fs.mkdirSync(downloadsPublicDir, { recursive: true });

  const downloads = [];

  const copyItem = (srcFull, relDest, category, displayName) => {
    const destFull = path.join(downloadsPublicDir, relDest);
    fs.mkdirSync(path.dirname(destFull), { recursive: true });
    fs.copyFileSync(srcFull, destFull);
    const stat = fs.statSync(destFull);
    downloads.push({
      name: displayName || relDest,
      category,
      path: `./downloads/${relDest}`,
      sizeBytes: stat.size,
    });
  };

  if (fs.existsSync(copilotPath)) {
    copyItem(
      copilotPath,
      'vscode-copilot/chatLanguageModels.json',
      'VS Code Copilot Config',
      'chatLanguageModels.json'
    );
  }

  for (const f of collectFilesRecursive(openApiDir)) {
    copyItem(
      f.fullPath,
      `OpenAPI3-reference/${f.relPath}`,
      'OpenAPI 3 Reference',
      f.relPath
    );
  }

  for (const f of collectFilesRecursive(directClientsDir)) {
    if (f.relPath === '.env') continue;
    let category = 'Direct Clients';
    if (f.relPath.startsWith('postman/')) category = 'Postman Collections';
    else if (f.relPath.startsWith('bruno/')) category = 'Bruno Requests';
    else if (f.relPath.startsWith('vscode-rest-client/')) category = 'VS Code REST Client';
    else if (f.relPath.startsWith('openapi3/')) category = 'Modified OpenAPI 3';
    else if (f.relPath === '.env.example') category = 'VS Code REST Client';

    copyItem(f.fullPath, `direct-clients/${f.relPath}`, category, f.relPath);
  }

  return downloads;
}

function main() {
  const copilotMap = buildCopilotMap();
  const files = fs
    .readdirSync(openApiDir)
    .filter((f) => f.endsWith('.json'))
    .sort();

  const services = files.map((file) => {
    const doc = readJson(path.join(openApiDir, file));
    const title = doc.info?.title || file.replace(/\.json$/, '');
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const baseUrl = doc.servers?.[0]?.url || '';
    const tableRows = parseRateLimitTable(doc.info?.description || '');

    const endpoints = [];
    for (const [apiPath, pathItem] of Object.entries(doc.paths || {})) {
      for (const method of ['post', 'get', 'put', 'patch', 'delete']) {
        const op = pathItem[method];
        if (!op) continue;

        const pathParams = (op.parameters || [])
          .filter((p) => p.in === 'path')
          .map((p) => ({
            name: p.name,
            required: Boolean(p.required),
            description: p.description || '',
            enum: p.schema?.enum || [],
            defaultValue: p.schema?.default || p.schema?.enum?.[0] || '',
          }));

        const queryParams = (op.parameters || [])
          .filter((p) => p.in === 'query')
          .map((p) => ({
            name: p.name,
            required: Boolean(p.required),
            description: p.description || '',
            enum: p.schema?.enum || [],
            defaultValue: p.schema?.default || p.schema?.enum?.[0] || '',
          }));

        const tableModels = matchOperationModels(tableRows, op.summary || '');
        const tableModelMap = new Map(tableModels.map((r) => [r.model, r]));

        const deploymentParam = pathParams.find((p) => p.name === 'deployment-id');
        const requestExample = extractExample(op);
        const hasBodyModel =
          requestExample &&
          typeof requestExample === 'object' &&
          'model' in requestExample;

        const modelIds = Array.from(
          new Set([
            ...(deploymentParam?.enum || []),
            ...tableModels.map((r) => r.model),
            ...(hasBodyModel && tableModels.length === 0 ? [requestExample.model] : []),
          ])
        );

        const models = modelIds.map((id) => {
          const cap = copilotMap.get(id);
          const rateInfo = tableModelMap.get(id);
          return {
            id,
            maxInputTokens: cap?.maxInputTokens ?? null,
            maxOutputTokens: cap?.maxOutputTokens ?? null,
            vision: cap?.vision ?? null,
            toolCalling: cap?.toolCalling ?? null,
            supportsReasoningEffort: cap?.supportsReasoningEffort ?? null,
            rateLimit: rateInfo?.rateLimit || '60 / min',
            quota: rateInfo?.quota || '',
            inCopilotConfig: Boolean(cap),
          };
        });

        endpoints.push({
          id: `${slug}--${method}-${apiPath.replace(/[^a-z0-9]+/gi, '-')}`,
          summary: op.summary || op.operationId || apiPath,
          description: op.description || '',
          method: method.toUpperCase(),
          path: apiPath,
          modelPlacement: deploymentParam
            ? 'path'
            : hasBodyModel
              ? 'body'
              : 'none',
          pathParams,
          queryParams,
          models,
          requestExample,
          responseExample: extractResponseExample(op),
          schemaFields: extractSchemaFields(doc, op),
        });
      }
    }

    return {
      id: slug,
      title,
      version: doc.info?.version || '1.0',
      baseUrl,
      sourceFile: `OpenAPI3-reference/${file}`,
      endpoints,
    };
  });

  const downloads = syncDownloads();

  const catalog = {
    generatedAt: new Date().toISOString(),
    services,
    downloads,
  };

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(catalog, null, 2) + '\n', 'utf8');
  console.log(
    `Generated catalog.json: ${services.length} services, ${services.reduce(
      (sum, s) => sum + s.endpoints.length,
      0
    )} endpoints, ${downloads.length} downloadable files.`
  );
}

main();
