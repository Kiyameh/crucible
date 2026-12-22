#!/usr/bin/env python3
"""Tests for validate_harness checks."""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path
from typing import List

from validate_harness import CONTEXT_TREE, validate_harness

CURSOR_RULE_FILES = (
    "clean-code.mdc",
    "clean-workflow.mdc",
    "project-context.mdc",
    "style-context.mdc",
)


def write_file(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")


def write_skill(
    root: Path,
    relative_dir: str,
    name: str,
    description: str = "Validate harness format in a project.",
    dependencies: str = "",
    body: str = "# Skill\n",
    extra_frontmatter: str = "",
) -> None:
    skill_dir = root / ".cursor" / "skills" / relative_dir
    write_file(
        skill_dir / "SKILL.md",
        "\n".join(
            [
                "---",
                f"name: {name}",
                f'description: "{description}"',
                extra_frontmatter,
                "metadata:",
                '  version: "1.0.0"',
                '  updated: "2026-12-20"',
                f'  dependencies: "{dependencies}"',
                f"  category: {relative_dir.split('/')[0]}",
                "---",
                "",
                body,
            ]
        ),
    )


def write_valid_harness(root: Path) -> None:
    write_skill(root, "config/validate-harness", "validate-harness")
    write_skill(root, "tools/grill-me", "grill-me", body="Ask questions.\n")
    write_skill(
        root,
        "concept/conceptualize",
        "conceptualize",
        dependencies="grill-me",
        body="Invoke `grill-me`.\n",
    )
    write_skill(
        root,
        "stack/react/react-conventions",
        "react-conventions",
        description="x",
        extra_frontmatter="metadata:\n  version: 1",
    )
    for area, filenames in CONTEXT_TREE.items():
        for filename in filenames:
            write_file(root / "docs" / "context" / area / filename, "")
    write_file(root / "docs" / "GLOSSARY.md", "")
    for filename in CURSOR_RULE_FILES:
        write_file(root / ".cursor" / "rules" / filename, "rule\n")
    write_file(root / ".cursor" / "rules" / "extra.mdc", "extra\n")
    write_lockfile(
        root,
        [
            ".cursor/skills/config/validate-harness",
            ".cursor/skills/tools/grill-me",
            ".cursor/skills/concept/conceptualize",
            ".cursor/skills/stack/react/react-conventions",
        ],
        [f".cursor/rules/{filename}" for filename in CURSOR_RULE_FILES],
    )


def write_lockfile(root: Path, skill_dests: list[str], rule_dests: list[str]) -> None:
    installed = [{"kind": "skill", "dest": dest} for dest in skill_dests]
    installed.extend({"kind": "rule", "dest": dest} for dest in rule_dests)
    write_file(
        root / "crucible-lock.json",
        json.dumps({"agentTarget": "cursor", "installed": installed}),
    )


def add_skill_dest(root: Path, dest: str) -> None:
    lock_path = root / "crucible-lock.json"
    lockfile = json.loads(lock_path.read_text(encoding="utf-8"))
    lockfile["installed"].append({"kind": "skill", "dest": dest})
    lock_path.write_text(json.dumps(lockfile), encoding="utf-8")


class ValidateHarnessTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.root = Path(self.temp_dir.name)
        write_valid_harness(self.root)

    def tearDown(self) -> None:
        self.temp_dir.cleanup()

    def messages(self) -> List[str]:
        result = validate_harness(self.root)
        return [finding["message"] for finding in result["findings"]]

    def test_valid_harness_passes_and_skips_stack(self) -> None:
        result = validate_harness(self.root)
        self.assertTrue(result["ok"], result["findings"])

    def test_missing_lockfile_fails(self) -> None:
        (self.root / "crucible-lock.json").unlink()
        self.assertTrue(any("lockfile is missing" in message for message in self.messages()))

    def test_missing_name_and_short_description_fail(self) -> None:
        write_skill(self.root, "tools/shorty", "shorty", description="Too short")
        add_skill_dest(self.root, ".cursor/skills/tools/shorty")
        skill_file = self.root / ".cursor" / "skills" / "tools" / "shorty" / "SKILL.md"
        skill_file.write_text(
            skill_file.read_text(encoding="utf-8").replace("name: shorty\n", ""),
            encoding="utf-8",
        )
        messages = self.messages()
        self.assertTrue(any("name is missing" in message for message in messages))
        self.assertTrue(any("at least three words" in message for message in messages))

    def test_literal_skill_mentions_are_not_treated_as_dependencies(self) -> None:
        write_skill(
            self.root,
            "development/implement",
            "implement",
            dependencies="",
            body="Ask whether `grill-me` already ran. Do not invoke it here.\n",
        )
        add_skill_dest(self.root, ".cursor/skills/development/implement")
        result = validate_harness(self.root)
        self.assertTrue(result["ok"], result["findings"])

    def test_unknown_declared_dependency_fails(self) -> None:
        write_skill(
            self.root,
            "development/implement",
            "implement",
            dependencies="missing-skill",
            body="Implement the work.\n",
        )
        add_skill_dest(self.root, ".cursor/skills/development/implement")
        self.assertTrue(
            any("unknown skill 'missing-skill'" in message for message in self.messages())
        )

    def test_missing_docs_context_file_fails(self) -> None:
        (self.root / "docs" / "context" / "dx" / "testing.md").unlink()
        self.assertTrue(any("required context file is missing" in message for message in self.messages()))

    def test_missing_required_rule_fails_but_extra_rule_is_allowed(self) -> None:
        (self.root / ".cursor" / "rules" / "clean-code.mdc").unlink()
        messages = self.messages()
        self.assertTrue(any("required rule file is missing" in message for message in messages))
        self.assertFalse(any("extra.mdc" in finding["path"] for finding in validate_harness(self.root)["findings"]))

    def test_claude_flat_lockfile_without_cursor_tree(self) -> None:
        self.temp_dir.cleanup()
        self.temp_dir = tempfile.TemporaryDirectory()
        self.root = Path(self.temp_dir.name)
        write_file(
            self.root / ".claude" / "skills" / "validate-harness" / "SKILL.md",
            "\n".join(
                [
                    "---",
                    "name: validate-harness",
                    'description: "Validate harness format in a project."',
                    "metadata:",
                    '  version: "1.0.0"',
                    '  updated: "2026-12-20"',
                    '  dependencies: ""',
                    "  category: config",
                    "---",
                    "",
                    "# Skill",
                    "",
                ]
            ),
        )
        for area, filenames in CONTEXT_TREE.items():
            for filename in filenames:
                write_file(self.root / "docs" / "context" / area / filename, "")
        write_file(self.root / ".claude" / "rules" / "project-context.md", "router\n")
        write_lockfile(
            self.root,
            [".claude/skills/validate-harness"],
            [".claude/rules/project-context.md"],
        )
        lock = json.loads((self.root / "crucible-lock.json").read_text(encoding="utf-8"))
        lock["agentTarget"] = "claude"
        (self.root / "crucible-lock.json").write_text(json.dumps(lock), encoding="utf-8")
        self.assertFalse((self.root / ".cursor").exists())
        result = validate_harness(self.root)
        self.assertTrue(result["ok"], result["findings"])


if __name__ == "__main__":
    unittest.main()
