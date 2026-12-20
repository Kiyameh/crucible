#!/usr/bin/env python3
"""Catalog, resolve, and install crucible harness files into a target project."""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Set, Tuple

REMOTE_URL = "https://github.com/Kiyameh/crucible.git"
SKILLS_RELATIVE_DIR = Path(".cursor") / "skills"
RULES_RELATIVE_DIR = Path(".cursor") / "rules"
DOCS_RELATIVE_DIR = Path("docs")

ALWAYS_CATEGORIES = ("config", "tools", "documentation", "core")
PHASE_CATEGORIES = (
    "concept",
    "design",
    "development",
    "stack",
    "content",
    "validation",
    "distribution",
)
STACK_CATEGORY = "stack"


class HarnessError(Exception):
    """Raised when catalog, resolve, or install cannot complete."""


def parse_frontmatter(text: str) -> Dict[str, str]:
    if not text.startswith("---"):
        return {}

    end_index = text.find("\n---", 3)
    if end_index == -1:
        return {}

    fields: Dict[str, str] = {}
    pending_key: Optional[str] = None
    pending_lines: List[str] = []

    def flush_pending() -> None:
        nonlocal pending_key, pending_lines
        if pending_key is None:
            return
        fields[pending_key] = " ".join(part.strip() for part in pending_lines if part.strip())
        pending_key = None
        pending_lines = []

    for raw_line in text[3:end_index].splitlines():
        if pending_key is not None and (raw_line.startswith(" ") or raw_line.startswith("\t")):
            pending_lines.append(raw_line)
            continue

        flush_pending()
        stripped = raw_line.strip()
        if not stripped or stripped.startswith("#") or ":" not in stripped:
            continue

        key, value = stripped.split(":", 1)
        key = key.strip()
        value = value.strip()
        if value in (">", ">-", "|", "|-"):
            pending_key = key
            pending_lines = []
            continue
        fields[key] = _unquote(value)

    flush_pending()
    return fields


def _unquote(value: str) -> str:
    if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
        return value[1:-1]
    return value


def parse_dependencies(raw_value: str) -> List[str]:
    if not raw_value.strip():
        return []
    return [part.strip() for part in raw_value.split(",") if part.strip()]


def discover_skills(source_root: Path) -> Dict[str, Dict[str, object]]:
    skills_root = source_root / SKILLS_RELATIVE_DIR
    if not skills_root.is_dir():
        raise HarnessError(f"Skills directory not found: {skills_root}")

    skills: Dict[str, Dict[str, object]] = {}
    for skill_file in sorted(skills_root.rglob("SKILL.md")):
        relative_dir = skill_file.parent.relative_to(skills_root)
        parts = relative_dir.parts
        if not parts:
            continue

        category = parts[0]
        technology = parts[1] if category == STACK_CATEGORY and len(parts) > 1 else None
        frontmatter = parse_frontmatter(skill_file.read_text(encoding="utf-8"))
        name = frontmatter.get("name") or skill_file.parent.name
        if name in skills:
            raise HarnessError(f"Duplicate skill name: {name}")

        skills[name] = {
            "name": name,
            "description": frontmatter.get("description", ""),
            "dependencies": parse_dependencies(frontmatter.get("dependencies", "")),
            "category": category,
            "technology": technology,
            "relative_dir": str(relative_dir).replace(os.sep, "/"),
        }
    return skills


def list_category_dirs(source_root: Path, category: str) -> List[str]:
    category_dir = source_root / SKILLS_RELATIVE_DIR / category
    if not category_dir.is_dir():
        return []
    return sorted(path.name for path in category_dir.iterdir() if path.is_dir())


def build_catalog(source_root: Path) -> Dict[str, object]:
    skills = discover_skills(source_root)
    always = {
        category: _skills_in_category(skills, category) for category in ALWAYS_CATEGORIES
    }
    phases: Dict[str, object] = {}
    for category in PHASE_CATEGORIES:
        if category == STACK_CATEGORY:
            technologies = {}
            for technology in list_category_dirs(source_root, STACK_CATEGORY):
                technologies[technology] = [
                    _public_skill(skill)
                    for skill in skills.values()
                    if skill["category"] == STACK_CATEGORY and skill["technology"] == technology
                ]
            phases[category] = technologies
            continue
        phases[category] = _skills_in_category(skills, category)

    return {
        "remote": REMOTE_URL,
        "always": always,
        "phases": phases,
        "rules": _list_files(source_root / RULES_RELATIVE_DIR),
        "docs": _list_files(source_root / DOCS_RELATIVE_DIR),
    }


