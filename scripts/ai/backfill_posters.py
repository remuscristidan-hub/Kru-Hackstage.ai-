#!/usr/bin/env python3
"""Posters for the montages that were ready before the worker made them (migration drop_edits_poster).

    python3 scripts/ai/backfill_posters.py --dry-run   # lists what it would do, writes nothing
    python3 scripts/ai/backfill_posters.py

For every drop_edits row that is ready, has a video_path and no poster_path: downloads the video from
drop-edits, takes the same frame as the worker (drop_worker.make_poster: ~1 s, 540 px wide), uploads
drop-edits/{drop_id}.jpg and sets poster_path. Safe to run again: rows with a poster are skipped.
Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY from the environment or .env.local.
"""
from __future__ import annotations

import argparse
import os
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import drop_worker as w  # noqa: E402


def main() -> None:
    ap = argparse.ArgumentParser(description="posters for montages made before poster_path")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    sb = w.SB(*w.load_env(), dry=a.dry_run)
    rows = sb.select("drop_edits", {"status": "eq.ready", "video_path": "not.is.null", "poster_path": "is.null",
                                    "select": "id,drop_id,video_path"})
    print(f"{len(rows)} montage(s) without a poster")
    done = 0
    for r in rows:
        with tempfile.TemporaryDirectory(prefix="kru_poster_") as tmp:
            mp4, jpg = os.path.join(tmp, "v.mp4"), os.path.join(tmp, f"{r['drop_id']}.jpg")
            try:
                sb.download("drop-edits", r["video_path"], mp4)
                w.make_poster(mp4, jpg)
                path = sb.upload("drop-edits", f"{r['drop_id']}.jpg", jpg, "image/jpeg")
                sb.update("drop_edits", {"id": f"eq.{r['id']}", "poster_path": "is.null"}, {"poster_path": path})
            except Exception as e:  # noqa: BLE001   one bad video does not stop the others
                print(f"  {r['drop_id']}: FAILED: {e}")
                continue
            print(f"  {r['drop_id']}: {path} ({os.path.getsize(jpg) // 1024} KB)")
            done += 1
    print(f"done: {done}/{len(rows)}{' (dry-run: nothing was written)' if a.dry_run else ''}")


if __name__ == "__main__":
    main()
