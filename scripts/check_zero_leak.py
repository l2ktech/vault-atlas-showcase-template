#!/usr/bin/env python3
"""
Vault Atlas · Zero-Leak Security Gate
-----------------------------------------------------------------------------
Scans every text file in this repository (including this script itself) to
detect private network addresses, host home-directory paths, credentials,
hardware MAC addresses, non-example emails, and optional user-supplied custom
blocklists before publishing or committing.

Optional custom private blocklists (never committed to Git):
  1. Place a local gitignored `.zero-leak.local.txt` file at repository root
     (one term per line, `#` for comments, or `regex:<pattern>` for custom regexes).
  2. Set `ZERO_LEAK_BLOCKLIST_FILE` to one or more file paths (separated by
     `os.pathsep`), or `ZERO_LEAK_EXTRA_TERMS` to comma/newline-separated terms.
  3. Pass `--blocklist <path>` one or more times on the CLI.

Exit code:
  0 -> Clean (0 violations)
  1 -> One or more violations detected
"""

from __future__ import annotations

import argparse
import os
import pathlib
import re
import sys
from typing import Iterable

REPO_ROOT = pathlib.Path(__file__).resolve().parent.parent
LOCAL_BLOCKLIST_NAME = ".zero-leak.local.txt"

SKIP_DIRS = {
    ".git",
    "node_modules",
    "dist",
    ".vault-atlas",
    "__pycache__",
}

SKIP_FILES = {
    "package-lock.json",
    LOCAL_BLOCKLIST_NAME,
}

BINARY_EXTENSIONS = {
    ".png",
    ".jpg",
    ".jpeg",
    ".webp",
    ".gif",
    ".ico",
    ".bmp",
    ".pdf",
    ".zip",
    ".tar",
    ".gz",
    ".woff",
    ".woff2",
    ".ttf",
    ".otf",
    ".mp4",
    ".webm",
    ".mp3",
}

UNICODE_ESCAPE_RE = re.compile(r"\\u([0-9a-fA-F]{4})")

# Generic open-source security patterns (carefully written so this script
# itself can be scanned with zero self-exemption and zero false positives).
TECHNICAL_RULES: list[tuple[str, re.Pattern[str]]] = [
    (
        "Private/CGNAT IPv4 address",
        re.compile(
            r"\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}"
            r"|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}"
            r"|192\.168\.\d{1,3}\.\d{1,3}"
            r"|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3})\b"
        ),
    ),
    (
        "Host filesystem absolute user path",
        re.compile(
            r"(?:/Users/[A-Za-z0-9._-]+"
            r"|/home/[A-Za-z0-9._-]+"
            r"|[A-Za-z]:\\Users\\[A-Za-z0-9._-]+)"
        ),
    ),
    (
        "Credential / API token / Private key",
        re.compile(
            r"(?:\bsk-(?:proj-|ant-|live-|test-|[A-Za-z0-9]{20,})[A-Za-z0-9_-]*\b"
            r"|\bgh[pousr]_[A-Za-z0-9]{16,}\b"
            r"|\bgithub_pat_[A-Za-z0-9_]{20,}\b"
            r"|\bBearer\s+[A-Za-z0-9._-]{16,}\b"
            r"|-----BEGIN [A-Z0-9 ]+ PRIVATE KEY-----)",
            re.IGNORECASE,
        ),
    ),
    (
        "Hardware MAC address",
        re.compile(r"\b(?:[0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}\b"),
    ),
    (
        "Non-example email address",
        re.compile(
            r"\b[A-Za-z0-9._%+-]+@(?!example\.(?:com|org|net|invalid)\b|atlas-demo\.example\b)"
            r"[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b",
            re.IGNORECASE,
        ),
    ),
    (
        "Non-public l2k.tech subdomain (only public learn.l2k.tech is allowed)",
        re.compile(r"\b(?!learn\.l2k\.tech\b)[A-Za-z0-9-]+\.l2k\.tech\b", re.IGNORECASE),
    ),
]

# Public official showcase domain explicitly permitted for attribution/licensing.
ALLOWED_PUBLIC_TERMS = {"l2k.tech", "learn.l2k.tech"}


def decode_unicode_escapes(line: str) -> str:
    """Decode JS/JSON \\uXXXX escapes so obfuscated strings cannot bypass rules."""
    if "\\u" not in line:
        return line
    return UNICODE_ESCAPE_RE.sub(lambda m: chr(int(m.group(1), 16)), line)


def compile_custom_entry(entry: str, idx: int) -> tuple[str, re.Pattern[str]] | None:
    term = entry.strip()
    if not term or term.startswith("#"):
        return None
    if term.lower().startswith("regex:"):
        raw_pattern = term[6:].strip()
        if not raw_pattern:
            return None
        return (f"Custom blocklist regex #{idx:02d}", re.compile(raw_pattern, re.IGNORECASE))
    if term.lower() in ALLOWED_PUBLIC_TERMS:
        return None
    escaped = re.escape(term)
    if re.fullmatch(r"[A-Za-z0-9._ -]+", term):
        pattern = re.compile(rf"(?<![A-Za-z0-9]){escaped}(?![A-Za-z0-9])", re.IGNORECASE)
    else:
        pattern = re.compile(escaped, re.IGNORECASE)
    return (f"Custom blocklist rule #{idx:02d}", pattern)


