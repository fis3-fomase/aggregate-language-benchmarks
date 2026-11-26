"""``aggbench`` command line: thin wiring over the orchestrator services."""

from __future__ import annotations

import argparse
import contextlib
import datetime as dt
import functools
import http.server
import os
import subprocess
import sys
import tempfile
from collections.abc import Callable, Sequence
from dataclasses import replace
from pathlib import Path

from aggbench.campaign import Progress, run_campaign
from aggbench.conformance import conformance_cases, load_cases, stale_fixtures, write_fixtures
from aggbench.environment import host_environment
from aggbench.publication import git, prepare_site, publish_site
from aggbench.records import RunInfo
from aggbench.report.dashboard import write_dashboard
from aggbench.report.generate import generate_report
from aggbench.report.loading import load_records
from aggbench.runner_output import MEASUREMENT_MODES, Mode
from aggbench.suites import Suite, load_suite
from aggbench.targets import (
    DEFAULT_PROFILES,
    Configuration,
    Language,
    Registry,
    Target,
    configurations,
    load_registry,
    placeholders_from_env,
)
from aggbench.verification import verify
from aggbench.versions import framework_version
from aggbench.workspace import Workspace

EXIT_OK, EXIT_FAILURE, EXIT_USAGE = 0, 1, 2


class UsageError(Exception):
    """Invalid invocation: reported on stderr with exit code 2."""


def _err(message: str) -> None:
    print(message, file=sys.stderr)


def _workspace() -> Workspace:
    return Workspace.locate(Path.cwd(), os.environ)


def _registry(workspace: Workspace) -> Registry:
    return load_registry(workspace.targets_file, placeholders_from_env(workspace.root, os.environ))


def _runnable_targets(workspace: Workspace, args: argparse.Namespace) -> list[Target]:
    """Selected targets that are built; unavailable ones are skipped, or fatal with --strict."""
    selected = _registry(workspace).select(args.targets, args.languages)
    ready = []
    for target in selected:
        availability = target.availability()
        if availability.ready:
            ready.append(target)
        elif args.strict:
            raise UsageError(f"{target.id} is not available: {availability.reason}")
        else:
            _err(f"[skip] {target.id}: {availability.reason}")
    if not ready:
        raise UsageError("no runnable target selected")
    return ready


def _runnable_configurations(workspace: Workspace, args: argparse.Namespace) -> list[Configuration]:
    """Runnable targets, once per profile kept by ``--profiles`` (all by default)."""
    selected = configurations(_runnable_targets(workspace, args), args.profiles)
    if not selected:
        raise UsageError("no profile of the selected targets matches --profiles")
    return selected


def _profile_names(language: Language) -> str:
    return ", ".join(
        f"{profile.id} (default)" if profile.default else profile.id
        for profile in language.profiles
    )


def cmd_targets(args: argparse.Namespace) -> int:
    print(f"{'TARGET':<22} {'CALCULUS':<8} {'RUNTIME':<12} STATUS")
    for target in _registry(_workspace()).targets.values():
        status = target.availability()
        print(f"{target.id:<22} {target.language.calculus:<8} {target.runtime:<12} {status.reason}")
        if target.language.profiles:
            print(f"{'':<4}profiles: {_profile_names(target.language)}")
    return EXIT_OK


def cmd_verify(args: argparse.Namespace) -> int:
    workspace = _workspace()
    selected = _runnable_configurations(workspace, args)
    outcomes = verify(selected, load_cases(workspace.conformance_cases), jobs=args.jobs)
    for outcome in outcomes:
        if not outcome.passed:
            print(f"FAIL {outcome.configuration_id} {outcome.case_id}: {outcome.detail}")
    passed = sum(outcome.passed for outcome in outcomes)
    print(f"{passed}/{len(outcomes)} checks passed across {len(selected)} configuration(s)")
    return EXIT_OK if passed == len(outcomes) else EXIT_FAILURE


