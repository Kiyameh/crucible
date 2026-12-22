#!/usr/bin/env python3
"""Tests for setup_harness catalog, dependency resolution, and install."""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from setup_harness import (
    HarnessError,
    build_catalog,
    discover_skills,
    install_harness,
    parse_dependencies,
    parse_frontmatter,
    resolve_skills,
)


def write_skill(
    root: Path,
    relative_dir: str,
    name: str,
    dependencies: str = "",
    description: str = "Example skill",
) -> None:
    skill_dir = root / ".cursor" / "skills" / relative_dir
    skill_dir.mkdir(parents=True, exist_ok=True)
    (skill_dir / "SKILL.md").write_text(
        "\n".join(
            [
                "---",
                f"name: {name}",
                f'description: "{description}"',
                "metadata:",
                '  version: "1.0.0"',
                f'  dependencies: "{dependencies}"',
                "---",
                "",
                f"# {name}",
                "",
            ]
        ),
        encoding="utf-8",
    )


class ParseFrontmatterTests(unittest.TestCase):
    def test_reads_folded_description_and_dependencies(self) -> None:
        fields = parse_frontmatter(
            "\n".join(
                [
                    "---",
                    "name: research",
                    "description: >",
                    "  Investigate a topic",
                    "  across sources.",
                    "metadata:",
                    '  dependencies: "context-store, grill-me"',
                    "---",
                    "",
                    "# Research",
                    "",
                ]
            )
        )
        self.assertEqual(fields["name"], "research")
        self.assertEqual(fields["description"], "Investigate a topic across sources.")
        self.assertEqual(parse_dependencies(fields["dependencies"]), ["context-store", "grill-me"])

    def test_empty_dependencies(self) -> None:
        self.assertEqual(parse_dependencies(""), [])
        self.assertEqual(parse_dependencies("  "), [])


class CatalogAndResolveTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.source = Path(self.temp_dir.name)
        write_skill(self.source, "config/setup-harness", "setup-harness")
        write_skill(self.source, "tools/grill-me", "grill-me")
        write_skill(self.source, "documentation/knowledge-store", "knowledge-store")
        write_skill(self.source, "core/naming-conventions", "naming-conventions")
        write_skill(self.source, "concept/conceptualize", "conceptualize", "grill-me")
        write_skill(self.source, "design/domain-modeling", "domain-modeling", "knowledge-store")
        write_skill(self.source, "stack/react/react-conventions", "react-conventions")
        write_skill(self.source, "stack/css/css-conventions", "css-conventions")
        write_skill(self.source, "development/implement", "implement", "specs-store")
        write_skill(self.source, "documentation/specs-store", "specs-store", "triage")
        write_skill(self.source, "development/triage", "triage")
        (self.source / ".cursor" / "skills" / "content").mkdir(parents=True, exist_ok=True)
        (self.source / ".cursor" / "rules").mkdir(parents=True, exist_ok=True)
        (self.source / ".cursor" / "rules" / "clean-code.mdc").write_text("rule", encoding="utf-8")
        (self.source / "docs" / "context").mkdir(parents=True, exist_ok=True)
        (self.source / "docs" / "GLOSSARY.md").write_text("", encoding="utf-8")
        (self.source / "docs" / "context" / "keep.md").write_text("source", encoding="utf-8")

    def tearDown(self) -> None:
        self.temp_dir.cleanup()

    def test_catalog_groups_always_phases_and_stack_technologies(self) -> None:
        catalog = build_catalog(self.source)
        always_names = {
            skill["name"]
            for category in catalog["always"].values()
            for skill in category
        }
        self.assertEqual(
            always_names,
            {"setup-harness", "grill-me", "knowledge-store", "specs-store", "naming-conventions"},
        )
        self.assertEqual(catalog["phases"]["content"], [])
        self.assertEqual(
            [skill["name"] for skill in catalog["phases"]["stack"]["react"]],
            ["react-conventions"],
        )
        self.assertIn("clean-code.mdc", catalog["rules"])
        self.assertIn("GLOSSARY.md", catalog["docs"])

    def test_resolve_includes_always_selected_stack_and_transitive_dependencies(self) -> None:
        skills = discover_skills(self.source)
        resolved = resolve_skills(skills, ["conceptualize", "implement"], ["react"])
        self.assertIn("setup-harness", resolved)
        self.assertIn("conceptualize", resolved)
        self.assertIn("grill-me", resolved)
        self.assertIn("react-conventions", resolved)
        self.assertNotIn("css-conventions", resolved)
        self.assertIn("implement", resolved)
        self.assertIn("specs-store", resolved)
        self.assertIn("triage", resolved)

    def test_unknown_skill_or_technology_fails(self) -> None:
        skills = discover_skills(self.source)
        with self.assertRaises(HarnessError):
            resolve_skills(skills, ["missing-skill"], [])
        with self.assertRaises(HarnessError):
            resolve_skills(skills, [], ["unknown-tech"])

    def test_unknown_declared_dependency_fails_before_resolution(self) -> None:
        write_skill(self.source, "development/broken", "broken", "does-not-exist")
        skills = discover_skills(self.source)
        with self.assertRaisesRegex(HarnessError, "Unknown skill: does-not-exist"):
            resolve_skills(skills, ["conceptualize"], [])

    def test_circular_dependency_fails(self) -> None:
        write_skill(self.source, "development/alpha", "alpha", "beta")
        write_skill(self.source, "development/beta", "beta", "alpha")
        skills = discover_skills(self.source)
        with self.assertRaisesRegex(HarnessError, "Circular skill dependency"):
            resolve_skills(skills, ["alpha"], [])


class InstallTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.source = Path(self.temp_dir.name) / "source"
        self.target = Path(self.temp_dir.name) / "target"
        self.source.mkdir()
        write_skill(self.source, "config/setup-harness", "setup-harness")
        write_skill(self.source, "tools/grill-me", "grill-me")
        write_skill(self.source, "documentation/knowledge-store", "knowledge-store")
        write_skill(self.source, "core/naming-conventions", "naming-conventions")
        write_skill(self.source, "concept/conceptualize", "conceptualize", "grill-me")
        write_skill(self.source, "stack/react/react-conventions", "react-conventions")
        (self.source / ".cursor" / "rules").mkdir(parents=True, exist_ok=True)
        (self.source / ".cursor" / "rules" / "clean-code.mdc").write_text("canonical", encoding="utf-8")
        (self.source / "docs").mkdir(parents=True, exist_ok=True)
        (self.source / "docs" / "GLOSSARY.md").write_text("", encoding="utf-8")

    def tearDown(self) -> None:
        self.temp_dir.cleanup()

    def test_install_copies_skills_rules_and_docs_without_overwriting_existing_docs(self) -> None:
        self.target.mkdir()
        existing_rule = self.target / ".cursor" / "rules" / "clean-code.mdc"
        existing_rule.parent.mkdir(parents=True, exist_ok=True)
        existing_rule.write_text("project-rule", encoding="utf-8")
        existing_glossary = self.target / "docs" / "GLOSSARY.md"
        existing_glossary.parent.mkdir(parents=True, exist_ok=True)
        existing_glossary.write_text("Project terms", encoding="utf-8")

        result = install_harness(self.source, self.target, ["conceptualize"], ["react"])

        self.assertTrue((self.target / ".cursor" / "skills" / "config" / "setup-harness" / "SKILL.md").is_file())
        self.assertTrue((self.target / ".cursor" / "skills" / "concept" / "conceptualize" / "SKILL.md").is_file())
        self.assertTrue((self.target / ".cursor" / "skills" / "tools" / "grill-me" / "SKILL.md").is_file())
        self.assertTrue((self.target / ".cursor" / "skills" / "stack" / "react" / "react-conventions" / "SKILL.md").is_file())
        self.assertEqual(existing_rule.read_text(encoding="utf-8"), "project-rule")
        self.assertEqual(existing_glossary.read_text(encoding="utf-8"), "Project terms")
        self.assertIn("conceptualize", result["selected_skills"])
        self.assertIn("grill-me", result["always_skills"])
        json.dumps(result)


if __name__ == "__main__":
    unittest.main()
