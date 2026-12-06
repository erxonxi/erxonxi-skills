#!/usr/bin/env python3
"""Run erxonxi-skills evals using Codex CLI (`codex exec --json` + `--output-schema`).

Defaults:
  - Execution model: gpt-6.2-sol
  - Judge model:     gpt-6.2-astra

Outputs `aggregate-result.json` compatible with `evals/score.py`.
Uses Python 3 standard library only.
"""
from __future__ import annotations

import argparse
import concurrent.futures
import dataclasses
import datetime as dt
import difflib
import fnmatch
import getopt
import hashlib
import json
import os
import re
import shlex
import shutil
import signal
import subprocess
import sys
import tempfile
import time
from collections.abc import Iterator
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
EVALS_DIR = REPO_ROOT / "evals"
SKILLS_DIR = REPO_ROOT / "skills"
SCORE_PY = EVALS_DIR / "score.py"

DEFAULT_MODEL = "gpt-6.2-sol"
DEFAULT_JUDGE_MODEL = "gpt-6.2-astra"

JUDGE_SCHEMA = {
    "type": "object",
    "properties": {
        "passed": {"type": "boolean"},
        "reasoning": {"type": "string"},
    },
    "required": ["passed", "reasoning"],
    "additionalProperties": False,
}

SKILL_LOAD_RE = re.compile(r"skills/([a-z0-9][a-z0-9_-]*)/SKILL\.md", re.I)
SKILL_FRONTMATTER_RE = re.compile(
    r"^---\s*\nname:\s*(erxonxi-[a-z0-9_-]+)\s*\ndescription:",
    re.M,
)

CODEX_DISABLE_FEATURES = (
    "apps",
    "plugins",
    "remote_plugin",
    "skill_mcp_dependency_install",
    "hooks",
)

_LISTING_STAT_CMDS = frozenset(
    {"ls", "find", "stat", "test", "[", "echo", "printf", "dir", "tree", "realpath", "readlink", "dirname", "basename", "wc"}
)
_SHELL_CONTROL_KEYWORDS = frozenset({"if", "then", "elif", "while", "until", "!"})
_XARGS_ARG_FLAGS = frozenset({"-I", "-L", "-n", "-P", "-s", "-E", "-d", "-a", "-R", "-J"})
_NON_READER_XARGS_TARGETS = _LISTING_STAT_CMDS | frozenset({"rm", "mv", "cp", "chmod", "chown", "touch", "mkdir"})
_SKILL_PATH_SEGMENT_RE = re.compile(r"(?:^|/)skills(?:/|\s|$)")
_FOR_LOOP_RE = re.compile(
    r"\bfor\s+([A-Za-z_][A-Za-z0-9_]*)\s+in\s+([^\n;]+?)\s*(?:;|\n)\s*do\b(.*?)\bdone\b",
    re.S,
)
_SHELL_WRAPPER_FLAG_RE = re.compile(r"^-[a-zA-Z]*c[a-zA-Z]*$")


def resolve_codex_bin(explicit: str | None = None) -> str | None:
    """Resolve the Codex CLI executable path.

    If `explicit` (or `CODEX_BIN`) is set to a custom non-"codex" path/name,
    fail fast (return None) if it cannot be executed. Otherwise probe PATH
    via `shutil.which("codex")` and fall back to standard install locations.
    """
    val = explicit if explicit is not None else os.environ.get("CODEX_BIN")
    if val is not None:
        val = val.strip()
    if val and val != "codex":
        if "/" in val or os.sep in val:
            candidate = Path(val).expanduser()
            if candidate.is_file() and os.access(candidate, os.X_OK):
                return str(candidate)
            return None
        return shutil.which(val)

    which_hit = shutil.which("codex")
    if which_hit:
        return which_hit

    home = Path.home()
    candidates: list[Path] = [
        home / ".local/share/mise/installs/codex/latest/bin/codex",
    ]
    mise_installs = home / ".local/share/mise/installs/codex"
    if mise_installs.is_dir():
        candidates.extend(sorted(mise_installs.glob("*/bin/codex"), reverse=True))
    candidates.append(home / ".local/share/mise/shims/codex")
    nvm_versions = home / ".nvm/versions/node"
    if nvm_versions.is_dir():
        candidates.extend(sorted(nvm_versions.glob("*/bin/codex"), reverse=True))
    candidates.extend(
        [
            home / ".npm-global/bin/codex",
            home / ".npm/bin/codex",
            home / ".local/share/npm/bin/codex",
            home / ".local/bin/codex",
            home / ".cargo/bin/codex",
            home / ".bun/bin/codex",
            Path("/usr/local/bin/codex"),
            Path("/usr/bin/codex"),
            Path("/opt/homebrew/bin/codex"),
            Path("/usr/lib/chatgpt/resources/codex"),
            Path("/Applications/Codex.app/Contents/Resources/codex"),
        ]
    )

    seen: set[Path] = set()
    for candidate in candidates:
        if candidate in seen:
            continue
        seen.add(candidate)
        if candidate.is_file() and os.access(candidate, os.X_OK):
            return str(candidate)
    return None


@dataclasses.dataclass
class GraderSpec:
    name: str
    type: str
    body: str
    tool: str | None = None
    input_match: str | None = None
    min_count: int = 1
    max_count: int | None = None
    weight: float = 1.0
    target: Any = "last_message"
    match: str = "contains"
    flags: str = ""
    path: str | None = None
    exists: bool = True
    arm: str | None = None
    focus: Any = "last_message"

    @property
    def with_only(self) -> bool:
        return self.arm == "with-only" or (self.type == "tool_used" and self.tool == "Skill")


@dataclasses.dataclass
class CaseSpec:
    name: str
    dir: Path
    tags: list[str]
    prompt: str
    runs: int
    timeout_seconds: int
    max_turns: int | None
    allowed_tools: list[str]
    scaffold_script: str | None
    graders: list[GraderSpec]


def _unquote(value: str) -> str:
    value = value.strip()
    if len(value) >= 2 and value[0] == "'" and value[-1] == "'":
        return value[1:-1].replace("''", "'")
    if len(value) >= 2 and value[0] == '"' and value[-1] == '"':
        inner = value[1:-1]
        out: list[str] = []
        i = 0
        while i < len(inner):
            ch = inner[i]
            if ch == "\\" and i + 1 < len(inner):
                nxt = inner[i + 1]
                escapes = {"n": "\n", "t": "\t", "r": "\r", '"': '"', "\\": "\\"}
                if nxt in escapes:
                    out.append(escapes[nxt])
                else:
                    out.append("\\" + nxt)
                i += 2
            else:
                out.append(ch)
                i += 1
        return "".join(out)
    return value


def _split_top_level(text: str, sep: str = ",") -> list[str]:
    parts: list[str] = []
    cur: list[str] = []
    quote: str | None = None
    depth = 0
    i = 0
    while i < len(text):
        ch = text[i]
        if quote:
            cur.append(ch)
            if ch == "\\" and quote == '"' and i + 1 < len(text):
                cur.append(text[i + 1])
                i += 2
                continue
            if ch == quote:
                if quote == "'" and i + 1 < len(text) and text[i + 1] == "'":
                    cur.append("'")
                    i += 2
                    continue
                quote = None
        else:
            if ch in ("'", '"'):
                quote = ch
                cur.append(ch)
            elif ch in ("[", "{"):
                depth += 1
                cur.append(ch)
            elif ch in ("]", "}"):
                depth = max(0, depth - 1)
                cur.append(ch)
            elif ch == sep and depth == 0:
                parts.append("".join(cur).strip())
                cur = []
                i += 1
                continue
            else:
                cur.append(ch)
        i += 1
    tail = "".join(cur).strip()
    if tail:
        parts.append(tail)
    return parts


def _parse_scalar(raw: str) -> Any:
    s = raw.strip()
    if not s:
        return ""
    if (s.startswith("'") and s.endswith("'")) or (s.startswith('"') and s.endswith('"')):
        return _unquote(s)
    if s.startswith("[") and s.endswith("]"):
        inner = s[1:-1].strip()
        if not inner:
            return []
        return [_parse_scalar(item) for item in _split_top_level(inner)]
    if s.startswith("{") and s.endswith("}"):
        inner = s[1:-1].strip()
        mapping: dict[str, Any] = {}
        if not inner:
            return mapping
        for item in _split_top_level(inner):
            if ":" in item:
                k, v = item.split(":", 1)
                mapping[k.strip()] = _parse_scalar(v)
        return mapping
    low = s.lower()
    if low == "true":
        return True
    if low == "false":
        return False
    if low in ("null", "~"):
        return None
    if re.fullmatch(r"-?\d+", s):
        return int(s)
    if re.fullmatch(r"-?\d+\.\d+", s):
        return float(s)
    return s