def _suite_with_overrides(suite: Suite, args: argparse.Namespace) -> Suite:
    overrides = {
        name: value
        for name in ("warmup_rounds", "measure_rounds", "repetitions")
        if (value := getattr(args, name)) is not None
    }
    suite = suite.with_timing(replace(suite.protocol.timing, **overrides))
    return suite.with_modes(args.modes) if args.modes else suite


def _print_progress(progress: Progress) -> None:
    point = progress.point
    _err(
        f"[{progress.done}/{progress.total}] {progress.configuration_id} | {point.axis} | "
        f"{point.benchmark} N={point.nodes} k={point.degree} {dict(point.params) or ''}"
    )
    for mode, message in progress.errors.items():
        _err(f"    {mode} failed: {message[:300]}")


def cmd_run(args: argparse.Namespace) -> int:
    workspace = _workspace()
    selected = _runnable_configurations(workspace, args)
    suite = _suite_with_overrides(load_suite(workspace.suite_path(args.suite)), args)
    languages = {configuration.target.language for configuration in selected}
    versions = {
        language.name: framework_version(workspace.root, language.version_source)
        for language in languages
    }
    run = RunInfo.start(
        suite.name, host_environment(workspace.root, os.environ), dt.datetime.now(dt.UTC)
    )
    output = Path(args.output) if args.output else workspace.results_dir / f"{run.run_id}.jsonl"
    with tempfile.TemporaryDirectory(prefix="aggbench-") as work_dir:
        written = run_campaign(
            suite,
            selected,
            versions=versions,
            run=run,
            output=output,
            work_dir=Path(work_dir),
            on_progress=_print_progress,
        )
    _err(f"{written} records written to {output}")
    if not args.no_report:
        report_dir = output.with_suffix("")
        generate_report(load_records([output]), report_dir, workspace.dashboard_template)
        _err(f"report written to {report_dir}")
    return EXIT_OK


def cmd_report(args: argparse.Namespace) -> int:
    records = load_records(Path(path) for path in args.inputs)
    for path in generate_report(records, Path(args.output_dir), _workspace().dashboard_template):
        print(path)
    return EXIT_OK


def _serve(directory: Path, host: str, port: int) -> None:
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(directory))
    with http.server.ThreadingHTTPServer((host, port), handler) as server:
        print(f"Serving {directory} on http://{host}:{port}/ (Ctrl+C to stop)")
        with contextlib.suppress(KeyboardInterrupt):
            server.serve_forever()


def cmd_dashboard(args: argparse.Namespace) -> int:
    workspace = _workspace()
    inputs = [Path(p) for p in args.inputs] or sorted(workspace.results_dir.glob("*.jsonl"))
    output_dir = Path(args.output_dir) if args.output_dir else workspace.results_dir / "dashboard"
    if not workspace.dashboard_template.is_file():
        raise UsageError(f"dashboard not built: {workspace.dashboard_template} is missing")
    page = write_dashboard(
        load_records(inputs), workspace.dashboard_template, output_dir / "index.html"
    )
    print(f"dashboard with {len(inputs)} result file(s): {page}")
    if args.serve:
        _serve(output_dir, args.host, args.port)
    return EXIT_OK


def cmd_conformance(args: argparse.Namespace) -> int:
    directory = _workspace().conformance_cases.parent
    cases = conformance_cases()
    if args.check:
        stale = stale_fixtures(cases, directory)
        for relative_path in stale:
            _err(f"stale conformance fixture: {relative_path}")
        return EXIT_FAILURE if stale else EXIT_OK
    print(f"{len(write_fixtures(cases, directory))} fixture files written to {directory}")
    return EXIT_OK


def cmd_publish(args: argparse.Namespace) -> int:
    workspace = _workspace()
    inputs = [Path(path).resolve() for path in args.inputs]
    for path in inputs:
        if not path.is_file():
            raise UsageError(f"results file does not exist: {path}")
    subprocess.run(
        ["npm", "--prefix", str(workspace.root / "dashboard"), "run", "build"], check=True
    )
    directory = Path(args.output_dir) if args.output_dir else workspace.results_dir / "site"
    revision = git(workspace.root, "describe", "--always", "--dirty", "--abbrev=40")
    page = prepare_site(inputs, workspace.dashboard_template, directory, revision)
    print(f"site prepared locally: {page}")
    if not args.prepare_only:
        publish_site(workspace.root, directory, args.remote)
        print(f"published to {args.remote}/gh-pages")
    return EXIT_OK


