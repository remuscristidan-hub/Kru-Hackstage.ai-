#!/usr/bin/env python3
"""kru AI worker: turns every queued DROP into drop-edits/{drop_id}.mp4 (contract step 7).

Supabase mode (the demo runs this on a laptop that stays online and awake):
    python3 scripts/ai/drop_worker.py
  reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY from the environment or .env.local
  (never printed), picks up queued rows at start, then polls drop_edits every second.
  Rows left processing by a stopped worker go back to queued at start. Errors (a 502 from
  Supabase too) are logged and the loop goes on; only Ctrl-C stops it. After an error only the
  row this worker was on goes back to queued. One worker at a time: stop the old one first.
  Anything that writes to Supabase runs with --tier free: every montage fans see has the kru mark
  ("made with kru · AI edit"). --tier pro only with --local or --dry-run.

One drop:
    python3 scripts/ai/drop_worker.py --once DROP_ID             # a queued drop, for real
    python3 scripts/ai/drop_worker.py --once DROP_ID --dry-run   # any drop: reads, renders to --out,
                                                                  # writes nothing to Supabase

Local mode (test without Supabase):
    python3 scripts/ai/drop_worker.py --local CLIPS_DIR --out out.mp4 [--track t.mp3] [--beats b.json]
  [--drop DROP_ID] reads the artist and the event for the caption from the DB; without it the
  caption is neutral. No artist name is written in the code.

Order per drop, as in the contract:
  1. claim: queued -> processing with a conditional update (two workers never take the same drop)
  2. wait for the files: every drop_clips.storage_path must exist in drop-clips; check every ~2 s,
     at most 60 s from queued; then use only what exists (and decodes)
  3. sync (scripts/ai/clipsync.py): every clip on one shared timeline, from the room sound;
     a clip without usable sound keeps the server clock (all phones start at starts_at)
  4. montage (scripts/ai/montage.py): beat-locked loop, only the track as audio
  5. flash check (drop-editor/flashcheck.py, at most 3 flashes per second, WCAG 2.3.1): on FAIL the
     montage is rendered again with deflicker; if it still fails it is published with a warning
  6. upload drop-edits/{drop_id}.mp4 (video/mp4, upsert), then the poster drop-edits/{drop_id}.jpg
     (a JPEG frame at ~1 s, 540 px wide); a poster that fails is left out, the montage is not
  7. used_in_edit = true on exactly the clips in the plan
  8. one update: status=ready, video_path={drop_id}.mp4, poster_path={drop_id}.jpg (only if it
     uploaded), caption (no '#'), hashtags (<=5, never null)
  Montage fails -> status=failed, used_in_edit untouched. Only the text fails -> still ready.
  failed is written only over processing, so it never overwrites ready. A clip that does not
  download is left out; the drop fails only when no clip is left.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import traceback
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
import clipsync  # noqa: E402
import montage  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
TRACK_LOCAL = ROOT / "scripts" / "ai" / "assets" / "track.mp3"     # copy of drop-assets/track.mp3
BEATS = ROOT / "lib" / "ai" / "track-beats.json"                    # grid of that track (sha256 inside)
WAIT_MAX, WAIT_STEP, POLL = 60.0, 2.0, 1.0
LABEL = {"free": "made with kru · AI edit", "pro": "AI edit"}
DEFLICKER = "deflicker=size=5:mode=pm"

try:                                    # Dan's flash-rate check (drop-editor/), used as is
    sys.path.insert(0, str(ROOT / "drop-editor"))
    import flashcheck  # noqa: E402
except Exception:  # noqa: BLE001
    flashcheck = None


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
    def __init__(self, url: str, key: str, dry: bool = False):
        self.url, self.dry, self.s = url, dry, requests.Session()
        self.s.headers.update({"apikey": key, "Authorization": f"Bearer {key}"})

    def _ok(self, r: requests.Response) -> requests.Response:
        if r.status_code >= 300:
            raise RuntimeError(f"{r.request.method} {r.url.split('?')[0]} -> {r.status_code} {r.text[:300]}")
        return r

    def select(self, table: str, params: dict) -> list:
        return self._ok(self.s.get(f"{self.url}/rest/v1/{table}", params=params, timeout=20)).json()

    def update(self, table: str, params: dict, body: dict) -> list:
        if self.dry:
            log(f"  [dry-run] would PATCH {table} {params} {json.dumps(body, ensure_ascii=False)}")
            return [body]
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
        if self.dry:
            log(f"  [dry-run] would upload {bucket}/{path} ({os.path.getsize(src) / 2 ** 20:.1f} MB)")
            return path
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


def drop_meta(sb: SB, drop_id: str) -> dict:
    """Artist and event of a drop, read from the DB (names are never written in the code)."""
    d = sb.select("drops", {"id": f"eq.{drop_id}", "select": "artists(name),events(name,city,genres)"})[0]
    ev = d.get("events") or {}
    return {"artist": (d.get("artists") or {}).get("name"), "event": ev.get("name"),
            "city": ev.get("city"), "genres": ev.get("genres") or []}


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


# --------------------------------------------------------------------------- track, montage, flash check
def sha256(path: str | Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def pick_track(candidates: list[str], beats_path: str) -> str:
    """The first track whose sha256 is the one the beat grid was made from: cuts land on its beats."""
    want = json.loads(Path(beats_path).read_text()).get("sha256")
    have = [c for c in candidates if c and os.path.exists(c)]
    if not have:
        raise RuntimeError("no track (drop-assets/track.mp3 nor scripts/ai/assets/track.mp3)")
    if want:
        for c in have:
            if sha256(c) == want:
                return c
        log(f"  WARNING: no track matches the beat grid ({Path(beats_path).name}); cuts may miss the beat")
    return have[0]


def flash(out: str) -> tuple[bool, float, float | None]:
    """(ok, worst flashes per second, from s). ok=True when flashcheck is not available."""
    if flashcheck is None:
        log("  WARNING: drop-editor/flashcheck.py not found, flash check skipped")
        return True, 0.0, None
    try:
        n, t0 = flashcheck.worst(flashcheck.yavg(out))
    except SystemExit as e:                     # yavg exits when it reads no frame
        log(f"  WARNING: flash check could not read the montage ({e}); skipped")
        return True, 0.0, None
    return n <= flashcheck.MAX_SWINGS, n / 2, t0


def edit(clips: list[tuple[str, str]], track: str, beats: str, out: str, tier: str) -> dict:
    """sync -> montage -> flash check (-> deflicker). Raises if the montage itself fails."""
    t = time.time()
    offsets, sync_rep = clipsync.sync(clips, log=log)
    t_sync = time.time() - t
    res = montage.make_drop_clip(clips, track, beats, out, LABEL[tier], offsets=offsets, log=lambda s: None)
    ok, fps, at = flash(out)
    res["flash"] = {"ok": ok, "flashes_per_s": fps, "at": at, "deflicker": False}
    if not ok:
        log(f"  flash check FAIL: {fps:.1f} flashes/s from {at} s; rendering again with deflicker")
        res = montage.make_drop_clip(clips, track, beats, out, LABEL[tier], offsets=offsets,
                                     log=lambda s: None, post=DEFLICKER)
        ok, fps, at = flash(out)
        res["flash"] = {"ok": ok, "flashes_per_s": fps, "at": at, "deflicker": True}
        if not ok:
            log(f"  WARNING: still {fps:.1f} flashes/s from {at} s after deflicker; publishing anyway")
    res["sync"] = sync_rep
    res["seconds"]["sync"] = round(t_sync, 2)
    log(f"  plan: {len(res['shots'])} shots from {len(res['used'])} clips, {res['length']} s, "
        f"check={res['check']}, flash={res['flash']}, seconds={res['seconds']}")
    if not res["check"]["ok"]:
        raise RuntimeError(f"output check failed: {res['check']}")
    return res


def parse_ts(s: str) -> datetime:
    """timestamptz from PostgREST. It drops trailing zeros of the fraction ('51.93052'), which
    datetime.fromisoformat on Python 3.9 rejects: pad the fraction to 6 digits first."""
    s = s.replace("Z", "+00:00")
    m = re.match(r"^(.*[T ]\d\d:\d\d:\d\d)\.(\d+)(.*)$", s)
    if m:
        s = f"{m.group(1)}.{(m.group(2) + '000000')[:6]}{m.group(3)}"
    s = re.sub(r"([+-]\d\d)$", r"\1:00", s)                 # '+00' -> '+00:00'
    return datetime.fromisoformat(s)


# --------------------------------------------------------------------------- one drop
def make_poster(video: str, out: str) -> None:
    """The montage's poster for <video poster>: one JPEG frame at ~1 s, 540 px wide (~50-100 KB)."""
    for at in ("1", "0"):                     # a video shorter than 1 s: its first frame
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", at, "-i", video, "-frames:v", "1",
                        "-vf", "scale=540:-2", "-q:v", "4", out],
                       stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True, timeout=60)
        if os.path.exists(out) and os.path.getsize(out) > 0:
            return
    raise RuntimeError("ffmpeg made no poster frame")


