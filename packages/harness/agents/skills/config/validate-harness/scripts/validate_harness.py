#!/usr/bin/env python3
"""Validate crucible harness format for skills, docs, and rules."""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Tuple

DOCS_RELATIVE_DIR = Path("docs")
LOCKFILE_NAME = "crucible-lock.json"
STACK_CATEGORY = "stack"

CONTEXT_TREE = {
    "ecosystem": (
        "repository.md",
        "commands.md",
        "tech-stack.md",
        "folder-structure.md",
        "rendering-mode.md",
        "deployment.md",
        "environment.md",
    ),
    "logic": (
        "data-modeling.md",
        "fetching.md",
        "authentication.md",
        "error-handling.md",
    ),
    "interface": (
        "design-system.md",
        "assets.md",
        "routing.md",
        "i18n.md",
        "responsiveness.md",
        "performance.md",
    ),
    "dx": (
        "code-validation.md",
        "ai-harness.md",
        "testing.md",
        "observability.md",
    ),
    "styling": (
        "theme.md",
        "layout.md",
        "components.md",
        "content.md",
    ),
}

SKILL_NAME_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
SEMVER_PATTERN = re.compile(r"^\d+\.\d+\.\d+$")
UPDATED_PATTERN = re.compile(r"^\d{4}-\d{2}-\d{2}$")
KEBAB_SLUG_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
ADR_FILE_PATTERN = re.compile(r"^\d{4}-[a-z0-9]+(?:-[a-z0-9]+)*\.md$")
ISSUE_FILE_PATTERN = re.compile(r"^\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*\.md$")
MAX_DESCRIPTION_LENGTH = 320
MIN_DESCRIPTION_WORDS = 3
ALLOWED_FRONTMATTER_KEYS = {
    "name",
    "description",
    "category",
    "disable-model-invocation",
    "metadata",
}
REQUIRED_METADATA_KEYS = ("version", "updated", "dependencies")


class Finding:
    def __init__(self, area: str, path: str, message: str) -> None:
        self.area = area
        self.path = path
        self.message = message

    def as_dict(self) -> Dict[str, str]:
        return {"area": self.area, "path": self.path, "message": self.message}


def parse_frontmatter_block(text: str) -> Tuple[Optional[str], Dict[str, str], Dict[str, str], List[str]]:
    if not text.startswith("---"):
        return None, {}, {}, ["missing frontmatter"]

    end_index = text.find("\n---", 3)
    if end_index == -1:
        return None, {}, {}, ["unclosed frontmatter"]

    raw_frontmatter = text[3:end_index]
    body = text[end_index + 4 :]
    top_level: Dict[str, str] = {}
    metadata: Dict[str, str] = {}
    errors: List[str] = []
    pending_key: Optional[str] = None
    pending_target = top_level
    pending_lines: List[str] = []
    in_metadata = False

    def flush_pending() -> None:
        nonlocal pending_key, pending_lines
        if pending_key is None:
            return
        pending_target[pending_key] = " ".join(
            part.strip().strip('"').strip("'") for part in pending_lines if part.strip()
        )
        pending_key = None
        pending_lines = []

    for raw_line in raw_frontmatter.splitlines():
        if pending_key is not None and (raw_line.startswith(" ") or raw_line.startswith("\t")):
            pending_lines.append(raw_line)
            continue

        flush_pending()
        if not raw_line.strip() or raw_line.strip().startswith("#"):
            continue

        indented = raw_line.startswith(" ") or raw_line.startswith("\t")
        stripped = raw_line.strip()
        if ":" not in stripped:
            errors.append(f"invalid frontmatter line: {stripped}")
            continue

        key, value = stripped.split(":", 1)
        key = key.strip()
        value = value.strip()

        if not indented:
            in_metadata = key == "metadata"
            if key not in ALLOWED_FRONTMATTER_KEYS:
                errors.append(f"unexpected frontmatter key: {key}")
            if key == "metadata":
                continue
            target = top_level
        else:
            if not in_metadata:
                errors.append(f"unexpected nested key: {key}")
                continue
            target = metadata

        if value in (">", ">-", "|", "|-"):
            pending_key = key
            pending_target = target
            pending_lines = []
            continue
        target[key] = _unquote(value)

    flush_pending()
    return body, top_level, metadata, errors


def _unquote(value: str) -> str:
    if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
        return value[1:-1]
    return value


