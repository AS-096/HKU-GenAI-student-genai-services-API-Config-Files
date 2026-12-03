import { EndpointSpec, ModelSpec, ServiceSpec } from '../types';

export function buildTargetUrl(
  service: ServiceSpec,
  endpoint: EndpointSpec,
  selectedModel: string,
  queryValues: Record<string, string>
): string {
  let resolvedPath = endpoint.path;
  for (const param of endpoint.pathParams) {
    const val =
      param.name === 'deployment-id' && selectedModel
        ? selectedModel
        : param.defaultValue || 'CHANGE_ME';
    resolvedPath = resolvedPath.replace(`{${param.name}}`, encodeURIComponent(val));
  }

  const queryEntries = endpoint.queryParams
    .map((q) => [q.name, queryValues[q.name] ?? q.defaultValue])
    .filter(([, v]) => Boolean(v));

  const queryString =
    queryEntries.length > 0
      ? '?' +
        queryEntries
          .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
          .join('&')
      : '';

  return `${service.baseUrl}${resolvedPath}${queryString}`;
}

export function buildCurlBash(url: string, method: string, bodyText: string): string {
  const escapedBody = bodyText.replace(/'/g, `'\\''`);
  return [
    `curl -X ${method} "${url}" \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -H "api-key: $HKU_API_KEY" \\`,
    `  -d '${escapedBody}'`,
  ].join('\n');
}

export function buildPowerShell(url: string, method: string, bodyText: string): string {
  return [
    `$headers = @{`,
    `    "Content-Type" = "application/json"`,
    `    "api-key"      = $env:HKU_API_KEY`,
    `}`,
    `$body = @'`,
    bodyText,
    `'@`,
    `Invoke-RestMethod -Uri "${url}" -Method ${method} -Headers $headers -Body $body`,
  ].join('\n');
}

export function buildJavaScript(url: string, method: string, bodyText: string): string {
  return [
    `const response = await fetch("${url}", {`,
    `  method: "${method}",`,
    `  headers: {`,
    `    "Content-Type": "application/json",`,
    `    "api-key": process.env.HKU_API_KEY,`,
    `  },`,
    `  body: JSON.stringify(${bodyText.replace(/\n/g, '\n  ')}),`,
    `});`,
    ``,
    `if (!response.ok) {`,
    `  throw new Error(\`HTTP \${response.status}: \${await response.text()}\`);`,
    `}`,
    `const data = await response.json();`,
    `console.log(data);`,
  ].join('\n');
}

export function buildPython(url: string, method: string, bodyText: string): string {
  return [
    `import os`,
    `import requests`,
    ``,
    `response = requests.request(`,
    `    "${method}",`,
    `    "${url}",`,
    `    headers={`,
    `        "Content-Type": "application/json",`,
    `        "api-key": os.environ["HKU_API_KEY"],`,
    `    },`,
    `    json=${bodyText
      .replace(/\btrue\b/g, 'True')
      .replace(/\bfalse\b/g, 'False')
      .replace(/\bnull\b/g, 'None')},`,
    `    timeout=60,`,
    `)`,
    `response.raise_for_status()`,
    `print(response.json())`,
  ].join('\n');
}

export function buildVsCodeEntry(
  url: string,
  model: ModelSpec | undefined
): string | null {
  if (!model || !model.inCopilotConfig) return null;
  const entry: Record<string, unknown> = {
    id: model.id,
    name: model.id,
    url: url.split('?')[0],
    toolCalling: Boolean(model.toolCalling),
    vision: Boolean(model.vision),
  };
  if (model.supportsReasoningEffort) {
    entry.supportsReasoningEffort = model.supportsReasoningEffort;
  }
  if (model.maxInputTokens) entry.maxInputTokens = model.maxInputTokens;
  if (model.maxOutputTokens) entry.maxOutputTokens = model.maxOutputTokens;
  entry.requestHeaders = {
    'api-key': '${apiKey}',
  };
  return JSON.stringify(entry, null, 2);
}
