#!/usr/bin/env python3
"""Install tested main builds. Server configuration and database stay on the VPS."""
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
import zipfile

REPO = "notroflguru/workout-tracker"
SITE = "https://workout.roflguru.ru"
RELEASES = Path("releases")
BACKUPS = Path("backups")
STATE = Path("deploy-state.json")
SHA = re.compile("[0-9a-f]{40}")


def run(*args, timeout=90):
    return subprocess.run(args, check=True, stdout=subprocess.PIPE,
                          text=True, timeout=timeout).stdout.strip()


def compose(*args):
    return run("docker", "compose", *args)


def refs():
    lines = run("git", "ls-remote", "--refs", f"https://github.com/{REPO}.git",
                "refs/heads/main", "refs/tags/workout-*", timeout=30)
    remote = {ref: sha for sha, ref in (line.split() for line in lines.splitlines())}
    head = remote["refs/heads/main"]
    if SHA.fullmatch(head) and remote.get("refs/tags/workout-" + head) == head:
        return head


def unpack(archive, dest, revision):
    with tarfile.open(archive, "r:gz") as bundle:
        total = 0
        for item in bundle:
            path = Path(item.name)
            total += item.size
            if (not (item.isfile() or item.isdir()) or ".." in path.parts
                    or not (item.name == "app.jar" or path.parts[:1] == ("dist",))
                    or total > 350 * 1024**2):
                raise ValueError("Invalid release member")
            bundle.extract(item, dest, filter="data")
            (dest / path).chmod(0o755 if item.isdir() else 0o644)
    if ((dest / "dist/version.txt").read_text().strip() != revision
            or not (dest / "dist/index.html").is_file()
            or not zipfile.is_zipfile(dest / "app.jar")):
        raise ValueError("Incomplete release or wrong revision")


def download(revision):
    target = RELEASES / revision
    if target.is_dir():
        return
    tag = "workout-" + revision
    url = f"https://api.github.com/repos/{REPO}/releases/tags/{tag}"
    release = json.loads(run("curl", "-fsS", "--retry", "2", url))
    asset = next(a for a in release["assets"] if a["name"] == "workout.tar.gz")
    with tempfile.TemporaryDirectory(dir=RELEASES) as tmp:
        archive = Path(tmp) / "workout.tar.gz"
        run("curl", "-fsSL", "--proto", "=https", "--retry", "2",
            "--max-filesize", "157286400", "-o", archive,
            f"https://github.com/{REPO}/releases/download/{tag}/workout.tar.gz",
            timeout=300)
        with archive.open("rb") as stream:
            digest = hashlib.file_digest(stream, "sha256").hexdigest()
        if asset["digest"] != "sha256:" + digest:
            raise ValueError("Release digest mismatch")
        dest = Path(tmp) / "bundle"
        dest.mkdir()
        unpack(archive, dest, revision)
        dest.rename(target)


def backup():
    name = time.strftime("%Y%m%d-%H%M%S", time.gmtime())
    with tempfile.NamedTemporaryFile(dir=BACKUPS) as dump:
        subprocess.run(["docker", "compose", "exec", "-T", "postgres", "pg_dump",
                        "-U", "postgres", "-Fc", "workout_tracker"],
                       stdout=dump, check=True, timeout=300)
        dump.seek(0)
        subprocess.run(["docker", "compose", "exec", "-T", "postgres",
                        "pg_restore", "--list"], stdin=dump, stdout=subprocess.DEVNULL,
                       check=True, timeout=60)
        shutil.copyfile(dump.name, BACKUPS / (name + ".dump"))
    for old in sorted(BACKUPS.glob("????????-??????.dump"))[:-7]:
        old.unlink()


def wait_for(check, seconds):
    deadline = time.monotonic() + seconds
    while True:
        try:
            if check():
                return
        except subprocess.SubprocessError:
            pass
        if time.monotonic() >= deadline:
            raise RuntimeError("Health check timed out")
        time.sleep(4)


def get(path):
    return run("curl", "-fsS", "--max-time", "5", "--resolve",
               "workout.roflguru.ru:443:127.0.0.1", SITE + path)


def activate(revision):
    print("Activating", revision, flush=True)
    link = Path("current.next")
    link.unlink(missing_ok=True)
    link.symlink_to(RELEASES / revision)
    link.replace("current")
    compose("up", "-d", "--no-deps", "--force-recreate", "app")
    wait_for(lambda: run("docker", "compose", "exec", "-T", "web", "wget",
                         "-qO-", "http://app:8080/api/exercises", timeout=8).startswith("["), 180)
    compose("up", "-d", "--no-deps", "--force-recreate", "web")
    wait_for(lambda: get("/version.txt") == revision and "<html" in get("/")
             and get("/api/exercises").startswith("["), 45)


def save(state):
    temp = STATE.with_suffix(".tmp")
    temp.write_text(json.dumps(state) + "\n")
    temp.replace(STATE)


def recover(state):
    # Also covers a reboot between switching the symlink and confirming health.
    activate(state["current"])
    failed = state.pop("pending")
    state["blocked"] = failed
    save(state)
    print("Rolled back failed deployment", failed)


def deploy(state, target, manual=False):
    if not SHA.fullmatch(target) or not (RELEASES / target).is_dir():
        raise ValueError("Unknown release")
    compose("config", "-q")
    backup()
    if not manual and refs() != target:
        return
    save(dict(state, pending=target))
    try:
        activate(target)
    except Exception:
        recover(dict(state, pending=target))
        raise
    save(dict(current=target, previous=state["current"], paused=manual))
    print("Healthy", target)
    for path in RELEASES.iterdir():
        if SHA.fullmatch(path.name) and path.name not in (target, state["current"]):
            shutil.rmtree(path)


def main(command):
    os.chdir("/opt/workout")
    os.umask(0o077)
    if command == "status":
        print(STATE.read_text().strip())
        return
    lock = open(".deploy.lock", "a")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        raise SystemExit("Deployment already running. Check workout-deploy status.")
    state = json.loads(STATE.read_text())
    if state.get("pending"):
        recover(state)
        return
    if command == "rollback":
        deploy(state, state["previous"], manual=True)
        return
    if command == "resume":
        state.pop("blocked", None)
        state["paused"] = False
        save(state)
    elif command != "update":
        raise SystemExit("Use update, status, rollback or resume")
    if state.get("paused"):
        return
    head = refs()
    if not head or head in (state["current"], state.get("blocked")):
        return
    if shutil.disk_usage(".").free < 1024**3:
        raise RuntimeError("Less than 1 GiB free")
    download(head)
    deploy(state, head)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "update")
