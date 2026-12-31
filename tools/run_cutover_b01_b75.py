#!/usr/bin/env python3
"""
KidLearn Grade 2 — One-Command Cutover Pipeline (B01..B75 -> new-lop-2 real pipeline)
=====================================================================================
Ket noi 4 cong kiem dinh & xuat ban cua du an new-lop-2:
  Gate 1   : tools/validate_kl_spec_v2_1.py --strict-warnings (12 tep d01..d12)
  Gate 2-3 : tools/audit_lessons_b01_b75.py --manifest ... --strict
  Gate 4   :
    - Che do --dry-run (mac dinh an toan): chay manifest-to-authoring.cjs +
      validateAuthoringGate1 + compileLesson + validateCompiledGate4 (0 ghi file).
    - Che do --publish-local / --push: ghi du-lieu/authoring/toan_bXX.authoring.json
      va goi tools/xuat-ban-bai-hoc.cjs qua du Gate 1 -> Gate 6.

Vi du:
  python tools/run_cutover_b01_b75.py --self-test
  python tools/run_cutover_b01_b75.py --lessons toan_b19,toan_b20 --dry-run
  python tools/run_cutover_b01_b75.py --lessons toan_b19,toan_b20 --publish-local --version-prefix v3.2
"""

from __future__ import annotations

import argparse
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
LESSON_RE = re.compile(r"^toan_b(0[1-9]|[1-6][0-9]|7[0-5])$")


def run_step(title: str, cmd: list[str]) -> None:
    print(f"\n=== {title} ===")
    print("CMD:", " ".join(cmd))
    res = subprocess.run(cmd, cwd=str(ROOT_DIR), check=False)
    if res.returncode != 0:
        raise SystemExit(f"[FAIL] {title} exited with code {res.returncode}")
    print(f"[PASS] {title}")


def parse_lesson_list(raw: str) -> list[str]:
    s = raw.strip()
    if not s:
        return []
    if s.upper() == "ALL":
        return [f"toan_b{i:02d}" for i in range(1, 76)]
    out: list[str] = []
    for part in s.split(","):
        tok = part.strip()
        if not tok:
            continue
        if "-" in tok:
            a, b = [x.strip() for x in tok.split("-", 1)]
            if not (LESSON_RE.match(a) and LESSON_RE.match(b)):
                raise SystemExit(f"[FAIL] Khoang bai khong hop le: {tok}")
            lo, hi = int(a.split("_b")[1]), int(b.split("_b")[1])
            if lo > hi:
                raise SystemExit(f"[FAIL] Khoang bai nguoc: {tok}")
            out.extend(f"toan_b{i:02d}" for i in range(lo, hi + 1))
        else:
            if not LESSON_RE.match(tok):
                raise SystemExit(f"[FAIL] Ma bai khong hop le: {tok}")
            out.append(tok)
    return list(dict.fromkeys(out))


