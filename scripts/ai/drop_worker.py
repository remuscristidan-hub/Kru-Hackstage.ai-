#!/usr/bin/env python3
"""kru AI worker: turns every queued DROP into drop-edits/{drop_id}.mp4 (contract step 7).

Supabase mode (the demo runs this on a laptop that stays online):
    python3 scripts/ai/drop_worker.py
  reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY from .env.local (never printed),
  picks up queued rows at start, then polls drop_edits every second.

Local mode (test without Supabase):
    python3 scripts/ai/drop_worker.py --local CLIPS_DIR --out out.mp4 [--track t.mp3] [--beats b.json]

Order per drop, as in the contract:
  1. claim: queued -> processing with a conditional update (two workers never take the same drop)
  2. wait for the files: every drop_clips.storage_path must exist in drop-clips; check every ~2 s,
     at most 60 s from queued; then use only what exists (and decodes)
  3. montage (scripts/ai/montage.py): beat-locked loop, only the track as audio
  4. upload drop-edits/{drop_id}.mp4 (video/mp4, upsert)
  5. used_in_edit = true on exactly the clips in the plan
  6. one update: status=ready, video_path={drop_id}.mp4, caption (no '#'), hashtags (<=5, never null)
  Montage fails -> status=failed, used_in_edit untouched. Only the text fails -> still ready.
"""
from __future__ import annotations

import argparse
import os
import re
import sys
import tempfile
import time
import traceback
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
import montage  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
TRACK_LOCAL = ROOT / "scripts" / "ai" / "assets" / "track.mp3"     # fallback copy of drop-assets/track.mp3
BEATS = ROOT / "lib" / "ai" / "track-beats.json"
WAIT_MAX, WAIT_STEP, POLL = 60.0, 2.0, 1.0
LABEL = {"free": "made with kru · AI edit", "pro": "AI edit"}


def log(*a) -> None:
    print(datetime.now().strftime("%H:%M:%S"), *a, flush=True)


# --------------------------------------------------------------------------- Supabase (REST, service role)
def load_env() -> tuple[str, str]:
    env = dict(os.environ)
    f = ROOT / ".env.local"
    if f.exists():
        for line in f.read_text(encoding="utf-8").splitlines():
            m = re.match(r"\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$", line)
            if m and m.group(1) not in os.environ:
                env[m.group(1)] = m.group(2).strip().strip('"').strip("'")
    url, key = env.get("NEXT_PUBLIC_SUPABASE_URL"), env.get("SUPABASE_SECRET_KEY")
    if not url or not key:
        sys.exit("missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY (.env.local)")
    return url.rstrip("/"), key


class SB:
    def __init__(self, url: str, key: str):
        self.url, self.s = url, requests.Session()
        self.s.headers.update({"apikey": key, "Authorization": f"Bearer {key}"})

    def _ok(self, r: requests.Response) -> requests.Response:
        if r.status_code >= 300:
            raise RuntimeError(f"{r.request.method} {r.url.split('?')[0]} -> {r.status_code} {r.text[:300]}")
        return r

    def select(self, table: str, params: dict) -> list:
        return self._ok(self.s.get(f"{self.url}/rest/v1/{table}", params=params, timeout=20)).json()

    def update(self, table: str, params: dict, body: dict) -> list:
        return self._ok(self.s.patch(f"{self.url}/rest/v1/{table}", params=params, json=body,
                                     headers={"Prefer": "return=representation"}, timeout=20)).json()

    def list_dir(self, bucket: str, prefix: str) -> set[str]:
        r = self._ok(self.s.post(f"{self.url}/storage/v1/object/list/{bucket}",
                                 json={"prefix": prefix, "limit": 1000, "offset": 0}, timeout=20)).json()
        return {f"{prefix.rstrip('/')}/{o['name']}" for o in r if o.get("id")}

    def download(self, bucket: str, path: str, dest: str) -> None:
        with self.s.get(f"{self.url}/storage/v1/object/{bucket}/{path}", stream=True, timeout=120) as r:
            self._ok(r)
            with open(dest, "wb") as f:
                for chunk in r.iter_content(1 << 20):
                    f.write(chunk)

    def upload(self, bucket: str, path: str, src: str, ctype: str) -> str:
        with open(src, "rb") as f:
            r = self._ok(self.s.post(f"{self.url}/storage/v1/object/{bucket}/{path}", data=f,
                                     headers={"Content-Type": ctype, "x-upsert": "true", "cache-control": "60"},
                                     timeout=300)).json()
        key = r.get("Key", f"{bucket}/{path}")          # "bucket/path" -> data.path is without the bucket
        return key.split("/", 1)[1] if key.startswith(bucket + "/") else path


# --------------------------------------------------------------------------- caption (non-personal DB data only)
def slug(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]", "", s)


def caption_for(artist: str | None, event: str | None, city: str | None, genres: list, n: int) -> tuple[str, list]:
    who = artist or "the crowd"
    where = event or city or "kru"
    cap = f"{who} at {where}: {n} fans, one drop · AI edit" if n > 1 else f"{who} at {where}: one drop · AI edit"
    cap = cap.replace("#", "")[:150]
    tags: list[str] = []
    for g in (genres or [])[:2]:
        tags.append(slug(g))
    for x in (event, city):
        if x:
            tags.append(slug(re.sub(r"\b20\d\d\b", "", x)))
    tags.append("kru")
    out = []
    for t in tags:
        if t and t not in out:
            out.append(t)
    return cap, out[:5]