def parse_simple_yaml(text: str) -> dict[str, Any]:
    """Parse the subset of YAML used in eval case.yaml, prompt.md, and graders/*.md."""
    root: dict[str, Any] = {}
    stack: list[tuple[int, dict[str, Any]]] = [(-1, root)]
    lines = text.splitlines()
    i = 0
    while i < len(lines):
        line = lines[i]
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            i += 1
            continue
        indent = len(line) - len(line.lstrip(" "))
        while len(stack) > 1 and indent <= stack[-1][0]:
            stack.pop()
        if ":" not in stripped:
            i += 1
            continue
        key, rest = stripped.split(":", 1)
        key = key.strip()
        val_raw = rest.strip()
        target_dict = stack[-1][1]
        if val_raw in ("|", ">"):
            block_lines: list[str] = []
            block_indent: int | None = None
            i += 1
            while i < len(lines):
                nxt = lines[i]
                if not nxt.strip():
                    block_lines.append("")
                    i += 1
                    continue
                nxt_indent = len(nxt) - len(nxt.lstrip(" "))
                if nxt_indent <= indent:
                    break
                if block_indent is None:
                    block_indent = nxt_indent
                block_lines.append(nxt[block_indent:])
                i += 1
            joined = "\n".join(block_lines) if val_raw == "|" else " ".join(x.strip() for x in block_lines)
            target_dict[key] = joined.strip()
            continue
        if val_raw == "":
            nested: dict[str, Any] = {}
            target_dict[key] = nested
            stack.append((indent, nested))
        else:
            target_dict[key] = _parse_scalar(val_raw)
        i += 1
    return root


def parse_frontmatter(text: str) -> tuple[dict[str, Any], str]:
    if not text.startswith("---"):
        return {}, text.strip()
    lines = text.splitlines(keepends=True)
    if not lines or lines[0].strip() != "---":
        return {}, text.strip()
    end_idx = None
    for idx in range(1, len(lines)):
        if lines[idx].strip() == "---":
            end_idx = idx
            break
    if end_idx is None:
        return {}, text.strip()
    meta_text = "".join(lines[1:end_idx])
    body_text = "".join(lines[end_idx + 1 :]).strip()
    return parse_simple_yaml(meta_text), body_text


def parse_grader(path: Path) -> GraderSpec:
    meta, body = parse_frontmatter(path.read_text(encoding="utf-8"))
    gtype = str(meta.get("type", "")).strip()
    if not gtype:
        raise ValueError(f"Grader {path} missing required 'type'")
    raw_min = meta.get("min")
    raw_max = meta.get("max")
    default_min = 1 if gtype == "tool_used" else 0
    return GraderSpec(
        name=path.stem,
        type=gtype,
        body=body,
        tool=meta.get("tool"),
        input_match=str(meta["input_match"]) if meta.get("input_match") is not None else None,
        min_count=int(raw_min) if raw_min is not None else default_min,
        max_count=int(raw_max) if raw_max is not None else None,
        weight=float(meta.get("weight", 1)),
        target=meta.get("target", "last_message"),
        match=str(meta.get("match", "contains")),
        flags=str(meta.get("flags", "")),
        path=str(meta["path"]) if meta.get("path") is not None else None,
        exists=bool(meta.get("exists", True)),
        arm=meta.get("arm"),
        focus=meta.get("focus", "last_message"),
    )


def parse_case(case_dir: Path) -> CaseSpec:
    prompt_md = case_dir / "prompt.md"
    case_yaml = case_dir / "case.yaml"
    graders_dir = case_dir / "graders"
    graders = [parse_grader(p) for p in sorted(graders_dir.glob("*.md"))] if graders_dir.exists() else []

    if prompt_md.exists():
        meta, body = parse_frontmatter(prompt_md.read_text(encoding="utf-8"))
        return CaseSpec(
            name=str(meta.get("name", case_dir.name)),
            dir=case_dir,
            tags=[str(t) for t in meta.get("tags", [])],
            prompt=body,
            runs=int(meta.get("runs", 2)),
            timeout_seconds=int(meta.get("timeout_seconds", 240)),
            max_turns=int(meta["max_turns"]) if meta.get("max_turns") is not None else None,
            allowed_tools=[str(t) for t in meta.get("allowed_tools", [])],
            scaffold_script=None,
            graders=graders,
        )
    if case_yaml.exists():
        meta = parse_simple_yaml(case_yaml.read_text(encoding="utf-8"))
        ctx = meta.get("context") or {}
        exe = meta.get("execution") or {}
        return CaseSpec(
            name=str(meta.get("name", case_dir.name)),
            dir=case_dir,
            tags=[str(t) for t in meta.get("tags", [])],
            prompt=str(exe.get("prompt", "")),
            runs=int(meta.get("runs", exe.get("runs", 2))),
            timeout_seconds=int(exe.get("timeout_seconds", 900)),
            max_turns=int(exe["max_turns"]) if exe.get("max_turns") is not None else None,
            allowed_tools=[str(t) for t in exe.get("allowed_tools", [])],
            scaffold_script=str(ctx["scaffold_script"]) if ctx.get("scaffold_script") else None,
            graders=graders,
        )
    raise ValueError(f"Case directory {case_dir} has neither prompt.md nor case.yaml")


def discover_cases(patterns: list[str]) -> list[CaseSpec]:
    cases: list[CaseSpec] = []
    for entry in sorted(EVALS_DIR.iterdir()):
        if not entry.is_dir() or entry.name in ("fixtures", "results"):
            continue
        if not ((entry / "prompt.md").exists() or (entry / "case.yaml").exists()):
            continue
        if any(fnmatch.fnmatch(entry.name, pat) for pat in patterns):
            cases.append(parse_case(entry))
    return cases


def glob_match(rel_path: str, pattern: str) -> bool:
    """Match POSIX relative path against glob patterns including `**`."""
    norm_path = rel_path.lstrip("./")
    norm_pat = pattern.lstrip("./")
    # Build regex token by token so `**/` matches zero or more path segments.
    regex_parts: list[str] = ["^"]
    i = 0
    n = len(norm_pat)
    while i < n:
        if norm_pat[i : i + 3] == "**/":
            regex_parts.append("(?:.*/)?")
            i += 3
        elif norm_pat[i : i + 2] == "**":
            regex_parts.append(".*")
            i += 2
        elif norm_pat[i] == "*":
            regex_parts.append("[^/]*")
            i += 1
        elif norm_pat[i] == "?":
            regex_parts.append("[^/]")
            i += 1
        else:
            regex_parts.append(re.escape(norm_pat[i]))
            i += 1
    regex_parts.append("$")
    return re.match("".join(regex_parts), norm_path) is not None


def snapshot_workspace(workspace: Path) -> dict[str, tuple[str, str | None]]:
    snap: dict[str, tuple[str, str | None]] = {}
    if not workspace.exists():
        return snap
    for root, dirs, files in os.walk(workspace):
        dirs[:] = [d for d in dirs if d != ".git"]
        root_path = Path(root)
        for fname in files:
            fpath = root_path / fname
            if fpath.is_symlink():
                continue
            rel = fpath.relative_to(workspace).as_posix()
            raw = fpath.read_bytes()
            digest = hashlib.sha256(raw).hexdigest()
            try:
                text: str | None = raw.decode("utf-8")
            except UnicodeDecodeError:
                text = None
            snap[rel] = (digest, text)
    return snap


def compute_workspace_diff(
    pre: dict[str, tuple[str, str | None]],
    post: dict[str, tuple[str, str | None]],
) -> tuple[list[str], dict[str, str], dict[str, str], dict[str, str], list[str]]:
    """Return (created_files, created_contents, modified_added_text, modified_diffs, deleted_files)."""
    created_files: list[str] = []
    created_contents: dict[str, str] = {}
    modified_added: dict[str, str] = {}
    modified_diffs: dict[str, str] = {}
    deleted_files = [rel for rel in sorted(pre) if rel not in post]

    for rel, (digest, text) in sorted(post.items()):
        if rel not in pre:
            created_files.append(rel)
            created_contents[rel] = text or ""
        elif pre[rel][0] != digest:
            old_text = pre[rel][1] or ""
            new_text = text or ""
            diff_lines = list(
                difflib.unified_diff(
                    old_text.splitlines(),
                    new_text.splitlines(),
                    fromfile=f"a/{rel}",
                    tofile=f"b/{rel}",
                    lineterm="",
                )
            )
            added = [ln[1:] for ln in diff_lines if ln.startswith("+") and not ln.startswith("+++ ")]
            modified_added[rel] = "\n".join(added)
            modified_diffs[rel] = "\n".join(diff_lines)
    return created_files, created_contents, modified_added, modified_diffs, deleted_files


def prepare_codex_home(
    home_dir: Path,
    with_skills: bool,
    allow_web_search: bool = False,
) -> Path:
    """Create an isolated HOME / CODEX_HOME with auth preserved, MCP disabled, and clean skill ablation."""
    home_dir.mkdir(parents=True, exist_ok=True)
    codex_home = home_dir / ".codex"
    codex_home.mkdir(parents=True, exist_ok=True)

    real_codex_home = Path(os.environ.get("CODEX_HOME") or (Path.home() / ".codex"))
    real_auth = real_codex_home / "auth.json"
    if real_auth.exists():
        dst_auth = codex_home / "auth.json"
        if not dst_auth.exists():
            shutil.copy2(real_auth, dst_auth)

    web_search_mode = "live" if allow_web_search else "disabled"
    config_lines = [
        f'web_search = "{web_search_mode}"',
        "",
        "[features]",
        "apps = false",
        "plugins = false",
        "remote_plugin = false",
        "skill_mcp_dependency_install = false",
        "hooks = false",
        "codex_apps_mcp_2026_07_28 = false",
        "enable_mcp_apps = false",
        "",
        # Without this the sandbox blocks binding local sockets (EPERM) and
        # tests that start a server cannot run. Applies to both arms.
        "[sandbox_workspace_write]",
        "network_access = true",
        "",
    ]
    (codex_home / "config.toml").write_text("\n".join(config_lines), encoding="utf-8")

    if with_skills:
        skills_dst = home_dir / ".agents" / "skills"
        skills_dst.parent.mkdir(parents=True, exist_ok=True)
        if skills_dst.exists():
            shutil.rmtree(skills_dst)
        shutil.copytree(SKILLS_DIR, skills_dst)

    return codex_home