def process(sb: SB, edit_row: dict, tier: str, keep: str | None = None) -> None:
    drop_id, edit_id = edit_row["drop_id"], edit_row["id"]
    if not sb.dry:
        claimed = sb.update("drop_edits", {"id": f"eq.{edit_id}", "status": "eq.queued"}, {"status": "processing"})
        if not claimed:
            return                                   # another worker took it
    log(f"drop {drop_id}: processing{' (dry-run: nothing is written)' if sb.dry else ''}")
    t_start = time.time()
    try:
        queued_at = parse_ts(edit_row["created_at"])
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
        log(f"  files: {len(have)}/{len(rows)} after {time.time() - t_start:.1f}s")
        with tempfile.TemporaryDirectory(prefix=f"kru_{drop_id[:8]}_") as tmp:
            def fetch(r: dict) -> tuple[str, str] | None:
                dest = os.path.join(tmp, f"{r['id']}{Path(r['storage_path']).suffix}")
                try:
                    sb.download("drop-clips", r["storage_path"], dest)
                except Exception as e:  # noqa: BLE001   one clip that does not download is left out,
                    log(f"  clip {r['id']} not downloaded, left out: {e}")   # not the whole drop
                    return None
                return r["id"], dest
            with ThreadPoolExecutor(max_workers=6) as ex:
                clips = [c for c in ex.map(fetch, have) if c]
            if not clips:
                raise RuntimeError("no clip could be downloaded")
            remote = os.path.join(tmp, "track.mp3")
            try:
                sb.download("drop-assets", "track.mp3", remote)
            except (RuntimeError, requests.RequestException):
                remote = ""
            track = pick_track([remote, str(TRACK_LOCAL)], str(BEATS))
            out = os.path.join(tmp, f"{drop_id}.mp4")
            # 3-5. sync, montage, flash check
            res = edit(clips, track, str(BEATS), out, tier)
            if keep:
                shutil.copy(out, keep)
                log(f"  copy of the montage: {keep}")
            # 6. upload, then the poster (never blocks the montage)
            video_path = sb.upload("drop-edits", f"{drop_id}.mp4", out, "video/mp4")
            poster_path = None
            try:
                jpg = os.path.join(tmp, f"{drop_id}.jpg")
                make_poster(out, jpg)
                poster_path = sb.upload("drop-edits", f"{drop_id}.jpg", jpg, "image/jpeg")
            except Exception as e:  # noqa: BLE001
                log(f"  poster left out ({e})")
        # 7. credit the fans whose clips are in the edit
        used = res["used"]
        sb.update("drop_clips", {"id": f"in.({','.join(used)})"}, {"used_in_edit": True})
        # 8. text (never blocks ready)
        try:
            m = drop_meta(sb, drop_id)
            caption, hashtags = caption_for(m["artist"], m["event"], m["city"], m["genres"], len(used))
        except Exception as e:  # noqa: BLE001
            log(f"  caption fallback ({e})")
            caption, hashtags = "One drop, the whole crowd · AI edit", []
        ready = {"status": "ready", "video_path": video_path, "caption": caption, "hashtags": hashtags}
        try:
            sb.update("drop_edits", {"id": f"eq.{edit_id}"}, {**ready, "poster_path": poster_path} if poster_path else ready)
        except RuntimeError as e:
            if not poster_path or "poster_path" not in str(e):
                raise
            log(f"  ready without the poster ({e})")   # a DB without the poster_path column
            sb.update("drop_edits", {"id": f"eq.{edit_id}"}, ready)
        log(f"drop {drop_id}: ready in {time.time() - t_start:.1f}s -> drop-edits/{video_path}")
    except Exception as e:  # noqa: BLE001
        log(f"drop {drop_id}: FAILED: {e}")
        traceback.print_exc()
        # failed only over processing: if the ready PATCH reached the server and only its answer
        # was lost, the row is already ready and stays ready. 3 tries; a row left processing
        # goes back to queued in serve().
        for attempt in range(1, 4):
            try:
                if not sb.update("drop_edits", {"id": f"eq.{edit_id}", "status": "eq.processing"},
                                 {"status": "failed"}):
                    log("  not set to failed: the row is no longer processing (already ready?)")
                break
            except Exception as e2:  # noqa: BLE001
                log(f"  could not set failed ({attempt}/3): {e2}")
                if attempt < 3:
                    time.sleep(2)
        else:
            # no try got an answer: the row may still be processing. Raise, so serve() puts this
            # row back to queued (returning here would leave it processing until the next restart).
            raise RuntimeError(f"drop {drop_id}: could not set failed after 3 tries, row may be left processing")


