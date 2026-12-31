#!/usr/bin/env python3
"""
KidLearn Grade 2 — Reverse Lesson Auditor, Manifest Generator & Validator (B01..B75)
====================================================================================
Đảo ma trận 12 tệp đặc tả D01..D12 (KL_SPEC_V2.1) sang 75 bài học (toan_b01..toan_b75),
nạp hồ sơ tiến độ KNTT (14 chủ đề, 29 mốc intra_semester_lock, 75 tên bài & 75 thẻ kiến thức),
xuất lessons_b01_b75_manifest.draft.json (hoặc --emit-manifest) và kiểm định nghiêm ngặt --strict.

Ví dụ chạy:
  1) Tự kiểm định nội bộ (không cần 12 file spec):
     python tools/audit_lessons_b01_b75.py \
       --progression-profiles schemas/specs/kntt_g2_progression_profiles.json \
       --self-test

  2) Kiểm toán ngược + sinh manifest 75 bài từ 12 tệp Final D01..D12:
     python tools/audit_lessons_b01_b75.py \
       --specs-dir schemas/specs \
       --guardrails schemas/specs/global_grade2_guardrails.json \
       --progression-profiles schemas/specs/kntt_g2_progression_profiles.json \
       --out-dir audit_lessons_out \
       --emit-draft-manifest

  3) Kiểm định nghiêm ngặt manifest trước khi chạy PR 4E lesson-compiler.cjs:
     python tools/audit_lessons_b01_b75.py \
       --specs-dir schemas/specs \
       --guardrails schemas/specs/global_grade2_guardrails.json \
       --manifest schemas/specs/lessons_b01_b75_manifest.json \
       --out-dir audit_lessons_out \
       --strict
"""

from __future__ import annotations

import argparse
import copy
import datetime as dt
import json
import re
import sys
import tempfile
from collections import Counter
from pathlib import Path
from typing import Any

LESSON_ID_RE = re.compile(r"^toan_b(0[1-9]|[1-6][0-9]|7[0-5])$")
LESSON_MENTION_RE = re.compile(r"\btoan_b(0[1-9]|[1-6][0-9]|7[0-5])\b")
ID_RE = re.compile(r"^[A-Za-z0-9_]{1,40}$")
SGK_VERIFY_TAG_RE = re.compile(r"\[?\s*CẦN\s+XÁC\s+MINH\s+SGK\s*\]?|TODO_SGK|TBD_SGK", re.IGNORECASE)

FORBIDDEN_GLOBAL_UNITS = {
    "g", "gam", "mm", "mi-li-mét", "milimet", "ml", "mi-li-lít", "mililit",
    "°c", "độ c", "giây", "tấn", "tạ", "yến",
    "cm2", "dm2", "m2", "km2", "cm²", "dm²", "m²", "km²", "ha",
}
FORBIDDEN_HK1_UNITS = {
    "dm", "đề-xi-mét", "m", "mét", "km", "ki-lô-mét", "đồng", "vnđ", "vnd", "đ",
}
HK1_ALLOWED_UNITS_DEFAULT = ["cm", "kg", "l", "giờ", "phút", "ngày", "tuần", "tháng"]
HK2_ALLOWED_UNITS_DEFAULT = [
    "cm", "dm", "m", "km", "kg", "l", "giờ", "phút", "ngày", "tuần", "tháng", "năm", "đồng",
]
HK1_MULDIV_HINT_RE = re.compile(r"(?:×|\s:\s)|\b(?:bảng\s+nhân|bảng\s+chia|thừa\s+số|số\s+bị\s+chia|thương)\b", re.IGNORECASE)

SPECIAL_EXPERIENCE_LESSONS = {"toan_b17", "toan_b27", "toan_b31", "toan_b57", "toan_b67"}
SPECIAL_CHECKPOINT_LESSONS = {
    "toan_b14": "MIDTERM_EXAM",
    "toan_b36": "FINAL_EXAM",
    "toan_b54": "MIDTERM_EXAM",
    "toan_b75": "FINAL_EXAM",
}


def lesson_num(lesson_id: str) -> int:
    return int(lesson_id.split("_b")[1])


def lesson_semester(lesson_id: str) -> str:
    return "HK1" if lesson_num(lesson_id) <= 36 else "HK2"


def read_json_strict(path: Path) -> tuple[dict[str, Any], list[str]]:
    issues: list[str] = []
    raw = path.read_bytes()
    if raw.startswith(b"\xef\xbb\xbf"):
        issues.append(f"{path.name}: phát hiện UTF-8 BOM")
    if b"\r\n" in raw:
        issues.append(f"{path.name}: phát hiện CRLF (yêu cầu LF)")
    data = json.loads(raw.decode("utf-8"))
    return data, issues