def _skills_in_category(
    skills: Dict[str, Dict[str, object]], category: str
) -> List[Dict[str, object]]:
    return [
        _public_skill(skill)
        for skill in skills.values()
        if skill["category"] == category
    ]


def _public_skill(skill: Dict[str, object]) -> Dict[str, object]:
    return {
        "name": skill["name"],
        "description": skill["description"],
        "dependencies": skill["dependencies"],
        "technology": skill["technology"],
    }


def _list_files(root: Path) -> List[str]:
    if not root.is_dir():
        return []
    files = [
        str(path.relative_to(root)).replace(os.sep, "/")
        for path in sorted(root.rglob("*"))
        if path.is_file()
    ]
    return files


def always_skill_names(skills: Dict[str, Dict[str, object]]) -> List[str]:
    return [
        name
        for name, skill in skills.items()
        if skill["category"] in ALWAYS_CATEGORIES
    ]


def skills_for_technologies(
    skills: Dict[str, Dict[str, object]], technologies: Sequence[str]
) -> List[str]:
    selected = set(technologies)
    unknown = selected.difference(
        {
            str(skill["technology"])
            for skill in skills.values()
            if skill["technology"]
        }
    )
    if unknown:
        raise HarnessError("Unknown stack technologies: " + ", ".join(sorted(unknown)))
    return [
        name
        for name, skill in skills.items()
        if skill["category"] == STACK_CATEGORY and skill["technology"] in selected
    ]


def resolve_skills(
    skills: Dict[str, Dict[str, object]],
    selected_names: Sequence[str],
    technologies: Sequence[str],
) -> List[str]:
    requested = list(always_skill_names(skills))
    requested.extend(selected_names)
    requested.extend(skills_for_technologies(skills, technologies))

    known = set(skills)
    for name in requested:
        if name not in known:
            raise HarnessError(f"Unknown skill: {name}")
    for skill in skills.values():
        for dependency in skill["dependencies"]:
            if str(dependency) not in known:
                raise HarnessError(f"Unknown skill: {dependency}")

    resolved: List[str] = []
    visiting: Set[str] = set()
    visited: Set[str] = set()

    def visit(name: str, stack: List[str]) -> None:
        if name in visited:
            return
        if name in visiting:
            raise HarnessError("Circular skill dependency: " + " -> ".join([*stack, name]))
        skill = skills[name]
        visiting.add(name)
        for dependency in skill["dependencies"]:
            visit(str(dependency), [*stack, name])
        visiting.remove(name)
        visited.add(name)
        resolved.append(name)

    for name in requested:
        visit(name, [])
    return resolved


def copy_skill(source_root: Path, target_root: Path, skill: Dict[str, object]) -> None:
    relative_dir = Path(str(skill["relative_dir"]))
    source_dir = source_root / SKILLS_RELATIVE_DIR / relative_dir
    target_dir = target_root / SKILLS_RELATIVE_DIR / relative_dir
    if not source_dir.is_dir():
        raise HarnessError(f"Skill directory missing: {source_dir}")
    target_dir.parent.mkdir(parents=True, exist_ok=True)
    staging_dir = _unique_sibling(target_dir, "staging")
    shutil.copytree(source_dir, staging_dir)
    try:
        _replace_directory(staging_dir, target_dir)
    except Exception:
        if staging_dir.exists():
            shutil.rmtree(staging_dir, ignore_errors=True)
        raise


def _unique_sibling(target: Path, label: str) -> Path:
    return target.with_name(f"{target.name}.{label}-{os.urandom(8).hex()}")


def _replace_directory(staging_dir: Path, target_dir: Path) -> None:
    backup_dir = _unique_sibling(target_dir, "bak") if target_dir.exists() else None
    if backup_dir is not None:
        target_dir.rename(backup_dir)
    try:
        staging_dir.rename(target_dir)
    except Exception:
        if backup_dir is not None and backup_dir.exists() and not target_dir.exists():
            backup_dir.rename(target_dir)
        raise
    if backup_dir is not None:
        shutil.rmtree(backup_dir)


def copy_missing_tree(source_dir: Path, target_dir: Path) -> Tuple[List[str], List[str]]:
    copied: List[str] = []
    skipped: List[str] = []
    if not source_dir.is_dir():
        return copied, skipped

    for source_path in sorted(source_dir.rglob("*")):
        if not source_path.is_file():
            continue
        relative_path = source_path.relative_to(source_dir)
        target_path = target_dir / relative_path
        relative_label = str(relative_path).replace(os.sep, "/")
        if target_path.exists():
            skipped.append(relative_label)
            continue
        target_path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source_path, target_path)
        copied.append(relative_label)
    return copied, skipped