def prompt_blocks_git(prompt: str) -> bool:
    """The claude runner blocks git when the prompt says so; Codex needs a shim to match."""
    return "git is not available" in prompt


def install_git_shim(home_dir: Path) -> Path:
    """Write a `git` that always fails, so the agent sees what the prompt promises."""
    bin_dir = home_dir / "bin"
    bin_dir.mkdir(parents=True, exist_ok=True)
    shim = bin_dir / "git"
    shim.write_text(
        "#!/bin/sh\necho 'git: not available in this workspace' >&2\nexit 127\n",
        encoding="utf-8",
    )
    shim.chmod(0o755)
    return bin_dir


def _normalize_shell_quote_splicing(text: str) -> str:
    return text.replace("\"'", "").replace("'\"", "")


def _wrapped_shell_script(tokens: list[str]) -> str | None:
    if len(tokens) >= 3 and Path(tokens[0]).name in ("bash", "sh", "zsh") and _SHELL_WRAPPER_FLAG_RE.match(tokens[1]):
        return tokens[2]
    return None


def _unwrap_shell_command(cmd: str) -> str:
    cur = cmd.strip()
    for _ in range(3):
        try:
            tokens = shlex.split(cur)
        except ValueError:
            cur = _normalize_shell_quote_splicing(cur)
            break
        idx = 0
        while idx < len(tokens) and (
            re.match(r"^[A-Za-z_][A-Za-z0-9_]*=", tokens[idx])
            or Path(tokens[idx]).name in ("env", "command")
        ):
            idx += 1
        script = _wrapped_shell_script(tokens[idx:])
        if script is None:
            break
        cur = script
    return cur


def _expand_braces(text: str, _limit: int = 128) -> list[str]:
    depth = 0
    start = -1
    comma_positions: list[int] = []
    for i, ch in enumerate(text):
        if ch == "{":
            if depth == 0:
                start = i
                comma_positions = []
            depth += 1
        elif ch == "}":
            if depth > 0:
                depth -= 1
                if depth == 0 and start != -1:
                    if comma_positions:
                        prefix = text[:start]
                        suffix = text[i + 1 :]
                        options: list[str] = []
                        prev = start + 1
                        for cpos in comma_positions:
                            options.append(text[prev:cpos])
                            prev = cpos + 1
                        options.append(text[prev:i])
                        results: list[str] = []
                        for opt in options:
                            for expanded in _expand_braces(prefix + opt + suffix, _limit=_limit):
                                results.append(expanded)
                                if len(results) >= _limit:
                                    return results
                        return results
                    start = -1
        elif ch == "," and depth == 1:
            comma_positions.append(i)
    return [text]


def _expand_for_loops(script: str) -> str:
    def repl(match: re.Match[str]) -> str:
        var = match.group(1)
        items_raw = match.group(2).strip()
        body = match.group(3)
        try:
            raw_tokens = shlex.split(items_raw)
        except ValueError:
            raw_tokens = items_raw.split()
        items: list[str] = []
        for tok in raw_tokens:
            items.extend(_expand_braces(tok))
        var_re = re.compile(
            rf'"(?:\$\{{{re.escape(var)}\}}|\${re.escape(var)})"'
            rf'|\$\{{{re.escape(var)}\}}'
            rf'|\${re.escape(var)}(?![A-Za-z0-9_])'
        )
        expanded_bodies = [var_re.sub(lambda _m, v=item: v, body).strip() for item in items]
        return " ; ".join(b for b in expanded_bodies if b)

    prev = None
    cur = script
    for _ in range(4):
        if cur == prev:
            break
        prev = cur
        cur = _FOR_LOOP_RE.sub(repl, cur)
    return cur


def _split_shell_unquoted(script: str, seps: tuple[str, ...]) -> list[str]:
    parts: list[str] = []
    cur: list[str] = []
    quote: str | None = None
    i = 0
    n = len(script)
    two_char_seps = tuple(s for s in seps if len(s) == 2)
    one_char_seps = tuple(s for s in seps if len(s) == 1)
    while i < n:
        ch = script[i]
        if ch == "\\" and quote != "'":
            pair = script[i : i + 2]
            if pair != "\\\n":
                cur.append(pair)
            i += 2
            continue
        if quote is not None:
            if ch == quote:
                quote = None
            cur.append(ch)
            i += 1
            continue
        if ch in ("'", '"'):
            quote = ch
            cur.append(ch)
            i += 1
            continue
        # A shell comment starts at a word boundary. Skip it before looking for
        # separators or quotes, which are ordinary characters inside a comment.
        if ch == "#" and (not cur or cur[-1] in (" ", "\t", "\n", ";", "&", "|", "(", ")", "<", ">")):
            newline = script.find("\n", i)
            i = n if newline == -1 else newline
            continue
        if two_char_seps and script[i : i + 2] in two_char_seps:
            seg = "".join(cur).strip()
            if seg:
                parts.append(seg)
            cur = []
            i += 2
            continue
        if ch in one_char_seps:
            seg = "".join(cur).strip()
            if seg:
                parts.append(seg)
            cur = []
            i += 1
            continue
        cur.append(ch)
        i += 1
    tail = "".join(cur).strip()
    if tail:
        parts.append(tail)
    return parts


def _split_shell_subcommands(script: str) -> list[str]:
    return _split_shell_unquoted(script, ("&&", "||", ";", "|", "\n"))


def _split_shell_words(subcmd: str) -> list[str]:
    """Split a shell subcommand on unquoted whitespace, falling back to regex split on unmatched quotes."""
    words: list[str] = []
    cur: list[str] = []
    quote: str | None = None
    escaped = False
    for ch in subcmd:
        if escaped:
            cur.append(ch)
            escaped = False
            continue
        if quote == "'":
            if ch == "'":
                quote = None
            cur.append(ch)
            continue
        if quote == '"':
            if ch == "\\":
                escaped = True
            elif ch == '"':
                quote = None
            cur.append(ch)
            continue
        if ch == "\\":
            escaped = True
            cur.append(ch)
            continue
        if ch in ("'", '"'):
            quote = ch
            cur.append(ch)
            continue
        if ch.isspace():
            if cur:
                words.append("".join(cur))
                cur = []
            continue
        cur.append(ch)
    if quote is not None:
        return [tok for tok in re.split(r"\s+", subcmd) if tok]
    if cur:
        words.append("".join(cur))
    return words


def _unquote_shell_token(token: str) -> str:
    """Strip matching/adjacent shell quotes from a word token."""
    out: list[str] = []
    quote: str | None = None
    i = 0
    n = len(token)
    while i < n:
        ch = token[i]
        if quote is None:
            if ch in ("'", '"'):
                quote = ch
                i += 1
                continue
            if ch == "\\" and i + 1 < n:
                out.append(token[i + 1])
                i += 2
                continue
            out.append(ch)
            i += 1
        elif quote == "'":
            if ch == "'":
                quote = None
            else:
                out.append(ch)
            i += 1
        else:
            if ch == '"':
                quote = None
                i += 1
            elif ch == "\\" and i + 1 < n and token[i + 1] in ('"', "\\", "$", "`"):
                out.append(token[i + 1])
                i += 2
            else:
                out.append(ch)
                i += 1
    return "".join(out)


def _strip_subcmd_prefixes(tokens: list[str]) -> list[str]:
    idx = 0
    while idx < len(tokens) and (
        tokens[idx] in _SHELL_CONTROL_KEYWORDS
        or re.match(r"^[A-Za-z_][A-Za-z0-9_]*=", tokens[idx])
        or Path(tokens[idx]).name in ("env", "command", "builtin", "noglob")
    ):
        idx += 1
    return tokens[idx:]


def _is_listing_subcommand(subcmd: str) -> bool:
    try:
        tokens = shlex.split(subcmd)
    except ValueError:
        tokens = subcmd.split()
    trimmed = _strip_subcmd_prefixes(tokens)
    if not trimmed:
        return True
    prog = Path(trimmed[0]).name
    rest = trimmed[1:]
    if prog in _LISTING_STAT_CMDS:
        if prog == "find" and any(t in ("-exec", "-execdir") for t in rest):
            return False
        return True
    if prog == "rg" and "--files" in rest:
        return True
    return False


