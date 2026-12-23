"""Build the classroom file using precisely the same assets as server.py."""
import json
import re
from pathlib import Path
from server import PRESET_ORDER, RAW_PRESETS, enrich_company_data

BASE = Path(__file__).resolve().parent


def render():
    data = [enrich_company_data(RAW_PRESETS[k]) for k in PRESET_ORDER if k in RAW_PRESETS]
    blob = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    blob = blob.replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")
    shell = (BASE / "index.html").read_text(encoding="utf-8")
    style = (BASE / "styles.css").read_text(encoding="utf-8")
    shell = shell.replace('<link rel="stylesheet" href="styles.css">', '<style>\n' + style + '\n</style>')
    shell = shell.replace('<script src="engine.js">', '<script>window.__OFFLINE_PRESETS__=' + blob + ';</script>\n<script src="engine.js">')
    def inline(match):
        src = (BASE / match[1]).read_text(encoding="utf-8")
        if "</script" in src.lower():
            raise ValueError("Escape embedded closing tags")
        return "<script>\n" + src + "\n</script>"
    return re.sub(r'<script src="([a-z]+\.js)"></script>', inline, shell)


if __name__ == "__main__":
    target = BASE / "demo.html"
    target.write_text(render(), encoding="utf-8", newline="\n")
    print("Built offline HTML:", target.stat().st_size, "bytes")