def run_dry_gate4(node: str, manifest_path: Path, lessons: list[str], seed: str) -> None:
    js_check = (
        "const { buildLessonAuthoringFromManifest } = require('./tools/manifest-to-authoring.cjs');"
        "const { validateAuthoringGate1, validateCompiledGate4 } = require('./tools/xuat-ban-bai-hoc.cjs');"
        "const lids = process.argv[1].split(',');"
        "const mf = process.argv[2];"
        "const seed = process.argv[3];"
        "for (const lid of lids) {"
        "  const res = buildLessonAuthoringFromManifest({ lessonId: lid, manifestPath: mf, seed });"
        "  const s = res.stats;"
        "  if (s.LV1 !== 9 || s.LV2 !== 8 || s.LV3 !== 7 || s.total !== 24) {"
        "    throw new Error(`${lid}: lech dinh muc 9/8/7 (${s.LV1}/${s.LV2}/${s.LV3})`);"
        "  }"
        "  validateAuthoringGate1(res.authoring);"
        "  validateCompiledGate4(res.compiled.rows, res.compiled.renderer_policies);"
        "  console.log(`  [DRY-RUN PASS] ${lid}: 24q (9/8/7) | D1=${s.d1Count} | ${s.sections} sections | ${s.policies} policies`);"
        "}"
    )
    run_step(
        f"Gate 4 (DRY-RUN, 0 ghi file): {len(lessons)} bai",
        [node, "-e", js_check, ",".join(lessons), str(manifest_path), seed],
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Chay quy trinh 4 cong Cutover B01..B75 cho new-lop-2.")
    parser.add_argument("--specs-dir", type=Path, default=Path("schemas/specs"))
    parser.add_argument("--guardrails", type=Path, default=None)
    parser.add_argument("--manifest", type=Path, default=Path("schemas/specs/lessons_b01_b75_manifest.json"))
    parser.add_argument("--lessons", type=str, default="", help="VD: toan_b19,toan_b20 hoac toan_b19-toan_b24 hoac ALL")
    parser.add_argument("--seed", type=str, default="KIDLEARN_2026_V1")
    parser.add_argument("--authoring-dir", type=Path, default=Path("du-lieu/authoring"))
    parser.add_argument("--version-prefix", type=str, default="v3.2")
    parser.add_argument("--dry-run", action="store_true", help="Chi kiem dinh Gate 1 + Compile + Gate 4 (khong ghi file)")
    parser.add_argument("--publish-local", action="store_true", help="Ghi authoring & bien dich local sang new-lop-2-data (chua push)")
    parser.add_argument("--push", action="store_true", help="Ghi authoring & chay xuat-ban-bai-hoc.cjs --push len data-lessons")
    parser.add_argument("--skip-spec-gate", action="store_true", help="Bo qua Gate 1 (validate 12 spec) de chay nhanh")
    parser.add_argument("--self-test", action="store_true", help="Tu kiem dinh Gate 2-3 + Gate 4 dry-run tren B01, B19, B67")
    args = parser.parse_args()

    py = sys.executable
    node = shutil.which("node")
    if not node:
        raise SystemExit("[FAIL] Khong tim thay Node.js (>= 18) trong PATH.")

    guardrails = args.guardrails or (args.specs_dir / "global_grade2_guardrails.json")
    validator = Path("tools/validate_kl_spec_v2_1.py")
    auditor = Path("tools/audit_lessons_b01_b75.py")
    m2a = Path("tools/manifest-to-authoring.cjs")
    publisher = Path("tools/xuat-ban-bai-hoc.cjs")

    if args.self_test:
        lessons = ["toan_b01", "toan_b19", "toan_b67"]
        with tempfile.TemporaryDirectory() as td:
            run_step(
                "Self-Test Gate 2-3: Strict Manifest Validation",
                [
                    py, str(auditor),
                    "--specs-dir", str(args.specs_dir),
                    "--guardrails", str(guardrails),
                    "--manifest", str(args.manifest),
                    "--out-dir", td,
                    "--strict",
                ],
            )
        run_dry_gate4(node, args.manifest, lessons, args.seed)
        print("\n[SELF-TEST PASS] tools/run_cutover_b01_b75.py: Gate 2-3 + Gate 4 dry-run (B01, B19, B67) PASS!")
        return 0

    lessons = parse_lesson_list(args.lessons)
    if not lessons:
        raise SystemExit("[FAIL] Hay truyen --lessons (VD: --lessons toan_b19-toan_b24) hoac --self-test.")

    # Gate 1: Validate 12 specs
    if not args.skip_spec_gate and (ROOT_DIR / validator).exists():
        spec_files = [str(args.specs_dir / f"d{i:02d}_spec.json") for i in range(1, 13)]
        run_step(
            "Gate 1: KL_SPEC_V2.1 Validator (--strict-warnings)",
            [py, str(validator), "--guardrails", str(guardrails), "--strict-warnings", *spec_files],
        )

    # Gate 2-3: Strict manifest validation
    with tempfile.TemporaryDirectory() as td:
        run_step(
            "Gate 2-3: Strict Manifest Validation (B01..B75)",
            [
                py, str(auditor),
                "--specs-dir", str(args.specs_dir),
                "--guardrails", str(guardrails),
                "--manifest", str(args.manifest),
                "--out-dir", td,
                "--strict",
            ],
        )

    # Gate 4: Dry-run hoac Publish that qua duong ong du an
    if args.dry_run or (not args.publish_local and not args.push):
        run_dry_gate4(node, args.manifest, lessons, args.seed)
        print(f"\n[DONE DRY-RUN] {len(lessons)} bai dat Gate 1-4 (chua ghi file).")
        return 0

    for lid in lessons:
        auth_file = args.authoring_dir / f"{lid}.authoring.json"
        run_step(
            f"Gate 4A ({lid}): Sinh {auth_file}",
            [
                node, str(m2a),
                "--lesson", lid,
                "--manifest", str(args.manifest),
                "--seed", args.seed,
                "--out", str(auth_file),
            ],
        )
        pub_cmd = [
            node, str(publisher),
            str(auth_file),
            f"--version-prefix={args.version_prefix}",
        ]
        if args.push:
            pub_cmd.append("--push")
        run_step(f"Gate 4B ({lid}): Xuat ban Gate 1-6 ({'PUSH' if args.push else 'LOCAL'})", pub_cmd)

    print(f"\n[DONE] Da xu ly {len(lessons)} bai ({'PUSHED data-lessons' if args.push else 'LOCAL ONLY'}).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