def write_json_lf(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    path.write_bytes(text.encode("utf-8"))


def scan_strings_for_tag(obj: Any, regex: re.Pattern[str], path: str = "") -> list[tuple[str, str]]:
    hits: list[tuple[str, str]] = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            hits.extend(scan_strings_for_tag(v, regex, f"{path}.{k}" if path else k))
    elif isinstance(obj, list):
        for idx, item in enumerate(obj):
            hits.extend(scan_strings_for_tag(item, regex, f"{path}[{idx}]"))
    elif isinstance(obj, str) and regex.search(obj):
        hits.append((path, obj.strip()[:160]))
    return hits


def resolve_effective_semester(group_sems: list[str], var_lock: str | None, sm_lock: str | None) -> str:
    if sm_lock in ("HK1", "HK2"):
        return sm_lock
    if var_lock in ("HK1", "HK2"):
        return var_lock
    if group_sems == ["HK1"]:
        return "HK1"
    if group_sems == ["HK2"]:
        return "HK2"
    return "BOTH"


def semester_compatible(lesson_sem: str, item_sem: str) -> bool:
    if item_sem == "BOTH":
        return True
    if lesson_sem == "HK1":
        return item_sem == "HK1"
    return item_sem in ("HK1", "HK2")


def load_progression_profiles(profile_path: Path) -> dict[str, Any]:
    data, issues = read_json_strict(profile_path)
    if issues:
        print(f"[WARN] progression profile: {'; '.join(issues)}")

    by_order: dict[int, dict[str, Any]] = {}
    for m in data.get("milestones", []):
        lo, hi = m["lesson_range"]
        for order in range(lo, hi + 1):
            if order in by_order:
                raise ValueError(
                    f"Trùng mốc tiến độ tại Bài {order:02d}: "
                    f"{by_order[order]['profile_id']} vs {m['profile_id']}"
                )
            by_order[order] = m

    missing = [i for i in range(1, 76) if i not in by_order]
    if missing:
        raise ValueError(f"Thiếu mốc tiến độ cho các bài: {missing}")

    ltype_by_order: dict[int, str] = {}
    for ltype, orders in data.get("lesson_type_overrides", {}).items():
        for o in orders:
            ltype_by_order[int(o)] = ltype

    topics_out = []
    for t in data.get("topics", []):
        lo, hi = t["lesson_range"]
        topics_out.append({
            "topic_id": t["topic_id"],
            "title": t["title"],
            "semester": t["semester"],
            "lesson_ids": [f"toan_b{i:02d}" for i in range(lo, hi + 1)],
        })

    titles = data.get("lesson_titles", {})
    missing_titles = [f"toan_b{i:02d}" for i in range(1, 76) if f"toan_b{i:02d}" not in titles]
    if missing_titles:
        raise ValueError(f"Thiếu lesson_titles cho các bài: {missing_titles}")

    pedagogy = data.get("lesson_pedagogy", {})

    return {
        "by_order": by_order,
        "ltype_by_order": ltype_by_order,
        "topics": topics_out,
        "titles": titles,
        "pedagogy": pedagogy,
    }


def load_specs_and_guardrails(specs_dir: Path, guardrails_path: Path) -> dict[str, Any]:
    integrity_errors: list[str] = []
    integrity_warnings: list[str] = []

    if not guardrails_path.exists():
        raise FileNotFoundError(f"Không tìm thấy guardrails: {guardrails_path}")
    guardrails, gr_issues = read_json_strict(guardrails_path)
    integrity_warnings.extend(gr_issues)

    specs: dict[str, dict[str, Any]] = {}
    all_new_widgets: dict[str, str] = {}
    variant_index: dict[str, dict[str, Any]] = {}

    for i in range(1, 13):
        gid = f"D{i:02d}"
        fpath = specs_dir / f"d{i:02d}_spec.json"
        if not fpath.exists():
            integrity_errors.append(f"Thiếu tệp đặc tả bắt buộc: {fpath.name}")
            continue
        spec, f_issues = read_json_strict(fpath)
        integrity_warnings.extend(f_issues)
        if spec.get("schema_version") != "KL_SPEC_V2.1":
            integrity_errors.append(f"{fpath.name}: schema_version={spec.get('schema_version')!r} != 'KL_SPEC_V2.1'")
        meta_gid = spec.get("meta", {}).get("group_id")
        if meta_gid != gid:
            integrity_errors.append(f"{fpath.name}: meta.group_id={meta_gid!r} != {gid!r}")
        specs[gid] = spec

        for w in spec.get("widget_catalog", []):
            tid = w.get("template_id", "")
            if tid in all_new_widgets:
                integrity_errors.append(f"Trùng widget mới '{tid}' giữa {all_new_widgets[tid]} và {gid}")
            all_new_widgets[tid] = gid

        group_sems = spec.get("meta", {}).get("semesters", ["HK1", "HK2"])
        group_lessons = list(spec.get("meta", {}).get("lessons", []))
        for v in spec.get("variants", []):
            vid = v["variant_id"]
            gr = v.get("generator_rules", {})
            rr = v.get("renderer_routing", {})
            var_lock = gr.get("semester_lock")
            sub_modes = gr.get("sub_modes") or []
            sm_map: dict[str, dict[str, Any]] = {}
            for sm in sub_modes:
                mid = sm["mode_id"]
                sm_eff_sem = resolve_effective_semester(group_sems, var_lock, sm.get("semester_lock"))
                sm_map[mid] = {
                    "mode_id": mid,
                    "effective_semester": sm_eff_sem,
                    "raw": sm,
                }

            direct_lessons = set()
            for field in ("lessons", "lesson_ids"):
                if isinstance(v.get(field), list):
                    direct_lessons.update(x for x in v[field] if LESSON_ID_RE.match(str(x)))
            for text_field in (v.get("pedagogy_goal", ""), v.get("notes", "")):
                if isinstance(text_field, str):
                    for m in LESSON_MENTION_RE.finditer(text_field):
                        direct_lessons.add(m.group(0))

            variant_index[vid] = {
                "group_id": gid,
                "variant_id": vid,
                "name": v.get("name", ""),
                "level": v.get("level", ""),
                "renderer_id": rr.get("renderer_id", ""),
                "question_type": rr.get("question_type", ""),
                "template_id": rr.get("template_id"),
                "e04Approved": rr.get("e04Approved") is True,
                "effective_semester": resolve_effective_semester(group_sems, var_lock, None),
                "group_lessons": group_lessons,
                "direct_lessons": sorted(direct_lessons),
                "sub_modes": sm_map,
                "raw": v,
            }

    reg_widgets = guardrails.get("widget_ownership_registry", {})
    if len(specs) == 12 and reg_widgets and all_new_widgets != reg_widgets:
        missing_in_spec = sorted(set(reg_widgets.items()) - set(all_new_widgets.items()))
        extra_in_spec = sorted(set(all_new_widgets.items()) - set(reg_widgets.items()))
        integrity_errors.append(
            f"Lệch widget_ownership_registry: thiếu={missing_in_spec}, thừa={extra_in_spec}"
        )

    return {
        "guardrails": guardrails,
        "specs": specs,
        "variant_index": variant_index,
        "integrity_errors": integrity_errors,
        "integrity_warnings": integrity_warnings,
    }


def run_reverse_audit(loaded: dict[str, Any], min_variants: int) -> dict[str, Any]:
    specs = loaded["specs"]
    variant_index = loaded["variant_index"]

    all_75_lessons = [f"toan_b{i:02d}" for i in range(1, 76)]
    lesson_groups: dict[str, list[str]] = {lid: [] for lid in all_75_lessons}
    non_standard_lessons: list[tuple[str, str]] = []
    sgk_verify_hits: list[dict[str, str]] = []
    e04_policy_pairs: list[str] = []

    for gid, spec in sorted(specs.items()):
        for lid in spec.get("meta", {}).get("lessons", []):
            if not LESSON_ID_RE.match(lid):
                non_standard_lessons.append((gid, lid))
                continue
            lesson_groups[lid].append(gid)
        for path, snippet in scan_strings_for_tag(spec, SGK_VERIFY_TAG_RE, gid):
            sgk_verify_hits.append({"group_id": gid, "path": path, "snippet": snippet})

    for vid, vinfo in sorted(variant_index.items()):
        if vinfo["renderer_id"] in ("D5", "D9"):
            if vinfo["e04Approved"]:
                e04_policy_pairs.append(f"{vinfo['renderer_id']}|{vid}")
            else:
                loaded["integrity_errors"].append(f"{vid}: dùng {vinfo['renderer_id']} nhưng thiếu e04Approved: true")

    lesson_reports: list[dict[str, Any]] = []
    red_flags: list[dict[str, Any]] = []

    for lid in all_75_lessons:
        sem = lesson_semester(lid)
        groups = sorted(set(lesson_groups[lid]))

        direct_variants: list[dict[str, Any]] = []
        eligible_candidates: list[dict[str, Any]] = []
        blocked_hk2_in_hk1: list[str] = []
        hk1_muldiv_suspects: list[str] = []
        levels_present: Counter[str] = Counter()

        for vid, vinfo in sorted(variant_index.items()):
            gid = vinfo["group_id"]
            if gid not in groups and lid not in vinfo["direct_lessons"]:
                continue

            is_direct = lid in vinfo["direct_lessons"]
            if vinfo["sub_modes"]:
                eligible_sms = []
                for mid, sm_info in vinfo["sub_modes"].items():
                    if semester_compatible(sem, sm_info["effective_semester"]):
                        eligible_sms.append(mid)
                        if sem == "HK1":
                            sm_prompt = str(sm_info["raw"].get("prompt_template", ""))
                            if HK1_MULDIV_HINT_RE.search(sm_prompt):
                                hk1_muldiv_suspects.append(f"{vid}.{mid}")
                    elif sem == "HK1" and sm_info["effective_semester"] == "HK2":
                        blocked_hk2_in_hk1.append(f"{vid}.{mid}")
            else:
                eligible_sms = []
                if not semester_compatible(sem, vinfo["effective_semester"]):
                    if sem == "HK1":
                        blocked_hk2_in_hk1.append(vid)
                    continue

            if vinfo["sub_modes"] and not eligible_sms:
                continue

            rec = {
                "group_id": gid,
                "variant_id": vid,
                "name": vinfo["name"],
                "level": vinfo["level"],
                "renderer_id": vinfo["renderer_id"] or vinfo["question_type"],
                "e04Approved": vinfo["e04Approved"],
                "eligible_sub_modes": eligible_sms,
                "match_source": "DIRECT_TAG" if is_direct else "GROUP_META_INHERITED",
            }
            eligible_candidates.append(rec)
            if is_direct:
                direct_variants.append(rec)
            levels_present[vinfo["level"]] += 1

        flags: list[str] = []
        if not groups:
            flags.append("EMPTY_NO_GROUP")
        if len(eligible_candidates) == 0:
            flags.append("EMPTY_NO_ELIGIBLE_VARIANT")
        elif len(eligible_candidates) < min_variants:
            flags.append(f"THIN_COVERAGE(<{min_variants}_VARIANTS)")
        if len(groups) == 1:
            flags.append("SINGLE_GROUP_ONLY")
        missing_levels = [lv for lv in ("LV1", "LV2", "LV3") if levels_present[lv] == 0]
        if missing_levels:
            flags.append(f"MISSING_LEVELS({','.join(missing_levels)})")
        if not direct_variants:
            flags.append("NO_VARIANT_LEVEL_TAG_NEEDS_CURATION")
        if lid in SPECIAL_EXPERIENCE_LESSONS:
            flags.append("EXPERIENCE_ACTIVITY_CHECK_SGK")
        if lid in SPECIAL_CHECKPOINT_LESSONS:
            flags.append(f"CHECKPOINT_{SPECIAL_CHECKPOINT_LESSONS[lid]}")
        if hk1_muldiv_suspects:
            flags.append(f"HK1_MULDIV_SUSPECT({len(hk1_muldiv_suspects)})")

        entry = {
            "lesson_id": lid,
            "order": lesson_num(lid),
            "semester": sem,
            "groups": groups,
            "direct_variant_count": len(direct_variants),
            "eligible_variant_count": len(eligible_candidates),
            "eligible_sub_mode_count": sum(max(1, len(c["eligible_sub_modes"])) for c in eligible_candidates),
            "level_counts": {lv: levels_present[lv] for lv in ("LV1", "LV2", "LV3")},
            "blocked_hk2_items_count": len(blocked_hk2_in_hk1),
            "hk1_muldiv_suspects": hk1_muldiv_suspects,
            "flags": flags,
            "candidates": eligible_candidates,
        }
        lesson_reports.append(entry)

        hard_flags = [
            f for f in flags
            if f != "NO_VARIANT_LEVEL_TAG_NEEDS_CURATION" and not f.startswith("CHECKPOINT_")
        ]
        if hard_flags:
            red_flags.append({
                "lesson_id": lid,
                "semester": sem,
                "groups": groups,
                "eligible_variant_count": len(eligible_candidates),
                "hard_flags": hard_flags,
            })

    summary = {
        "specs_loaded": len(specs),
        "total_variants": len(variant_index),
        "total_sub_modes": sum(len(v["sub_modes"]) for v in variant_index.values()),
        "lessons_with_at_least_1_group": sum(1 for r in lesson_reports if r["groups"]),
        "lessons_with_0_eligible_variants": sum(1 for r in lesson_reports if r["eligible_variant_count"] == 0),
        "lessons_below_min_variants": sum(1 for r in lesson_reports if r["eligible_variant_count"] < min_variants),
        "lessons_missing_direct_variant_tags": sum(1 for r in lesson_reports if r["direct_variant_count"] == 0),
        "red_flag_lessons_count": len(red_flags),
        "sgk_verify_tag_hits_count": len(sgk_verify_hits),
        "non_standard_lesson_ids": non_standard_lessons,
        "e04_policy_pairs_count": len(e04_policy_pairs),
    }

    return {
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "summary": summary,
        "integrity_errors": loaded["integrity_errors"],
        "integrity_warnings": loaded["integrity_warnings"],
        "sgk_verify_hits": sgk_verify_hits,
        "e04_policy_pairs": sorted(set(e04_policy_pairs)),
        "red_flags": red_flags,
        "lessons": lesson_reports,
    }


def filter_candidate_by_milestone(
    cand: dict[str, Any],
    vinfo: dict[str, Any],
    milestone: dict[str, Any],
) -> tuple[list[str], list[str], bool]:
    """
    Trả về (allowed_sub_modes, blocked_scoped_sub_modes, accepted_variant).
    """
    filters = milestone.get("draft_filters", {})
    blocked_groups = set(filters.get("blocked_groups", []))
    if cand["group_id"] in blocked_groups:
        blocked = [f"{cand['variant_id']}.{mid}" for mid in cand["eligible_sub_modes"]]
        return [], blocked, False

    blocked_kws = [kw.lower() for kw in filters.get("blocked_keywords", [])]
    allow_pv1000 = filters.get("allow_pv1000", milestone["intra_semester_lock"]["max_number"] >= 1000)
    allow_pv1000_arith = filters.get("allow_pv1000_arithmetic", allow_pv1000)

    if not cand["eligible_sub_modes"]:
        haystack = f"{cand['name']} {vinfo['raw'].get('prompt_template', '')}".lower()
        if not allow_pv1000 and ("1000" in haystack or "1 000" in haystack or "ba chữ số" in haystack):
            return [], [], False
        if any(kw in haystack for kw in blocked_kws):
            return [], [], False
        return [], [], True

    kept: list[str] = []
    blocked_scoped: list[str] = []
    for mid in cand["eligible_sub_modes"]:
        sm_raw = vinfo["sub_modes"][mid]["raw"]
        haystack = f"{mid} {cand['name']} {sm_raw.get('prompt_template', '')}".lower()

        is_pv1000_mode = (
            "1000" in haystack
            or "1 000" in haystack
            or "3d" in mid.lower()
            or "ba chữ số" in haystack
        )
        is_arith_group = cand["group_id"] in ("D03", "D04", "D05", "D11")

        reject = False
        if not allow_pv1000 and is_pv1000_mode:
            reject = True
        elif allow_pv1000 and not allow_pv1000_arith and is_pv1000_mode and is_arith_group:
            reject = True
        elif any(kw in haystack for kw in blocked_kws):
            reject = True

        if reject:
            blocked_scoped.append(f"{cand['variant_id']}.{mid}")
        else:
            kept.append(mid)

    return kept, blocked_scoped, bool(kept)


def select_balanced_candidates(filtered_cands: list[tuple[dict[str, Any], list[str]]], max_slots: int = 6) -> list[tuple[dict[str, Any], list[str]]]:
    """Ưu tiên trải đều 3 mức LV1, LV2, LV3 thay vì cắt lấy 4 mục đầu tiên."""
    by_lv: dict[str, list[tuple[dict[str, Any], list[str]]]] = {"LV1": [], "LV2": [], "LV3": [], "OTHER": []}
    for item in filtered_cands:
        lv = item[0].get("level", "OTHER")
        by_lv[lv if lv in ("LV1", "LV2", "LV3") else "OTHER"].append(item)

    chosen: list[tuple[dict[str, Any], list[str]]] = []
    chosen_vids: set[str] = set()
    # Target ratio: LV1 (2), LV2 (2), LV3 (2) -> fill up to max_slots
    for round_idx in range(3):
        for lv in ("LV1", "LV2", "LV3", "OTHER"):
            if len(chosen) >= max_slots:
                break
            bucket = by_lv[lv]
            if round_idx < len(bucket):
                cand, sms = bucket[round_idx]
                if cand["variant_id"] not in chosen_vids:
                    chosen.append((cand, sms))
                    chosen_vids.add(cand["variant_id"])
    for cand, sms in filtered_cands:
        if len(chosen) >= max_slots:
            break
        if cand["variant_id"] not in chosen_vids:
            chosen.append((cand, sms))
            chosen_vids.add(cand["variant_id"])
    return chosen


def build_draft_manifest(
    audit: dict[str, Any],
    variant_index: dict[str, dict[str, Any]],
    profiles: dict[str, Any] | None = None,
    max_core_slots: int = 6,
) -> dict[str, Any]:
    lessons_out: list[dict[str, Any]] = []

    for rec in audit["lessons"]:
        lid = rec["lesson_id"]
        order = rec["order"]
        sem = rec["semester"]

        milestone = profiles["by_order"][order] if profiles else None
        if profiles:
            ltype = profiles["ltype_by_order"].get(order, "NEW_KNOWLEDGE")
            topic_id = milestone["topic_id"]
            lock = copy.deepcopy(milestone["intra_semester_lock"])
            lesson_title = profiles["titles"][lid]
            ped_src = profiles.get("pedagogy", {}).get(lid)
        else:
            ltype = SPECIAL_CHECKPOINT_LESSONS.get(
                lid,
                "EXPERIENCE_ACTIVITY" if lid in SPECIAL_EXPERIENCE_LESSONS else "NEW_KNOWLEDGE",
            )
            topic_id = "CHU_DE_HK1_DRAFT" if sem == "HK1" else "CHU_DE_HK2_DRAFT"
            lock = {
                "max_number": 100 if sem == "HK1" else 1000,
                "allowed_operations": ["+", "-"] if sem == "HK1" else ["+", "-", "×", ":"],
                "allow_regrouping": "CARRY_OR_BORROW_1",
                "allowed_tables": [] if sem == "HK1" else [2, 5],
                "allowed_units": HK1_ALLOWED_UNITS_DEFAULT if sem == "HK1" else HK2_ALLOWED_UNITS_DEFAULT,
                "max_steps": 1 if sem == "HK1" else 2,
                "forbidden_sub_modes": [],
            }
            lesson_title = f"[CẦN ĐIỀN TÊN BÀI SGK KNTT] Bài {order:02d}"
            ped_src = None

        auto_forbidden: set[str] = set(lock.get("forbidden_sub_modes", []))
        direct = [c for c in rec["candidates"] if c["match_source"] == "DIRECT_TAG"]
        pool = direct if direct else rec["candidates"]

        filtered_pool: list[tuple[dict[str, Any], list[str]]] = []
        for c in pool:
            vinfo = variant_index[c["variant_id"]]
            if milestone:
                kept_sms, blocked_sms, accepted = filter_candidate_by_milestone(c, vinfo, milestone)
                auto_forbidden.update(blocked_sms)
                if not accepted:
                    continue
                filtered_pool.append((c, kept_sms))
            else:
                filtered_pool.append((c, c["eligible_sub_modes"]))

        selected_pairs = select_balanced_candidates(filtered_pool, max_slots=max_core_slots)
        core_slots: list[dict[str, Any]] = []
        e04_pairs: list[str] = []

        for idx, (c, use_sms) in enumerate(selected_pairs, start=1):
            core_slots.append({
                "slot_id": f"{lid}_core_{idx:02d}",
                "group_id": c["group_id"],
                "variant_id": c["variant_id"],
                "sub_mode_ids": use_sms,
                "quota": {"min": 1, "max": 3},
                "notes": f"Auto-draft ({c['match_source']}, {milestone['profile_id'] if milestone else 'DEFAULT'})",
            })
            if c["renderer_id"] in ("D5", "D9") and c["e04Approved"]:
                e04_pairs.append(f"{c['renderer_id']}|{c['variant_id']}")

        lock["forbidden_sub_modes"] = sorted(auto_forbidden)

        if ped_src:
            pedagogy_block = {
                "learning_objectives": list(ped_src["learning_objectives"]),
                "prerequisite_lessons": list(ped_src["prerequisite_lessons"]) if "prerequisite_lessons" in ped_src else ([f"toan_b{order - 1:02d}"] if order > 1 else []),
                "knowledge_card": copy.deepcopy(ped_src["knowledge_card"]),
            }
        else:
            pedagogy_block = {
                "learning_objectives": [
                    f"[CẦN ĐIỀN MỤC TIÊU SƯ PHẠM] Hoàn thành yêu cầu trọng tâm của Bài {order:02d} ({sem})."
                ],
                "prerequisite_lessons": [f"toan_b{order - 1:02d}"] if order > 1 else [],
                "knowledge_card": {
                    "summary_vi": f"[CẦN ĐIỀN TÓM TẮT KIẾN THỨC] Nội dung cốt lõi Bài {order:02d}.",
                    "key_rule_vi": f"[CẦN ĐIỀN GHI NHỚ NGẮN] Quy tắc cần nhớ của Bài {order:02d}.",
                },
            }

        lessons_out.append({
            "lesson_id": lid,
            "order": order,
            "title": lesson_title,
            "topic_id": topic_id,
            "semester": sem,
            "lesson_type": ltype,
            "sgk_verification": {
                "status": "NEEDS_SGK_CHECK" if rec["flags"] else "PENDING",
                "notes": "; ".join(rec["flags"]) if rec["flags"] else "Đã khóa khung mốc tiến độ; chờ rà SGK theo chủ đề.",
            },
            "intra_semester_lock": lock,
            "pedagogy": pedagogy_block,
            "session_blueprint": {
                "total_questions": 10,
                "level_distribution": {"LV1": 4, "LV2": 4, "LV3": 2},
                "core_slots": core_slots,
                "review_slots": [],
                "visual_renderer_policy_pairs": sorted(set(e04_pairs)),
            },
        })

    topics = profiles["topics"] if profiles else [
        {"topic_id": "CHU_DE_HK1_DRAFT", "title": "[TẠM GOM HK1]", "semester": "HK1", "lesson_ids": [f"toan_b{i:02d}" for i in range(1, 37)]},
        {"topic_id": "CHU_DE_HK2_DRAFT", "title": "[TẠM GOM HK2]", "semester": "HK2", "lesson_ids": [f"toan_b{i:02d}" for i in range(37, 76)]},
    ]

    return {
        "schema_version": "KL_LESSON_MANIFEST_V1.0",
        "spec_compat": "KL_SPEC_V2.1",
        "guardrails_ref": "schemas/specs/global_grade2_guardrails.json",
        "meta": {
            "grade": 2,
            "curriculum": "KNTT",
            "extensions": ["CTST", "CD"],
            "total_lessons": 75,
            "hk1_range": ["toan_b01", "toan_b36"],
            "hk2_range": ["toan_b37", "toan_b75"],
            "default_level_mix": {"LV1": 0.4, "LV2": 0.4, "LV3": 0.2},
            "default_slot_ratio": {"core": 0.75, "review": 0.25},
            "generated_at": audit["generated_at"],
            "audit_status": "DRAFT",
        },
        "topics": topics,
        "lessons": lessons_out,
    }


def validate_manifest(manifest_path: Path, loaded: dict[str, Any]) -> dict[str, Any]:
    errors: list[str] = []
    warnings: list[str] = []
    manifest, file_issues = read_json_strict(manifest_path)
    warnings.extend(file_issues)

    variant_index = loaded["variant_index"]

    if manifest.get("schema_version") != "KL_LESSON_MANIFEST_V1.0":
        errors.append(f"schema_version phải là 'KL_LESSON_MANIFEST_V1.0', nhận {manifest.get('schema_version')!r}")
    if manifest.get("spec_compat") != "KL_SPEC_V2.1":
        errors.append(f"spec_compat phải là 'KL_SPEC_V2.1', nhận {manifest.get('spec_compat')!r}")

    topics = manifest.get("topics", [])
    topic_ids = {t.get("topic_id") for t in topics}
    topic_lesson_seen: set[str] = set()
    for t in topics:
        for lid in t.get("lesson_ids", []):
            if lid in topic_lesson_seen:
                errors.append(f"Bài '{lid}' bị lặp ở nhiều chủ đề trong topics[]")
            topic_lesson_seen.add(lid)

    lessons = manifest.get("lessons", [])
    if len(lessons) != 75:
        errors.append(f"lessons[] phải có đúng 75 phần tử, hiện có {len(lessons)}")

    seen_lessons: set[str] = set()
    for idx, les in enumerate(lessons, start=1):
        lid = str(les.get("lesson_id", ""))
        expected_lid = f"toan_b{idx:02d}"
        if lid != expected_lid:
            errors.append(f"lessons[{idx-1}]: lesson_id='{lid}' không khớp thứ tự chuẩn '{expected_lid}'")
        if lid in seen_lessons:
            errors.append(f"Trùng lesson_id '{lid}'")
        seen_lessons.add(lid)

        order = les.get("order")
        if order != idx:
            errors.append(f"{lid}: order={order} != {idx}")

        sem = les.get("semester")
        exp_sem = lesson_semester(lid) if LESSON_ID_RE.match(lid) else None
        if exp_sem and sem != exp_sem:
            errors.append(f"{lid}: semester='{sem}' sai với khung KNTT ('{exp_sem}')")

        if les.get("topic_id") not in topic_ids:
            errors.append(f"{lid}: topic_id='{les.get('topic_id')}' chưa khai báo trong topics[]")

        lock = les.get("intra_semester_lock", {})
        if sem == "HK1":
            if lock.get("max_number", 0) > 100:
                errors.append(f"{lid}: HK1 không được phép max_number > 100 (hiện={lock.get('max_number')})")
            for op in lock.get("allowed_operations", []):
                if op in ("×", ":"):
                    errors.append(f"{lid}: HK1 cấm phép tính '{op}'")
            if lock.get("allowed_tables"):
                errors.append(f"{lid}: HK1 cấm bảng nhân/chia ({lock.get('allowed_tables')})")
            for u in lock.get("allowed_units", []):
                if u.lower() in FORBIDDEN_HK1_UNITS or u.lower() in FORBIDDEN_GLOBAL_UNITS:
                    errors.append(f"{lid}: HK1 cấm đơn vị '{u}'")
        else:
            for u in lock.get("allowed_units", []):
                if u.lower() in FORBIDDEN_GLOBAL_UNITS:
                    errors.append(f"{lid}: Lớp 2 cấm đơn vị ngoài chương trình '{u}'")

        forbidden_sm_set = set(lock.get("forbidden_sub_modes", []))

        bp = les.get("session_blueprint", {})
        tot_q = bp.get("total_questions", 0)
        lv_dist = bp.get("level_distribution", {})
        lv_sum = sum(lv_dist.get(k, 0) for k in ("LV1", "LV2", "LV3"))
        if lv_sum != tot_q:
            errors.append(f"{lid}: tổng level_distribution ({lv_sum}) != total_questions ({tot_q})")

        core_slots = bp.get("core_slots", [])
        review_slots = bp.get("review_slots", [])
        if not core_slots and les.get("lesson_type") != "EXPERIENCE_ACTIVITY":
            warnings.append(f"{lid}: core_slots đang rỗng")

        expected_e04_pairs: set[str] = set()
        seen_slot_ids: set[str] = set()

        for slot_kind, slot_list in (("core", core_slots), ("review", review_slots)):
            for slot in slot_list:
                sid = str(slot.get("slot_id", ""))
                if not ID_RE.match(sid) or sid in seen_slot_ids:
                    errors.append(f"{lid}.{slot_kind}: slot_id không hợp lệ hoặc trùng '{sid}'")
                seen_slot_ids.add(sid)

                vid = str(slot.get("variant_id", ""))
                vinfo = variant_index.get(vid)
                if not vinfo:
                    errors.append(f"{lid}.{sid}: variant_id '{vid}' không tồn tại trong D01..D12")
                    continue

                if slot.get("group_id") != vinfo["group_id"]:
                    errors.append(f"{lid}.{sid}: group_id='{slot.get('group_id')}' lệch với '{vinfo['group_id']}'")

                if vinfo["renderer_id"] in ("D5", "D9") and vinfo["e04Approved"]:
                    expected_e04_pairs.add(f"{vinfo['renderer_id']}|{vid}")

                quota = slot.get("quota", {})
                if quota.get("min", 0) > quota.get("max", 0):
                    errors.append(f"{lid}.{sid}: quota.min > quota.max")

                if slot_kind == "review":
                    src_lid = slot.get("source_lesson_id")
                    if src_lid and LESSON_ID_RE.match(src_lid):
                        if lesson_num(src_lid) > idx:
                            errors.append(f"{lid}.{sid}: review_slot trỏ tới bài tương lai '{src_lid}'")
                    else:
                        warnings.append(f"{lid}.{sid}: review_slot nên khai báo source_lesson_id")

                sm_ids = slot.get("sub_mode_ids", [])
                if vinfo["sub_modes"]:
                    if not sm_ids:
                        errors.append(f"{lid}.{sid}: '{vid}' có sub_modes[] nên sub_mode_ids không được rỗng")
                    for mid in sm_ids:
                        if mid not in vinfo["sub_modes"]:
                            errors.append(f"{lid}.{sid}: sub_mode '{mid}' không tồn tại trong '{vid}'")
                            continue
                        if f"{vid}.{mid}" in forbidden_sm_set:
                            errors.append(f"{lid}.{sid}: '{vid}.{mid}' nằm trong intra_semester_lock.forbidden_sub_modes")
                        sm_sem = vinfo["sub_modes"][mid]["effective_semester"]
                        if sem and not semester_compatible(sem, sm_sem):
                            errors.append(f"{lid}.{sid}: bài {sem} không được kéo '{vid}.{mid}' (khóa {sm_sem})")
                else:
                    if sem and not semester_compatible(sem, vinfo["effective_semester"]):
                        errors.append(f"{lid}.{sid}: bài {sem} không được kéo '{vid}' (khóa {vinfo['effective_semester']})")

                p_override = slot.get("param_override") or {}
                if p_override and vinfo["sub_modes"]:
                    top_params = vinfo["raw"].get("generator_rules", {}).get("params") or {}
                    for mid in sm_ids:
                        if mid not in vinfo["sub_modes"]:
                            continue
                        spec_params = {**top_params, **(vinfo["sub_modes"][mid]["raw"].get("params") or {})}
                        for pkey, oval in p_override.items():
                            if pkey not in spec_params:
                                warnings.append(f"{lid}.{sid}: param_override.{pkey} không có trong {vid}.{mid}")
                                continue
                            sval = spec_params[pkey]
                            if isinstance(oval, dict) and isinstance(sval, dict):
                                if "min" in oval and "min" in sval and oval["min"] < sval["min"]:
                                    errors.append(
                                        f"{lid}.{sid}: param_override.{pkey}.min ({oval['min']}) mở rộng dưới biên gốc ({sval['min']})"
                                    )
                                if "max" in oval and "max" in sval and oval["max"] > sval["max"]:
                                    errors.append(
                                        f"{lid}.{sid}: param_override.{pkey}.max ({oval['max']}) vượt quá biên gốc ({sval['max']})"
                                    )
                            elif isinstance(oval, list) and isinstance(sval, list):
                                extra = [x for x in oval if x not in sval]
                                if extra:
                                    errors.append(
                                        f"{lid}.{sid}: param_override.{pkey} chứa phần tử ngoài tập gốc: {extra}"
                                    )

        declared_e04 = set(bp.get("visual_renderer_policy_pairs", []))
        missing_e04 = sorted(expected_e04_pairs - declared_e04)
        if missing_e04:
            warnings.append(f"{lid}: thiếu visual_renderer_policy_pairs cho D5/D9: {missing_e04}")

    if len(topic_lesson_seen) != 75:
        warnings.append(f"topics[] mới phủ {len(topic_lesson_seen)}/75 bài học")

    return {
        "manifest_path": str(manifest_path),
        "status": "PASS" if not errors else "FAIL",
        "error_count": len(errors),
        "warning_count": len(warnings),
        "errors": errors,
        "warnings": warnings,
    }


def render_markdown_report(audit: dict[str, Any], manifest_res: dict[str, Any] | None) -> str:
    s = audit["summary"]
    lines = [
        "# BÁO CÁO KIỂM TOÁN NGƯỢC 75 BÀI HỌC (`D01`–`D12` → `B01`–`B75`)",
        "",
        f"- **Thời điểm chạy:** `{audit['generated_at']}`",
        f"- **Số tệp đặc tả đã nạp:** `{s['specs_loaded']}/12` (`{s['total_variants']}` biến thể · `{s['total_sub_modes']}` tiểu dạng)",
        f"- **Độ phủ theo `meta.lessons`:** `{s['lessons_with_at_least_1_group']}/75` bài",
        f"- **Bài rỗng (0 biến thể hợp kỳ):** `{s['lessons_with_0_eligible_variants']}`",
        f"- **Bài mỏng (< ngưỡng tối thiểu):** `{s['lessons_below_min_variants']}`",
        f"- **Số bài bị gắn cờ đỏ cần rà SGK:** `{s['red_flag_lessons_count']}`",
        f"- **Số vị trí còn nhãn `[CẦN XÁC MINH SGK]`:** `{s['sgk_verify_tag_hits_count']}`",
        f"- **Số cặp `e04Approved` (`D5`/`D9`):** `{s['e04_policy_pairs_count']}`",
        "",
    ]

    if audit["integrity_errors"]:
        lines.append("## Lỗi toàn vẹn đầu vào (`D01`–`D12` / Guardrails)")
        for err in audit["integrity_errors"]:
            lines.append(f"- **[ERROR]** {err}")
        lines.append("")

    if manifest_res:
        lines.append(f"## Kết quả kiểm định Manifest (`{manifest_res['status']}`)")
        lines.append(f"- Errors: `{manifest_res['error_count']}` | Warnings: `{manifest_res['warning_count']}`")
        for err in manifest_res["errors"]:
            lines.append(f"- **[ERROR]** {err}")
        for warn in manifest_res["warnings"][:50]:
            lines.append(f"- **[WARN]** {warn}")
        lines.append("")

    lines.append("## Danh sách bài gắn cờ đỏ cần ưu tiên đối chiếu SGK")
    if not audit["red_flags"]:
        lines.append("Không có bài nào bị gắn cờ đỏ.")
    else:
        lines.append("| Mã bài | Học kỳ | Các nhóm `DXX` | Số biến thể hợp kỳ | Cờ cảnh báo |")
        lines.append("| :--- | :---: | :--- | :---: | :--- |")
        for rf in audit["red_flags"]:
            g_str = ", ".join(rf["groups"]) if rf["groups"] else "_RỖNG_"
            f_str = ", ".join(rf["hard_flags"])
            lines.append(f"| `{rf['lesson_id']}` | {rf['semester']} | {g_str} | {rf['eligible_variant_count']} | {f_str} |")
    lines.append("")

    lines.append("## Ma trận đầy đủ 75 bài học (`toan_b01` → `toan_b75`)")
    lines.append("| Bài | HK | Nhóm `DXX` | Ứng viên (biến thể / tiểu dạng) | LV1 / LV2 / LV3 | Chặn HK2 | Ghi chú cờ |")
    lines.append("| :--- | :---: | :--- | :---: | :---: | :---: | :--- |")
    for r in audit["lessons"]:
        g_str = ", ".join(r["groups"]) or "-"
        lv = r["level_counts"]
        lv_str = f"{lv['LV1']} / {lv['LV2']} / {lv['LV3']}"
        f_str = ", ".join(r["flags"]) if r["flags"] else "OK"
        lines.append(
            f"| `{r['lesson_id']}` | {r['semester']} | {g_str} | "
            f"{r['eligible_variant_count']} / {r['eligible_sub_mode_count']} | "
            f"{lv_str} | {r['blocked_hk2_items_count']} | {f_str} |"
        )
    lines.append("")
    return "\n".join(lines)


def run_self_test(profile_path: Path | None) -> int:
    """Kiểm thử khép kín toàn bộ pipeline: 12 mock specs + progression profiles thật -> draft -> strict validate."""
    if not profile_path or not profile_path.exists():
        print("[SELF-TEST FAIL] Cần truyền --progression-profiles tới kntt_g2_progression_profiles.json")
        return 1

    profiles = load_progression_profiles(profile_path)
    with tempfile.TemporaryDirectory() as td:
        tmp = Path(td)
        guardrails = {"widget_ownership_registry": {}}
        write_json_lf(tmp / "global_grade2_guardrails.json", guardrails)

        all_75 = [f"toan_b{i:02d}" for i in range(1, 76)]
        for i in range(1, 13):
            gid = f"D{i:02d}"
            sems = ["HK2"] if gid == "D10" else ["HK1", "HK2"]
            lessons = [f"toan_b{n:02d}" for n in range(64, 76)] if gid == "D10" else all_75
            mock_spec = {
                "schema_version": "KL_SPEC_V2.1",
                "meta": {"group_id": gid, "semesters": sems, "lessons": lessons},
                "widget_catalog": [],
                "variants": [
                    {
                        "variant_id": f"{gid}_01",
                        "name": f"Biến thể nhận biết {gid}",
                        "level": "LV1",
                        "renderer_routing": {"renderer_id": "D4", "question_type": "choice"},
                        "prompt_template": "Chọn đáp án đúng:",
                        "generator_rules": {
                            "sub_modes": [
                                {"mode_id": f"{gid}_M1_HK1", "semester_lock": "HK1" if gid != "D10" else "HK2", "params": {"a": {"min": 1, "max": 10}}, "prompt_template": "Tính nhanh {a} + 1:"},
                                {"mode_id": f"{gid}_M2_HK2", "semester_lock": "HK2", "params": {"a": {"min": 100, "max": 500}}, "prompt_template": "Số có ba chữ số {a}:"},
                            ]
                        },
                    },
                    {
                        "variant_id": f"{gid}_02",
                        "name": f"Biến thể vận dụng {gid}",
                        "level": "LV2",
                        "lessons": ["toan_b65"] if gid == "D10" else [],
                        "renderer_routing": {"renderer_id": "D9" if gid == "D10" else "D3", "question_type": "pictograph" if gid == "D10" else "matching", "e04Approved": gid == "D10"},
                        "prompt_template": "Ghép kết quả đúng:",
                        "generator_rules": {
                            "sub_modes": [
                                {"mode_id": f"{gid}_V2_STD", "semester_lock": "HK2" if gid == "D10" else "HK1", "params": {"n": {"min": 2, "max": 9}}, "prompt_template": "Thực hiện bài tập {n}:"}
                            ]
                        },
                    },
                    {
                        "variant_id": f"{gid}_03",
                        "name": f"Biến thể tư duy {gid}",
                        "level": "LV3",
                        "renderer_routing": {"renderer_id": "D6", "question_type": "drag_sort"},
                        "prompt_template": "Sắp xếp các thẻ:",
                        "generator_rules": {
                            "sub_modes": [
                                {"mode_id": f"{gid}_V3_CHAL", "semester_lock": "HK2" if gid == "D10" else "HK1", "params": {"k": {"min": 1, "max": 8}}, "prompt_template": "Sắp xếp {k} thẻ:"}
                            ]
                        },
                    },
                ],
                "tts_rules": [],
                "test_vectors": [],
            }
            write_json_lf(tmp / f"d{i:02d}_spec.json", mock_spec)

        loaded = load_specs_and_guardrails(tmp, tmp / "global_grade2_guardrails.json")
        audit = run_reverse_audit(loaded, min_variants=3)
        draft = build_draft_manifest(audit, loaded["variant_index"], profiles=profiles)
        draft_path = tmp / "lessons_b01_b75_manifest.draft.json"
        write_json_lf(draft_path, draft)
        res = validate_manifest(draft_path, loaded)

        raw_txt = draft_path.read_text(encoding="utf-8")
        assert "[CẦN ĐIỀN" not in raw_txt, "Placeholder leaked into manifest draft!"
        assert len(draft["topics"]) == 14, f"Expected 14 topics, got {len(draft['topics'])}"
        assert len(draft["lessons"]) == 75, f"Expected 75 lessons, got {len(draft['lessons'])}"
        assert res["status"] == "PASS" and res["error_count"] == 0 and res["warning_count"] == 0, f"Manifest validate failed: {res}"

        # Verify key KNTT milestones (B32 in CD06, B33 in CD07, B59..B62 split)
        by_id = {x["lesson_id"]: x for x in draft["lessons"]}
        assert by_id["toan_b32"]["topic_id"] == "CD06_NGAY_GIO_THANG" and by_id["toan_b32"]["lesson_type"] == "PRACTICE"
        assert by_id["toan_b33"]["topic_id"] == "CD07_ON_TAP_HK1" and by_id["toan_b33"]["lesson_type"] == "REVIEW_TOPIC"
        assert by_id["toan_b59"]["intra_semester_lock"]["allow_regrouping"] == "NONE"
        assert by_id["toan_b60"]["intra_semester_lock"]["allow_regrouping"] == "CARRY_1"
        assert by_id["toan_b61"]["intra_semester_lock"]["allow_regrouping"] == "CARRY_1"
        assert by_id["toan_b62"]["intra_semester_lock"]["allow_regrouping"] == "CARRY_OR_BORROW_1"
        # Verify D10 e04Approved automatically populated for B64..B75
        assert any("D9|D10_02" in p for p in by_id["toan_b65"]["session_blueprint"]["visual_renderer_policy_pairs"])

    print("[SELF-TEST PASS] audit_lessons_b01_b75.py + kntt_g2_progression_profiles.json: 14 topics, 29 milestones, 75/75 lessons, 0 placeholders, 0 errors, 0 warnings!")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Kiểm toán ngược & sinh Manifest 75 bài học từ D01..D12 (KL_SPEC_V2.1).")
    parser.add_argument("--specs-dir", type=Path, default=Path("."), help="Thư mục chứa d01_spec.json..d12_spec.json")
    parser.add_argument("--guardrails", type=Path, default=Path("global_grade2_guardrails.json"), help="Đường dẫn global_grade2_guardrails.json")
    parser.add_argument("--progression-profiles", type=Path, default=None, help="Đường dẫn schemas/specs/kntt_g2_progression_profiles.json")
    parser.add_argument("--manifest", type=Path, default=None, help="Đường dẫn lessons_b01_b75_manifest.json để kiểm định")
    parser.add_argument("--out-dir", type=Path, default=Path("audit_lessons_out"), help="Thư mục xuất báo cáo")
    parser.add_argument("--min-variants", type=int, default=3, help="Ngưỡng tối thiểu số biến thể hợp kỳ trên mỗi bài")
    parser.add_argument("--max-core-slots", type=int, default=6, help="Số core_slots tối đa khi sinh bản nháp")
    parser.add_argument("--emit-draft-manifest", action="store_true", help="Tự động xuất lessons_b01_b75_manifest.draft.json")
    parser.add_argument("--emit-manifest", type=Path, default=None, help="Xuất trực tiếp manifest tới đường dẫn chỉ định")
    parser.add_argument("--strict", action="store_true", help="Trả mã thoát != 0 nếu có lỗi toàn vẹn, bài rỗng, hoặc lỗi manifest")
    parser.add_argument("--self-test", action="store_true", help="Chạy tự kiểm định khép kín không cần 12 tệp spec")
    args = parser.parse_args()

    if args.self_test:
        return run_self_test(args.progression_profiles)

    loaded = load_specs_and_guardrails(args.specs_dir, args.guardrails)
    audit = run_reverse_audit(loaded, min_variants=args.min_variants)
    profiles = load_progression_profiles(args.progression_profiles) if args.progression_profiles else None

    args.out_dir.mkdir(parents=True, exist_ok=True)

    emitted_path: Path | None = None
    if args.emit_draft_manifest or args.emit_manifest:
        draft = build_draft_manifest(audit, loaded["variant_index"], profiles=profiles, max_core_slots=args.max_core_slots)
        emitted_path = args.emit_manifest if args.emit_manifest else (args.out_dir / "lessons_b01_b75_manifest.draft.json")
        write_json_lf(emitted_path, draft)

    manifest_target = args.manifest or emitted_path
    manifest_res = validate_manifest(manifest_target, loaded) if manifest_target is not None else None

    write_json_lf(args.out_dir / "audit_report_b01_b75.json", audit)
    md_text = render_markdown_report(audit, manifest_res)
    (args.out_dir / "audit_report_b01_b75.md").write_bytes(md_text.encode("utf-8"))

    s = audit["summary"]
    print(f"[AUDIT] Specs: {s['specs_loaded']}/12 | Variants: {s['total_variants']} | Sub-modes: {s['total_sub_modes']}")
    print(f"[AUDIT] Covered lessons: {s['lessons_with_at_least_1_group']}/75 | Empty: {s['lessons_with_0_eligible_variants']} | Thin(<{args.min_variants}): {s['lessons_below_min_variants']} | Red flags: {s['red_flag_lessons_count']}")
    print(f"[AUDIT] [CẦN XÁC MINH SGK] hits: {s['sgk_verify_tag_hits_count']} | e04Approved pairs: {s['e04_policy_pairs_count']}")
    print(f"[OUT]   {args.out_dir / 'audit_report_b01_b75.md'}")
    print(f"[OUT]   {args.out_dir / 'audit_report_b01_b75.json'}")
    if emitted_path:
        print(f"[OUT]   {emitted_path}")

    if manifest_res is not None:
        print(f"[MANIFEST] {manifest_res['status']} ({manifest_res['error_count']} errors, {manifest_res['warning_count']} warnings)")

    if args.strict:
        has_fail = (
            bool(audit["integrity_errors"])
            or s["lessons_with_0_eligible_variants"] > 0
            or (manifest_res is not None and manifest_res["error_count"] > 0)
        )
        return 1 if has_fail else 0
    return 0


if __name__ == "__main__":
    sys.exit(main())