def serve(tier: str) -> None:
    sb = SB(*load_env())
    log(f"kru worker online (tier={tier}, flash check {'on' if flashcheck else 'MISSING'}), watching drop_edits")
    reset = True
    mine = None     # the row process() raised on (claim or failed without an answer): state unknown
    while True:
        try:
            if reset:
                # a row left processing (laptop asleep, Ctrl-C, crash, a claim whose answer was lost)
                # is taken by nobody: back to queued. Safe because only one worker runs and process()
                # is synchronous, so here this worker is not editing anything.
                # Only at start: after an error only `mine` goes back (below), so a row that another
                # worker or a --once run is editing right now is never taken from it.
                back = sb.update("drop_edits", {"status": "eq.processing"}, {"status": "queued"})
                if back:
                    log(f"back to queued (were stuck in processing): {[r['drop_id'] for r in back]}")
                reset = False
            if mine:
                if sb.update("drop_edits", {"id": f"eq.{mine['id']}", "status": "eq.processing"},
                             {"status": "queued"}):
                    log(f"back to queued after the error: {mine['drop_id']}")
                mine = None
            for e in sb.select("drop_edits", {"status": "eq.queued", "select": "id,drop_id,created_at",
                                               "order": "created_at.asc"}):
                mine = e
                process(sb, e, tier)
                mine = None
        except Exception as e:  # noqa: BLE001   a 502/503 (RuntimeError from _ok) must not stop the
            log(f"poll error, again in 3 s: {e}")   # worker; Ctrl-C (KeyboardInterrupt) still does
            time.sleep(3)
        time.sleep(POLL)