def _add_selection(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("--targets", nargs="+", metavar="ID", help="target ids to include")
    parser.add_argument("--languages", nargs="+", metavar="NAME", help="languages to include")
    parser.add_argument("--strict", action="store_true", help="fail if a target is not built")
    parser.add_argument(
        "--profiles",
        nargs="+",
        metavar="ID",
        help=f"profiles to include, {DEFAULT_PROFILES!r} for each language's default "
        "(default: every profile)",
    )


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="aggbench", description="Aggregate Computing language microbenchmarks."
    )
    commands = parser.add_subparsers(dest="command", required=True)

    def command(
        name: str, handler: Callable[[argparse.Namespace], int], help_text: str
    ) -> argparse.ArgumentParser:
        sub = commands.add_parser(name, help=help_text, description=help_text)
        sub.set_defaults(handler=handler)
        return sub

    command("targets", cmd_targets, "list targets and whether they are built")

    verify_parser = command("verify", cmd_verify, "check runners against conformance fixtures")
    _add_selection(verify_parser)
    verify_parser.add_argument("--jobs", type=int, default=os.cpu_count() or 1)

    run_parser = command("run", cmd_run, "run a benchmark suite and write JSON-lines records")
    _add_selection(run_parser)
    run_parser.add_argument("--suite", default="smoke", help="suite name or .toml path")
    run_parser.add_argument("--modes", nargs="+", choices=[m.value for m in MEASUREMENT_MODES])
    run_parser.add_argument("--warmup-rounds", type=int, help="override timing warm-up rounds")
    run_parser.add_argument("--measure-rounds", type=int, help="override timed rounds")
    run_parser.add_argument("--repetitions", type=int, help="override timing repetitions")
    run_parser.add_argument("--output", help="output .jsonl (default: results/<run-id>.jsonl)")
    run_parser.add_argument("--no-report", action="store_true", help="skip report generation")

    report_parser = command("report", cmd_report, "CSV, Markdown, LaTeX and dashboard reports")
    report_parser.add_argument("inputs", nargs="+", help="results .jsonl files")
    report_parser.add_argument("-o", "--output-dir", required=True)

    dashboard_parser = command("dashboard", cmd_dashboard, "bundle (and serve) the dashboard")
    dashboard_parser.add_argument("inputs", nargs="*", help="default: results/*.jsonl")
    dashboard_parser.add_argument("-o", "--output-dir", help="default: results/dashboard")
    dashboard_parser.add_argument("--serve", action="store_true")
    dashboard_parser.add_argument("--host", default="127.0.0.1")
    dashboard_parser.add_argument("--port", type=int, default=8080)

    publish_parser = command(
        "publish", cmd_publish, "build and publish local results to GitHub Pages"
    )
    publish_parser.add_argument(
        "inputs", nargs="+", help="explicit results .jsonl files to publish"
    )
    publish_parser.add_argument(
        "-o", "--output-dir", help="local site directory (default: results/site)"
    )
    publish_parser.add_argument("--remote", default="origin", help="Git remote (default: origin)")
    publish_parser.add_argument("--prepare-only", action="store_true", help="build without pushing")

    conformance_parser = command(
        "conformance", cmd_conformance, "regenerate the golden conformance fixtures"
    )
    conformance_parser.add_argument("--check", action="store_true", help="fail if stale")
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    if getattr(args, "modes", None):
        args.modes = [Mode(mode) for mode in args.modes]
    try:
        exit_code: int = args.handler(args)
    except (UsageError, FileNotFoundError, ValueError) as error:
        _err(f"aggbench: {error}")
        return EXIT_USAGE
    except subprocess.CalledProcessError as error:
        _err(f"aggbench: command failed: {error.cmd[0]}")
        if error.stderr:
            _err(error.stderr.strip())
        return EXIT_FAILURE
    return exit_code


if __name__ == "__main__":
    raise SystemExit(main())