def parse_dependencies(raw_value: Optional[str]) -> List[str]:
    if raw_value is None or not raw_value.strip():
        return []
    return [part.strip() for part in raw_value.split(",") if part.strip()]


def load_lockfile(project_root: Path) -> Optional[Dict[str, object]]:
    lock_path = project_root / LOCKFILE_NAME
    if not lock_path.is_file():
        return None
    parsed = json.loads(lock_path.read_text(encoding="utf-8"))
    if not isinstance(parsed, dict):
        return None
    return parsed


def lockfile_dests(lockfile: Dict[str, object], kind: str) -> List[str]:
    installed = lockfile.get("installed")
    if not isinstance(installed, list):
        return []
    dests: List[str] = []
    for item in installed:
        if not isinstance(item, dict):
            continue
        if item.get("kind") != kind:
            continue
        dest = item.get("dest")
        if isinstance(dest, str) and dest:
            dests.append(dest)
    return dests


def discover_skill_files(project_root: Path, lockfile: Optional[Dict[str, object]] = None) -> List[Path]:
    if lockfile is not None:
        files: List[Path] = []
        for dest in lockfile_dests(lockfile, "skill"):
            skill_file = project_root / dest / "SKILL.md"
            if skill_file.is_file():
                files.append(skill_file)
        return sorted(files)
    return []


def collect_skill_names(project_root: Path, lockfile: Optional[Dict[str, object]] = None) -> Dict[str, Path]:
    names: Dict[str, Path] = {}
    for skill_file in discover_skill_files(project_root, lockfile):
        text = skill_file.read_text(encoding="utf-8")
        _, top_level, _, _ = parse_frontmatter_block(text)
        name = top_level.get("name") or skill_file.parent.name
        names[name] = skill_file
    return names


def validate_skills(project_root: Path, lockfile: Optional[Dict[str, object]]) -> List[Finding]:
    findings: List[Finding] = []
    if lockfile is None:
        findings.append(Finding("lockfile", LOCKFILE_NAME, "lockfile is missing"))
        return findings

    dests = lockfile_dests(lockfile, "skill")
    known_names = collect_skill_names(project_root, lockfile)
    seen_names: Dict[str, str] = {}
    for dest in dests:
        skill_file = project_root / dest / "SKILL.md"
        if not skill_file.is_file():
            findings.append(Finding("skills", dest, "SKILL.md is missing"))
            continue
        relative_path = str(skill_file.relative_to(project_root))
        text = skill_file.read_text(encoding="utf-8")
        _, top_level, metadata, parse_errors = parse_frontmatter_block(text)
        category = top_level.get("category") or ""
        if not category:
            parts = Path(dest).parts
            if dest.startswith(".cursor/skills/") or dest.startswith(".agents/skills/"):
                category = parts[2] if len(parts) >= 3 else parts[0]
            else:
                category = parts[0]
        if category == STACK_CATEGORY:
            continue
        for error in parse_errors:
            findings.append(Finding("skills", relative_path, error))

        name = top_level.get("name", "").strip()
        description = top_level.get("description", "").strip()
        folder_name = skill_file.parent.name

        if not name:
            findings.append(Finding("skills", relative_path, "name is missing"))
        else:
            if not SKILL_NAME_PATTERN.match(name):
                findings.append(
                    Finding("skills", relative_path, "name must be lowercase kebab-case")
                )
            if name != folder_name:
                findings.append(
                    Finding(
                        "skills",
                        relative_path,
                        f"name '{name}' must match folder '{folder_name}'",
                    )
                )
            previous = seen_names.get(name)
            if previous:
                findings.append(
                    Finding("skills", relative_path, f"duplicate skill name also in {previous}")
                )
            else:
                seen_names[name] = relative_path

        findings.extend(validate_description(relative_path, description))
        findings.extend(validate_metadata(relative_path, metadata, known_names))

    return findings


def validate_description(relative_path: str, description: str) -> List[Finding]:
    findings: List[Finding] = []
    if not description:
        findings.append(Finding("skills", relative_path, "description is missing"))
        return findings

    if "\n" in description:
        findings.append(Finding("skills", relative_path, "description must be a single paragraph"))

    words = [word for word in re.split(r"\s+", description) if word]
    if len(words) < MIN_DESCRIPTION_WORDS:
        findings.append(
            Finding("skills", relative_path, "description must be brief and direct, with at least three words")
        )
    if len(description) > MAX_DESCRIPTION_LENGTH:
        findings.append(
            Finding(
                "skills",
                relative_path,
                f"description must be brief and direct, at most {MAX_DESCRIPTION_LENGTH} characters",
            )
        )
    return findings


