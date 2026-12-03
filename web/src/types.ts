export interface ModelSpec {
  id: string;
  maxInputTokens: number | null;
  maxOutputTokens: number | null;
  vision: boolean | null;
  toolCalling: boolean | null;
  supportsReasoningEffort: string[] | null;
  rateLimit: string;
  quota: string;
  inCopilotConfig: boolean;
}

export interface ParamSpec {
  name: string;
  required: boolean;
  description: string;
  enum: string[];
  defaultValue: string;
}

export interface SchemaField {
  name: string;
  type: string;
  required: boolean;
  description: string;
  enum: string[] | null;
}

export interface EndpointSpec {
  id: string;
  summary: string;
  description: string;
  method: string;
  path: string;
  modelPlacement: 'path' | 'body' | 'none';
  pathParams: ParamSpec[];
  queryParams: ParamSpec[];
  models: ModelSpec[];
  requestExample: Record<string, unknown> | null;
  responseExample: Record<string, unknown> | null;
  schemaFields: SchemaField[];
}

export interface ServiceSpec {
  id: string;
  title: string;
  version: string;
  baseUrl: string;
  sourceFile: string;
  endpoints: EndpointSpec[];
}

export interface DownloadItem {
  name: string;
  category: string;
  path: string;
  sizeBytes: number;
}

export interface ApiCatalog {
  generatedAt: string;
  services: ServiceSpec[];
  downloads: DownloadItem[];
}