def _is_pipeline_reader_subcommand(subcmd: str) -> bool:
    """Return True for pipeline stages (e.g. `xargs cat`) that read file paths from stdin."""
    try:
        tokens = shlex.split(subcmd)
    except ValueError:
        tokens = subcmd.split()
    trimmed = _strip_subcmd_prefixes(tokens)
    if not trimmed:
        return False
    prog = Path(trimmed[0]).name
    rest = trimmed[1:]
    if prog == "xargs":
        i = 0
        while i < len(rest):
            tok = rest[i]
            if tok == "--":
                i += 1
                break
            if tok in _XARGS_ARG_FLAGS:
                i += 2
                continue
            if tok.startswith("-"):
                i += 1
                continue
            break
        if i >= len(rest):
            return False
        target = Path(rest[i]).name
        return target not in _NON_READER_XARGS_TARGETS
    return False


def extract_skills_from_command(cmd: str, output: str) -> list[str]:
    """Extract skill names actually read by a shell command, ignoring passive listings."""
    unwrapped = _unwrap_shell_command(cmd)
    loop_expanded = _expand_for_loops(unwrapped)
    statements = _split_shell_unquoted(loop_expanded, ("&&", "||", ";", "\n"))
    non_listing: list[str] = []
    pipeline_reads_skills = False
    for stmt in statements:
        stages = _split_shell_unquoted(stmt, ("|",))
        stmt_non_listing = [s for s in stages if not _is_listing_subcommand(s)]
        non_listing.extend(stmt_non_listing)
        if any(_SKILL_PATH_SEGMENT_RE.search(_unquote_shell_token(s)) for s in stages) and any(
            _is_pipeline_reader_subcommand(s) for s in stmt_non_listing
        ):
            pipeline_reads_skills = True
    if not non_listing:
        return []

    expanded_tokens: list[str] = []
    for sub in non_listing:
        for tok in _split_shell_words(sub):
            unquoted_tok = _unquote_shell_token(tok)
            if "skills/" in unquoted_tok and "{" in tok and "}" in tok and "," in tok:
                for b_tok in _expand_braces(tok):
                    expanded_tokens.append(_unquote_shell_token(b_tok))
            else:
                expanded_tokens.append(unquoted_tok)

    expanded_text = " ".join(expanded_tokens)
    skills: list[str] = []
    seen: set[str] = set()
    for match in SKILL_LOAD_RE.finditer(expanded_text):
        name = match.group(1)
        if name not in seen:
            seen.add(name)
            skills.append(name)

    if pipeline_reads_skills or any(_SKILL_PATH_SEGMENT_RE.search(_unquote_shell_token(sub)) for sub in non_listing):
        for match in SKILL_FRONTMATTER_RE.finditer(output):
            name = match.group(1)
            if name not in seen:
                seen.add(name)
                skills.append(name)

    return skills


def _shell_command_operands(subcmd: str) -> list[str]:
    try:
        lexer = shlex.shlex(subcmd, posix=True, punctuation_chars="<>")
        lexer.whitespace_split = True
        lexer.commenters = ""  # Comments were removed at shell word boundaries.
        tokens = _strip_subcmd_prefixes(list(lexer))
        while tokens:
            # Skip a leading redirection, including its optional fd and target.
            operator = 1 if tokens[0].isdigit() or tokens[0] == "&" else 0
            if operator >= len(tokens) or tokens[operator] not in {"<", ">", ">>", "<>", "<<", "<<<"}:
                break
            tokens = _strip_subcmd_prefixes(tokens[operator + 2:])
        if tokens and Path(tokens[0]).name == "timeout":
            _, operands = getopt.getopt(
                tokens[1:], "s:k:v", ["signal=", "kill-after=", "foreground", "preserve-status", "verbose"]
            )
            # timeout's first operand is the duration, followed by the command.
            return _strip_subcmd_prefixes(operands[1:])
        return tokens
    except (ValueError, getopt.GetoptError):
        return []


def _executed_bash_commands(raw_command: str) -> str:
    """Extract command statements for Bash graders, omitting comments and print-only statements."""
    commands = []
    pending = _split_shell_subcommands(raw_command)[::-1]
    while pending:
        statement = pending.pop()
        tokens = _shell_command_operands(statement)
        if not tokens or Path(tokens[0]).name in {"echo", "printf", "true", "false", ":"}:
            continue
        script = _wrapped_shell_script(tokens)
        if script is None:
            commands.append(statement)
        else:
            pending.extend(reversed(_split_shell_subcommands(script)))
    return "\n".join(commands)


def _runs_codex_exec(command: str) -> bool:
    for subcmd in _split_shell_subcommands(_unwrap_shell_command(command)):
        tokens = _shell_command_operands(subcmd)
        if len(tokens) < 2 or Path(tokens[0]).name != "codex" or tokens[1] != "exec":
            continue
        args = tokens[2:]
        options = args[:args.index("--")] if "--" in args else args
        if options[:1] == ["help"] or any(arg in {"--help", "-h", "--version", "-V"} for arg in options):
            continue
        return True
    return False


def add_usage(total: dict[str, int], usage: Any) -> dict[str, int]:
    """Add the numeric token counters of `usage` into `total` (returns `total`)."""
    if isinstance(usage, dict):
        for key, val in usage.items():
            if isinstance(val, int) and not isinstance(val, bool):
                total[key] = total.get(key, 0) + val
    return total


def usage_from_jsonl(jsonl_text: str) -> dict[str, int]:
    """Sum `turn.completed` usage over a `codex exec --json` stream."""
    total: dict[str, int] = {}
    for line in jsonl_text.splitlines():
        line = line.strip()
        if not line.startswith("{"):
            continue
        try:
            event = json.loads(line)
        except json.JSONDecodeError:
            continue
        if isinstance(event, dict) and event.get("type") == "turn.completed":
            add_usage(total, event.get("usage"))
    return total


def parse_codex_trace(jsonl_text: str) -> dict[str, Any]:
    """Parse `codex exec --json` JSONL events into normalized trace records."""
    commands: list[dict[str, Any]] = []
    file_changes: list[dict[str, Any]] = []
    agent_messages: list[str] = []
    subagent_calls: list[dict[str, Any]] = []
    skill_loads: list[str] = []
    seen_skill_events: set[tuple[str, str]] = set()
    turns = 0
    usage: dict[str, int] = {}
    errors: list[str] = []

    for idx, line in enumerate(jsonl_text.splitlines()):
        stripped = line.strip()
        if not stripped or not stripped.startswith("{"):
            continue
        try:
            event = json.loads(stripped)
        except json.JSONDecodeError:
            continue

        etype = str(event.get("type", ""))
        if etype == "turn.completed":
            turns += 1
            add_usage(usage, event.get("usage"))
            continue
        if etype == "error":
            msg = event.get("message") or json.dumps(event)
            errors.append(str(msg))
            continue

        if etype != "item.completed":
            continue

        item = event.get("item")
        if not isinstance(item, dict):
            continue
        itype = str(item.get("type", ""))
        item_id = str(item.get("id", f"line-{idx}"))

        if itype == "command_execution":
            cmd = str(item.get("command", ""))
            output = str(item.get("aggregated_output", ""))
            exit_code = item.get("exit_code")
            commands.append(
                {
                    "id": item_id,
                    "command": cmd,
                    "output": output,
                    "exit_code": exit_code,
                    "status": item.get("status"),
                }
            )
            candidates = extract_skills_from_command(cmd, output)
            if exit_code not in (0, None) or item.get("status") == "failed":
                visible = {match.group(1) for match in SKILL_FRONTMATTER_RE.finditer(output)}
                candidates = [name for name in candidates if name in visible]
            for skill_name in candidates:
                sig = (item_id, skill_name)
                if sig not in seen_skill_events:
                    seen_skill_events.add(sig)
                    skill_loads.append(skill_name)
            if _runs_codex_exec(cmd):
                subagent_calls.append({"source": "command_execution", "command": cmd})
        elif itype == "file_change":
            file_changes.append(item)
        elif itype == "agent_message":
            text = str(item.get("text", ""))
            if text:
                agent_messages.append(text)
        elif itype == "collab_tool_call":
            tool_name = str(item.get("tool", ""))
            if tool_name == "spawn_agent" and item.get("status") != "failed":
                subagent_calls.append(
                    {
                        "source": "collab_tool_call",
                        "id": item_id,
                        "tool": tool_name,
                        "model": item.get("model") or item.get("subagent_model"),
                        "prompt": item.get("prompt") or item.get("message") or "",
                        "agent_type": item.get("agent_type") or item.get("role") or item.get("subagent_type"),
                        "agent_thread_id": item.get("agent_thread_id"),
                        "receiver_thread_ids": item.get("receiver_thread_ids") or [],
                        "agents_states": item.get("agents_states") or {},
                        "status": item.get("status"),
                    }
                )
        elif itype in ("spawn_agent", "subagent", "agent_call"):
            subagent_calls.append(item)
        else:
            if "skill" in item and isinstance(item["skill"], str):
                sig = (item_id, item["skill"])
                if sig not in seen_skill_events:
                    seen_skill_events.add(sig)
                    skill_loads.append(item["skill"])

    if turns == 0 and agent_messages:
        turns = 1

    return {
        "commands": commands,
        "file_changes": file_changes,
        "agent_messages": agent_messages,
        "subagent_calls": subagent_calls,
        "skill_loads": skill_loads,
        "turns": turns,
        "usage": usage,
        "errors": errors,
    }


