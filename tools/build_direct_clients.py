import copy
import json
import re
from html.parser import HTMLParser
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = ROOT / "OpenAPI3-reference"
OUTPUT_DIR = ROOT / "direct-clients"


def read_json(path):
    with path.open("r", encoding="utf-8-sig") as handle:
        return json.load(handle)


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as handle:
        json.dump(value, handle, indent=2, ensure_ascii=False)
        handle.write("\n")


def operation_example(operation):
    request_body = operation.get("requestBody", {})
    content = request_body.get("content", {})
    for media_type in ("application/json", "application/*+json"):
        media = content.get(media_type)
        if not media:
            continue
        if "example" in media:
            return media["example"]
        examples = media.get("examples", {})
        for example in examples.values():
            if "value" in example:
                return example["value"]
    return None


class TableRows(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows = []
        self.row = None
        self.cell = None

    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self.row = []
        elif tag in ("td", "th") and self.row is not None:
            self.cell = []

    def handle_data(self, data):
        if self.cell is not None:
            self.cell.append(data)

    def handle_endtag(self, tag):
        if tag in ("td", "th") and self.cell is not None:
            self.row.append(" ".join(self.cell).strip())
            self.cell = None
        elif tag == "tr" and self.row is not None:
            self.rows.append(self.row)
            self.row = None


def normalize_label(value):
    normalized = re.sub(r"[^a-z0-9]", "", value.lower())
    return normalized[:-1] if normalized.endswith("s") else normalized


def operation_models(source, operation):
    description = source.get("info", {}).get("description", "")
    parser = TableRows()
    parser.feed(description)
    title = operation.get("summary", "")
    title_normalized = normalize_label(title)
    current_group = ""
    models = []
    for row in parser.rows:
        if len(row) < 2:
            continue
        group, model = row[0], row[1]
        if group:
            current_group = group
        if not current_group or not model:
            continue
        labels = [part.strip() for part in current_group.split("/")]
        if len(labels) > 1:
            prefix = labels[0].split()[:-1]
            labels.extend(
                " ".join(prefix + [part.split()[0]])
                for part in labels[1:]
                if part.split()
            )
        if any(
            normalize_label(label) == title_normalized
            or normalize_label(label) in title_normalized
            for label in labels
        ):
            models.append(model)
    return list(dict.fromkeys(models))


def variable_key(parameter_name, path, operation):
    operation_name = operation.get("summary") or operation.get("operationId") or path
    operation_key = re.sub(r"[^a-z0-9]+", "_", operation_name.lower()).strip("_")
    parameter_key = re.sub(r"[^a-z0-9]+", "_", parameter_name.lower()).strip("_")
    return f"{parameter_key}_{operation_key}"


def operation_configuration(source, path, operation):
    variables = {}
    path_values = {}
    has_deployment_id = False
    for parameter in operation.get("parameters", []):
        if parameter.get("in") != "path":
            continue
        name = parameter["name"]
        schema = parameter.get("schema", {})
        values = schema.get("enum", [])
        if name == "deployment-id":
            has_deployment_id = True
            values = list(dict.fromkeys(values + operation_models(source, operation)))
        if not values:
            path_values[name] = schema.get("default", "CHANGE_ME")
            continue
        default = schema.get("default")
        if default not in values:
            default = values[0]
        if len(values) > 1:
            key = variable_key(name, path, operation)
            variables[key] = {"value": default, "options": values}
            path_values[name] = "{{" + key + "}}"
        else:
            path_values[name] = default

    resolved = path
    for name, value in path_values.items():
        resolved = resolved.replace("{" + name + "}", str(value))

    example = copy.deepcopy(operation_example(operation))
    models = operation_models(source, operation)
    if isinstance(example, dict) and "model" in example and models and not has_deployment_id:
        default = example["model"] if example["model"] in models else models[0]
        if len(models) > 1:
            key = variable_key("model", path, operation)
            variables[key] = {"value": default, "options": models}
            example["model"] = "{{" + key + "}}"
        else:
            example["model"] = default
    return {
        "path": resolved,
        "example": example,
        "variables": variables,
    }


def rest_client_value(value):
    return re.sub(
        r"\{\{([a-z0-9_]+)\}\}",
        lambda match: "{{$dotenv HKU_" + match.group(1).upper() + "}}",
        value,
    )


def rest_client_json(value):
    return rest_client_value(json.dumps(value, indent=2, ensure_ascii=False))


def clean_openapi(source):
    document = copy.deepcopy(source)
    document["info"] = {
        "title": document["info"].get("title", "HKU GenAI API"),
        "version": document["info"].get("version", "1.0"),
        "description": (
            "Cleaned direct-use OpenAPI bundle derived from the HKU Developer Portal "
            "reference. Source documents are owned by HKU or the applicable rights holders "
            "and are not owned by this repository."
        ),
    }
    components = document.setdefault("components", {})
    components["securitySchemes"] = {
        "apiKeyHeader": {
            "type": "apiKey",
            "name": "api-key",
            "in": "header",
        }
    }
    document["security"] = [{"apiKeyHeader": []}]
    return document


def postman_request(title, operation, method, configuration):
    resolved_path = configuration["path"]
    url = "{{baseUrl}}" + resolved_path
    request = {
        "method": method.upper(),
        "header": [
            {"key": "api-key", "value": "{{apiKey}}", "type": "text"},
            {"key": "Accept", "value": "application/json", "type": "text"},
        ],
        "url": {
            "raw": url,
            "host": ["{{baseUrl}}"],
            "path": [part for part in resolved_path.strip("/").split("/") if part],
        },
        "description": operation.get("description") or operation.get("summary", ""),
    }
    example = configuration["example"]
    if example is not None:
        request["header"].append(
            {"key": "Content-Type", "value": "application/json", "type": "text"}
        )
        request["body"] = {
            "mode": "raw",
            "raw": json.dumps(example, indent=2, ensure_ascii=False),
            "options": {"raw": {"language": "json"}},
        }
    return {"name": title, "request": request}


def build_postman(source, name):
    server = source.get("servers", [{}])[0].get("url", "")
    items = []
    model_variables = {}
    for path, path_item in source.get("paths", {}).items():
        for method in ("post", "put", "patch", "delete", "get"):
            operation = path_item.get(method)
            if not operation:
                continue
            title = operation.get("summary") or operation.get("operationId") or f"{method.upper()} {path}"
            configuration = operation_configuration(source, path, operation)
            model_variables.update(configuration["variables"])
            items.append(
                postman_request(title, operation, method, configuration)
            )
    variables = [
        {"key": "baseUrl", "value": server, "type": "string"},
        {"key": "apiKey", "value": "", "type": "secret"},
    ]
    variables.extend(
        {
            "key": key,
            "value": setting["value"],
            "type": "string",
            "description": "Choose one of: " + ", ".join(setting["options"]),
        }
        for key, setting in model_variables.items()
    )
    return {
        "info": {
            "_postman_id": "hku-genai-" + name.lower().replace(" ", "-"),
            "name": name,
            "description": "Generated for direct use with HKU GenAI Student APIs. Set apiKey in the environment; never save a real key to source control.",
            "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
        },
        "variable": variables,
        "item": items,
    }


def bru_json_body(value):
    if value is None:
        return ""
    raw = json.dumps(value, indent=2, ensure_ascii=False)
    if raw.startswith("{") and raw.endswith("}"):
        inner = raw[1:-1].strip()
        if not inner:
            return ""
        return "\n".join("  " + line if line else line for line in inner.splitlines())
    if raw.startswith("[") and raw.endswith("]"):
        inner = raw[1:-1].strip()
        if not inner:
            return ""
        return "\n".join("  " + line if line else line for line in inner.splitlines())
    return "  " + raw


def build_bruno(source, name, folder):
    server = source.get("servers", [{}])[0].get("url", "")
    folder.mkdir(parents=True, exist_ok=True)
    for old_request in folder.glob("*.bru"):
        old_request.unlink()
    sequence = 1
    model_variables = {}
    for path, path_item in source.get("paths", {}).items():
        for method in ("post", "put", "patch", "delete", "get"):
            operation = path_item.get(method)
            if not operation:
                continue
            title = operation.get("summary") or operation.get("operationId") or f"{method.upper()} {path}"
            configuration = operation_configuration(source, path, operation)
            model_variables.update(configuration["variables"])
            safe_title = re.sub(r"[^A-Za-z0-9._-]+", "-", title).strip("-") or "request"
            filename = f"{sequence:02d}-{safe_title}.bru"
            lines = [
                "meta {",
                f"  name: {title}",
                f"  type: http",
                f"  seq: {sequence}",
                "}",
                "",
                f"{method} {{",
                f"  url: {{{{baseUrl}}}}{configuration['path']}",
                "}",
                "",
                "headers {",
                "  api-key: {{apiKey}}",
                "  Accept: application/json",
                "}",
            ]
            example = configuration["example"]
            if method in ("post", "put", "patch") and example is not None:
                body_lines = bru_json_body(example)
                if body_lines:
                    lines.extend(["", "body:json {", body_lines, "}"])
            (folder / filename).write_text(
                "\n".join(lines) + "\n", encoding="utf-8"
            )
            sequence += 1
    (folder / "environments").mkdir(parents=True, exist_ok=True)
    environment = [
        "vars {",
        f"  baseUrl: {server}",
    ]
    environment.extend(
        f"  {key}: {setting['value']}" for key, setting in model_variables.items()
    )
    environment.extend(
        [
            "}",
            "",
            "vars:secret [",
            "  apiKey",
            "]",
            "",
        ]
    )
    (folder / "environments" / "local.bru").write_text(
        "\n".join(environment), encoding="utf-8"
    )


def build_http(source, name, folder):
    server = source.get("servers", [{}])[0].get("url", "")
    lines = [
        f"### {name}",
        "# Set HKU_API_KEY in your environment or in the VS Code workspace.",
        "# This file never contains the key.",
        "",
    ]
    model_variables = {}
    for path, path_item in source.get("paths", {}).items():
        for method in ("post", "put", "patch", "delete", "get"):
            operation = path_item.get(method)
            if not operation:
                continue
            title = operation.get("summary") or operation.get("operationId") or f"{method.upper()} {path}"
            configuration = operation_configuration(source, path, operation)
            model_variables.update(configuration["variables"])
            lines.extend(
                [
                    f"### {title}",
                    f"{method.upper()} {rest_client_value(server + configuration['path'])}",
                    "api-key: {{$dotenv HKU_API_KEY}}",
                    "Accept: application/json",
                ]
            )
            example = configuration["example"]
            if method in ("post", "put", "patch") and example is not None:
                lines.extend(
                    [
                        "Content-Type: application/json",
                        "",
                        rest_client_json(example),
                    ]
                )
            lines.extend(["", ""])
    (folder / (name.lower().replace(" ", "-").replace("/", "-") + ".http")).write_text(
        "\n".join(lines),
        encoding="utf-8",
    )
    return model_variables


def main():
    files = sorted(SOURCE_DIR.glob("*.json"))
    if not files:
        raise SystemExit("No OpenAPI source files found")

    openapi_dir = OUTPUT_DIR / "openapi3"
    postman_dir = OUTPUT_DIR / "postman"
    bruno_dir = OUTPUT_DIR / "bruno"
    http_dir = OUTPUT_DIR / "vscode-rest-client"
    openapi_dir.mkdir(parents=True, exist_ok=True)
    postman_dir.mkdir(parents=True, exist_ok=True)
    bruno_dir.mkdir(parents=True, exist_ok=True)
    http_dir.mkdir(parents=True, exist_ok=True)

    environment_variables = {}
    for source_path in files:
        source = read_json(source_path)
        name = source.get("info", {}).get("title") or source_path.stem
        slug = (
            "".join(character.lower() if character.isalnum() else "-" for character in name)
            .strip("-")
            .replace("--", "-")
        )
        write_json(openapi_dir / f"{slug}.json", clean_openapi(source))
        write_json(postman_dir / f"{slug}.postman.json", build_postman(source, name))
        build_bruno(source, name, bruno_dir / slug)
        environment_variables.update(build_http(source, name, http_dir))

    env_lines = [
        "# VS Code REST Client: copy this file to .env and set the API key locally.",
        "HKU_API_KEY=",
    ]
    for key, setting in environment_variables.items():
        env_lines.extend(
            [
                "",
                "# Options: " + ", ".join(setting["options"]),
                f"HKU_{key.upper()}={setting['value']}",
            ]
        )
    (OUTPUT_DIR / ".env.example").write_text(
        "\n".join(env_lines) + "\n", encoding="utf-8"
    )
    print(f"Generated direct-use clients for {len(files)} HKU API references.")


if __name__ == "__main__":
    main()