def load_custom_rules(
    root: pathlib.Path,
    cli_blocklists: list[str] | None = None,
) -> tuple[list[tuple[str, re.Pattern[str]]], list[str]]:
    raw_entries: list[str] = []
    sources: list[str] = []

    candidate_files: list[pathlib.Path] = []
    local_file = root / LOCAL_BLOCKLIST_NAME
    if local_file.is_file():
        candidate_files.append(local_file)

    env_files = os.environ.get("ZERO_LEAK_BLOCKLIST_FILE", "").strip()
    if env_files:
        for chunk in env_files.split(os.pathsep):
            p = pathlib.Path(chunk.strip()).expanduser()
            if chunk.strip() and p.is_file():
                candidate_files.append(p)

    for path_arg in cli_blocklists or []:
        p = pathlib.Path(path_arg).expanduser()
        if not p.is_file():
            raise FileNotFoundError(f"Blocklist file not found: {p}")
        candidate_files.append(p)

    seen_files: set[pathlib.Path] = set()
    for path in candidate_files:
        resolved = path.resolve()
        if resolved in seen_files:
            continue
        seen_files.add(resolved)
        sources.append(path.name)
        raw_entries.extend(path.read_text(encoding="utf-8").splitlines())

    env_terms = os.environ.get("ZERO_LEAK_EXTRA_TERMS", "").strip()
    if env_terms:
        sources.append("env:ZERO_LEAK_EXTRA_TERMS")
        for line in env_terms.splitlines():
            for piece in line.split(","):
                if piece.strip():
                    raw_entries.append(piece.strip())

    rules: list[tuple[str, re.Pattern[str]]] = []
    for idx, entry in enumerate(raw_entries, start=1):
        compiled = compile_custom_entry(entry, idx)
        if compiled is not None:
            rules.append(compiled)
    return rules, sources


def iter_repo_files(root: pathlib.Path) -> Iterable[pathlib.Path]:
    for path in sorted(root.rglob("*")):
        if not path.is_file():
            continue
        rel_parts = path.relative_to(root).parts
        if any(part in SKIP_DIRS for part in rel_parts):
            continue
        if path.name in SKIP_FILES or (
            path.name.startswith(".zero-leak.") and path.name.endswith(".txt")
        ):
            continue
        if path.suffix.lower() in BINARY_EXTENSIONS:
            continue
        yield path


def scan_repository(
    root: pathlib.Path,
    cli_blocklists: list[str] | None = None,
) -> tuple[int, list[str], int, list[str]]:
    custom_rules, sources = load_custom_rules(root, cli_blocklists=cli_blocklists)
    all_rules = TECHNICAL_RULES + custom_rules
    violations: list[str] = []
    files_scanned = 0

    for file_path in iter_repo_files(root):
        rel_path = file_path.relative_to(root).as_posix()
        try:
            text = file_path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue
        files_scanned += 1
        for line_no, line in enumerate(text.splitlines(), start=1):
            decoded = decode_unicode_escapes(line)
            candidates = (line,) if decoded == line else (line, decoded)
            matched = False
            for rule_name, pattern in all_rules:
                if any(pattern.search(candidate) for candidate in candidates):
                    violations.append(f"{rel_path}:{line_no}: [{rule_name}]")
                    matched = True
                    break
            if matched:
                continue

    return files_scanned, violations, len(custom_rules), sources


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Vault Atlas zero-leak security scanner")
    parser.add_argument(
        "--root",
        default=str(REPO_ROOT),
        help="Directory to scan (defaults to repository root)",
    )
    parser.add_argument(
        "--blocklist",
        action="append",
        default=[],
        help="Optional external blocklist file (may be repeated)",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv if argv is not None else sys.argv[1:])
    root = pathlib.Path(args.root).resolve()
    files_scanned, violations, custom_count, sources = scan_repository(
        root,
        cli_blocklists=args.blocklist,
    )
    source_note = (
        f" (+{custom_count} custom rule(s) from {', '.join(sources)})"
        if custom_count
        else " (generic rules only; set .zero-leak.local.txt or ZERO_LEAK_BLOCKLIST_FILE for custom terms)"
    )
    if violations:
        print(
            f"[check_zero_leak] FAILED: {len(violations)} violation(s) across "
            f"{files_scanned} files{source_note}:"
        )
        for item in violations[:40]:
            print(f"  - {item}")
        if len(violations) > 40:
            print(f"  ... and {len(violations) - 40} more")
        return 1

    print(f"[check_zero_leak] PASS: 0 violations across {files_scanned} text files{source_note}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