def install_harness(
    source_root: Path,
    target_root: Path,
    selected_names: Sequence[str],
    technologies: Sequence[str],
) -> Dict[str, object]:
    skills = discover_skills(source_root)
    resolved_names = resolve_skills(skills, selected_names, technologies)

    for name in resolved_names:
        copy_skill(source_root, target_root, skills[name])

    rules_copied, rules_skipped = copy_missing_tree(
        source_root / RULES_RELATIVE_DIR, target_root / RULES_RELATIVE_DIR
    )
    docs_copied, docs_skipped = copy_missing_tree(
        source_root / DOCS_RELATIVE_DIR, target_root / DOCS_RELATIVE_DIR
    )

    always_names = set(always_skill_names(skills))
    selected_set = set(selected_names).union(skills_for_technologies(skills, technologies))
    dependency_names = [
        name
        for name in resolved_names
        if name not in always_names and name not in selected_set
    ]

    return {
        "installed_skills": resolved_names,
        "always_skills": [name for name in resolved_names if name in always_names],
        "selected_skills": [name for name in resolved_names if name in selected_set],
        "dependency_skills": dependency_names,
        "rules_copied": rules_copied,
        "rules_skipped": rules_skipped,
        "docs_copied": docs_copied,
        "docs_skipped": docs_skipped,
    }


def clone_remote(destination: Path) -> None:
    command = ["git", "clone", "--depth", "1", REMOTE_URL, str(destination)]
    result = subprocess.run(command, capture_output=True, text=True)
    if result.returncode != 0:
        detail = result.stderr.strip() or result.stdout.strip() or "git clone failed"
        raise HarnessError(detail)


def resolve_source(source: Optional[str]) -> Tuple[Path, Optional[tempfile.TemporaryDirectory]]:
    if source:
        source_root = Path(source).expanduser().resolve()
        if not source_root.is_dir():
            raise HarnessError(f"Source path not found: {source_root}")
        return source_root, None

    temp_dir = tempfile.TemporaryDirectory(prefix="crucible-harness-")
    clone_remote(Path(temp_dir.name) / "crucible")
    return Path(temp_dir.name) / "crucible", temp_dir


def split_csv(raw_value: Optional[str]) -> List[str]:
    if not raw_value:
        return []
    return [part.strip() for part in raw_value.split(",") if part.strip()]


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Set up the crucible harness in a project.")
    parser.add_argument("--source", help="Local crucible checkout. Defaults to a shallow clone of the remote.")
    subparsers = parser.add_subparsers(dest="command", required=True)

    subparsers.add_parser("catalog", help="Print available skills, rules, and docs as JSON.")

    resolve_parser = subparsers.add_parser("resolve", help="Print the install set, including dependencies.")
    resolve_parser.add_argument("--skills", default="", help="Comma-separated skill names selected in the wizard.")
    resolve_parser.add_argument("--technologies", default="", help="Comma-separated stack technologies.")

    install_parser = subparsers.add_parser("install", help="Install the resolved harness into a target project.")
    install_parser.add_argument("--target", required=True, help="Target project root.")
    install_parser.add_argument("--skills", default="", help="Comma-separated skill names selected in the wizard.")
    install_parser.add_argument("--technologies", default="", help="Comma-separated stack technologies.")
    return parser


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    temp_dir: Optional[tempfile.TemporaryDirectory] = None

    try:
        source_root, temp_dir = resolve_source(args.source)
        if args.command == "catalog":
            print(json.dumps(build_catalog(source_root), indent=2))
            return 0

        selected_names = split_csv(getattr(args, "skills", ""))
        technologies = split_csv(getattr(args, "technologies", ""))
        skills = discover_skills(source_root)

        if args.command == "resolve":
            resolved_names = resolve_skills(skills, selected_names, technologies)
            print(json.dumps({"skills": resolved_names}, indent=2))
            return 0

        target_root = Path(args.target).expanduser().resolve()
        target_root.mkdir(parents=True, exist_ok=True)
        result = install_harness(source_root, target_root, selected_names, technologies)
        print(json.dumps(result, indent=2))
        return 0
    except HarnessError as error:
        print(str(error), file=sys.stderr)
        return 1
    finally:
        if temp_dir is not None:
            temp_dir.cleanup()


if __name__ == "__main__":
    sys.exit(main())