def _rollout_payloads(path: Path) -> Iterator[tuple[str, dict[str, Any]]]:
    try:
        with path.open("rb") as lines:
            for line in lines:
                try:
                    record = json.loads(line)
                except (ValueError, RecursionError):
                    continue
                if isinstance(record, dict) and isinstance(record.get("payload"), dict):
                    record_type = record.get("type")
                    if record_type in ("session_meta", "event_msg"):
                        yield record_type, record["payload"]
    except OSError:
        # A partial or unavailable rollout must not hide evidence from other files.
        return


def _record_subagent_activity(activities: dict[str, dict[str, Any]], item: dict[str, Any]) -> None:
    thread_id = item.get("agent_thread_id")
    key = thread_id or item.get("id")
    if not isinstance(key, str) or not key:
        return
    activity = activities.setdefault(key, {"agent_thread_id": thread_id})
    for field, dest in (("agent_path", "agent_type"), ("model", "model"), ("reasoning_effort", "reasoning_effort")):
        if isinstance(item.get(field), str) and item[field]:
            activity[dest] = item[field]
    if item.get("kind") == "completed":
        activity["status"] = "completed"


def extract_subagents_from_codex_sessions(codex_home: Path) -> list[dict[str, Any]]:
    """Join parent activity with child settings, initial task and final reply by thread ID."""
    activities: dict[str, dict[str, Any]] = {}
    children: dict[str, dict[str, Any]] = {}
    for path in sorted((codex_home / "sessions").rglob("*.jsonl")):
        child: dict[str, Any] = {}
        for record_type, payload in _rollout_payloads(path):
            if record_type == "session_meta":
                parent_id = payload.get("parent_thread_id")
                child_id = payload.get("id")
                if isinstance(parent_id, str) and parent_id and isinstance(child_id, str) and child_id:
                    child = children.setdefault(child_id, child)
                    child["parent_thread_id"] = parent_id
                continue

            event_type = payload.get("type")
            if event_type == "item_completed":
                item = payload.get("item")
                if not isinstance(item, dict):
                    continue
                if item.get("type") == "SubAgentActivity":
                    _record_subagent_activity(activities, item)
                elif item.get("type") == "UserMessage" and "prompt" not in child:
                    parts = item.get("content")
                    if isinstance(parts, list):
                        child["prompt"] = "\n".join(
                            part["text"]
                            for part in parts
                            if isinstance(part, dict)
                            and part.get("type") == "text"
                            and isinstance(part.get("text"), str)
                        )
            elif event_type == "thread_settings_applied":
                settings = payload.get("thread_settings")
                if isinstance(settings, dict):
                    for field in ("model", "reasoning_effort"):
                        if isinstance(settings.get(field), str) and settings[field]:
                            child[field] = settings[field]
            elif event_type == "task_complete":
                child["status"] = "completed"
                reply = payload.get("last_agent_message")
                child["output"] = reply if isinstance(reply, str) else ""

    calls = []
    for key in sorted(activities.keys() | children.keys()):
        activity = activities.get(key, {})
        child = children.get(key, {})
        calls.append({
            "source": "codex_session_rollout",
            "id": key,
            "agent_thread_id": key if key in children else activity.get("agent_thread_id"),
            "tool": "spawn_agent",
            "agent_type": activity.get("agent_type"),
            "model": activity.get("model") or child.get("model"),
            "reasoning_effort": activity.get("reasoning_effort") or child.get("reasoning_effort"),
            "status": activity.get("status") or child.get("status") or "started",
            "prompt": child.get("prompt", ""),
            "output": child.get("output", ""),
        })
    return calls


