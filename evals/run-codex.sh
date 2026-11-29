#!/usr/bin/env bash
# Run the eval suite with Codex CLI by layer.
# Usage: evals/run-codex.sh [trigger|knowledge|plan|repo|code|all] [extra codex_eval.py flags]
# Defaults: EVAL_MODEL=gpt-6.2-sol, EVAL_JUDGE=gpt-6.2-astra
set -euo pipefail
CALLER_PWD="$(pwd)"
cd "$(dirname "${BASH_SOURCE[0]}")/.."

resolve_caller_path() {
  local p="$1"
  if [[ -z "$p" || "$p" == /* ]]; then
    printf '%s\n' "$p"
  else
    printf '%s/%s\n' "${CALLER_PWD%/}" "$p"
  fi
}

layer="${1:-all}"; shift || true
model="${EVAL_MODEL:-gpt-6.2-sol}"
judge="${EVAL_JUDGE:-gpt-6.2-astra}"
votes="${EVAL_JUDGE_VOTES:-1}"
codex_eval_py="${CODEX_EVAL_PY:-evals/codex_eval.py}"
score_py="${SCORE_PY:-evals/score.py}"

# codex_eval.py finds the codex binary (CODEX_BIN, PATH, standard install dirs).

run_eval() {
  python3 "$codex_eval_py" --model "$model" --judge-model "$judge" --judge-votes "$votes" "$@"
}

trigger()   { run_eval --default-case 'trigger-*' --ablation none -j 4 "$@"; }
knowledge() { run_eval --default-case 'knowledge-*' -j 4 "$@"; }
plan()      { run_eval --default-case 'plan-*' -j 3 "$@"; }
repo()      { run_eval --default-case 'repo-*' -j 3 "$@"; }
code()      { run_eval --default-case 'code-*' -j 3 "$@"; }

case "$layer" in
  trigger|knowledge|plan|repo|code)
    REWRITTEN_ARGS=()
    while [[ $# -gt 0 ]]; do
      case "$1" in
        --json|--out-dir)
          if [[ $# -lt 2 ]]; then
            echo "error: $1 requires a path argument" >&2
            exit 64
          fi
          REWRITTEN_ARGS+=("$1" "$(resolve_caller_path "$2")")
          shift 2 ;;
        --json=*)
          REWRITTEN_ARGS+=("--json=$(resolve_caller_path "${1#--json=}")")
          shift ;;
        --out-dir=*)
          REWRITTEN_ARGS+=("--out-dir=$(resolve_caller_path "${1#--out-dir=}")")
          shift ;;
        *)
          REWRITTEN_ARGS+=("$1")
          shift ;;
      esac
    done
    "$layer" "${REWRITTEN_ARGS[@]+"${REWRITTEN_ARGS[@]}"}" ;;
  all)
    user_json=""
    user_out_dir=""
    is_dry_run=0
    forward_args=()
    while [[ $# -gt 0 ]]; do
      case "$1" in
        -h|--help)
          python3 "$codex_eval_py" --help
          exit 0 ;;
        --case|--case=*)
          echo "error: --case is not supported with 'all' (use a specific layer like 'evals/run-codex.sh knowledge --case ...' or invoke evals/codex_eval.py directly)" >&2
          exit 64 ;;
        --json)
          if [[ $# -lt 2 ]]; then
            echo "error: --json requires a path argument" >&2
            exit 64
          fi
          user_json="$(resolve_caller_path "$2")"
          shift 2 ;;
        --json=*)
          user_json="$(resolve_caller_path "${1#--json=}")"
          shift ;;
        --out-dir)
          if [[ $# -lt 2 ]]; then
            echo "error: --out-dir requires a directory argument" >&2
            exit 64
          fi
          user_out_dir="$(resolve_caller_path "$2")"
          shift 2 ;;
        --out-dir=*)
          user_out_dir="$(resolve_caller_path "${1#--out-dir=}")"
          shift ;;
        --dry-run)
          is_dry_run=1
          forward_args+=("$1")
          shift ;;
        *)
          forward_args+=("$1")
          shift ;;
      esac
    done

    if [[ "$is_dry_run" -eq 1 ]]; then
      status=0
      for l in trigger knowledge plan repo code; do
        "$l" "${forward_args[@]}" || status=1
      done
      exit "$status"
    fi

    out_dir="${user_out_dir:-evals/results/$(date -u +%Y-%m-%dT%H-%M-%SZ)-codex-all}"
    mkdir -p "$out_dir"

    status=0
    layer_jsons=()
    for l in trigger knowledge plan repo code; do
      l_json="$out_dir/$l.json"
      "$l" --skip-score --out-dir "$out_dir/$l" --json "$l_json" "${forward_args[@]}" || status=1
      if [[ -f "$l_json" ]]; then
        layer_jsons+=("$l_json")
      fi
    done

    if [[ "${#layer_jsons[@]}" -eq 0 ]]; then
      echo "error: no layer results produced under $out_dir" >&2
      exit "${status:-1}"
    fi

    merged_agg="$out_dir/aggregate-result.json"
    python3 - "$merged_agg" "$user_json" "${layer_jsons[@]}" <<'PY'
import json
import shutil
import sys
from pathlib import Path

merged_path = Path(sys.argv[1])
user_json = sys.argv[2]
layer_paths = [Path(p) for p in sys.argv[3:]]

cases = []
total_duration = 0.0
started_times = []
base = {}

for lp in layer_paths:
    data = json.loads(lp.read_text(encoding="utf-8"))
    if not base:
        base = {
            "schemaVersion": data.get("schemaVersion", "1.0-codex"),
            "runner": data.get("runner", "codex"),
            "model": data.get("model"),
            "judgeModel": data.get("judgeModel"),
        }
    if data.get("startedAt"):
        started_times.append(data["startedAt"])
    total_duration += float(data.get("durationSeconds", 0.0))
    cases.extend(data.get("cases", []))

merged = {
    **base,
    "startedAt": min(started_times) if started_times else "",
    "durationSeconds": round(total_duration, 3),
    "cases": cases,
}
merged_path.write_text(json.dumps(merged, indent=2), encoding="utf-8")
if user_json:
    dst = Path(user_json)
    dst.parent.mkdir(parents=True, exist_ok=True)
    if merged_path.resolve() != dst.resolve():
        shutil.copy2(merged_path, dst)
PY

    echo ""
    echo "Merged results written to: $merged_agg"
    python3 "$score_py" "$merged_agg" || status=1
    exit "$status" ;;
  *) echo "unknown layer: $layer" >&2; exit 64 ;;
esac
