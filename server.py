# -*- coding: utf-8 -*-
"""
Cloud-ready web server for the Software Pricing-Transition Financial Forensics & Stress-Test Platform.
Zero external pip dependencies (Python stdlib http.server only).
Supports Render, Railway, Fly.io, Google Cloud Run, and local development.
"""
import json
import os
import sys
import re
import threading
import urllib.error
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
sys.path.insert(0, BASE_DIR)

from forensics import call_gemini_grounded, enrich_company_data
from prefetch_cache import extract_annual_series, fetch_json

CACHE_PATH = os.path.join(DATA_DIR, "sec_cache.json")
TICKERS_PATH = os.path.join(DATA_DIR, "tickers_map.json")

with open(CACHE_PATH, "r", encoding="utf-8") as f:
    RAW_PRESETS = json.load(f)

if os.path.exists(TICKERS_PATH):
    with open(TICKERS_PATH, "r", encoding="utf-8") as f:
        TICKERS_MAP = json.load(f)
else:
    TICKERS_MAP = {}

PRESET_ORDER = [
    "CELSYS_3663",
    "ADBE_2013_CASE",
    "MSFT",
    "ADSK",
    "U",
    "EA",
    "TTWO",
    "ADBE",
    "CRM",
    "DBX",
    "ZM",
]

# Explicit allowlist for public frontend files (blocks access to server.py, config.json, secrets, etc.)
STATIC_ALLOWLIST = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/index.html": ("index.html", "text/html; charset=utf-8"),
    "/styles.css": ("styles.css", "text/css; charset=utf-8"),
    "/app.js": ("app.js", "application/javascript; charset=utf-8"),
}

for asset in ("engine", "files", "ui", "reports", "assistant", "decision", "start"):
    STATIC_ALLOWLIST["/" + asset + ".js"] = (asset + ".js", "application/javascript; charset=utf-8")

MAX_POST_BYTES = 96000
cache_guard = threading.Lock()
MAX_LIVE_CACHE = 200
LIVE_MEM_CACHE = {}


def get_enriched_company(key, live=False):
    k_upper = key.strip().upper()
    if not re.fullmatch(r"[A-Z0-9._-]{1,24}", k_upper):
        raise ValueError("請輸入正確的公司代號。")
    if not live:
        for pid in RAW_PRESETS:
            if pid.upper() == k_upper:
                return enrich_company_data(RAW_PRESETS[pid])
        if k_upper in LIVE_MEM_CACHE:
            return LIVE_MEM_CACHE[k_upper]

    # Live lookup on SEC EDGAR via tickers_map
    info = TICKERS_MAP.get(k_upper)
    if not info:
        raw_t = fetch_json("https://www.sec.gov/files/company_tickers.json", timeout=10)
        fresh = {}
        for _, item in raw_t.items():
            tk = str(item.get("ticker", "")).upper().strip()
            if tk:
                fresh[tk] = {"cik": f"{int(item['cik_str']):010d}", "title": item.get("title", tk)}
        TICKERS_MAP.update(fresh)
        info = TICKERS_MAP.get(k_upper)

    if not info:
        raise KeyError(f"在 SEC 上市公司名錄中找不到美股代號：{k_upper}")

    cik = info["cik"]
    cf = fetch_json(f"https://data.sec.gov/api/xbrl/companyfacts/CIK{cik}.json", timeout=20)
    rows = extract_annual_series(cf, max_years=7)
    if not rows:
        raise ValueError(f"{k_upper} ({info['title']}) 的 XBRL 年報缺少標準 us-gaap 營收與財報欄位。")

    sic_code = ""
    sic_desc = ""
    try:
        sub = fetch_json(f"https://data.sec.gov/submissions/CIK{cik}.json", timeout=8)
        sic_code = str(sub.get("sic") or "").strip()
        sic_desc = str(sub.get("sicDescription") or "").strip()
    except Exception:
        pass

    entry = {
        "id": k_upper,
        "ticker": k_upper,
        "cik": cik,
        "sic": sic_code,
        "sic_desc": sic_desc,
        "name": cf.get("entityName") or info["title"],
        "category": f"SEC {sic_desc}" if sic_desc else "SEC 年報",
        "currency": "USD",
        "unit_label": "百萬美元 (USD M)",
        "source_type": "official_sec_live",
        "source_label": f"即時連網 SEC EDGAR XBRL (CIK {cik})",
        "source_url": f"https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK={cik}&type=10-K",
        "note_context": (
            f"本次取得 {len(rows)} 個財報期間。"
            + (f" SEC 產業代碼 {sic_code} {sic_desc}。" if sic_code else " 產業分類無法確認。")
            + "請先確認營收欄位的業務範圍。產品定價、客戶留存與每月收支須另行查證。"
        ),
        "rows": rows,
    }
    enriched = enrich_company_data(entry)

    with cache_guard:
        if len(LIVE_MEM_CACHE) >= MAX_LIVE_CACHE:
            LIVE_MEM_CACHE.pop(next(iter(LIVE_MEM_CACHE)))
        LIVE_MEM_CACHE[k_upper] = enriched
    return enriched


class ReusableThreadingHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True


class AppHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        # Keep concise stdout logs for cloud platforms
        sys.stdout.write("%s - %s\n" % (self.address_string(), format % args))
        sys.stdout.flush()

    def _send_security_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "SAMEORIGIN")
        self.send_header("Referrer-Policy", "no-referrer")

    def _send_json(self, data, status=200, head_only=False):
        payload = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self._send_security_headers()
        self.end_headers()
        if not head_only:
            self.wfile.write(payload)

    def _send_static(self, rel_name, content_type, head_only=False):
        full_path = os.path.join(BASE_DIR, rel_name)
        if not os.path.isfile(full_path):
            self._send_json({"ok": False, "error": "Not found"}, status=404, head_only=head_only)
            return
        with open(full_path, "rb") as f:
            payload = f.read()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(payload)))
        self._send_security_headers()
        self.end_headers()
        if not head_only:
            self.wfile.write(payload)

    def do_HEAD(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        if path == "/healthz":
            self._send_json(
                {
                    "ok": True,
                    "presets": len(RAW_PRESETS),
                    "tickers": len(TICKERS_MAP),
                    "server_ai_key": bool(os.environ.get("GEMINI_API_KEY", "").strip()),
                },
                status=200,
                head_only=True,
            )
            return
        if path in STATIC_ALLOWLIST:
            rel_name, ctype = STATIC_ALLOWLIST[path]
            self._send_static(rel_name, ctype, head_only=True)
            return
        self._send_json({"ok": False, "error": "Not found"}, status=404, head_only=True)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        if path == "/healthz":
            self._send_json({
                "ok": True,
                "presets": len(RAW_PRESETS),
                "tickers": len(TICKERS_MAP),
                "server_ai_key": bool(os.environ.get("GEMINI_API_KEY", "").strip()),
            })
            return

        if path == "/favicon.ico":
            self.send_response(204)
            self._send_security_headers()
            self.end_headers()
            return

        if path == "/api/presets":
            items = []
            for pid in PRESET_ORDER:
                if pid in RAW_PRESETS:
                    enriched = enrich_company_data(RAW_PRESETS[pid])
                    items.append(enriched)
            self._send_json({
                "presets": items,
                "ticker_count": len(TICKERS_MAP),
                "server_ai_key": bool(os.environ.get("GEMINI_API_KEY", "").strip()),
            })
            return

        if path == "/api/search":
            qs = urllib.parse.parse_qs(parsed.query)
            q = (qs.get("q", [""])[0]).strip().upper()
            matches = []
            if q:
                exact = []
                prefix = []
                name_m = []
                for tk, info in list(TICKERS_MAP.items()):
                    title_up = info["title"].upper()
                    if tk == q:
                        exact.append({"ticker": tk, "title": info["title"], "cik": info["cik"]})
                    elif tk.startswith(q):
                        prefix.append({"ticker": tk, "title": info["title"], "cik": info["cik"]})
                    elif q in title_up:
                        name_m.append({"ticker": tk, "title": info["title"], "cik": info["cik"]})
                matches = (
                    exact
                    + sorted(prefix, key=lambda x: x["ticker"])
                    + sorted(name_m, key=lambda x: x["ticker"])
                )[:12]
            self._send_json({"results": matches})
            return

        if path.startswith("/api/sec/"):
            ticker = urllib.parse.unquote(path[len("/api/sec/"):]).strip()
            qs = urllib.parse.parse_qs(parsed.query)
            live = qs.get("live", ["0"])[0] == "1"
            try:
                data = get_enriched_company(ticker, live=live)
                self._send_json({"ok": True, "company": data})
            except (KeyError, ValueError) as err:
                self._send_json({"ok": False, "error": str(err)[:180]}, status=400)
            except Exception:
                self._send_json({"ok": False, "error": "SEC 目前無法提供資料，請稍後再試。"}, status=502)
            return

        if path in STATIC_ALLOWLIST:
            rel_name, ctype = STATIC_ALLOWLIST[path]
            self._send_static(rel_name, ctype)
            return

        self._send_json({"ok": False, "error": "Not found"}, status=404)

    def do_POST(self):
        if urllib.parse.urlsplit(self.path).path != "/api/ai_verify":
            self._send_json({"ok": False, "error": "Unsupported endpoint"}, 404)
            return
        if self.headers.get_content_type() != "application/json":
            self._send_json({"ok": False, "error": "僅支援 JSON。"}, 415)
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = -1
        if not 1 <= length <= MAX_POST_BYTES:
            self._send_json({"ok": False, "error": "請求長度不符。"}, 413)
            return
        try:
            body = json.loads(self.rfile.read(length))
            if not isinstance(body, dict):
                raise ValueError()
        except (ValueError, RecursionError):
            self._send_json({"ok": False, "error": "資料格式不符。"}, 400)
            return
        try:
            api_key = (body.get("api_key") or "").strip() or os.environ.get("GEMINI_API_KEY", "").strip()
            result = call_gemini_grounded(
                api_key,
                body.get("question"),
                context=body.get("context"),
                history=body.get("history"),
            )
            self._send_json({"ok": True, **result})
        except urllib.error.HTTPError as err:
            why = {429: "已達服務限制或配額。", 400: "請檢查金鑰或模型設定。", 403: "沒有此模型的存取權。", 404: "模型目前無法使用。"}
            self._send_json({"ok": False, "error": why.get(err.code, "外部服務暫時無法回覆。")}, 502)
        except ValueError as err:
            self._send_json({"ok": False, "error": str(err)[:160] or "請檢查金鑰與提問欄位。"}, 400)
        except Exception:
            self._send_json({"ok": False, "error": "外部服務無法回覆。可繼續使用本機解說。"}, 502)


def run_server(host="0.0.0.0", port=8765):
    server = ReusableThreadingHTTPServer((host, port), AppHandler)
    print("=======================================================")
    print(" 收費決策研究室")
    print(f" 伺服器監聽位址：http://{host}:{port}")
    print(f" 預載 {len(RAW_PRESETS)} 組案例，SEC 索引 {len(TICKERS_MAP)} 個代號")
    print(" 健康檢查端點：/healthz")
    print("=======================================================", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    import argparse

    default_host = os.environ.get("HOST", "0.0.0.0" if "PORT" in os.environ else "127.0.0.1")
    default_port = int(os.environ.get("PORT", "8765"))
    p = argparse.ArgumentParser()
    p.add_argument("--host", type=str, default=default_host)
    p.add_argument("--port", type=int, default=default_port)
    args = p.parse_args()
    run_server(host=args.host, port=args.port)
