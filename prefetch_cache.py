"""Fetch standard annual US GAAP facts for a single issuer. No estimates for gaps."""
import json
import os
import threading
import time
import urllib.request
from datetime import date

_lock = threading.Lock()
_last = 0.0


def fetch_json(url, timeout=15):
    global _last
    agent = os.environ.get("SEC_USER_AGENT", "").strip() or "PricingDecisionLab/1.0 (financial management class)"
    req = urllib.request.Request(url, headers={"User-Agent": agent, "Accept": "application/json"})
    with _lock:
        remaining = 0.25 - (time.monotonic() - _last)
        if remaining > 0:
            time.sleep(remaining)
        _last = time.monotonic()
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        payload = resp.read(80000001)
        if len(payload) > 80000000:
            raise ValueError("公司檔案過大，請改查原始年報。")
        return json.loads(payload)


def extract_annual_series(companyfacts_json, max_years=7):
    facts = companyfacts_json.get("facts", {}).get("us-gaap", {})
    forms = {"10-K", "10-K/A", "20-F", "20-F/A"}

    def collect(tags, flow=True):
        result = {}
        for priority, tag in enumerate(tags):
            for point in facts.get(tag, {}).get("units", {}).get("USD", []):
                if point.get("form") not in forms or not isinstance(point.get("val"), (int, float)):
                    continue
                start, end = point.get("start"), point.get("end")
                if not end or bool(start) != flow:
                    continue
                try:
                    last = date.fromisoformat(end)
                    if flow and not 340 <= (last - date.fromisoformat(start)).days <= 385:
                        continue
                except (TypeError, ValueError):
                    continue
                key = (start, end) if flow else end
                score = (point.get("filed", ""), -priority)
                if key not in result or score > result[key][0]:
                    result[key] = (score, point, tag)
        return result

    revs = collect(["RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues", "SalesRevenueNet"])
    flows = {"revenue_m": revs, "op_income_m": collect(["OperatingIncomeLoss"]),
             "net_income_m": collect(["NetIncomeLoss", "ProfitLoss"]),
             "ocf_m": collect(["NetCashProvidedByUsedInOperatingActivities"])}
    instants = {
        "cash_m": collect(["CashAndCashEquivalentsAtCarryingValue"], False),
        "curr_liab_m": collect(["LiabilitiesCurrent"], False),
        "def_rev_m": collect(["ContractWithCustomerLiabilityCurrent", "DeferredRevenueCurrent"], False),
    }
    unique = {}
    for key, value in revs.items():
        if key[1] not in unique or value[0] > revs[unique[key[1]]][0]:
            unique[key[1]] = key
    result = []
    for end in sorted(unique)[-max_years:]:
        key = unique[end]
        ref = revs[key][1]
        row = {"period_start": key[0], "period_end": end, "fy": "FY" + end[2:4],
               "accn": ref.get("accn", ""), "filed": ref.get("filed", ""),
               "form": ref["form"], "cash_label": "現金及約當現金", "origins": {}}
        for field, dataset in {**flows, **instants}.items():
            record = dataset.get(key if field in flows else end)
            row[field] = None
            if record:
                _, item, tag = record
                row[field] = item["val"] / 1000000
                row["origins"][field] = {"tag": tag, "accn": item.get("accn", ""), "filed": item.get("filed", "")}
        result.append(row)
    return result
