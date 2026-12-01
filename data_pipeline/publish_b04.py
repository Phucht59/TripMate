
"""Validate and atomically publish the private B04 synthetic fixture."""
import argparse
from collections import Counter
from datetime import date, datetime
import hashlib
import json
from pathlib import Path
import re
import sys
import tempfile

import duckdb

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_INPUT = ROOT / "data/fixtures/b04"
DEFAULT_OUTPUT = ROOT / "data/staged/b04"
KINDS = {"destinations": 5, "places": 50, "guides": 10, "profiles": 5, "posts": 40}
ID = re.compile(r"[a-z0-9][a-z0-9-]{0,47}\Z")
VERSION = re.compile(r"v[1-9][0-9]{0,5}\Z")
IMAGES = {"harbor": "assets/b04/harbor.png", "terrace": "assets/b04/terrace.png"}
FIELDS = {
    "destinations": {"name", "area", "description"},
    "places": {"name", "category", "description", "destinationId"},
    "guides": {"name", "description", "destinationId", "version", "days"},
    "profiles": {"name", "bio"},
    "posts": {"authorId", "title", "body", "publishedAt", "version"},
}
OPTIONAL = {
    "destinations": {"image"}, "places": {"image", "address", "coordinates", "facts"},
    "guides": {"image"}, "profiles": set(), "posts": {"image", "attachment"},
}


def canonical(value):
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"),
                       allow_nan=False) + "\n").encode()


def sha(data):
    return hashlib.sha256(data).hexdigest()


def read_json(path):
    with path.open("rb") as handle:
        data = handle.read(256 * 1024 + 1)
    if len(data) > 256 * 1024:
        raise ValueError("fixture byte limit exceeded")
    return data, json.loads(data, parse_constant=lambda _: None)


def valid_id(value):
    return isinstance(value, str) and ID.fullmatch(value) is not None


def valid_version(value):
    return isinstance(value, str) and VERSION.fullmatch(value) is not None


def valid_date(value):
    try:
        return date.fromisoformat(value).isoformat() == value
    except (TypeError, ValueError):
        return False


def valid_instant(value):
    try:
        datetime.strptime(value, "%Y-%m-%dT%H:%M:%SZ")
        return True
    except (TypeError, ValueError):
        return False


def text(value, cap):
    return isinstance(value, str) and bool(value.strip()) and len(value) <= cap


def valid_fact(fact):
    if not isinstance(fact, dict) or not text(fact.get("label"), 80):
        return False
    status = fact.get("status")
    if status == "unknown":
        return set(fact) == {"label", "status"}
    return (status in ("checked", "stale", "estimate")
            and set(fact) in ({"label", "status", "value", "checkedOn"},
                              {"label", "status", "value", "checkedOn", "validThrough"})
            and ("validThrough" not in fact or (valid_date(fact["validThrough"])
                                               and valid_date(fact["checkedOn"])
                                               and fact["checkedOn"] <= fact["validThrough"]))
            and text(fact["value"], 160) and valid_date(fact["checkedOn"]))


def valid_row(kind, row):
    required = {"id", "sourceId"} | FIELDS[kind]
    if not isinstance(row, dict) or not required <= row.keys():
        return False
    if not row.keys() <= required | OPTIONAL[kind]:
        return False
    if not valid_id(row["id"]) or not valid_id(row["sourceId"]):
        return False
    if "image" in row and (not isinstance(row["image"], str) or row["image"] not in IMAGES):
        return False
    if "destinationId" in row and not valid_id(row["destinationId"]):
        return False
    if "version" in row and not valid_version(row["version"]):
        return False
    for field in ("name", "area", "description", "category", "address", "bio", "title", "body"):
        if field in row and not text(row[field], 800 if field == "body" else 220):
            return False
    if kind == "places":
        coords = row.get("coordinates", [])
        facts = row.get("facts", [])
        if "coordinates" in row and (not isinstance(coords, list) or len(coords) != 2
                                    or any(type(n) not in (int, float) for n in coords)):
            return False
        if not isinstance(facts, list) or len(facts) > 8 or not all(map(valid_fact, facts)):
            return False
        if len({fact["label"] for fact in facts}) != len(facts):
            return False
    if kind == "guides":
        days = row["days"]
        return (isinstance(days, list) and 1 <= len(days) <= 7
                and all(isinstance(day, dict) and set(day) == {"name", "stops"}
                        and text(day["name"], 100) and isinstance(day["stops"], list)
                        and 1 <= len(day["stops"]) <= 8
                        and all(map(valid_id, day["stops"])) for day in days))
    if kind == "posts":
        attachment = row.get("attachment")
        if not valid_id(row["authorId"]) or not valid_instant(row["publishedAt"]):
            return False
        if "attachment" in row:
            return (isinstance(attachment, dict) and valid_id(attachment.get("id"))
                    and ((attachment.get("kind") == "place"
                          and set(attachment) == {"kind", "id"})
                         or (attachment.get("kind") == "guide"
                             and set(attachment) == {"kind", "id", "version"}
                             and valid_version(attachment.get("version")))))
    return True