def validate_metadata(
    relative_path: str, metadata: Dict[str, str], known_names: Dict[str, Path]
) -> List[Finding]:
    findings: List[Finding] = []
    if not metadata:
        findings.append(Finding("skills", relative_path, "metadata is missing"))
        return findings

    for key in REQUIRED_METADATA_KEYS:
        if key not in metadata:
            findings.append(Finding("skills", relative_path, f"metadata.{key} is missing"))

    version = metadata.get("version", "")
    if version and not SEMVER_PATTERN.match(version):
        findings.append(
            Finding("skills", relative_path, 'metadata.version must be quoted semver "MAJOR.MINOR.PATCH"')
        )

    updated = metadata.get("updated", "")
    if updated and not UPDATED_PATTERN.match(updated):
        findings.append(
            Finding("skills", relative_path, 'metadata.updated must be quoted date "YYYY-MM-DD"')
        )

    if "dependencies" in metadata:
        for dependency in parse_dependencies(metadata.get("dependencies")):
            if dependency not in known_names:
                findings.append(
                    Finding(
                        "skills",
                        relative_path,
                        f"metadata.dependencies lists unknown skill '{dependency}'",
                    )
                )
    return findings


def validate_docs(project_root: Path) -> List[Finding]:
    findings: List[Finding] = []
    docs_root = project_root / DOCS_RELATIVE_DIR
    if not docs_root.is_dir():
        findings.append(Finding("docs", "docs", "docs directory is missing"))
        return findings

    context_root = docs_root / "context"
    if not context_root.is_dir():
        findings.append(Finding("docs", "docs/context", "docs/context directory is missing"))
    else:
        findings.extend(validate_context_tree(project_root, context_root))

    glossary = docs_root / "GLOSSARY.md"
    if glossary.exists() and glossary.is_file() and glossary.read_text(encoding="utf-8").startswith("---"):
        findings.append(Finding("docs", "docs/GLOSSARY.md", "GLOSSARY.md must not use frontmatter"))

    adr_root = docs_root / "adr"
    if adr_root.exists():
        findings.extend(validate_adr_dir(project_root, adr_root))

    specs_root = docs_root / "specs"
    if specs_root.exists():
        findings.extend(validate_specs_dir(project_root, specs_root))

    return findings


def validate_context_tree(project_root: Path, context_root: Path) -> List[Finding]:
    findings: List[Finding] = []
    expected_dirs = set(CONTEXT_TREE)
    actual_dirs = {path.name for path in context_root.iterdir() if path.is_dir()}
    extra_dirs = sorted(actual_dirs - expected_dirs)
    missing_dirs = sorted(expected_dirs - actual_dirs)

    for dirname in missing_dirs:
        findings.append(Finding("docs", f"docs/context/{dirname}", "required context folder is missing"))
    for dirname in extra_dirs:
        findings.append(Finding("docs", f"docs/context/{dirname}", "unexpected context folder"))

    for dirname, filenames in CONTEXT_TREE.items():
        area_dir = context_root / dirname
        if not area_dir.is_dir():
            continue
        expected_files = set(filenames)
        actual_files = {path.name for path in area_dir.iterdir() if path.is_file()}
        extra_files = sorted(actual_files - expected_files)
        missing_files = sorted(expected_files - actual_files)
        extra_nested = sorted(path.name for path in area_dir.iterdir() if path.is_dir())

        for filename in missing_files:
            findings.append(
                Finding("docs", f"docs/context/{dirname}/{filename}", "required context file is missing")
            )
        for filename in extra_files:
            findings.append(
                Finding("docs", f"docs/context/{dirname}/{filename}", "unexpected context file")
            )
        for nested in extra_nested:
            findings.append(
                Finding("docs", f"docs/context/{dirname}/{nested}", "unexpected nested folder in context")
            )

        for filename in filenames:
            file_path = area_dir / filename
            if not file_path.is_file():
                continue
            relative_path = str(file_path.relative_to(project_root))
            text = file_path.read_text(encoding="utf-8")
            if text.startswith("---"):
                findings.append(Finding("docs", relative_path, "context files must not use frontmatter"))
    return findings