def local(clips_dir: str, out: str, track: str, beats: str, tier: str, drop: str | None) -> None:
    exts = {".mp4", ".webm", ".mov", ".m4v", ".mkv"}
    files = sorted(p for p in Path(clips_dir).iterdir() if p.suffix.lower() in exts)
    res = edit([(p.name, str(p)) for p in files], track, beats, out, tier)
    print(json.dumps({k: res[k] for k in ("length", "shots", "used", "offsets", "flash", "check", "seconds")},
                     indent=1))
    m = drop_meta(SB(*load_env()), drop) if drop else {"artist": None, "event": None, "city": None, "genres": []}
    cap, tags = caption_for(m["artist"], m["event"], m["city"], m["genres"], len(res["used"]))
    print("caption:", cap)
    print("hashtags:", tags)


def main() -> None:
    ap = argparse.ArgumentParser(description="kru AI worker")
    ap.add_argument("--local", metavar="CLIPS_DIR")
    ap.add_argument("--out", default="drop.mp4")
    ap.add_argument("--track", default=str(TRACK_LOCAL))
    ap.add_argument("--beats", default=str(BEATS))
    ap.add_argument("--tier", choices=["free", "pro"], default="free")
    ap.add_argument("--drop", metavar="DROP_ID", help="--local: read artist and event from the DB")
    ap.add_argument("--once", metavar="DROP_ID", help="process one drop and exit")
    ap.add_argument("--dry-run", action="store_true", help="--once: read and render, write nothing")
    a = ap.parse_args()
    if a.tier != "free" and not (a.local or a.dry_run):
        sys.exit("--tier pro has no kru mark: only with --local or --dry-run, never on what fans see")
    if a.local:
        local(a.local, a.out, a.track, a.beats, a.tier, a.drop)
    elif a.once:
        sb = SB(*load_env(), dry=a.dry_run)
        rows = sb.select("drop_edits", {"drop_id": f"eq.{a.once}", "select": "id,drop_id,created_at,status"})
        if not rows or (rows[0]["status"] != "queued" and not a.dry_run):
            sys.exit(f"no queued drop_edit for {a.once}")
        process(sb, rows[0], a.tier, keep=a.out if a.dry_run else None)
    else:
        serve(a.tier)


if __name__ == "__main__":
    main()
