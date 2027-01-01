# ClearCut MCP Server (`clearcut-mcp-server`)

Local stdio **Model Context Protocol (MCP)** server wrapping `clearcut-cli` with strict, symlink-safe `--allow-dir` filesystem sandboxing.

> Note: Published as `clearcut-mcp-server` because the bare `clearcut-mcp` package name is already taken on npm.

## Usage

You must pass at least one `--allow-dir <path>` flag. Every input, output, `--out-dir`, and watermark `--image` path is resolved through `realpathSync` and rejected if it escapes the allowed directories (including via symlinked parent directories).

```json
{
  "mcpServers": {
    "clearcut": {
      "command": "npx",
      "args": ["-y", "clearcut-mcp-server", "--allow-dir", "/path/to/workspace"]
    }
  }
}
```

## Tools Exposed

- `clearcut_list` — list available ClearCut CLI tools (`readyOnly`, `json`).
- `clearcut_info` — inspect local PDF/image metadata (pages, dimensions, encryption).
- `clearcut_pdf` — run local PDF operations (`merge`, `split`, `organize`, `rotate`, `compress`, `repair`, `protect`, `unlock`, `ocr`, `summarize`, `pdf-to-jpg`, `pdf-to-powerpoint`, `redact`, etc.).
- `clearcut_image` — run local Image operations (`compress-svg`, `compress`, `resize`, `crop`, `rotate`, `convert-to-jpg`, `convert-from-jpg`, `watermark`, `meme`, `editor`).

## Privacy & Security

- Zero cloud uploads and zero network calls for core PDF/Image tools.
- Uses `@modelcontextprotocol/server` v2 SDK over stdio.
- Refuses to start if no valid `--allow-dir` is supplied.
- Rejects any shell metacharacters or path traversal outside allowed roots.