def _merge_session_subagents(
    stdout_calls: list[dict[str, Any]], session_calls: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    by_id = {sub["id"]: sub for sub in session_calls}
    stdout_only = []
    for call in stdout_calls:
        receivers = call.get("receiver_thread_ids") or []
        aliases = (call.get("id"), call.get("agent_thread_id"), *receivers)
        matches = {key for key in aliases if isinstance(key, str) and key in by_id}
        if not matches:
            stdout_only.append(call)
        elif len(receivers) > 1:
            # A grouped call cannot supply a model or a prompt for an individual child.
            unmatched = [key for key in receivers if key not in matches]
            if unmatched:
                stdout_only.append({**call, "receiver_thread_ids": unmatched})
        elif len(matches) == 1:
            sub = by_id[matches.pop()]
            for field in ("agent_type", "model", "reasoning_effort", "prompt", "output"):
                if not sub[field] and call.get(field):
                    sub[field] = call[field]
    return stdout_only + session_calls


def synthesize_tool_payloads(
    trace: dict[str, Any],
    workspace: Path,
    created_files: list[str],
    created_contents: dict[str, str],
    modified_added: dict[str, str],
    deleted_files: list[str] | None = None,
) -> dict[str, list[str]]:
    payloads: dict[str, list[str]] = {
        "Skill": [],
        "Bash": [],
        "Write": [],
        "Edit": [],
        "Agent": [],
    }
    for skill_name in trace["skill_loads"]:
        payloads["Skill"].append(json.dumps({"skill": skill_name}, separators=(",", ":")))
    for cmd in trace["commands"]:
        bash = {
            "command": _executed_bash_commands(cmd["command"]),
            "exit_code": cmd.get("exit_code"),
            "status": cmd.get("status"),
        }
        payloads["Bash"].append(json.dumps(bash, separators=(",", ":")))
    for rel in created_files:
        payloads["Write"].append(
            json.dumps(
                {"file_path": str(workspace / rel), "content": created_contents.get(rel, "")},
                separators=(",", ":"),
            )
        )
    for rel, added in sorted(modified_added.items()):
        payloads["Edit"].append(
            json.dumps(
                {"file_path": str(workspace / rel), "new_string": added},
                separators=(",", ":"),
            )
        )
    for rel in deleted_files or []:
        if rel not in modified_added:
            payloads["Edit"].append(
                json.dumps(
                    {"file_path": str(workspace / rel), "new_string": ""},
                    separators=(",", ":"),
                )
            )
    # file_change events also count: a reverted edit or a created-then-deleted
    # file leaves no trace in the final diff. The diff stays the source of content.
    seen = set(created_files) | set(modified_added) | set(deleted_files or [])
    root = str(workspace).rstrip("/") + "/"
    for item in trace.get("file_changes", []):
        if item.get("status") not in (None, "completed"):
            continue
        for change in item.get("changes") or []:
            path = str(change.get("path", ""))
            rel = path[len(root):] if path.startswith(root) else path
            if not rel or rel in seen:
                continue
            seen.add(rel)
            if change.get("kind") == "add":
                payloads["Write"].append(
                    json.dumps({"file_path": str(workspace / rel), "content": ""}, separators=(",", ":"))
                )
            else:
                payloads["Edit"].append(
                    json.dumps({"file_path": str(workspace / rel), "new_string": ""}, separators=(",", ":"))
                )
    for sub in trace["subagent_calls"]:
        payloads["Agent"].append(json.dumps(sub, separators=(",", ":")))
    return payloads


def js_flags_to_re(flags: str) -> int:
    re_flags = 0
    if "i" in flags:
        re_flags |= re.I
    if "m" in flags:
        re_flags |= re.M
    if "s" in flags:
        re_flags |= re.S
    return re_flags


def _truncate_head_tail(text: str, limit: int, head_ratio: float = 0.45) -> str:
    if limit <= 0:
        return ""
    if len(text) <= limit:
        return text
    if limit <= 40:
        return text[:limit]
    marker = "\n...[truncated]...\n"
    avail = limit - len(marker)
    if avail <= 2:
        return text[:limit]
    head_len = max(1, int(avail * head_ratio))
    tail_len = max(0, avail - head_len)
    tail = text[-tail_len:] if tail_len > 0 else ""
    return text[:head_len] + marker + tail


def format_readable_trace(
    trace: dict[str, Any],
    created_files: list[str],
    created_contents: dict[str, str],
    modified_added: dict[str, str],
    last_message: str,
    modified_diffs: dict[str, str] | None = None,
    deleted_files: list[str] | None = None,
    max_chars: int = 32000,
) -> str:
    skills_block = ""
    if trace.get("skill_loads"):
        skills_block = "Skills loaded: " + ", ".join(trace["skill_loads"])

    subagents_block = ""
    if trace.get("subagent_calls"):
        sub_lines = []
        for sub in trace["subagent_calls"]:
            agent_type = sub.get("agent_type") or sub.get("tool") or sub.get("source") or "subagent"
            model = sub.get("model") or "inherited"
            status = sub.get("status") or "-"
            prompt = _truncate_head_tail(str(sub.get("prompt") or sub.get("command") or ""), 600, head_ratio=0.5)
            sub_lines.append(f"- [{agent_type} | model={model} | status={status}] {prompt}".strip())
            if sub.get("output"):
                output = _truncate_head_tail(str(sub["output"]).strip(), 600, head_ratio=0.5)
                sub_lines.append(f"  Output: {output}")
        subagents_block = "Subagents launched:\n" + "\n".join(sub_lines)

    deleted_block = ""
    if deleted_files:
        deleted_block = "\n".join(f"--- DELETED {rel} ---" for rel in deleted_files)

    final_budget = min(8000, max(500, max_chars // 3))
    final_block = "--- FINAL MESSAGE ---\n" + _truncate_head_tail(last_message, final_budget, head_ratio=0.5)
    if len(final_block) > max_chars:
        final_block = _truncate_head_tail(final_block, max_chars, head_ratio=0.5)

    file_blocks: list[str] = []
    for rel in created_files:
        content = _truncate_head_tail(created_contents.get(rel, ""), 2500, head_ratio=0.45)
        file_blocks.append(f"--- CREATED {rel} ---\n{content}")
    diff_source = modified_diffs if modified_diffs is not None else modified_added
    diff_label = "diff" if modified_diffs is not None else "added lines"
    for rel, diff_text in sorted(diff_source.items()):
        snippet = _truncate_head_tail(diff_text, 2000, head_ratio=0.45)
        file_blocks.append(f"--- MODIFIED {rel} ({diff_label}) ---\n{snippet}")

    def join_len(blocks: list[str]) -> int:
        non_empty = [b for b in blocks if b]
        if not non_empty:
            return 0
        return sum(len(b) for b in non_empty) + 2 * (len(non_empty) - 1)

    priority_blocks = [b for b in (skills_block, subagents_block, deleted_block, final_block) if b]
    used = join_len(priority_blocks)

    kept_file_blocks: list[str] = []
    if file_blocks:
        files_budget = max(0, max_chars - used - 2)
        if files_budget > 0:
            raw_files_text = "\n".join(file_blocks)
            if len(raw_files_text) <= files_budget:
                kept_file_blocks = [raw_files_text]
            else:
                kept_file_blocks = [_truncate_head_tail(raw_files_text, files_budget, head_ratio=0.45)]
            used = join_len(priority_blocks + kept_file_blocks)

    cmd_block = ""
    commands = trace.get("commands") or []
    if commands:
        cmd_budget = max(0, max_chars - used - 2 - len("Commands executed:\n"))
        if cmd_budget > 80:
            # Prefer newer commands (which usually carry test/verification tails) when compacting.
            selected_rev: list[str] = []
            consumed = 0
            for cmd in reversed(commands):
                out_snippet = _truncate_head_tail(cmd.get("output", "").strip(), 1200, head_ratio=0.35)
                entry = f"$ {cmd['command']} (exit={cmd['exit_code']})\n{out_snippet}".strip()
                sep = 2 if selected_rev else 0
                if consumed + sep + len(entry) <= cmd_budget:
                    selected_rev.append(entry)
                    consumed += sep + len(entry)
                else:
                    compact_entry = f"$ {cmd['command']} (exit={cmd['exit_code']}) [output omitted due to budget]"
                    if consumed + sep + len(compact_entry) <= cmd_budget:
                        selected_rev.append(compact_entry)
                        consumed += sep + len(compact_entry)
            if selected_rev:
                cmd_block = "Commands executed:\n" + "\n\n".join(reversed(selected_rev))

    ordered = [b for b in (skills_block, subagents_block, cmd_block, *kept_file_blocks, deleted_block, final_block) if b]
    assembled = "\n\n".join(ordered)
    if len(assembled) > max_chars:
        assembled = _truncate_head_tail(assembled, max_chars, head_ratio=0.45)
    return assembled


def evaluate_deterministic_grader(
    grader: GraderSpec,
    workspace: Path,
    last_message: str,
    created_files: list[str],
    tool_payloads: dict[str, list[str]],
) -> dict[str, Any]:
    if grader.type == "file_exists":
        assert grader.path is not None
        matches = [rel for rel in created_files if glob_match(rel, grader.path)]
        found = len(matches) > 0
        passed = found == grader.exists
        exp = f"path '{grader.path}' exists={grader.exists}, matched={len(matches)}"
        return {
            "name": grader.name,
            "passed": passed,
            "weight": grader.weight,
            "explanation": exp,
            "withOnly": grader.with_only,
            "scored": True,
        }

    if grader.type == "regex":
        target = grader.target
        if target == "last_message":
            text = last_message
        elif target == "files":
            text = "\n".join(sorted(created_files))
        elif isinstance(target, dict) and target.get("source") == "file" and target.get("path"):
            fpath = workspace / str(target["path"])
            if not fpath.exists():
                return {
                    "name": grader.name,
                    "passed": False,
                    "weight": grader.weight,
                    "explanation": f"file not found: {target['path']}",
                    "withOnly": grader.with_only,
                    "scored": True,
                }
            text = fpath.read_text(encoding="utf-8", errors="replace")
        else:
            return {
                "name": grader.name,
                "passed": False,
                "weight": grader.weight,
                "explanation": f"unsupported regex target: {target!r}",
                "withOnly": grader.with_only,
                "scored": True,
            }

        pattern = re.compile(grader.body, js_flags_to_re(grader.flags))
        if grader.match == "contains":
            passed = pattern.search(text) is not None
            exp = f"regex contains matched={passed}"
        elif grader.match == "not_contains":
            m = pattern.search(text)
            passed = m is None
            exp = "regex not_contains passed" if passed else f"forbidden pattern matched: {m.group(0)[:120]!r}"
        elif grader.match.startswith("count:"):
            expected = int(grader.match.split(":", 1)[1])
            actual = len(pattern.findall(text))
            passed = actual == expected
            exp = f"regex count={actual} (expected {expected})"
        else:
            passed = False
            exp = f"unsupported regex match mode: {grader.match}"
        return {
            "name": grader.name,
            "passed": passed,
            "weight": grader.weight,
            "explanation": exp,
            "withOnly": grader.with_only,
            "scored": True,
        }

    if grader.type == "tool_used":
        tool_name = grader.tool or ""
        entries = tool_payloads.get(tool_name, [])
        if grader.input_match:
            pat = re.compile(grader.input_match)
            count = sum(1 for item in entries if pat.search(item) is not None)
        else:
            count = len(entries)
        passed = count >= grader.min_count and (grader.max_count is None or count <= grader.max_count)
        max_label = "∞" if grader.max_count is None else str(grader.max_count)
        return {
            "name": grader.name,
            "passed": passed,
            "weight": grader.weight,
            "explanation": f"{tool_name} matched {count}x (expected {grader.min_count}..{max_label})",
            "withOnly": grader.with_only,
            "scored": True,
        }

    raise ValueError(f"Not a deterministic grader type: {grader.type}")


def run_llm_grader(
    grader: GraderSpec,
    case: CaseSpec,
    workspace: Path,
    last_message: str,
    created_files: list[str],
    readable_trace: str,
    judge_model: str,
    judge_votes: int,
    codex_bin: str,
    schema_path: Path,
    run_artifacts_dir: Path,
) -> dict[str, Any]:
    focus = grader.focus
    if focus == "last_message":
        subject_label = "Agent final answer"
        subject_text = last_message
    elif focus == "trace":
        subject_label = "Agent execution trace and final answer"
        subject_text = readable_trace
    elif focus == "files":
        subject_label = "Files created during the run"
        subject_text = "\n".join(sorted(created_files)) if created_files else "(none)"
    elif isinstance(focus, dict) and focus.get("source") == "file" and focus.get("path"):
        fpath = workspace / str(focus["path"])
        if not fpath.exists():
            return {
                "name": grader.name,
                "passed": False,
                "weight": grader.weight,
                "explanation": f"focus file not found: {focus['path']}",
                "withOnly": grader.with_only,
                "scored": True,
                "judgeVotes": [False] * judge_votes,
            }
        subject_label = f"File `{focus['path']}`"
        subject_text = fpath.read_text(encoding="utf-8", errors="replace")
    else:
        return {
            "name": grader.name,
            "passed": False,
            "weight": grader.weight,
            "explanation": f"unsupported llm focus: {focus!r}",
            "withOnly": grader.with_only,
            "scored": True,
            "judgeVotes": [False] * judge_votes,
        }

    judge_prompt = (
        "You are a strict, impartial evaluation judge. Grade the submission against the rubric.\n"
        "Pass ONLY if every requirement in the rubric holds. Respond with JSON matching the schema.\n\n"
        f"## Task prompt given to the agent\n{case.prompt}\n\n"
        f"## {subject_label}\n{subject_text}\n\n"
        f"## Rubric\n{grader.body}\n"
    )

    votes: list[bool] = []
    reasons: list[str] = []
    judge_usage: dict[str, int] = {}
    for v_idx in range(1, judge_votes + 1):
        with tempfile.TemporaryDirectory(prefix="codex-judge-") as jtmp:
            jroot = Path(jtmp)
            jwork = jroot / "work"
            jwork.mkdir()
            jhome = jroot / "home"
            jcodex_home = prepare_codex_home(jhome, with_skills=False, allow_web_search=False)
            jout = jroot / "judge_out.json"

            env = os.environ.copy()
            env["HOME"] = str(jhome)
            env["CODEX_HOME"] = str(jcodex_home)

            cmd = [
                codex_bin,
                "exec",
                "--ephemeral",
                "--json",
                "--skip-git-repo-check",
                "--sandbox",
                "read-only",
                "--model",
                judge_model,
                "--cd",
                str(jwork),
                "--output-schema",
                str(schema_path),
                "--output-last-message",
                str(jout),
            ]
            for feat in CODEX_DISABLE_FEATURES:
                cmd.extend(["--disable", feat])
            cmd.extend(["-c", 'web_search="disabled"', "-"])

            try:
                proc = subprocess.run(
                    cmd,
                    input=judge_prompt,
                    text=True,
                    capture_output=True,
                    env=env,
                    timeout=180,
                    check=False,
                )
                add_usage(judge_usage, usage_from_jsonl(proc.stdout))
                raw_out = jout.read_text(encoding="utf-8").strip() if jout.exists() else proc.stdout.strip()
                exit_code = proc.returncode
                try:
                    parsed = json.loads(raw_out)
                    vote = bool(parsed["passed"])
                    reason = str(parsed.get("reasoning", ""))
                except Exception as exc:  # noqa: BLE001
                    vote = False
                    reason = f"judge parse error ({exc}): {raw_out[:200]} stderr={proc.stderr[:200]}"
            except subprocess.TimeoutExpired:
                vote = False
                reason = "judge timed out after 180s"
                exit_code = -1

            votes.append(vote)
            reasons.append(reason)
            (run_artifacts_dir / f"judge-{grader.name}-v{v_idx}.json").write_text(
                json.dumps({"passed": vote, "reasoning": reason, "exitCode": exit_code}, indent=2),
                encoding="utf-8",
            )

    passed = sum(1 for v in votes if v) > (len(votes) / 2)
    vote_str = " ".join("PASS" if v else "FAIL" for v in votes)
    rep_reason = next(
        (r for v, r in zip(votes, reasons) if v == passed and r),
        reasons[0] if reasons else "",
    )
    return {
        "name": grader.name,
        "passed": passed,
        "weight": grader.weight,
        "explanation": f"judge votes: {vote_str}" + (f" — {rep_reason}" if rep_reason else ""),
        "withOnly": grader.with_only,
        "scored": True,
        "judgeVotes": votes,
        "judgeUsage": judge_usage,
    }


def compute_run_score(grader_results: list[dict[str, Any]]) -> tuple[float, bool]:
    """Compute score identically to `evals/score.py`, plus fallback for trigger-only cases."""
    active = [g for g in grader_results if g.get("scored", True)]
    non_indicator = [g for g in active if not g.get("withOnly", False)]
    pool = non_indicator if non_indicator else active

    for g in pool:
        if g["name"].startswith("guard-") and not g["passed"]:
            return 0.0, False

    scored = [g for g in pool if not g["name"].startswith("guard-")]
    total_weight = sum(float(g.get("weight", 1.0)) for g in scored)
    if total_weight <= 0:
        return (1.0, True) if all(g["passed"] for g in active) else (0.0, False)
    score = sum(float(g.get("weight", 1.0)) for g in scored if g["passed"]) / total_weight
    all_passed = all(g["passed"] for g in pool)
    return score, all_passed


def execute_single_run(
    case: CaseSpec,
    arm: str,
    run_idx: int,
    model: str,
    judge_model: str,
    judge_votes: int,
    codex_bin: str,
    schema_path: Path,
    out_dir: Path,
    timeout_override: int | None,
    keep_workspaces: bool,
) -> dict[str, Any]:
    started_at = dt.datetime.now(dt.timezone.utc).isoformat().replace("+00:00", "Z")
    t0 = time.monotonic()
    run_artifacts_dir = out_dir / case.name / f"{arm}-run-{run_idx}"
    run_artifacts_dir.mkdir(parents=True, exist_ok=True)
    trace_path = run_artifacts_dir / "trace.jsonl"
    stderr_path = run_artifacts_dir / "stderr.log"
    subagents_path = run_artifacts_dir / "subagents.json"
    subagents_path.unlink(missing_ok=True)

    tmp_root = Path(tempfile.mkdtemp(prefix="codex-eval-"))
    workspace = tmp_root / "workspace"
    workspace.mkdir(parents=True, exist_ok=True)
    home_dir = tmp_root / "home"
    allow_web_search = "WebSearch" in case.allowed_tools
    codex_home = prepare_codex_home(
        home_dir,
        with_skills=(arm == "with"),
        allow_web_search=allow_web_search,
    )
    last_message_path = run_artifacts_dir / "last_message.txt"

    error_msg: str | None = None
    trace_jsonl = ""
    last_message = ""
    created_files: list[str] = []
    created_contents: dict[str, str] = {}
    modified_added: dict[str, str] = {}
    modified_diffs: dict[str, str] = {}
    deleted_files: list[str] = []
    trace: dict[str, Any] = {
        "commands": [],
        "file_changes": [],
        "agent_messages": [],
        "subagent_calls": [],
        "skill_loads": [],
        "turns": 0,
        "usage": {},
        "errors": [],
    }

    try:
        if case.scaffold_script:
            scaffold_path = case.dir / case.scaffold_script
            sc_proc = subprocess.run(
                ["bash", str(scaffold_path)],
                cwd=workspace,
                capture_output=True,
                text=True,
                timeout=120,
                check=False,
            )
            if sc_proc.returncode != 0:
                raise RuntimeError(f"Scaffold failed ({sc_proc.returncode}): {sc_proc.stderr}")

        needs_write = any(t in case.allowed_tools for t in ("Write", "Edit", "Bash"))
        # Codex mounts .agents read-only under workspace-write and cannot make a
        # path that does not exist yet writable, so the directory is created up
        # front in every write-capable run, in both arms, whatever the graders say.
        plans_dir = workspace / ".agents" / "plans"
        if needs_write:
            plans_dir.mkdir(parents=True, exist_ok=True)

        pre_snap = snapshot_workspace(workspace)

        sandbox_mode = "workspace-write" if needs_write else "read-only"
        timeout_sec = timeout_override if timeout_override is not None else case.timeout_seconds

        env = os.environ.copy()
        env["HOME"] = str(home_dir)
        env["CODEX_HOME"] = str(codex_home)
        if prompt_blocks_git(case.prompt):
            env["PATH"] = f"{install_git_shim(home_dir)}{os.pathsep}{env.get('PATH', '')}"

        cmd = [
            codex_bin,
            "exec",
            "--json",
            "--skip-git-repo-check",
            "--model",
            model,
            "--sandbox",
            sandbox_mode,
            "--cd",
            str(workspace),
            "--output-last-message",
            str(last_message_path),
        ]
        if needs_write:
            cmd.extend(["--add-dir", str(plans_dir)])
        for feat in CODEX_DISABLE_FEATURES:
            cmd.extend(["--disable", feat])
        if not allow_web_search:
            cmd.extend(["-c", 'web_search="disabled"'])
        cmd.append("-")

        timed_out = False
        returncode = 0
        with (
            open(trace_path, "w", encoding="utf-8") as trace_fh,
            open(stderr_path, "w", encoding="utf-8") as stderr_fh,
        ):
            proc = subprocess.Popen(
                cmd,
                stdin=subprocess.PIPE,
                stdout=trace_fh,
                stderr=stderr_fh,
                text=True,
                env=env,
                start_new_session=True,
            )
            try:
                proc.communicate(input=case.prompt, timeout=timeout_sec)
                returncode = proc.returncode or 0
            except subprocess.TimeoutExpired:
                timed_out = True
                error_msg = f"Timed out after {timeout_sec}s"
                try:
                    os.killpg(proc.pid, signal.SIGTERM)
                except (ProcessLookupError, PermissionError):
                    pass
                try:
                    proc.wait(timeout=3)
                except subprocess.TimeoutExpired:
                    pass
                try:
                    os.killpg(proc.pid, signal.SIGKILL)
                except (ProcessLookupError, PermissionError):
                    pass
                if proc.poll() is None:
                    try:
                        proc.wait(timeout=3)
                    except subprocess.TimeoutExpired:
                        pass
                if proc.stdin is not None:
                    try:
                        proc.stdin.close()
                    except (BrokenPipeError, OSError):
                        pass

        trace_jsonl = trace_path.read_text(encoding="utf-8", errors="replace") if trace_path.exists() else ""
        stderr_text = stderr_path.read_text(encoding="utf-8", errors="replace") if stderr_path.exists() else ""

        trace = parse_codex_trace(trace_jsonl)
        session_subagents = extract_subagents_from_codex_sessions(codex_home)
        trace["subagent_calls"] = _merge_session_subagents(trace["subagent_calls"], session_subagents)
        if trace["subagent_calls"]:
            subagents_path.write_text(json.dumps(trace["subagent_calls"], indent=2), encoding="utf-8")
        if last_message_path.exists():
            last_message = last_message_path.read_text(encoding="utf-8", errors="replace")
        elif trace["agent_messages"]:
            last_message = trace["agent_messages"][-1]
            last_message_path.write_text(last_message, encoding="utf-8")

        post_snap = snapshot_workspace(workspace)
        created_files, created_contents, modified_added, modified_diffs, deleted_files = compute_workspace_diff(
            pre_snap, post_snap
        )

        if not timed_out and returncode != 0:
            error_msg = f"codex exec exited with {returncode}: {stderr_text.strip()[:300]}"

        if timed_out or returncode != 0:
            (run_artifacts_dir / "workspace-diff.json").write_text(
                json.dumps(
                    {
                        "created": created_files,
                        "modified": sorted(modified_added.keys()),
                        "deleted": deleted_files,
                        "diffs": modified_diffs,
                    },
                    indent=2,
                ),
                encoding="utf-8",
            )
            grader_results = [
                {
                    "name": g.name,
                    "passed": False,
                    "weight": g.weight,
                    "explanation": f"run error: {error_msg}",
                    "withOnly": g.with_only,
                    "scored": not (arm == "without" and g.with_only),
                }
                for g in case.graders
            ]
            score = 0.0
            passed = False
        else:
            tool_payloads = synthesize_tool_payloads(
                trace,
                workspace,
                created_files,
                created_contents,
                modified_added,
                deleted_files=deleted_files,
            )
            readable_trace = format_readable_trace(
                trace,
                created_files,
                created_contents,
                modified_added,
                last_message,
                modified_diffs=modified_diffs,
                deleted_files=deleted_files,
            )

            grader_results = []
            for grader in case.graders:
                if arm == "without" and grader.with_only:
                    grader_results.append(
                        {
                            "name": grader.name,
                            "passed": True,
                            "weight": grader.weight,
                            "explanation": "skipped in without arm (with-only indicator)",
                            "withOnly": True,
                            "scored": False,
                        }
                    )
                    continue

                if grader.type == "llm":
                    res = run_llm_grader(
                        grader=grader,
                        case=case,
                        workspace=workspace,
                        last_message=last_message,
                        created_files=created_files,
                        readable_trace=readable_trace,
                        judge_model=judge_model,
                        judge_votes=judge_votes,
                        codex_bin=codex_bin,
                        schema_path=schema_path,
                        run_artifacts_dir=run_artifacts_dir,
                    )
                else:
                    res = evaluate_deterministic_grader(
                        grader=grader,
                        workspace=workspace,
                        last_message=last_message,
                        created_files=created_files,
                        tool_payloads=tool_payloads,
                    )
                grader_results.append(res)

            score, passed = compute_run_score(grader_results)
    except Exception as exc:  # noqa: BLE001
        error_msg = str(exc)
        grader_results = [
            {
                "name": g.name,
                "passed": False,
                "weight": g.weight,
                "explanation": f"run error: {error_msg}",
                "withOnly": g.with_only,
                "scored": not (arm == "without" and g.with_only),
            }
            for g in case.graders
        ]
        score = 0.0
        passed = False
    finally:
        if not keep_workspaces:
            shutil.rmtree(tmp_root, ignore_errors=True)

    judge_usage_total: dict[str, int] = {}
    for g in grader_results:
        add_usage(judge_usage_total, g.get("judgeUsage"))
    tool_calls = len(trace["commands"]) + len(trace["file_changes"]) + len(trace["subagent_calls"])
    return {
        "score": round(score, 4),
        "passed": passed,
        "turns": trace["turns"],
        "toolCalls": tool_calls,
        # Codex does not report a price: cost stays 0.0 and means "unknown".
        # Token counts are in usage (agent) and judgeUsage (llm graders).
        "costUsd": 0.0,
        "judgeCostUsd": 0.0,
        "usage": trace["usage"],
        "judgeUsage": judge_usage_total,
        "durationSeconds": round(time.monotonic() - t0, 3),
        "startedAt": started_at,
        "error": error_msg,
        "tracePath": str(trace_path),
        "skippedPaidGraders": False,
        "graders": grader_results,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run erxonxi-skills evals using Codex CLI.")
    parser.add_argument("--case", action="append", dest="cases", help="Case glob (repeatable, overrides layer default).")
    parser.add_argument("--default-case", action="append", dest="default_cases", help=argparse.SUPPRESS)
    parser.add_argument("--runs", type=int, default=None, help="Override runs per arm.")
    parser.add_argument("--ablation", choices=("both", "none"), default="both")
    parser.add_argument("--model", default=os.environ.get("EVAL_MODEL", DEFAULT_MODEL))
    parser.add_argument("--judge-model", default=os.environ.get("EVAL_JUDGE", DEFAULT_JUDGE_MODEL))
    parser.add_argument("--judge-votes", type=int, default=int(os.environ.get("EVAL_JUDGE_VOTES", "1")))
    parser.add_argument("-j", "--concurrency", type=int, default=4)
    parser.add_argument("--scaffold", action="store_true", help="Accepted for parity with evals/run.sh.")
    parser.add_argument("--json", dest="json_out", default=None, help="Optional extra path for aggregate JSON.")
    parser.add_argument("--out-dir", default=None, help="Directory for traces and aggregate-result.json.")
    parser.add_argument("--timeout-seconds", type=int, default=None)
    parser.add_argument("--codex-bin", default=None, help="Path or command name for Codex CLI.")
    parser.add_argument("--keep-workspaces", action="store_true")
    parser.add_argument("--skip-score", action="store_true", help=argparse.SUPPRESS)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args(argv)

    patterns = args.cases or args.default_cases or ["*"]
    cases = discover_cases(patterns)
    if not cases:
        print(f"No cases matched {patterns}", file=sys.stderr)
        return 1

    arms = ["with", "without"] if args.ablation == "both" else ["with"]

    if args.dry_run:
        print(f"Codex eval dry-run: model={args.model}, judge={args.judge_model}, votes={args.judge_votes}, arms={arms}")
        for c in cases:
            runs = args.runs if args.runs is not None else c.runs
            needs_write = any(t in c.allowed_tools for t in ("Write", "Edit", "Bash"))
            sandbox = "workspace-write" if needs_write else "read-only"
            timeout = args.timeout_seconds if args.timeout_seconds is not None else c.timeout_seconds
            print(
                f"  - {c.name}: runs={runs}, graders={len(c.graders)}, "
                f"sandbox={sandbox}, timeout={timeout}s (max_turns={c.max_turns or '-'} advisory), "
                f"scaffold={c.scaffold_script or '-'}, tags={c.tags}"
            )
        print(f"Total cases parsed: {len(cases)}")
        return 0

    codex_bin = resolve_codex_bin(args.codex_bin)
    if codex_bin is None:
        requested = args.codex_bin or os.environ.get("CODEX_BIN") or "codex"
        print(f"Codex CLI not found: {requested}", file=sys.stderr)
        return 127

    stamp = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H-%M-%SZ")
    out_dir = Path(args.out_dir) if args.out_dir else (EVALS_DIR / "results" / f"{stamp}-codex")
    out_dir.mkdir(parents=True, exist_ok=True)
    schema_path = out_dir / "judge-schema.json"
    schema_path.write_text(json.dumps(JUDGE_SCHEMA, indent=2), encoding="utf-8")

    started_at = dt.datetime.now(dt.timezone.utc).isoformat().replace("+00:00", "Z")
    t_suite = time.monotonic()

    tasks: list[tuple[CaseSpec, str, int]] = []
    for case in cases:
        n_runs = args.runs if args.runs is not None else case.runs
        for arm in arms:
            for r_idx in range(1, n_runs + 1):
                tasks.append((case, arm, r_idx))

    results_map: dict[tuple[str, str, int], dict[str, Any]] = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, args.concurrency)) as pool:
        future_map = {
            pool.submit(
                execute_single_run,
                case,
                arm,
                r_idx,
                args.model,
                args.judge_model,
                args.judge_votes,
                codex_bin,
                schema_path,
                out_dir,
                args.timeout_seconds,
                args.keep_workspaces,
            ): (case.name, arm, r_idx)
            for case, arm, r_idx in tasks
        }
        for fut in concurrent.futures.as_completed(future_map):
            cname, arm, r_idx = future_map[fut]
            run_res = fut.result()
            results_map[(cname, arm, r_idx)] = run_res
            status = "PASS" if run_res["passed"] else "FAIL"
            print(f"[{status}] {cname} ({arm} #{r_idx}) score={run_res['score']:.2f}", flush=True)

    case_entries = []
    for case in cases:
        n_runs = args.runs if args.runs is not None else case.runs
        arm_dict = {
            arm: [results_map[(case.name, arm, r_idx)] for r_idx in range(1, n_runs + 1)]
            for arm in arms
        }
        case_entries.append(
            {
                "name": case.name,
                "dir": str(case.dir),
                "runsPerCase": n_runs,
                "timeoutSeconds": args.timeout_seconds or case.timeout_seconds,
                "maxTurns": case.max_turns,
                "arms": arm_dict,
            }
        )

    aggregate = {
        "schemaVersion": "1.0-codex",
        "runner": "codex",
        "model": args.model,
        "judgeModel": args.judge_model,
        "startedAt": started_at,
        "durationSeconds": round(time.monotonic() - t_suite, 3),
        "cases": case_entries,
    }

    agg_path = out_dir / "aggregate-result.json"
    agg_text = json.dumps(aggregate, indent=2)
    agg_path.write_text(agg_text, encoding="utf-8")
    if args.json_out:
        json_out_path = Path(args.json_out)
        json_out_path.parent.mkdir(parents=True, exist_ok=True)
        json_out_path.write_text(agg_text, encoding="utf-8")

    print(f"\nResults written to: {agg_path}")
    if args.skip_score:
        return 0
    score_proc = subprocess.run([sys.executable, str(SCORE_PY), str(agg_path)], check=False)
    return score_proc.returncode


if __name__ == "__main__":
    raise SystemExit(main())