# --------------------------------------------------------------------------- one drop
def process(sb: SB, edit: dict, tier: str) -> None:
    drop_id, edit_id = edit["drop_id"], edit["id"]
    claimed = sb.update("drop_edits", {"id": f"eq.{edit_id}", "status": "eq.queued"}, {"status": "processing"})
    if not claimed:
        return                                       # another worker took it
    log(f"drop {drop_id}: processing")
    t_start = time.time()
    try:
        queued_at = datetime.fromisoformat(edit["created_at"].replace("Z", "+00:00"))
        # 2. wait for the files
        while True:
            rows = sb.select("drop_clips", {"drop_id": f"eq.{drop_id}", "select": "id,storage_path,duration_ms"})
            present = sb.list_dir("drop-clips", drop_id) if rows else set()
            have = [r for r in rows if r["storage_path"] in present]
            waited = (datetime.now(timezone.utc) - queued_at).total_seconds()
            if rows and len(have) == len(rows):
                break
            if waited >= WAIT_MAX:
                break
            log(f"  waiting for files: {len(have)}/{len(rows)} ({waited:.0f}s)")
            time.sleep(WAIT_STEP)
        if not have:
            raise RuntimeError("no clip file arrived")
        with tempfile.TemporaryDirectory(prefix=f"kru_{drop_id[:8]}_") as tmp:
            clips = []
            for r in have:
                dest = os.path.join(tmp, f"{r['id']}{Path(r['storage_path']).suffix}")
                sb.download("drop-clips", r["storage_path"], dest)
                clips.append((r["id"], dest))
            track = os.path.join(tmp, "track.mp3")
            try:
                sb.download("drop-assets", "track.mp3", track)
            except RuntimeError:
                if not TRACK_LOCAL.exists():
                    raise
                track = str(TRACK_LOCAL)
            out = os.path.join(tmp, f"{drop_id}.mp4")
            # 3. montage
            res = montage.make_drop_clip(clips, track, str(BEATS), out, LABEL[tier], log=lambda s: None)
            log(f"  plan: {len(res['shots'])} shots from {len(res['used'])} clips, {res['length']} s, "
                f"check={res['check']}")
            if not res["check"]["ok"]:
                raise RuntimeError(f"output check failed: {res['check']}")
            # 4. upload
            video_path = sb.upload("drop-edits", f"{drop_id}.mp4", out, "video/mp4")
        # 5. credit the fans whose clips are in the edit
        used = res["used"]
        sb.update("drop_clips", {"id": f"in.({','.join(used)})"}, {"used_in_edit": True})
        # 6. text (never blocks ready)
        try:
            d = sb.select("drops", {"id": f"eq.{drop_id}",
                                     "select": "artists(name),events(name,city,genres)"})[0]
            ev = d.get("events") or {}
            caption, hashtags = caption_for((d.get("artists") or {}).get("name"), ev.get("name"),
                                            ev.get("city"), ev.get("genres") or [], len(used))
        except Exception as e:  # noqa: BLE001
            log(f"  caption fallback ({e})")
            caption, hashtags = "One drop, the whole crowd · AI edit", []
        sb.update("drop_edits", {"id": f"eq.{edit_id}"},
                  {"status": "ready", "video_path": video_path, "caption": caption, "hashtags": hashtags})
        log(f"drop {drop_id}: ready in {time.time() - t_start:.1f}s -> drop-edits/{video_path}")
    except Exception as e:  # noqa: BLE001
        log(f"drop {drop_id}: FAILED: {e}")
        traceback.print_exc()
        try:
            sb.update("drop_edits", {"id": f"eq.{edit_id}"}, {"status": "failed"})
        except Exception as e2:  # noqa: BLE001
            log(f"  could not set failed: {e2}")


def serve(tier: str) -> None:
    sb = SB(*load_env())
    log(f"kru worker online (tier={tier}), watching drop_edits")
    while True:
        try:
            for e in sb.select("drop_edits", {"status": "eq.queued", "select": "id,drop_id,created_at",
                                               "order": "created_at.asc"}):
                process(sb, e, tier)
        except requests.RequestException as e:
            log(f"network: {e}")
            time.sleep(3)
        time.sleep(POLL)


def local(clips_dir: str, out: str, track: str, beats: str, tier: str) -> None:
    exts = {".mp4", ".webm", ".mov", ".m4v", ".mkv"}
    files = sorted(p for p in Path(clips_dir).iterdir() if p.suffix.lower() in exts)
    montage.make_drop_clip([(p.name, str(p)) for p in files], track, beats, out, LABEL[tier])
    cap, tags = caption_for("LYSA VORN", "Driftline 2027", "Costinești", ["pop"], len(files))
    print("caption:", cap)
    print("hashtags:", tags)


def main() -> None:
    ap = argparse.ArgumentParser(description="kru AI worker")
    ap.add_argument("--local", metavar="CLIPS_DIR")
    ap.add_argument("--out", default="drop.mp4")
    ap.add_argument("--track", default=str(TRACK_LOCAL))
    ap.add_argument("--beats", default=str(BEATS))
    ap.add_argument("--tier", choices=["free", "pro"], default="free")
    ap.add_argument("--once", metavar="DROP_ID", help="process one queued drop and exit")
    a = ap.parse_args()
    if a.local:
        local(a.local, a.out, a.track, a.beats, a.tier)
    elif a.once:
        sb = SB(*load_env())
        rows = sb.select("drop_edits", {"drop_id": f"eq.{a.once}", "select": "id,drop_id,created_at,status"})
        if not rows or rows[0]["status"] != "queued":
            sys.exit(f"no queued drop_edit for {a.once}")
        process(sb, rows[0], a.tier)
    else:
        serve(a.tier)


if __name__ == "__main__":
    main()
