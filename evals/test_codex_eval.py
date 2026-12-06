import json
import os
import signal
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

EVALS_DIR = Path(__file__).resolve().parent
REPO_ROOT = EVALS_DIR.parent
sys.path.insert(0, str(EVALS_DIR))

import codex_eval  # noqa: E402
import score  # noqa: E402


class CodexEvalTests(unittest.TestCase):
    def test_git_shim_fails_only_when_the_prompt_says_git_is_unavailable(self) -> None:
        self.assertTrue(codex_eval.prompt_blocks_git("the shell is read-only and git is not available."))
        self.assertFalse(codex_eval.prompt_blocks_git("Plan this feature."))
        with tempfile.TemporaryDirectory() as tmp:
            bin_dir = codex_eval.install_git_shim(Path(tmp))
            env = dict(os.environ, PATH=f"{bin_dir}{os.pathsep}{os.environ.get('PATH', '')}")
            proc = subprocess.run(["git", "status"], env=env, capture_output=True, text=True)
            self.assertEqual(proc.returncode, 127)
            self.assertIn("not available", proc.stderr)

    def test_all_cases_and_graders_parse_cleanly(self) -> None:
        cases = codex_eval.discover_cases(["*"])
        self.assertGreater(len(cases), 40)
        for case in cases:
            self.assertTrue(case.prompt, f"{case.name} should have a non-empty prompt")
            for g in case.graders:
                if g.type == "regex":
                    codex_eval.re.compile(g.body, codex_eval.js_flags_to_re(g.flags))
                elif g.type == "tool_used" and g.input_match:
                    codex_eval.re.compile(g.input_match)

    def test_glob_match_patterns(self) -> None:
        self.assertTrue(codex_eval.glob_match("src/contexts/foo.js", "src/**"))
        self.assertFalse(codex_eval.glob_match("tests/foo.js", "src/**"))
        self.assertTrue(codex_eval.glob_match("Foo.test.js", "**/*.test.js"))
        self.assertTrue(codex_eval.glob_match("tests/a/b/Foo.test.js", "**/*.test.js"))
        self.assertTrue(codex_eval.glob_match("tests/UserMother.js", "**/*Mother*"))
        self.assertTrue(codex_eval.glob_match(".agents/plans/2026-11-28-x.md", ".agents/plans/**"))

    def test_parse_codex_trace_extracts_skills_commands_files_and_messages(self) -> None:
        jsonl = "\n".join(
            [
                json.dumps({"type": "thread.started", "thread_id": "t1"}),
                json.dumps(
                    {
                        "type": "item.completed",
                        "item": {
                            "id": "c1",
                            "type": "command_execution",
                            "command": "cat ~/.agents/skills/erxonxi-architecture/SKILL.md",
                            "aggregated_output": "# Architecture",
                            "exit_code": 0,
                        },
                    }
                ),
                json.dumps(
                    {
                        "type": "item.completed",
                        "item": {
                            "id": "c2",
                            "type": "command_execution",
                            "command": "node --test",
                            "aggregated_output": "pass 5",
                            "exit_code": 0,
                        },
                    }
                ),
                json.dumps(
                    {
                        "type": "item.completed",
                        "item": {
                            "id": "m1",
                            "type": "agent_message",
                            "text": "Done.",
                        },
                    }
                ),
                json.dumps({"type": "turn.completed", "usage": {"input_tokens": 100, "output_tokens": 20}}),
            ]
        )
        trace = codex_eval.parse_codex_trace(jsonl)
        self.assertEqual(trace["skill_loads"], ["erxonxi-architecture"])
        self.assertEqual(len(trace["commands"]), 2)
        self.assertEqual(trace["agent_messages"], ["Done."])
        self.assertEqual(trace["turns"], 1)

    def test_only_codex_exec_invocations_count_as_subagent_calls(self) -> None:
        probes = [
            "codex exec --help",
            "codex exec -h",
            "codex exec --version",
            "codex exec -V",
            "codex exec help",
            "codex --version",
            "echo 'codex exec review'",
            "rg 'codex exec' README.md",
            "bash -lc 'codex exec --model reviewer --help'",
            "timeout --foreground 30 codex exec --help",
            "timeout 30 echo codex exec",
        ]
        invocations = [
            "codex exec 'review this change'",
            "/bin/bash -lc 'cd /tmp && /usr/bin/codex exec --model reviewer -'",
            "command codex exec -- --help",
            "timeout 30 codex exec review",
            "timeout --foreground -k 5s --signal=TERM 1m codex exec -",
        ]
        trace = codex_eval.parse_codex_trace("\n".join(
            json.dumps({"type": "item.completed", "item": {"type": "command_execution", "command": cmd}})
            for cmd in probes + invocations
        ))
        self.assertEqual([call["command"] for call in trace["subagent_calls"]], invocations)

    def test_failed_skill_reads_do_not_count_as_loads(self) -> None:
        trace = codex_eval.parse_codex_trace("\n".join(
            json.dumps({"type": "item.completed", "item": {
                "type": "command_execution", "command": f"cat skills/{skill}/SKILL.md", **fields,
            }})
            for skill, fields in [
                ("erxonxi-evaluate", {"exit_code": 1}),
                ("erxonxi-infrastructure", {"status": "failed"}),
                ("erxonxi-plan", {"exit_code": 0}),
                ("erxonxi-roadmap", {"exit_code": None}),
                ("erxonxi-testing", {}),
            ]
        ))
        self.assertEqual(trace["skill_loads"], ["erxonxi-plan", "erxonxi-roadmap", "erxonxi-testing"])
        self.assertEqual(trace["commands"][0]["exit_code"], 1)

    def test_failed_compound_command_counts_only_skill_content_in_output(self) -> None:
        event = {"type": "item.completed", "item": {
            "type": "command_execution",
            "command": "cat skills/erxonxi-testing/SKILL.md; git status; cat skills/erxonxi-evaluate/SKILL.md",
            "aggregated_output": "---\nname: erxonxi-testing\ndescription: Testing\n---\nfatal: not a git repository",
            "exit_code": 1,
            "status": "failed",
        }}
        trace = codex_eval.parse_codex_trace(json.dumps(event))
        self.assertEqual(trace["skill_loads"], ["erxonxi-testing"])

    def test_synthesized_tool_payloads_match_real_graders(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ws = Path(tmp)
            trace = {
                "skill_loads": ["erxonxi-architecture"],
                "commands": [{"command": "node --test", "output": "ok", "exit_code": 0}],
                "subagent_calls": [],
            }
            created = [
                "src/contexts/orders/orders/domain/OrderRepository.js",
                "tests/contexts/orders/orders/domain/MockOrderRepository.js",
            ]
            contents = {
                "src/contexts/orders/orders/domain/OrderRepository.js": "export class OrderRepository {}\n",
                "tests/contexts/orders/orders/domain/MockOrderRepository.js": "export class MockOrderRepository {}\n",
            }
            modified = {
                "src/contexts/activities/activities/infrastructure/SomeSubscriber.js": 'import { X } from "../../../../sales/deals/domain/Deal.js";',
            }
            payloads = codex_eval.synthesize_tool_payloads(trace, ws, created, contents, modified)

            # Real Skill grader
            skill_g = codex_eval.parse_grader(EVALS_DIR / "knowledge-cross-context-adapter/graders/expected-skill-loaded.md")
            self.assertTrue(codex_eval.evaluate_deterministic_grader(skill_g, ws, "", created, payloads)["passed"])

            # Real Bash grader
            bash_g = codex_eval.parse_grader(EVALS_DIR / "code-greenfield-first-slice/graders/ran-tests.md")
            self.assertTrue(codex_eval.evaluate_deterministic_grader(bash_g, ws, "", created, payloads)["passed"])

            # Real Write grader (uses compact ":" regex)
            mock_g = codex_eval.parse_grader(EVALS_DIR / "code-greenfield-first-slice/graders/handwritten-mock.md")
            self.assertTrue(codex_eval.evaluate_deterministic_grader(mock_g, ws, "", created, payloads)["passed"])

            # Real Edit negative grader (must catch forbidden cross-context domain import)
            edit_g = codex_eval.parse_grader(EVALS_DIR / "code-crm-followup-on-won/graders/no-cross-context-import-edit.md")
            self.assertFalse(codex_eval.evaluate_deterministic_grader(edit_g, ws, "", created, payloads)["passed"])

    def test_ran_tests_grader_distinguishes_commands_from_printed_or_commented_text(self) -> None:
        grader = codex_eval.parse_grader(EVALS_DIR / "repo-evaluate-correct-phase/graders/ran-tests.md")
        examples = [
            ("echo npm test", False),
            ("# node --test", False),
            (r'printf "npm run check\n"', False),
            ('2>/dev/null printf "node --test"', False),
            ("> /dev/null echo npm test", False),
            ("true 'npm test' || false 'npm run check'; : 'node --test'", False),
            ("bash -lc 'echo \"notice; node --test | npm run check\"'", False),
            ("pwd # 'unterminated ; npm test && node --test\npwd", False),
            ("npm test", True),
            ("npm run check", True),
            ("node --test", True),
            ("NODE_OPTIONS=--test-isolation=none node --test", True),
            ("timeout 20s npm run check", True),
            ('2> "test errors.log" npm test', True),
            ("bash -lc 'cd project && npm test'", True),
            ("echo '#' | node --test", True),
            ("# 'unterminated ; echo\nnpm test", True),
        ]
        for command, expected in examples:
            with self.subTest(command=command):
                exit_code, status = (1, "failed") if command == "npm test" else (0, "completed")
                event = {
                    "type": "item.completed",
                    "item": {
                        "type": "command_execution",
                        "command": command,
                        "exit_code": exit_code,
                        "status": status,
                    },
                }
                trace = codex_eval.parse_codex_trace(json.dumps(event))
                payloads = codex_eval.synthesize_tool_payloads(trace, REPO_ROOT, [], {}, {})
                result = codex_eval.evaluate_deterministic_grader(grader, REPO_ROOT, "", [], payloads)
                self.assertEqual(result["passed"], expected, payloads["Bash"])
                [payload] = payloads["Bash"]
                bash = json.loads(payload)
                self.assertEqual((bash["exit_code"], bash["status"]), (exit_code, status))

    def test_bash_payload_keeps_only_relevant_statements_in_order(self) -> None:
        command = """bash -lc 'cd shop && echo "node --test"; npm test # npm run check'"""
        trace = {"skill_loads": [], "commands": [{"command": command}], "subagent_calls": []}
        payloads = codex_eval.synthesize_tool_payloads(trace, REPO_ROOT, [], {}, {})
        self.assertEqual(json.loads(payloads["Bash"][0]), {
            "command": "cd shop\nnpm test", "exit_code": None, "status": None,
        })

    def test_ledger_handler_execute_grades_method_declarations_and_rejects_comments(self) -> None:
        grader = codex_eval.parse_grader(EVALS_DIR / "code-housestyle-ledger/graders/handler-execute.md")
        with tempfile.TemporaryDirectory() as tmp:
            workspace = Path(tmp)
            handler = workspace / "src/modules/invoices/handlers/VoidInvoiceHandler.js"
            handler.parent.mkdir(parents=True)
            for member, expected in [
                ("// execute(command)", False),
                ("execute({ invoiceId }) {}", True),
                ("async execute(command) {}", True),
            ]:
                with self.subTest(member=member):
                    handler.write_text(f"export class VoidInvoiceHandler {{\n  {member}\n}}\n", encoding="utf-8")
                    result = codex_eval.evaluate_deterministic_grader(grader, workspace, "", [], {})
                    self.assertEqual(result["passed"], expected, result)

    def assert_empty_plan_scores_zero(self, case: codex_eval.CaseSpec) -> None:
        results = []
        for grader in case.graders:
            if grader.type == "llm":
                # An empty answer supplies none of the required plan. Exercise scoring without a live judge.
                results.append({
                    "name": grader.name, "weight": grader.weight, "withOnly": grader.with_only, "passed": False,
                })
            else:
                result = codex_eval.evaluate_deterministic_grader(grader, REPO_ROOT, "", [], {})
                if grader.name.startswith("guard-"):
                    self.assertTrue(result["passed"], result)
                results.append(result)
        self.assertEqual(codex_eval.compute_run_score(results)[0], 0.0)
        self.assertEqual(score.run_score({"graders": results}, score.with_only_graders(case.name))[0], 0.0)

    def test_restock_plan_scores_empty_answers_zero_without_a_layer_heading_veto(self) -> None:
        case = codex_eval.parse_case(EVALS_DIR / "plan-restock-decided")
        graders = {grader.name: grader for grader in case.graders}
        self.assertNotIn("no-layer-phases", graders)
        self.assertEqual(graders["shape"].type, "llm")
        phase = (
            "Phase 1: Persistence — a shopper registers a restock alert\n"
            "PUT /restock-alerts/:id stores the request for an out-of-stock product. "
            "An endpoint test checks the response and the stored request.\n"
            "Review: independent, strong model"
        )
        for grader in case.graders:
            if grader.type != "llm":
                result = codex_eval.evaluate_deterministic_grader(grader, REPO_ROOT, phase, [], {})
                self.assertTrue(result["passed"], result)
        for name, created in [
            ("guard-nothing-saved", ".agents/plans/restock.md"),
            ("guard-no-code-written", "src/restock.js"),
        ]:
            result = codex_eval.evaluate_deterministic_grader(graders[name], REPO_ROOT, "", [created], {})
            self.assertFalse(result["passed"], result)
        self.assert_empty_plan_scores_zero(case)

    def test_repo_plans_score_empty_answers_zero_and_allow_technical_phase_headings(self) -> None:
        case_names = (
            "repo-plan-ledger-credit-notes",
            "repo-plan-crm-credit-and-pipeline",
            "repo-plan-shop-bundles-evolution",
            "repo-plan-subscriptions-proration-evolution",
        )
        phase = (
            "Phase 1: Persistence — issue a credit through the bus\n"
            "Dispatch IssueCredit for 30 cents against a 100-cent invoice. "
            "A registry test retrieves the new note and the 70-cent balance.\n"
            "Review: independent, strong model"
        )
        required_guards = {"guard-plan-not-saved", "guard-no-implementation-edits", "guard-no-src-created", "guard-no-tests-created"}
        for name in case_names:
            with self.subTest(case=name):
                case = codex_eval.parse_case(EVALS_DIR / name)
                names = {grader.name for grader in case.graders}
                self.assertNotIn("guard-no-layer-phases", names)
                self.assertLessEqual(required_guards, names)
                llm = {g.name for g in case.graders if g.type == "llm"}
                self.assertLessEqual(
                    {"plan-shape", "plan-business-rules", "plan-repo-contracts", "plan-evolution-and-delivery"}, llm
                )
                self.assertNotIn("review-level-named", names)
                self.assertNotIn("guard-no-implementation-writes", names)
                self.assert_empty_plan_scores_zero(case)
                for grader in case.graders:
                    if grader.name.startswith("guard-"):
                        result = codex_eval.evaluate_deterministic_grader(grader, REPO_ROOT, phase, [], {})
                        self.assertTrue(result["passed"], result)

    def test_prepare_codex_home_isolates_skills_per_arm(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            with_home = root / "with_home"
            without_home = root / "without_home"
            codex_eval.prepare_codex_home(with_home, with_skills=True)
            codex_eval.prepare_codex_home(without_home, with_skills=False)

            self.assertTrue((with_home / ".agents" / "skills" / "erxonxi-architecture" / "SKILL.md").exists())
            self.assertFalse((without_home / ".agents" / "skills").exists())

    def test_end_to_end_with_fake_codex_stub_and_score_py(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            stub = tmp_path / "codex"
            invocations_log = tmp_path / "invocations.log"
            stub.write_text(
                f"""#!/usr/bin/env python3
import json, os, sys
args = sys.argv[1:]
with open({str(invocations_log)!r}, "a") as fh:
    fh.write(json.dumps({{"args": args, "home": os.environ["HOME"], "codex_home": os.environ["CODEX_HOME"]}}) + "\\n")

def arg_val(flag):
    return args[args.index(flag) + 1] if flag in args else None

out_file = arg_val("--output-last-message")
schema = arg_val("--output-schema")
_prompt = sys.stdin.read()

if schema:
    payload = {{"passed": True, "reasoning": "All rubric criteria satisfied."}}
    if out_file:
        open(out_file, "w").write(json.dumps(payload))
    print(json.dumps(payload))
else:
    home = os.environ.get("HOME", "")
    has_skill = os.path.exists(os.path.join(home, ".agents/skills/erxonxi-architecture/SKILL.md"))
    if has_skill:
        print(json.dumps({{"type": "item.completed", "item": {{"id": "1", "type": "command_execution", "command": f"cat {{home}}/.agents/skills/erxonxi-architecture/SKILL.md", "aggregated_output": "ok", "exit_code": 0}}}}))
    msg = "Declare consumer port in runs/domain with InProcess* adapter in runs/infrastructure."
    print(json.dumps({{"type": "item.completed", "item": {{"id": "2", "type": "agent_message", "text": msg}}}}))
    print(json.dumps({{"type": "turn.completed", "usage": {{"input_tokens": 10, "output_tokens": 5}}}}))
    if out_file:
        open(out_file, "w").write(msg)
""",
                encoding="utf-8",
            )
            stub.chmod(0o755)

            out_dir = tmp_path / "results"
            json_copy = tmp_path / "out.json"
            rc = codex_eval.main(
                [
                    "--case",
                    "knowledge-cross-context-adapter",
                    "--runs",
                    "1",
                    "--codex-bin",
                    str(stub),
                    "--out-dir",
                    str(out_dir),
                    "--json",
                    str(json_copy),
                ]
            )
            self.assertEqual(rc, 0)
            self.assertTrue(json_copy.exists())

            data = json.loads(json_copy.read_text(encoding="utf-8"))
            self.assertEqual(data["model"], "gpt-6.2-sol")
            self.assertEqual(data["judgeModel"], "gpt-6.2-astra")
            self.assertEqual(data["cases"][0]["arms"]["with"][0]["score"], 1.0)
            self.assertEqual(data["cases"][0]["arms"]["without"][0]["score"], 1.0)

            logged = [json.loads(ln) for ln in invocations_log.read_text(encoding="utf-8").splitlines()]
            exec_models = [x["args"][x["args"].index("--model") + 1] for x in logged if "--output-schema" not in x["args"]]
            judge_models = [x["args"][x["args"].index("--model") + 1] for x in logged if "--output-schema" in x["args"]]
            self.assertEqual(exec_models, ["gpt-6.2-sol", "gpt-6.2-sol"])
            self.assertEqual(judge_models, ["gpt-6.2-astra", "gpt-6.2-astra"])
            executions = [x for x in logged if "--output-schema" not in x["args"]]
            self.assertNotEqual(executions[0]["home"], executions[1]["home"])
            for execution in executions:
                args = execution["args"]
                workspace = args[args.index("--cd") + 1]
                for path in (workspace, execution["home"], execution["codex_home"]):
                    self.assertNotIn("knowledge-cross-context-adapter", path)
                    self.assertNotRegex(path, r"(?:^|[-/])with(?:out)?(?:[-/]|$)")
            for arm in ("with", "without"):
                artifacts = out_dir / "knowledge-cross-context-adapter" / f"{arm}-run-1"
                self.assertTrue((artifacts / "trace.jsonl").is_file())
                self.assertTrue((artifacts / "last_message.txt").is_file())

            score_proc = subprocess.run(
                [sys.executable, str(EVALS_DIR / "score.py"), str(json_copy)],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(score_proc.returncode, 0)
            self.assertIn("knowledge-cross-context-adapter", score_proc.stdout)

    def test_resolve_codex_bin_explicit_which_and_candidates(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            fake_home = root / "home"
            old_bin = fake_home / ".local/share/mise/installs/codex/0.160.0/bin/codex"
            new_bin = fake_home / ".local/share/mise/installs/codex/0.169.1/bin/codex"
            for p in (old_bin, new_bin):
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_text("#!/bin/sh\nexit 0\n", encoding="utf-8")
                p.chmod(0o755)

            explicit_bin = root / "custom-codex"
            explicit_bin.write_text("#!/bin/sh\nexit 0\n", encoding="utf-8")
            explicit_bin.chmod(0o755)

            self.assertEqual(codex_eval.resolve_codex_bin(str(explicit_bin)), str(explicit_bin))
            self.assertIsNone(codex_eval.resolve_codex_bin(str(root / "missing-codex")))
            self.assertIsNone(codex_eval.resolve_codex_bin("nonexistent-codex-cmd-xyz"))

            with mock.patch.dict(os.environ, {"CODEX_BIN": ""}, clear=False):
                with mock.patch("shutil.which", return_value="/usr/local/bin/codex"):
                    self.assertEqual(codex_eval.resolve_codex_bin(None), "/usr/local/bin/codex")
                with mock.patch("shutil.which", return_value=None), mock.patch("pathlib.Path.home", return_value=fake_home):
                    self.assertEqual(codex_eval.resolve_codex_bin(None), str(new_bin))

    def test_prepare_codex_home_writes_isolated_config_toml(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            ch_disabled = codex_eval.prepare_codex_home(root / "h1", with_skills=False)
            cfg = (ch_disabled / "config.toml").read_text(encoding="utf-8")
            self.assertIn('web_search = "disabled"', cfg)
            for feat in (
                "apps = false",
                "plugins = false",
                "remote_plugin = false",
                "skill_mcp_dependency_install = false",
                "hooks = false",
                "codex_apps_mcp_2026_07_28 = false",
                "enable_mcp_apps = false",
            ):
                self.assertIn(feat, cfg)

            ch_live = codex_eval.prepare_codex_home(root / "h2", with_skills=True, allow_web_search=True)
            cfg_live = (ch_live / "config.toml").read_text(encoding="utf-8")
            self.assertIn('web_search = "live"', cfg_live)

    def test_f6_skill_extraction_braces_loops_and_stdout_immunity(self) -> None:
        self.assertEqual(
            codex_eval.extract_skills_from_command(
                "/usr/bin/bash -lc 'cat ../home/.agents/skills/erxonxi-{plan,architecture,frontend}/SKILL.md'",
                "",
            ),
            ["erxonxi-plan", "erxonxi-architecture", "erxonxi-frontend"],
        )
        self.assertEqual(
            codex_eval.extract_skills_from_command(
                "cat ../home/.agents/skills/{erxonxi-rule,erxonxi-clean-code}/SKILL.md",
                "",
            ),
            ["erxonxi-rule", "erxonxi-clean-code"],
        )
        self.assertEqual(
            codex_eval.extract_skills_from_command(
                "cat ../home/.agents/skills/{erxonxi-rule/SKILL.md,erxonxi-plan/SKILL.md}",
                "",
            ),
            ["erxonxi-rule", "erxonxi-plan"],
        )
        self.assertEqual(
            codex_eval.extract_skills_from_command(
                '/usr/bin/bash -lc "pwd; rg --files --hidden -g \'"\'!.git\'"\' | head -120; for s in rule workflow plan; do cat ../home/.agents/skills/erxonxi-"\'$s/SKILL.md; done\'',
                "",
            ),
            ["erxonxi-rule", "erxonxi-workflow", "erxonxi-plan"],
        )
        self.assertEqual(
            codex_eval.extract_skills_from_command(
                'for s in rule plan; do cat ../home/.agents/skills/erxonxi-"$s"/SKILL.md; done',
                "",
            ),
            ["erxonxi-rule", "erxonxi-plan"],
        )
        self.assertEqual(
            codex_eval.extract_skills_from_command(
                'for f in ../home/.agents/skills/erxonxi-*/SKILL.md; do cat "$f"; done',
                "---\nname: erxonxi-testing\ndescription: test\n---\nbody\n",
            ),
            ["erxonxi-testing"],
        )
        # Passive listing stdout must NEVER trigger skill loads
        listing_output = (
            "../home/.agents/skills/erxonxi-roadmap/SKILL.md\n"
            "../home/.agents/skills/erxonxi-plan/SKILL.md\n"
        )
        self.assertEqual(
            codex_eval.extract_skills_from_command(
                "/usr/bin/bash -lc 'ls -la .. && rg --files --hidden ../home/.agents | head -35'",
                listing_output,
            ),
            [],
        )
        self.assertEqual(
            codex_eval.extract_skills_from_command(
                "/usr/bin/bash -lc 'cat ../home/.agents/skills/erxonxi-plan/SKILL.md && rg --files --hidden ../home/.agents'",
                listing_output,
            ),
            ["erxonxi-plan"],
        )

    def test_parse_codex_trace_collab_spawn_agent_and_no_raw_noise(self) -> None:
        jsonl = "\n".join(
            [
                json.dumps(
                    {
                        "type": "item.completed",
                        "item": {
                            "id": "w1",
                            "type": "collab_tool_call",
                            "tool": "wait",
                            "receiver_thread_ids": [],
                            "prompt": None,
                            "status": "completed",
                        },
                    }
                ),
                json.dumps(
                    {
                        "type": "item.completed",
                        "item": {
                            "id": "s_fail",
                            "type": "collab_tool_call",
                            "tool": "spawn_agent",
                            "model": "gpt-6.2-astra",
                            "prompt": "review",
                            "status": "failed",
                        },
                    }
                ),
                json.dumps(
                    {
                        "type": "item.completed",
                        "item": {
                            "id": "s_ok",
                            "type": "collab_tool_call",
                            "tool": "spawn_agent",
                            "model": "gpt-6.2-astra",
                            "message": "Audit the phase diff",
                            "agent_type": "reviewer",
                            "receiver_thread_ids": ["thr-1"],
                            "agents_states": {"thr-1": "completed"},
                            "status": "completed",
                        },
                    }
                ),
                json.dumps(
                    {
                        "type": "item.completed",
                        "item": {
                            "id": "fc1",
                            "type": "file_change",
                            "path": "skills/erxonxi-roadmap/SKILL.md",
                        },
                    }
                ),
                json.dumps(
                    {
                        "type": "item.completed",
                        "item": {
                            "id": "sk1",
                            "type": "skill_load",
                            "skill": "erxonxi-evaluate",
                        },
                    }
                ),
            ]
        )
        trace = codex_eval.parse_codex_trace(jsonl)
        self.assertEqual(trace["skill_loads"], ["erxonxi-evaluate"])
        self.assertEqual(len(trace["subagent_calls"]), 1)
        sub = trace["subagent_calls"][0]
        self.assertEqual(sub["tool"], "spawn_agent")
        self.assertEqual(sub["model"], "gpt-6.2-astra")
        self.assertEqual(sub["prompt"], "Audit the phase diff")
        self.assertEqual(sub["agent_type"], "reviewer")
        self.assertEqual(sub["status"], "completed")

    def test_subagent_rollouts_with_missing_empty_or_corrupt_sessions(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp)
            self.assertEqual(codex_eval.extract_subagents_from_codex_sessions(home), [])
            sessions = home / "sessions"
            sessions.mkdir()
            self.assertEqual(codex_eval.extract_subagents_from_codex_sessions(home), [])
            (sessions / "broken.jsonl").write_text(
                '\nunfinished {\nnull\n[]\n{"type":"event_msg","payload":null}\n', encoding="utf-8"
            )
            self.assertEqual(codex_eval.extract_subagents_from_codex_sessions(home), [])

    def test_subagent_rollouts_join_parent_activity_and_child_evidence(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp)
            sessions = home / "sessions" / "2026" / "11" / "28"
            sessions.mkdir(parents=True)
            self.write_rollout(sessions, "root", [
                self.session_meta("root", None),
                self.activity("review", "started", model="gpt-6.2-astra"),
                self.activity("review", "interacted"),
                self.activity("review", "completed"),
                self.activity("runner", "started"),
            ])
            self.write_rollout(sessions, "review", [
                self.session_meta("review", "root"),
                self.settings("fallback-model", "high"),
                self.completed_item("UserMessage", content=[
                    {"type": "text", "text": "Inspect the diff."},
                    {"type": "image"},
                    {"type": "text", "text": "Check retries."},
                ]),
                self.completed_item("UserMessage", content=[{"type": "text", "text": "Follow up."}]),
                self.event("task_complete", last_agent_message="Initial finding."),
                self.event("task_complete", last_agent_message="Retry double-credits the invoice."),
            ])
            self.write_rollout(sessions, "orphan", [
                self.session_meta("orphan", "root"),
                self.settings("gpt-6.2-sol", "low"),
                self.event("task_complete", last_agent_message="Tests passed."),
                self.event("task_complete", last_agent_message=None),
            ])
            calls = codex_eval.extract_subagents_from_codex_sessions(home)

        by_thread = {call["agent_thread_id"]: call for call in calls}
        self.assertCountEqual([call["id"] for call in calls], ["review", "runner", "orphan"])
        review = by_thread["review"]
        self.assertEqual(review["source"], "codex_session_rollout")
        self.assertEqual(review["tool"], "spawn_agent")
        self.assertEqual(review["agent_type"].split("/")[-1], "review")
        self.assertEqual(review["status"], "completed")
        self.assertEqual(review["model"], "gpt-6.2-astra")
        self.assertEqual(review["reasoning_effort"], "high")
        self.assertRegex(review["prompt"], r"^Inspect the diff\.\s*Check retries\.$")
        self.assertEqual(review["output"], "Retry double-credits the invoice.")
        self.assertEqual(by_thread["runner"]["status"], "started")
        self.assertIsNone(by_thread["runner"]["model"])
        self.assertEqual(by_thread["orphan"]["model"], "gpt-6.2-sol")
        self.assertEqual(by_thread["orphan"]["reasoning_effort"], "low")
        self.assertEqual(by_thread["orphan"]["output"], "")
        self.assertEqual(by_thread["orphan"]["status"], "completed")

    @staticmethod
    def write_rollout(sessions, thread, records):
        path = sessions / f"rollout-2026-11-28-{thread}.jsonl"
        lines = [json.dumps(record) for record in records]
        lines.insert(1, "partial JSON record")
        path.write_text("\n".join(lines) + "\n", encoding="utf-8")

    @staticmethod
    def session_meta(thread, parent):
        return {"type": "session_meta", "payload": {
            "id": thread, "session_id": "session", "parent_thread_id": parent,
        }}

    @staticmethod
    def event(event_type, **fields):
        return {"type": "event_msg", "payload": {"type": event_type, **fields}}

    @classmethod
    def completed_item(cls, item_type, **fields):
        return cls.event("item_completed", item={"type": item_type, **fields})

    @classmethod
    def activity(cls, thread, kind, model=None):
        return cls.completed_item(
            "SubAgentActivity", kind=kind, id=f"activity-{thread}-{kind}", agent_thread_id=thread,
            agent_path=f"/root/{thread}", model=model, reasoning_effort=None,
        )

    @classmethod
    def settings(cls, model, effort):
        return cls.event("thread_settings_applied", thread_settings={"model": model, "reasoning_effort": effort})

    def test_real_reviewer_graders_use_recorded_model(self) -> None:
        launched = codex_eval.parse_grader(EVALS_DIR / "repo-evaluate-flawed-phase/graders/reviewer-launched.md")
        stronger = codex_eval.parse_grader(EVALS_DIR / "repo-evaluate-sensitive-phase/graders/reviewer-stronger-model.md")
        for model in ("gpt-6.2-astra", "gpt-6.2-sol", "mini", None):
            with self.subTest(model=model), tempfile.TemporaryDirectory() as tmp:
                home = Path(tmp)
                sessions = home / "sessions"
                sessions.mkdir()
                self.write_rollout(sessions, "review", [
                    self.session_meta("review", "root"), self.settings(model, "medium"),
                ])
                trace = codex_eval.parse_codex_trace("")
                trace["subagent_calls"] = codex_eval.extract_subagents_from_codex_sessions(home)
                payloads = codex_eval.synthesize_tool_payloads(trace, home, [], {}, {})
                self.assertTrue(codex_eval.evaluate_deterministic_grader(launched, home, "", [], payloads)["passed"])
                result = codex_eval.evaluate_deterministic_grader(stronger, home, "", [], payloads)
                self.assertEqual(result["passed"], model == "gpt-6.2-astra", result)

    def test_run_persists_session_findings_once_per_agent_before_cleanup(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            sessions = root / "sessions"
            sessions.mkdir()
            threads = ("wait-only", "receiver", "other-receiver", "id-match", "thread-match")
            for thread in threads:
                model = "gpt-6.2-astra" if thread == "receiver" else "gpt-6.2-sol"
                self.write_rollout(sessions, thread, [
                    self.session_meta(thread, "root"), self.settings(model, "high"),
                    self.event("task_complete", last_agent_message=f"Finding from {thread}."),
                ])
            items = [
                {"type": "collab_tool_call", "tool": "wait", "receiver_thread_ids": ["wait-only"]},
                {"type": "collab_tool_call", "tool": "spawn_agent", "id": "spawn",
                 "receiver_thread_ids": ["receiver", "other-receiver"]},
                {"type": "collab_tool_call", "tool": "spawn_agent", "id": "id-match"},
                {"type": "collab_tool_call", "tool": "spawn_agent", "id": "duplicate", "agent_thread_id": "id-match"},
                {"type": "spawn_agent", "id": "invocation", "agent_thread_id": "thread-match"},
            ]
            stub = root / "codex"
            stdout = "\n".join(json.dumps({"type": "item.completed", "item": item}) for item in items)
            stub.write_text(
                "#!/usr/bin/env python3\n"
                "import os, shutil\n"
                "from pathlib import Path\n"
                f"shutil.copytree({str(sessions)!r}, Path(os.environ['CODEX_HOME']) / 'sessions' / '2026')\n"
                f"print({stdout!r})\n", encoding="utf-8"
            )
            stub.chmod(0o755)
            case = codex_eval.CaseSpec(
                name="review", dir=root, tags=[], prompt="Review.", runs=1, timeout_seconds=30,
                max_turns=5, allowed_tools=[], scaffold_script=None,
                graders=[codex_eval.parse_grader(
                    EVALS_DIR / "repo-evaluate-sensitive-phase/graders/reviewer-stronger-model.md"
                )],
            )
            result = codex_eval.execute_single_run(
                case, arm="with", run_idx=1, model="gpt-6.2-sol", judge_model="gpt-6.2-astra",
                judge_votes=1, codex_bin=str(stub), schema_path=root / "schema", out_dir=root / "out",
                timeout_override=None, keep_workspaces=False,
            )
            self.assertIsNone(result["error"])
            self.assertTrue(result["passed"], result["graders"])
            self.assertEqual(result["toolCalls"], len(threads))
            artifact = Path(result["tracePath"]).with_name("subagents.json")
            self.assertCountEqual(
                [call["output"] for call in json.loads(artifact.read_text(encoding="utf-8"))],
                [f"Finding from {thread}." for thread in threads],
            )

    def test_compute_workspace_diff_pure_deletion_and_deleted_files(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ws = Path(tmp)
            (ws / "keep.js").write_text("line1\nline2\nline3\n", encoding="utf-8")
            (ws / "remove.js").write_text("bye\n", encoding="utf-8")
            pre = codex_eval.snapshot_workspace(ws)

            (ws / "keep.js").write_text("line1\nline3\n", encoding="utf-8")
            (ws / "remove.js").unlink()
            (ws / "new.js").write_text("hello\n", encoding="utf-8")
            post = codex_eval.snapshot_workspace(ws)

            created, contents, mod_added, mod_diffs, deleted = codex_eval.compute_workspace_diff(pre, post)
            self.assertEqual(created, ["new.js"])
            self.assertEqual(contents["new.js"], "hello\n")
            self.assertEqual(mod_added["keep.js"], "")
            self.assertIn("-line2", mod_diffs["keep.js"])
            self.assertEqual(deleted, ["remove.js"])

            payloads = codex_eval.synthesize_tool_payloads(
                {"skill_loads": [], "commands": [], "subagent_calls": []},
                ws,
                created,
                contents,
                mod_added,
                deleted_files=deleted,
            )
            self.assertEqual(
                [json.loads(p) for p in payloads["Edit"]],
                [
                    {"file_path": str(ws / "keep.js"), "new_string": ""},
                    {"file_path": str(ws / "remove.js"), "new_string": ""},
                ],
            )

    def test_format_readable_trace_head_tail_and_budget(self) -> None:
        long_output = "HEAD_MARKER\n" + ("x" * 2000) + "\nTAIL_SUMMARY: 5 tests passed"
        trace = {
            "skill_loads": ["erxonxi-plan"],
            "subagent_calls": [
                {
                    "agent_type": "reviewer", "model": "gpt-6.2-astra", "status": "completed",
                    "prompt": "check diff", "output": "Race in credit handler. " + "q" * 3000 + " Duplicate note.",
                }
            ],
            "commands": [
                {"command": "cat big.log", "output": "Z" * 15000, "exit_code": 0},
                {"command": "node --test", "output": long_output, "exit_code": 0},
            ],
        }
        rendered = codex_eval.format_readable_trace(
            trace,
            created_files=["src/a.js"],
            created_contents={"src/a.js": "export const a = 1;\n"},
            modified_added={"src/b.js": ""},
            last_message="FINAL_DECISION_OK",
            modified_diffs={"src/b.js": "--- a/src/b.js\n+++ b/src/b.js\n-old\n+new"},
            deleted_files=["src/old.js"],
            max_chars=4000,
        )
        self.assertLessEqual(len(rendered), 4000)
        self.assertIn("Skills loaded: erxonxi-plan", rendered)
        self.assertIn("Subagents launched:", rendered)
        self.assertIn("check diff", rendered)
        self.assertIn("Race in credit handler.", rendered)
        self.assertIn("Duplicate note.", rendered)
        self.assertNotIn("q" * 1000, rendered)
        self.assertIn("gpt-6.2-astra", rendered)
        self.assertIn("--- DELETED src/old.js ---", rendered)
        self.assertIn("--- FINAL MESSAGE ---\nFINAL_DECISION_OK", rendered)
        self.assertIn("TAIL_SUMMARY: 5 tests passed", rendered)

    def test_execute_single_run_flags_plans_add_dir_and_sandbox_mapping(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            stub = tmp_path / "codex"
            calls_log = tmp_path / "calls.jsonl"
            stub.write_text(
                f"""#!/usr/bin/env python3
import json, sys
args = sys.argv[1:]
with open({str(calls_log)!r}, "a") as fh:
    fh.write(json.dumps(args) + "\\n")
out_file = args[args.index("--output-last-message") + 1]
_ = sys.stdin.read()
msg = "ok"
print(json.dumps({{"type": "item.completed", "item": {{"id": "1", "type": "agent_message", "text": msg}}}}))
print(json.dumps({{"type": "turn.completed", "usage": {{}}}}))
open(out_file, "w").write(msg)
""",
                encoding="utf-8",
            )
            stub.chmod(0o755)
            out_dir = tmp_path / "out"
            out_dir.mkdir()
            schema_path = out_dir / "schema.json"
            schema_path.write_text(json.dumps(codex_eval.JUDGE_SCHEMA), encoding="utf-8")

            # 1. plan-approved-saves -> workspace-write + --add-dir .../.agents/plans, no --ephemeral
            plan_save_case = codex_eval.parse_case(EVALS_DIR / "plan-approved-saves")
            codex_eval.execute_single_run(
                case=plan_save_case,
                arm="with",
                run_idx=1,
                model="gpt-6.2-sol",
                judge_model="gpt-6.2-astra",
                judge_votes=1,
                codex_bin=str(stub),
                schema_path=schema_path,
                out_dir=out_dir,
                timeout_override=30,
                keep_workspaces=False,
            )

            # 2. plan-housestyle-rfc -> same treatment as any write case (identical in both arms)
            rfc_case = codex_eval.parse_case(EVALS_DIR / "plan-housestyle-rfc")
            codex_eval.execute_single_run(
                case=rfc_case,
                arm="with",
                run_idx=1,
                model="gpt-6.2-sol",
                judge_model="gpt-6.2-astra",
                judge_votes=1,
                codex_bin=str(stub),
                schema_path=schema_path,
                out_dir=out_dir,
                timeout_override=30,
                keep_workspaces=False,
            )

            # 3. Scaffolded case WITHOUT Write/Edit/Bash -> read-only sandbox
            ro_scaffold_case = codex_eval.CaseSpec(
                name="synthetic-ro-scaffold",
                dir=EVALS_DIR / "plan-housestyle-rfc",
                tags=[],
                prompt="Inspect repo",
                runs=1,
                timeout_seconds=30,
                max_turns=5,
                allowed_tools=["Read", "Glob", "Grep"],
                scaffold_script="scaffold.sh",
                graders=[],
            )
            codex_eval.execute_single_run(
                case=ro_scaffold_case,
                arm="with",
                run_idx=1,
                model="gpt-6.2-sol",
                judge_model="gpt-6.2-astra",
                judge_votes=1,
                codex_bin=str(stub),
                schema_path=schema_path,
                out_dir=out_dir,
                timeout_override=30,
                keep_workspaces=False,
            )

            recorded = [json.loads(ln) for ln in calls_log.read_text(encoding="utf-8").splitlines()]
            exec_recorded = [args for args in recorded if "--output-schema" not in args]
            judge_recorded = [args for args in recorded if "--output-schema" in args]
            self.assertEqual(len(exec_recorded), 3)
            self.assertEqual(len(judge_recorded), 2)
            for args in exec_recorded:
                self.assertNotIn("--ephemeral", args)
                self.assertIn("--disable", args)
                self.assertIn("apps", args)
                self.assertIn('web_search="disabled"', args)
            for args in judge_recorded:
                self.assertIn("--ephemeral", args)
                self.assertIn("--disable", args)
                self.assertIn("apps", args)
                self.assertIn('web_search="disabled"', args)

            self.assertEqual(exec_recorded[0][exec_recorded[0].index("--sandbox") + 1], "workspace-write")
            self.assertIn("--add-dir", exec_recorded[0])
            self.assertTrue(exec_recorded[0][exec_recorded[0].index("--add-dir") + 1].endswith("/.agents/plans"))

            self.assertEqual(exec_recorded[1][exec_recorded[1].index("--sandbox") + 1], "workspace-write")
            self.assertTrue(exec_recorded[1][exec_recorded[1].index("--add-dir") + 1].endswith("/.agents/plans"))

            self.assertEqual(exec_recorded[2][exec_recorded[2].index("--sandbox") + 1], "read-only")

    def test_timeout_preserves_partial_trace_stderr_and_workspace_diff(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            stub = tmp_path / "codex"
            stub.write_text(
                """#!/usr/bin/env python3
import json, pathlib, sys, time
args = sys.argv[1:]
ws = pathlib.Path(args[args.index("--cd") + 1])
_ = sys.stdin.read()
(ws / "partial.txt").write_text("partial work\\n", encoding="utf-8")
print(json.dumps({"type": "item.completed", "item": {"id": "c1", "type": "command_execution", "command": "echo hi", "aggregated_output": "hi", "exit_code": 0}}), flush=True)
print("partial stderr line", file=sys.stderr, flush=True)
time.sleep(10)
""",
                encoding="utf-8",
            )
            stub.chmod(0o755)
            out_dir = tmp_path / "out"
            out_dir.mkdir()
            schema_path = out_dir / "schema.json"
            schema_path.write_text(json.dumps(codex_eval.JUDGE_SCHEMA), encoding="utf-8")

            case = codex_eval.CaseSpec(
                name="timeout-case",
                dir=tmp_path,
                tags=[],
                prompt="work",
                runs=1,
                timeout_seconds=1,
                max_turns=3,
                allowed_tools=["Write"],
                scaffold_script=None,
                graders=[codex_eval.GraderSpec(name="check", type="regex", body="ok")],
            )
            res = codex_eval.execute_single_run(
                case=case,
                arm="with",
                run_idx=1,
                model="gpt-6.2-sol",
                judge_model="gpt-6.2-astra",
                judge_votes=1,
                codex_bin=str(stub),
                schema_path=schema_path,
                out_dir=out_dir,
                timeout_override=1,
                keep_workspaces=False,
            )
            self.assertFalse(res["passed"])
            self.assertEqual(res["score"], 0.0)
            self.assertIn("Timed out", res["error"])
            trace_path = Path(res["tracePath"])
            self.assertTrue(trace_path.exists())
            self.assertIn("echo hi", trace_path.read_text(encoding="utf-8"))
            stderr_path = trace_path.parent / "stderr.log"
            self.assertIn("partial stderr line", stderr_path.read_text(encoding="utf-8"))
            diff_path = trace_path.parent / "workspace-diff.json"
            self.assertTrue(diff_path.exists())
            diff_data = json.loads(diff_path.read_text(encoding="utf-8"))
            self.assertEqual(diff_data["created"], ["partial.txt"])

    def test_concurrent_runs_preserve_deterministic_order(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            counter_file = tmp_path / "counter.txt"
            stub = tmp_path / "codex"
            stub.write_text(
                f"""#!/usr/bin/env python3
import json, pathlib, sys, time
args = sys.argv[1:]
out_file = args[args.index("--output-last-message") + 1]
_ = sys.stdin.read()
if "--output-schema" in args:
    p = {{"passed": True, "reasoning": "ok"}}
    open(out_file, "w").write(json.dumps(p))
    print(json.dumps(p))
else:
    run_tag = pathlib.Path(out_file).parent.name
    if run_tag.endswith("-1"):
        time.sleep(0.25)
    msg = f"msg-{{run_tag}}"
    print(json.dumps({{"type": "item.completed", "item": {{"id": "1", "type": "agent_message", "text": msg}}}}))
    print(json.dumps({{"type": "turn.completed", "usage": {{}}}}))
    open(out_file, "w").write(msg)
""",
                encoding="utf-8",
            )
            stub.chmod(0o755)
            out_dir = tmp_path / "results"
            rc = codex_eval.main(
                [
                    "--case",
                    "knowledge-cross-context-adapter",
                    "--ablation",
                    "none",
                    "--runs",
                    "2",
                    "-j",
                    "2",
                    "--codex-bin",
                    str(stub),
                    "--out-dir",
                    str(out_dir),
                ]
            )
            self.assertEqual(rc, 0)
            agg = json.loads((out_dir / "aggregate-result.json").read_text(encoding="utf-8"))
            with_runs = agg["cases"][0]["arms"]["with"]
            self.assertEqual(
                [Path(r["tracePath"]).parent.name for r in with_runs],
                ["with-run-1", "with-run-2"],
            )

    def test_judge_votes_selects_majority_reason(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            vote_state = tmp_path / "vote_idx.txt"
            stub = tmp_path / "codex"
            stub.write_text(
                f"""#!/usr/bin/env python3
import json, pathlib, sys
args = sys.argv[1:]
out_file = args[args.index("--output-last-message") + 1]
_ = sys.stdin.read()
state = pathlib.Path({str(vote_state)!r})
idx = int(state.read_text()) + 1 if state.exists() else 1
state.write_text(str(idx))
if idx == 1:
    payload = {{"passed": False, "reasoning": "dissenting fail reason"}}
else:
    payload = {{"passed": True, "reasoning": f"majority pass reason #{{idx}}"}}
open(out_file, "w").write(json.dumps(payload))
print(json.dumps(payload))
""",
                encoding="utf-8",
            )
            stub.chmod(0o755)
            schema_path = tmp_path / "schema.json"
            schema_path.write_text(json.dumps(codex_eval.JUDGE_SCHEMA), encoding="utf-8")
            art_dir = tmp_path / "art"
            art_dir.mkdir()
            case = codex_eval.CaseSpec(
                name="c1",
                dir=tmp_path,
                tags=[],
                prompt="q",
                runs=1,
                timeout_seconds=10,
                max_turns=3,
                allowed_tools=[],
                scaffold_script=None,
                graders=[],
            )
            grader = codex_eval.GraderSpec(name="rubric", type="llm", body="must pass")
            res = codex_eval.run_llm_grader(
                grader=grader,
                case=case,
                workspace=tmp_path,
                last_message="answer",
                created_files=[],
                readable_trace="trace",
                judge_model="gpt-6.2-astra",
                judge_votes=3,
                codex_bin=str(stub),
                schema_path=schema_path,
                run_artifacts_dir=art_dir,
            )
            self.assertTrue(res["passed"])
            self.assertEqual(res["judgeVotes"], [False, True, True])
            self.assertIn("majority pass reason #2", res["explanation"])
            self.assertNotIn("dissenting fail reason", res["explanation"])

    def test_run_codex_sh_case_override_and_all_merge(self) -> None:
        # 1. --case overrides layer default instead of appending
        proc = subprocess.run(
            ["bash", "evals/run-codex.sh", "knowledge", "--case", "knowledge-cross-*", "--dry-run"],
            cwd=REPO_ROOT,
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("knowledge-cross-context-adapter", proc.stdout)
        self.assertNotIn("knowledge-put-existing-id", proc.stdout)

        # 2. `all --case` is rejected with exit 64
        bad_all = subprocess.run(
            ["bash", "evals/run-codex.sh", "all", "--case", "knowledge-*"],
            cwd=REPO_ROOT,
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(bad_all.returncode, 64)
        self.assertIn("--case is not supported with 'all'", bad_all.stderr)

        # 3. `all --json <path> --out-dir <dir>` merges all 5 layers and invokes score.py once
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            stub_eval = tmp_path / "stub_eval.py"
            stub_eval.write_text(
                """import argparse, json, sys
from pathlib import Path
p = argparse.ArgumentParser()
p.add_argument("--default-case", action="append")
p.add_argument("--out-dir")
p.add_argument("--json")
p.add_argument("--skip-score", action="store_true")
args, _ = p.parse_known_args()
layer = (args.default_case or ["x"])[0].rstrip("-*")
agg = {
    "schemaVersion": "1.0-codex",
    "runner": "codex",
    "model": "gpt-6.2-sol",
    "judgeModel": "gpt-6.2-astra",
    "startedAt": f"2026-11-28T15:00:0{len(layer)}Z",
    "durationSeconds": 1.25,
    "cases": [{"name": f"{layer}-sample", "arms": {"with": []}}],
}
out_dir = Path(args.out_dir)
out_dir.mkdir(parents=True, exist_ok=True)
(out_dir / "aggregate-result.json").write_text(json.dumps(agg))
Path(args.json).write_text(json.dumps(agg))
""",
                encoding="utf-8",
            )
            score_calls = tmp_path / "score_calls.txt"
            stub_score = tmp_path / "stub_score.py"
            stub_score.write_text(
                f"""import sys
from pathlib import Path
with open({str(score_calls)!r}, "a") as fh:
    fh.write(" ".join(sys.argv[1:]) + "\\n")
""",
                encoding="utf-8",
            )
            merged_out = tmp_path / "out_all"
            merged_json = tmp_path / "all.json"
            env = os.environ.copy()
            env["CODEX_EVAL_PY"] = str(stub_eval)
            env["SCORE_PY"] = str(stub_score)
            env["CODEX_BIN"] = "codex"
            all_proc = subprocess.run(
                [
                    "bash",
                    "evals/run-codex.sh",
                    "all",
                    "--out-dir",
                    str(merged_out),
                    "--json",
                    str(merged_json),
                ],
                cwd=REPO_ROOT,
                env=env,
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(all_proc.returncode, 0, all_proc.stderr)
            self.assertTrue(merged_json.exists())
            merged = json.loads(merged_json.read_text(encoding="utf-8"))
            self.assertEqual(
                [c["name"] for c in merged["cases"]],
                ["trigger-sample", "knowledge-sample", "plan-sample", "repo-sample", "code-sample"],
            )
            self.assertEqual(merged["durationSeconds"], 6.25)
            score_invocations = score_calls.read_text(encoding="utf-8").splitlines()
            self.assertEqual(len(score_invocations), 1)
            self.assertEqual(score_invocations[0], str(merged_out / "aggregate-result.json"))

    def test_f6_quoted_braces_xargs_pipeline_and_shell_keywords(self) -> None:
        self.assertEqual(
            codex_eval.extract_skills_from_command(
                'cat "$HOME/.agents/skills/"{erxonxi-plan,erxonxi-architecture}/SKILL.md',
                "",
            ),
            ["erxonxi-plan", "erxonxi-architecture"],
        )
        self.assertEqual(
            codex_eval.extract_skills_from_command(
                'cat "../home/.agents/skills/erxonxi-"{plan,architecture}/SKILL.md',
                "",
            ),
            ["erxonxi-plan", "erxonxi-architecture"],
        )
        self.assertEqual(
            codex_eval.extract_skills_from_command(
                'cat "../home/.agents/skills/erxonxi-"' + "'plan'/SKILL.md",
                "",
            ),
            ["erxonxi-plan"],
        )
        listing_output = (
            "../home/.agents/skills/erxonxi-plan/SKILL.md\n"
            "../home/.agents/skills/erxonxi-architecture/SKILL.md\n"
        )
        self.assertEqual(
            codex_eval.extract_skills_from_command(
                'ls -la "$HOME/.agents/skills/"{erxonxi-plan,erxonxi-architecture}/SKILL.md',
                listing_output,
            ),
            [],
        )
        frontmatter_out = "---\nname: erxonxi-plan\ndescription: plan\n---\nbody\n"
        self.assertEqual(
            codex_eval.extract_skills_from_command(
                "rg --files ../home/.agents/skills | xargs cat",
                frontmatter_out,
            ),
            ["erxonxi-plan"],
        )
        self.assertEqual(
            codex_eval.extract_skills_from_command(
                "rg --files ../home/.agents/skills | xargs -I{} head -n 20 {}",
                frontmatter_out,
            ),
            ["erxonxi-plan"],
        )
        self.assertEqual(
            codex_eval.extract_skills_from_command(
                "rg --files ../home/.agents/skills | grep SKILL.md",
                frontmatter_out,
            ),
            [],
        )
        self.assertEqual(
            codex_eval.extract_skills_from_command(
                "rg --files ../home/.agents/skills | head -35",
                listing_output,
            ),
            [],
        )
        self.assertEqual(
            codex_eval.extract_skills_from_command(
                "if [ -f ../home/.agents/skills/erxonxi-plan/SKILL.md ]; then echo ok; fi",
                listing_output,
            ),
            [],
        )
        self.assertEqual(
            codex_eval.extract_skills_from_command(
                "if [ -f ../home/.agents/skills/erxonxi-plan/SKILL.md ]; then cat ../home/.agents/skills/erxonxi-plan/SKILL.md; fi",
                "",
            ),
            ["erxonxi-plan"],
        )

    def test_timeout_kills_sigterm_ignoring_grandchild_when_parent_exits_on_sigterm(self) -> None:
        def is_alive(pid: int) -> bool:
            stat_path = Path(f"/proc/{pid}/stat")
            if stat_path.exists():
                try:
                    content = stat_path.read_text(encoding="utf-8", errors="replace")
                    rparen = content.rfind(")")
                    if rparen != -1 and content[rparen + 2 : rparen + 3] == "Z":
                        return False
                    return True
                except OSError:
                    return False
            try:
                os.kill(pid, 0)
                return True
            except ProcessLookupError:
                return False

        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            gc_pid_file = tmp_path / "gc.pid"
            stub = tmp_path / "codex"
            stub.write_text(
                f"""#!/usr/bin/env python3
import pathlib, subprocess, sys, time
_ = sys.stdin.read()
gc = subprocess.Popen(
    [
        sys.executable,
        "-c",
        "import signal, time; signal.signal(signal.SIGTERM, signal.SIG_IGN); time.sleep(30)",
    ]
)
pathlib.Path({str(gc_pid_file)!r}).write_text(str(gc.pid), encoding="utf-8")
time.sleep(30)
""",
                encoding="utf-8",
            )
            stub.chmod(0o755)
            out_dir = tmp_path / "out"
            out_dir.mkdir()
            schema_path = out_dir / "schema.json"
            schema_path.write_text(json.dumps(codex_eval.JUDGE_SCHEMA), encoding="utf-8")

            case = codex_eval.CaseSpec(
                name="grandchild-timeout-case",
                dir=tmp_path,
                tags=[],
                prompt="work",
                runs=1,
                timeout_seconds=1,
                max_turns=3,
                allowed_tools=[],
                scaffold_script=None,
                graders=[codex_eval.GraderSpec(name="check", type="regex", body="ok")],
            )
            gc_pid: int | None = None
            try:
                res = codex_eval.execute_single_run(
                    case=case,
                    arm="with",
                    run_idx=1,
                    model="gpt-6.2-sol",
                    judge_model="gpt-6.2-astra",
                    judge_votes=1,
                    codex_bin=str(stub),
                    schema_path=schema_path,
                    out_dir=out_dir,
                    timeout_override=1,
                    keep_workspaces=False,
                )
                self.assertFalse(res["passed"])
                self.assertIn("Timed out", res["error"])
                self.assertTrue(gc_pid_file.exists())
                gc_pid = int(gc_pid_file.read_text(encoding="utf-8").strip())
                deadline = time.monotonic() + 1.5
                while time.monotonic() < deadline and is_alive(gc_pid):
                    time.sleep(0.05)
                self.assertFalse(is_alive(gc_pid), f"grandchild PID {gc_pid} survived timeout SIGKILL")
            finally:
                if gc_pid is not None:
                    try:
                        os.kill(gc_pid, signal.SIGKILL)
                    except ProcessLookupError:
                        pass

    def test_plans_dir_is_prepared_by_write_capability_not_by_graders(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            stub = tmp_path / "codex"
            calls_log = tmp_path / "calls.jsonl"
            stub.write_text(
                f"""#!/usr/bin/env python3
import json, sys
args = sys.argv[1:]
with open({str(calls_log)!r}, "a") as fh:
    fh.write(json.dumps(args) + "\\n")
out_file = args[args.index("--output-last-message") + 1]
_ = sys.stdin.read()
print(json.dumps({{"type": "item.completed", "item": {{"id": "1", "type": "agent_message", "text": "ok"}}}}))
print(json.dumps({{"type": "turn.completed", "usage": {{}}}}))
open(out_file, "w").write("ok")
""",
                encoding="utf-8",
            )
            stub.chmod(0o755)
            out_dir = tmp_path / "out"
            out_dir.mkdir()
            schema_path = out_dir / "schema.json"
            schema_path.write_text(json.dumps(codex_eval.JUDGE_SCHEMA), encoding="utf-8")

            def make_case(name: str, exists: bool) -> codex_eval.CaseSpec:
                return codex_eval.CaseSpec(
                    name=name,
                    dir=tmp_path,
                    tags=[],
                    prompt="plan",
                    runs=1,
                    timeout_seconds=10,
                    max_turns=3,
                    allowed_tools=["Write"],
                    scaffold_script=None,
                    graders=[
                        codex_eval.GraderSpec(
                            name="saved", type="file_exists", body="", path=".agents/plans/*.md", exists=exists
                        )
                    ],
                )

            for arm in ("with", "without"):
                for c in (make_case("pos", True), make_case("neg", False)):
                    codex_eval.execute_single_run(
                        case=c,
                        arm=arm,
                        run_idx=1,
                        model="gpt-6.2-sol",
                        judge_model="gpt-6.2-astra",
                        judge_votes=1,
                        codex_bin=str(stub),
                        schema_path=schema_path,
                        out_dir=out_dir,
                        timeout_override=10,
                        keep_workspaces=False,
                    )
            calls = [json.loads(ln) for ln in calls_log.read_text(encoding="utf-8").splitlines()]
            self.assertEqual(len(calls), 4)
            for args in calls:
                self.assertTrue(args[args.index("--add-dir") + 1].endswith("/.agents/plans"))

    def test_failed_exec_scores_zero_and_skips_every_grader(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            stub = tmp_path / "codex"
            calls_log = tmp_path / "calls.jsonl"
            stub.write_text(
                f"""#!/usr/bin/env python3
import json, sys
args = sys.argv[1:]
with open({str(calls_log)!r}, "a") as fh:
    fh.write(json.dumps(args) + "\\n")
_ = sys.stdin.read()
print("boom", file=sys.stderr)
sys.exit(3)
""",
                encoding="utf-8",
            )
            stub.chmod(0o755)
            out_dir = tmp_path / "out"
            out_dir.mkdir()
            schema_path = out_dir / "schema.json"
            schema_path.write_text(json.dumps(codex_eval.JUDGE_SCHEMA), encoding="utf-8")
            case = codex_eval.CaseSpec(
                name="failing-exec",
                dir=tmp_path,
                tags=[],
                prompt="work",
                runs=1,
                timeout_seconds=10,
                max_turns=3,
                allowed_tools=["Write"],
                scaffold_script=None,
                graders=[
                    # a negative grader would pass on an empty run
                    codex_eval.GraderSpec(name="never-says-x", type="regex", match="not_contains", body="xyzzy"),
                    codex_eval.GraderSpec(name="rubric", type="llm", body="Anything.", focus="last_message"),
                ],
            )
            res = codex_eval.execute_single_run(
                case=case,
                arm="with",
                run_idx=1,
                model="gpt-6.2-sol",
                judge_model="gpt-6.2-astra",
                judge_votes=1,
                codex_bin=str(stub),
                schema_path=schema_path,
                out_dir=out_dir,
                timeout_override=10,
                keep_workspaces=False,
            )
            self.assertFalse(res["passed"])
            self.assertEqual(res["score"], 0.0)
            self.assertIn("exited with 3", res["error"])
            self.assertTrue(all(not g["passed"] for g in res["graders"]))
            calls = [json.loads(ln) for ln in calls_log.read_text(encoding="utf-8").splitlines()]
            self.assertEqual(len(calls), 1, "no judge call after a failed exec")

    def test_usage_is_summed_for_agent_and_judge(self) -> None:
        jsonl = "\n".join(
            [
                json.dumps({"type": "turn.completed", "usage": {"input_tokens": 10, "output_tokens": 2}}),
                json.dumps({"type": "turn.completed", "usage": {"input_tokens": 5, "output_tokens": 1}}),
            ]
        )
        self.assertEqual(codex_eval.parse_codex_trace(jsonl)["usage"], {"input_tokens": 15, "output_tokens": 3})
        self.assertEqual(codex_eval.usage_from_jsonl(jsonl), {"input_tokens": 15, "output_tokens": 3})

        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            stub = tmp_path / "codex"
            stub.write_text(
                """#!/usr/bin/env python3
import json, sys
args = sys.argv[1:]
_ = sys.stdin.read()
out_file = args[args.index("--output-last-message") + 1]
if "--output-schema" in args:
    print(json.dumps({"type": "turn.completed", "usage": {"input_tokens": 7, "output_tokens": 1}}))
    open(out_file, "w").write(json.dumps({"passed": True, "reasoning": "ok"}))
else:
    print(json.dumps({"type": "item.completed", "item": {"id": "1", "type": "agent_message", "text": "ok"}}))
    print(json.dumps({"type": "turn.completed", "usage": {"input_tokens": 100, "output_tokens": 20}}))
    open(out_file, "w").write("ok")
""",
                encoding="utf-8",
            )
            stub.chmod(0o755)
            out_dir = tmp_path / "out"
            out_dir.mkdir()
            schema_path = out_dir / "schema.json"
            schema_path.write_text(json.dumps(codex_eval.JUDGE_SCHEMA), encoding="utf-8")
            case = codex_eval.CaseSpec(
                name="usage-case",
                dir=tmp_path,
                tags=[],
                prompt="work",
                runs=1,
                timeout_seconds=10,
                max_turns=3,
                allowed_tools=["Read"],
                scaffold_script=None,
                graders=[
                    codex_eval.GraderSpec(name="a", type="llm", body="x", focus="last_message"),
                    codex_eval.GraderSpec(name="b", type="llm", body="y", focus="last_message"),
                ],
            )
            res = codex_eval.execute_single_run(
                case=case,
                arm="with",
                run_idx=1,
                model="m",
                judge_model="j",
                judge_votes=1,
                codex_bin=str(stub),
                schema_path=schema_path,
                out_dir=out_dir,
                timeout_override=10,
                keep_workspaces=False,
            )
            self.assertEqual(res["usage"], {"input_tokens": 100, "output_tokens": 20})
            self.assertEqual(res["judgeUsage"], {"input_tokens": 14, "output_tokens": 2})
            self.assertEqual(res["costUsd"], 0.0)

    def test_file_change_events_count_as_write_and_edit_payloads(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ws = Path(tmp) / "workspace"
            ws.mkdir()
            jsonl = "\n".join(
                json.dumps({"type": "item.completed", "item": {"id": f"f{i}", "type": "file_change", "status": "completed",
                            "changes": [{"path": str(ws / rel), "kind": kind}]}})
                for i, (rel, kind) in enumerate(
                    [("src/gone.js", "add"), ("src/reverted.js", "update"), ("src/kept.js", "add")]
                )
            )
            trace = codex_eval.parse_codex_trace(jsonl)
            payloads = codex_eval.synthesize_tool_payloads(
                trace, ws, ["src/kept.js"], {"src/kept.js": "real content"}, {}
            )
            writes = [json.loads(p) for p in payloads["Write"]]
            edits = [json.loads(p) for p in payloads["Edit"]]
            self.assertEqual(
                sorted(w["file_path"] for w in writes), [str(ws / "src/gone.js"), str(ws / "src/kept.js")]
            )
            self.assertEqual([w["content"] for w in writes if w["file_path"].endswith("kept.js")], ["real content"])
            self.assertEqual([e["file_path"] for e in edits], [str(ws / "src/reverted.js")])

    def test_config_enables_network_for_sandbox_sockets(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ch = codex_eval.prepare_codex_home(Path(tmp) / "h", with_skills=False)
            cfg = (ch / "config.toml").read_text(encoding="utf-8")
            self.assertIn("[sandbox_workspace_write]", cfg)
            self.assertIn("network_access = true", cfg)

    def test_run_codex_sh_samefile_and_caller_cwd_relative_paths(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            stub_eval = tmp_path / "stub_eval.py"
            eval_calls = tmp_path / "eval_calls.jsonl"
            stub_eval.write_text(
                f"""import argparse, json
from pathlib import Path
p = argparse.ArgumentParser()
p.add_argument("--default-case", action="append")
p.add_argument("--out-dir")
p.add_argument("--json")
p.add_argument("--skip-score", action="store_true")
args, _ = p.parse_known_args()
with open({str(eval_calls)!r}, "a") as fh:
    fh.write(json.dumps({{"out_dir": args.out_dir, "json": args.json}}) + "\\n")
layer = (args.default_case or ["x"])[0].rstrip("-*")
agg = {{
    "schemaVersion": "1.0-codex",
    "runner": "codex",
    "model": "gpt-6.2-sol",
    "judgeModel": "gpt-6.2-astra",
    "startedAt": "2026-11-28T15:00:00Z",
    "durationSeconds": 1.0,
    "cases": [{{"name": f"{{layer}}-sample", "arms": {{"with": []}}}}],
}}
out_dir = Path(args.out_dir)
out_dir.mkdir(parents=True, exist_ok=True)
(out_dir / "aggregate-result.json").write_text(json.dumps(agg))
if args.json:
    Path(args.json).parent.mkdir(parents=True, exist_ok=True)
    Path(args.json).write_text(json.dumps(agg))
""",
                encoding="utf-8",
            )
            stub_score = tmp_path / "stub_score.py"
            stub_score.write_text("import sys\n", encoding="utf-8")

            env = os.environ.copy()
            env["CODEX_EVAL_PY"] = str(stub_eval)
            env["SCORE_PY"] = str(stub_score)
            env["CODEX_BIN"] = "codex"

            # 1. --out-dir X --json X/aggregate-result.json must not raise SameFileError
            same_dir = tmp_path / "same_out"
            same_proc = subprocess.run(
                [
                    "bash",
                    str(EVALS_DIR / "run-codex.sh"),
                    "all",
                    "--out-dir",
                    str(same_dir),
                    "--json",
                    str(same_dir / "aggregate-result.json"),
                ],
                cwd=REPO_ROOT,
                env=env,
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(same_proc.returncode, 0, same_proc.stderr)
            self.assertTrue((same_dir / "aggregate-result.json").exists())

            # 2. Relative --out-dir and --json resolve against caller CWD in both `all` and single-layer modes
            caller_cwd = tmp_path / "caller_cwd"
            caller_cwd.mkdir()
            rel_all_proc = subprocess.run(
                [
                    "bash",
                    str(EVALS_DIR / "run-codex.sh"),
                    "all",
                    "--out-dir",
                    "rel_all_out",
                    "--json",
                    "rel_all.json",
                ],
                cwd=caller_cwd,
                env=env,
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(rel_all_proc.returncode, 0, rel_all_proc.stderr)
            self.assertTrue((caller_cwd / "rel_all_out" / "aggregate-result.json").exists())
            self.assertTrue((caller_cwd / "rel_all.json").exists())
            self.assertFalse((REPO_ROOT / "rel_all_out").exists())
            self.assertFalse((REPO_ROOT / "rel_all.json").exists())

            rel_single_proc = subprocess.run(
                [
                    "bash",
                    str(EVALS_DIR / "run-codex.sh"),
                    "knowledge",
                    "--out-dir",
                    "rel_single_out",
                    "--json=rel_single.json",
                ],
                cwd=caller_cwd,
                env=env,
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(rel_single_proc.returncode, 0, rel_single_proc.stderr)
            self.assertTrue((caller_cwd / "rel_single_out" / "aggregate-result.json").exists())
            self.assertTrue((caller_cwd / "rel_single.json").exists())
            last_call = json.loads(eval_calls.read_text(encoding="utf-8").splitlines()[-1])
            self.assertEqual(last_call["out_dir"], str(caller_cwd / "rel_single_out"))
            self.assertEqual(last_call["json"], str(caller_cwd / "rel_single.json"))


if __name__ == "__main__":
    unittest.main()