def references(kind, row):
    if kind in ("places", "guides"):
        yield ("destinations", row["destinationId"], None)
    if kind == "guides":
        for day in row["days"]:
            for place in day["stops"]:
                yield ("places", place, None)
    if kind == "posts":
        yield ("profiles", row["authorId"], None)
        attachment = row.get("attachment")
        if attachment:
            yield (attachment["kind"] + "s", attachment["id"], attachment.get("version"))


def validate(source_dir):
    raw_bytes, raw = read_json(source_dir / "catalog.json")
    _, manifest = read_json(source_dir / "source-manifest.json")
    if (raw.get("schema") != 1 or manifest.get("schema") != 1
            or raw.get("synthetic") is not True or manifest.get("synthetic") is not True
            or raw.get("region") != "porto-vela" or raw["region"] != manifest.get("region")
            or manifest.get("checksum") != sha(raw_bytes) or manifest.get("images") != IMAGES
            or set(raw) != {"schema", "synthetic", "region", *KINDS}):
        raise ValueError("fixture manifest or input mismatch")
    sources = manifest["sources"]
    if not isinstance(sources, dict) or not 1 <= len(sources) <= 10:
        raise ValueError("source manifest exceeds bounds")
    for key, source in sources.items():
        denied = source.get("withdrawnFields", {}) if isinstance(source, dict) else None
        copy_fields = source.get("placeTextCopy", []) if isinstance(source, dict) else None
        prepared_fields = source.get("preparedPlaceFields", []) if isinstance(source, dict) else None
        if (not valid_id(key) or not isinstance(source, dict)
                or source.get("status") not in ("eligible", "withdrawn")
                or source.get("audience") != "members" or source.get("withdrawal") != "suppress"
                or source.get("operations") != ["display", "store"]
                or source.get("privateTripCopy") not in (None, "durable-v1")
                or not isinstance(source.get("communityPublish", False), bool)
                or not isinstance(source.get("liveViewer", False), bool)
                or not isinstance(copy_fields, list)
                or len(copy_fields) > 2
                or any(field not in ("name", "address") for field in copy_fields)
                or not isinstance(prepared_fields, list)
                or len(prepared_fields) > 3
                or any(field not in ("name", "address", "facts") for field in prepared_fields)
                or not all(text(source.get(field), 280) for field in
                           ("version", "ref", "terms", "attribution"))
                or not valid_date(source.get("retrievedOn"))
                or not isinstance(source.get("fields"), dict)
                or any(not isinstance(fields, list) or any(not isinstance(f, str) for f in fields)
                       for fields in source["fields"].values())
                or not isinstance(denied, dict)
                or any(kind not in KINDS or not isinstance(fields, list)
                       or any(not isinstance(field, str) for field in fields)
                       or set(fields) & set(source["fields"].get(kind, ()))
                       for kind, fields in denied.items())):
            raise ValueError("invalid source policy")
    assets = {}
    for key, path in sorted(IMAGES.items()):
        data = (ROOT / "app" / path).read_bytes()
        if not data.startswith(b"\x89PNG\r\n\x1a\n") or len(data) > 2 * 1024 * 1024:
            raise ValueError("invalid bundled image")
        assets[key] = {"path": path, "sha256": sha(data), "attribution": "TripMate original illustration"}
    rows = {}
    reasons = {}
    suppressed_fields = Counter()
    checked = []
    edges = []
    for kind, cap in KINDS.items():
        group = raw[kind]
        if not isinstance(group, list) or len(group) > cap:
            raise ValueError(f"{kind} exceeds row bounds")
        for offset, row in enumerate(group):
            key = (kind, offset + 1)
            rows[key] = row
            if not valid_row(kind, row):
                reasons[key] = "invalid-schema"
                continue
            source = sources.get(row["sourceId"])
            if source is None:
                reasons[key] = "unknown-field-rights"
            else:
                allowed = set(source["fields"].get(kind, ()))
                denied = set(source.get("withdrawnFields", {}).get(kind, ()))
                if set(row) - allowed - denied:
                    reasons[key] = "unknown-field-rights"
                elif source["status"] == "withdrawn":
                    reasons[key] = "source-withdrawn"
                elif removed := set(row) & denied:
                    if kind in ("guides", "posts") or not removed <= OPTIONAL[kind]:
                        reasons[key] = "field-withdrawn"
                    else:
                        suppressed_fields.update(f"{kind}.{field}" for field in removed)
                        row = {field: value for field, value in row.items() if field not in removed}
                        rows[key] = row
            coords = row.get("coordinates", [None, None])
            exact = row.get("version")
            checked.append((*key, row["id"], exact, *coords, row.get("name"), row.get("destinationId")))
            edges.extend((*key, *ref) for ref in references(kind, row))
    with duckdb.connect(":memory:", config={"threads": 1, "memory_limit": "128MB"}) as db:
        db.execute("create table records(kind varchar, row_no integer, id varchar, version varchar, lat double, lon double, name varchar, destination varchar)")
        db.execute("create table refs(kind varchar, row_no integer, target_kind varchar, id varchar, version varchar)")
        if checked:
            db.executemany("insert into records values (?,?,?,?,?,?,?,?)", checked)
        if edges:
            db.executemany("insert into refs values (?,?,?,?,?)", edges)
        queries = {
            "duplicate-identity": """
                select kind, row_no from records
                qualify count(*) over (partition by kind,id)>1""",
            "ambiguous-place-identity": """
                select kind, row_no from records where kind='places'
                qualify count(distinct id) over (
                  partition by destination, lower(strip_accents(trim(name)))) > 1""",
            "invalid-coordinates": """
                select kind, row_no from records
                where lat not between -90 and 90 or lon not between -180 and 180""",
            "orphan-reference": """
                select r.kind, r.row_no from refs r where not exists
                (select 1 from records k where k.kind=r.target_kind and k.id=r.id
                  and (r.version is null or k.version=r.version))""",
        }
        for reason, query in queries.items():
            for key in db.execute(query).fetchall():
                reasons[key] = reason
    fatal = any(reason not in ("source-withdrawn", "field-withdrawn") for reason in reasons.values())
    if not fatal:
        for kind in ("places", "guides", "posts"):
            excluded = {(key[0], rows[key]["id"]) for key in reasons}
            for key, row in rows.items():
                if key[0] != kind or key in reasons:
                    continue
                # Published post text is independent of its attachment. Protect the target at read time.
                blocked = any((target_kind, target_id) in excluded
                              for target_kind, target_id, _ in references(kind, row)
                              if kind != "posts" or target_kind == "profiles")
                if blocked:
                    reasons[key] = "dependency-withdrawn"
    accepted = {kind: [] for kind in KINDS}
    for key, row in rows.items():
        if key not in reasons:
            accepted[key[0]].append(row)
    for values in accepted.values():
        values.sort(key=lambda row: row["id"])
    dq = {
        "grain": "one input document per array element", "raw": len(rows),
        "accepted": sum(map(len, accepted.values())), "quarantined": len(reasons),
        "deduplicated": 0, "byReason": dict(sorted(Counter(reasons.values()).items())),
        "suppressedFields": dict(sorted(suppressed_fields.items())),
        "acceptedByKind": {kind: len(values) for kind, values in accepted.items()},
        "quarantine": [{"collection": kind, "row": index, "reason": reason}
                       for (kind, index), reason in sorted(reasons.items())],
    }
    if dq["raw"] != dq["accepted"] + dq["quarantined"]:
        raise AssertionError("input row reconciliation failed")
    projected_sources = {
        key: {
            **{field: source[field] for field in ("version", "attribution", "retrievedOn")},
            "placeTextCopy": [field for field in ("name", "address")
                              if field in source.get("placeTextCopy", [])
                              and field in source["fields"].get("places", [])],
            "preparedPlaceFields": [field for field in ("name", "address", "facts")
                                    if field in source.get("preparedPlaceFields", [])
                                    and field in source["fields"].get("places", [])],
        }
        for key, source in sources.items() if source["status"] == "eligible"
    }
    release = dict(schema=1, synthetic=True, region=raw["region"],
                   sourcePolicies=sources, sources=projected_sources, assets=assets, **accepted)
    return release, dq, fatal


def write_atomic(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as handle:
        temporary = Path(handle.name)
        handle.write(data)
    try:
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def publish(source_dir, output):
    release, dq, fatal = validate(source_dir)
    digest = sha(canonical(release))
    dq.update(publishable=not fatal, digest=digest if not fatal else None)
    write_atomic(output / "dq-report.json", canonical(dq))
    if fatal:
        return dq
    release["digest"] = digest
    release["releaseId"] = "b04-" + digest[:24]
    # A single replace is the publication boundary. Readers see the entire previous or new release.
    write_atomic(output / "current.json", canonical(release))
    return dq


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    try:
        result = publish(args.source_dir, args.output)
    except (OSError, ValueError, KeyError, TypeError) as exc:
        print(f"B04 validation rejected input ({type(exc).__name__})", file=sys.stderr)
        return 1
    print(json.dumps(result, sort_keys=True))
    return 0 if result["publishable"] else 1


if __name__ == "__main__":
    sys.exit(main())
