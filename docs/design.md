# ClearCut Design Tokens & UX Rules

## Palette (`globals.css`)
- **Canvas background:** `#09090b` (`bg-zinc-950`)
- **Elevated surfaces:** `#121215`, `#18181b` (`bg-zinc-900`)
- **Borders:** `#27272a` (`border-zinc-800`) / hover `#3f3f46`
- **Primary accent:** Emerald/Teal (`#34d399`, `#10b981`, `#0d9488`)
- **Text:** `#fafafa` primary, `#a1a1aa` (`zinc-400`) secondary, `#71717a` (`zinc-500`) muted

## Typography
- **Sans:** `Inter` (`--font-sans`)
- **Mono:** `JetBrains Mono` (`--font-mono`) for counters, dimensions, file sizes, and durations

## Layout & Interaction Patterns
- **Single-row mobile header:** Logo left, History (+ optional Tool Hub link) right; workspace actions sit in a clean 3-column mobile strip below `< sm`.
- **No clipped mobile popovers:** Use centered bottom sheets (`fixed inset-x-3 bottom-3`) on `< sm` and anchored popovers on `sm:` desktop.
- **Transparency preview:** Use `.checkerboard` utility for alpha-channel outputs.
- **Minimal jargon:** Smart defaults hide runtime internals (WebGPU/WASM/ONNX sizes) from the main flow.
- **Keyboard & touch:** Global `Ctrl+V`/`Cmd+V` paste, drag-and-drop everywhere, `Escape` closes drawers/modals, `touch-none` on interactive sliders.