def validate_adr_dir(project_root: Path, adr_root: Path) -> List[Finding]:
    findings: List[Finding] = []
    if not adr_root.is_dir():
        findings.append(Finding("docs", "docs/adr", "docs/adr must be a directory"))
        return findings

    for path in sorted(adr_root.iterdir()):
        relative_path = str(path.relative_to(project_root))
        if path.is_dir():
            findings.append(Finding("docs", relative_path, "docs/adr must not contain nested folders"))
            continue
        if not ADR_FILE_PATTERN.match(path.name):
            findings.append(
                Finding("docs", relative_path, "ADR files must be named 0001-decision-slug.md")
            )
    return findings


def validate_specs_dir(project_root: Path, specs_root: Path) -> List[Finding]:
    findings: List[Finding] = []
    if not specs_root.is_dir():
        findings.append(Finding("docs", "docs/specs", "docs/specs must be a directory"))
        return findings

    for path in sorted(specs_root.iterdir()):
        relative_path = str(path.relative_to(project_root))
        if path.is_file():
            findings.append(Finding("docs", relative_path, "docs/specs must contain feature folders only"))
            continue
        if path.name == "_inbox":
            findings.extend(validate_inbox(project_root, path))
            continue
        if not KEBAB_SLUG_PATTERN.match(path.name):
            findings.append(Finding("docs", relative_path, "feature folder must be lowercase kebab-case"))
            continue
        spec_file = path / "spec.md"
        if not spec_file.is_file():
            findings.append(Finding("docs", f"{relative_path}/spec.md", "feature folder must contain spec.md"))
        issues_dir = path / "issues"
        if issues_dir.exists():
            findings.extend(validate_issues_dir(project_root, issues_dir))
        extra_children = [
            child.name
            for child in path.iterdir()
            if child.name not in {"spec.md", "issues"}
        ]
        for child_name in extra_children:
            findings.append(
                Finding("docs", f"{relative_path}/{child_name}", "unexpected entry in feature folder")
            )
    return findings


def validate_inbox(project_root: Path, inbox_dir: Path) -> List[Finding]:
    findings: List[Finding] = []
    if not inbox_dir.is_dir():
        findings.append(Finding("docs", "docs/specs/_inbox", "docs/specs/_inbox must be a directory"))
        return findings
    for path in sorted(inbox_dir.iterdir()):
        relative_path = str(path.relative_to(project_root))
        if path.is_dir() or path.suffix != ".md" or not KEBAB_SLUG_PATTERN.match(path.stem):
            findings.append(
                Finding("docs", relative_path, "inbox tickets must be kebab-case markdown files")
            )
    return findings


def validate_issues_dir(project_root: Path, issues_dir: Path) -> List[Finding]:
    findings: List[Finding] = []
    relative_dir = str(issues_dir.relative_to(project_root))
    if not issues_dir.is_dir():
        findings.append(Finding("docs", relative_dir, "issues must be a directory"))
        return findings
    for path in sorted(issues_dir.iterdir()):
        relative_path = str(path.relative_to(project_root))
        if path.is_dir() or not ISSUE_FILE_PATTERN.match(path.name):
            findings.append(
                Finding("docs", relative_path, "issue files must be named 01-issue-slug.md")
            )
    return findings


def validate_rules(project_root: Path, lockfile: Optional[Dict[str, object]]) -> List[Finding]:
    findings: List[Finding] = []
    if lockfile is None:
        findings.append(Finding("lockfile", LOCKFILE_NAME, "lockfile is missing"))
        return findings

    for dest in lockfile_dests(lockfile, "rule"):
        rule_path = project_root / dest
        if not rule_path.is_file():
            findings.append(Finding("rules", dest, "required rule file is missing"))
    return findings


def validate_harness(project_root: Path) -> Dict[str, object]:
    lockfile = load_lockfile(project_root)
    findings = []
    findings.extend(validate_skills(project_root, lockfile))
    findings.extend(validate_docs(project_root))
    findings.extend(validate_rules(project_root, lockfile))
    serialized = [finding.as_dict() for finding in findings]
    return {
        "ok": not serialized,
        "finding_count": len(serialized),
        "findings": serialized,
    }


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Validate harness format in a project.")
    parser.add_argument(
        "--target",
        default=".",
        help="Project root to validate. Defaults to the current directory.",
    )
    return parser


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    project_root = Path(args.target).expanduser().resolve()
    result = validate_harness(project_root)
    print(json.dumps(result, indent=2))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
