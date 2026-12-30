#!/usr/bin/env python3
"""
Automated Hard QA/QC Validator for KidLearn Grade 2 Math Specs (new-lop-2)
Standard: KL_SPEC_V2.1.4 + KL_GUARDRAILS_V1.3.1

Gates enforced:
  Gate 1 : Meta, group_registry exact name match, lessons, semesters, guardrails inheritance
  Gate 2 : Constraint policy (mode variable only; forbid mode_id & typeof)
  Gate 3 : Branch-aware JS static param-scope analyzer for constraints[]
  Gate 4 : Global error_hook param safety & D1 data.blanks[] <-> answer_example sync
  Gate 5 : test_vectors[].example_params 1-to-1 key sync with sub_mode.params
  Gate 6 : TTS policy (ban bare ':', ratio 1:k before ' : ', single-letter unit info)
  Gate 7 : Widget ownership registry & cross-file uniqueness
  Gate 8 : PASS vector no-false-trigger error_hook execution (+ EQUATION_ANSWER parser)
  Gate 9 : Executable constraints[] & answer_formula smoke test + ban pseudo-variables / solution.* in constraints[]
  Gate 10: Mandatory solver_spec when referencing solution.<field> (other than solution.answer)
  Gate 11: Canonical renderer schema contracts (D3, D4, D6, missing_digit, mental, CLUE_MAZE_STEPPER, DIGIT_CARD_TRAY)
  Gate 12: missing_digit blank-count & sub_mode equation '?' vs answer_formula key-count parity

Usage:
  python validate_kl_spec_v2_1.py --guardrails schemas/specs/global_grade2_guardrails.json schemas/specs/d01_spec.json ...
  python validate_kl_spec_v2_1.py --self-test --guardrails schemas/specs/global_grade2_guardrails.json
  python validate_kl_spec_v2_1.py --strict-warnings --show-info --guardrails global_grade2_guardrails.json d01_spec.json
"""

import argparse
from collections import Counter
import json
import math
from pathlib import Path
import re
import shutil
import subprocess
import sys

VALIDATOR_VERSION = "V2.1.4"
ID_RE = re.compile(r"^[A-Za-z0-9_]{1,40}$")
LESSON_ID_RE = re.compile(r"^toan_b(0[1-9]|[1-6][0-9]|7[0-5])$")
EXPECTED_ROOTS = [
    "schema_version",
    "meta",
    "widget_catalog",
    "variants",
    "tts_rules",
    "test_vectors",
]
ALLOWED_STRATEGIES = {"REUSE_LEGACY", "REUSE_D1", "NEW_D1_WIDGET"}
ALLOWED_PRIMITIVES = {
    "EXACT_VALUE",
    "ROW_MAP",
    "UNORDERED_SET",
    "ORDERED_SEQ",
    "EQUATION_ANSWER",
    "SLOT_MAP",
}
ALLOWED_INTERACTIONS = {
    "tap_numeric_slot",
    "tap_choice",
    "word_chips",
    "stepper_plus_minus",
    "card_tray",
    "path_stepper",
    "hybrid_slot_and_choice",
}
ALLOWED_LEGACY_RENDERERS = {
    "",
    "D2",
    "D3",
    "D4",
    "D5",
    "D6",
    "D7",
    "D8",
    "D8A",
    "D9",
    "D10",
}
EXISTING_D1_TEMPLATES = {
    "DIGIT_CARD_TRAY",
    "HUNDRED_CHART_GRID",
    "VISUAL_CLUSTER_EST",
    "NUMBER_LINE_SLOTS",
    "BASE_TEN_CANVAS",
    "EXPANDED_BUILDER",
    "PLACE_VALUE_BOARD",
    "PACKAGING_SCENE",
    "CLUE_MAZE_STEPPER",
}
DEFAULT_UNIT_KEYS = {"unit", "resultUnit", "startUnit", "targetUnit", "toUnit"}
FORBIDDEN_GLOBAL_UNITS = {
    "g",
    "gam",
    "mm",
    "mi-li-mét",
    "milimet",
    "ml",
    "mi-li-lít",
    "mililit",
    "°c",
    "độ c",
    "giây",
    "tấn",
    "tạ",
    "yến",
    "cm2",
    "dm2",
    "m2",
    "km2",
    "cm²",
    "dm²",
    "m²",
    "km²",
    "ha",
}
FORBIDDEN_HK1_UNITS = {
    "dm",
    "đề-xi-mét",
    "m",
    "mét",
    "km",
    "ki-lô-mét",
    "đồng",
    "vnđ",
    "vnd",
    "đ",
}
ALGORITHMIC_CONSTRAINT_HINTS = re.compile(
    r"bfs_|unique_digit_solution|7_segment|seven_segment|cryptarithm|"
    r"unique_permutation|sequentially_solvable|water_pouring|jug_transfer",
    re.IGNORECASE,
)
JS_STRING_LITERAL_RE = re.compile(r"'(?:\\.|[^'\\])*'|\"(?:\\.|[^\"\\])*\"|`(?:\\.|[^`\\])*`")
PYTHON_SYNTAX_PATTERNS = [
    r"//",
    r"\bTrue\b",
    r"\bFalse\b",
    r"\bNone\b",
    r"\band\b",
    r"\bor\b",
    r"\bnot\b",
    r"\bin\s*\[",
    r"\blen\s*\(",
    r"\bsum\s*\(",
]
SAFE_MATH_CONSTANTS = {0, 1, 10, 15, 24, 30, 60, 100, 1000}
STUDENT_DIRECT_CONST_RE = re.compile(
    r"(?:Number\s*\(\s*)?student\.(?:selected_value|value|result|map\.[A-Za-z0-9_]+)\s*\)?\s*"
    r"(?:===|!==|==|!=)\s*(\d+)\b(?!\s*[+\-*/%])"
)
GENERIC_HARDCODE_RE = re.compile(r"(?:===|!==)\s*(\d{2,})\b(?!\s*[+\-*/%])")
PARAMS_REF_RE = re.compile(r"\bparams\.([A-Za-z_][A-Za-z0-9_]*)")
SOLUTION_REF_RE = re.compile(r"\bsolution\.([A-Za-z_][A-Za-z0-9_]*)")
PLACEHOLDER_RE = re.compile(r"\{([A-Za-z_][A-Za-z0-9_]*)\}")
RATIO_SYMBOL_RE = re.compile(r"^\d+\s*:\s*\d+$")
MODE_CMP_LEFT_RE = re.compile(r"^mode\s*(===|!==|==|!=)\s*['\"]([A-Za-z0-9_]+)['\"]$")
MODE_CMP_RIGHT_RE = re.compile(r"^['\"]([A-Za-z0-9_]+)['\"]\s*(===|!==|==|!=)\s*mode$")
EQUATION_PARSE_RE = re.compile(
    r"^\s*(-?\d+(?:\.\d+)?)\s*([+\-×*:/÷])\s*(-?\d+(?:\.\d+)?)\s*=\s*(-?\d+(?:\.\d+)?)\s*$"
)
AF_MAP_KEY_RE = re.compile(r"(?:^|[,']|\")([A-Za-z0-9_]+):")
ALLOWED_CONSTRAINT_GLOBALS = {
    "mode",
    "semester",
    "params",
    "Math",
    "Number",
    "String",
    "Boolean",
    "Array",
    "Object",
    "parseInt",
    "parseFloat",
    "isNaN",
    "isFinite",
    "Infinity",
    "NaN",
    "true",
    "false",
    "null",
    "undefined",
    "return",
    "var",
    "let",
    "const",
    "function",
    "new",
    "if",
    "else",
}
FUNC_PARAMS_RE = re.compile(r"\bfunction\s*(?:[A-Za-z_$][A-Za-z0-9_$]*)?\s*\(([^)]*)\)")
ARROW_PARAMS_RE = re.compile(r"\(([^)]*)\)\s*=>|\b([A-Za-z_$][A-Za-z0-9_$]*)\s*=>")
VAR_DECL_RE = re.compile(r"\b(?:var|let|const)\s+([A-Za-z_$][A-Za-z0-9_$]*)")
OBJ_KEY_RE = re.compile(r"(?:[{,]\s*)([A-Za-z_$][A-Za-z0-9_$]*)\s*:")


def strip_js_strings(expr: str) -> str:
    return JS_STRING_LITERAL_RE.sub("''", str(expr or ""))


def find_python_syntax(expr: str):
    cleaned = strip_js_strings(expr)
    return [pat for pat in PYTHON_SYNTAX_PATTERNS if re.search(pat, cleaned)]


def find_hardcoded_constants(rule_js: str):
    cleaned = strip_js_strings(rule_js)
    flagged = []
    covered_spans = []
    for m in STUDENT_DIRECT_CONST_RE.finditer(cleaned):
        val = int(m.group(1))
        if val not in {0, 1}:
            flagged.append(m.group(0).strip())
            covered_spans.append(m.span())
    for m in GENERIC_HARDCODE_RE.finditer(cleaned):
        val = int(m.group(1))
        ms, me = m.span()
        if any(s <= ms and me <= e for s, e in covered_spans):
            continue
        if val not in SAFE_MATH_CONSTANTS:
            flagged.append(m.group(0).strip())
    return flagged


def find_pseudo_variables_in_constraint(expr: str):
    """Gate 9: Detect non-executable bare identifiers in generator_rules.constraints[]."""
    cleaned = strip_js_strings(expr)
    # Collect local variables introduced by function(...) or var/let/const or arrow functions
    locals_set = set()
    for m in FUNC_PARAMS_RE.finditer(cleaned):
        for p in m.group(1).split(","):
            pn = p.strip()
            if pn:
                locals_set.add(pn)
    for m in ARROW_PARAMS_RE.finditer(cleaned):
        if m.group(1):
            for p in m.group(1).split(","):
                pn = p.strip()
                if pn:
                    locals_set.add(pn)
        elif m.group(2):
            locals_set.add(m.group(2).strip())
    for m in VAR_DECL_RE.finditer(cleaned):
        locals_set.add(m.group(1))

    # Mask object literal keys like {length: 5}
    masked = OBJ_KEY_RE.sub(lambda m: m.group(0).replace(m.group(1), " "), cleaned)
    # Mask property accesses like .length, .x, .indexOf
    masked = re.sub(r"\.\s*[A-Za-z_$][A-Za-z0-9_$]*", " ", masked)

    unknown = []
    seen = set()
    for m in re.finditer(r"\b([A-Za-z_$][A-Za-z0-9_$]*)\b", masked):
        tok = m.group(1)
        if tok in ALLOWED_CONSTRAINT_GLOBALS or tok in locals_set:
            continue
        # Exclude forbidden tokens already handled by Gate 2 ('mode_id', 'typeof') and 'solution' handled separately
        if tok in {"mode_id", "typeof", "solution"}:
            continue
        if tok not in seen:
            seen.add(tok)
            unknown.append(tok)
    return unknown


def norm_text(s: str) -> str:
    return re.sub(r"\s+", " ", str(s or "").strip()).lower()


def norm_sum_token(s: str) -> str:
    base = norm_text(s)
    if "+" in base:
        parts = sorted(norm_text(p) for p in base.split("+") if norm_text(p))
        return "+".join(parts)
    return base


def match_atom(student_val: str, expected_expr: str) -> bool:
    stu_norm = norm_sum_token(student_val)
    alts = [norm_sum_token(a) for a in str(expected_expr or "").split("|")]
    return stu_norm in alts


def parse_kv_map(raw: str):
    text = str(raw or "").strip()
    if not text:
        return None
    out = {}
    for part in text.split(","):
        if ":" not in part:
            return None
        k, v = part.split(":", 1)
        kn, vn = k.strip(), v.strip()
        if not kn or kn in out:
            return None
        out[kn] = vn
    return out


def grade_input(prim: str, expected: str, student: str) -> bool:
    stu_str = str(student if student is not None else "").strip()
    exp_str = str(expected if expected is not None else "").strip()
    if not stu_str:
        return False
    if prim in ("EXACT_VALUE", "EQUATION_ANSWER"):
        return match_atom(stu_str, exp_str)
    if prim == "ORDERED_SEQ":
        stu_parts = [norm_text(p) for p in stu_str.split(",")]
        return any(stu_parts == [norm_text(p) for p in alt.split(",")] for alt in exp_str.split("|"))
    if prim == "UNORDERED_SET":
        stu_counter = Counter(norm_text(p) for p in stu_str.split(",") if p.strip())
        return any(
            stu_counter == Counter(norm_text(p) for p in alt.split(",") if p.strip())
            and len(stu_counter) > 0
            for alt in exp_str.split("|")
        )
    if prim in ("ROW_MAP", "SLOT_MAP"):
        exp_map = parse_kv_map(exp_str)
        stu_map = parse_kv_map(stu_str)
        if not exp_map or not stu_map or set(exp_map.keys()) != set(stu_map.keys()):
            return False
        return all(match_atom(stu_map[k], ev) for k, ev in exp_map.items())
    return False


# ------------------------------------------------------------------
# V2.1.3 Gate 3: Branch-aware JS static param-scope analyzer
# ------------------------------------------------------------------
def _strip_outer_parens(expr: str) -> str:
    s = expr.strip()
    while s.startswith("(") and s.endswith(")"):
        depth = 0
        in_quote = None
        escaped = False
        wraps = True
        for i, ch in enumerate(s):
            if escaped:
                escaped = False
                continue
            if in_quote:
                if ch == "\\":
                    escaped = True
                elif ch == in_quote:
                    in_quote = None
                continue
            if ch in ("'", '"', "`"):
                in_quote = ch
            elif ch == "(":
                depth += 1
            elif ch == ")":
                depth -= 1
                if depth == 0 and i < len(s) - 1:
                    wraps = False
                    break
        if wraps and depth == 0:
            s = s[1:-1].strip()
        else:
            break
    return s


def _split_top_level(expr: str, op: str):
    parts = []
    depth = 0
    in_quote = None
    escaped = False
    start = 0
    n = len(expr)
    op_len = len(op)
    i = 0
    while i < n:
        ch = expr[i]
        if escaped:
            escaped = False
            i += 1
            continue
        if in_quote:
            if ch == "\\":
                escaped = True
            elif ch == in_quote:
                in_quote = None
            i += 1
            continue
        if ch in ("'", '"', "`"):
            in_quote = ch
        elif ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
        elif depth == 0 and expr[i : i + op_len] == op:
            parts.append(expr[start:i])
            start = i + op_len
            i += op_len
            continue
        i += 1
    parts.append(expr[start:])
    return parts


def _find_top_level_ternary(expr: str):
    depth = 0
    in_quote = None
    escaped = False
    q_idx = -1
    q_depth = 0
    n = len(expr)
    i = 0
    while i < n:
        ch = expr[i]
        if escaped:
            escaped = False
            i += 1
            continue
        if in_quote:
            if ch == "\\":
                escaped = True
            elif ch == in_quote:
                in_quote = None
            i += 1
            continue
        if ch in ("'", '"', "`"):
            in_quote = ch
        elif ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
        elif depth == 0:
            if ch == "?" and (i + 1 >= n or expr[i + 1] != "."):
                if q_idx == -1:
                    q_idx = i
                q_depth += 1
            elif ch == ":" and q_idx != -1:
                q_depth -= 1
                if q_depth == 0:
                    return expr[:q_idx], expr[q_idx + 1 : i], expr[i + 1 :]
        i += 1
    return None


def _eval_mode_cond(cond: str, mode_id: str):
    s = _strip_outer_parens(cond)
    if s == "true":
        return True
    if s == "false":
        return False

    or_parts = _split_top_level(s, "||")
    if len(or_parts) > 1:
        unknown = False
        for p in or_parts:
            v = _eval_mode_cond(p, mode_id)
            if v is True and not unknown:
                return True
            if v is None:
                unknown = True
        return None if unknown else False

    and_parts = _split_top_level(s, "&&")
    if len(and_parts) > 1:
        unknown = False
        for p in and_parts:
            v = _eval_mode_cond(p, mode_id)
            if v is False and not unknown:
                return False
            if v is None:
                unknown = True
        return None if unknown else True

    if s.startswith("!") and not s.startswith("!="):
        inner = _eval_mode_cond(s[1:], mode_id)
        return None if inner is None else (not inner)

    m = MODE_CMP_LEFT_RE.match(s)
    if m:
        op, lit = m.group(1), m.group(2)
        return (mode_id == lit) if op in ("===", "==") else (mode_id != lit)

    m = MODE_CMP_RIGHT_RE.match(s)
    if m:
        lit, op = m.group(1), m.group(2)
        return (mode_id == lit) if op in ("===", "==") else (mode_id != lit)

    return None


def extract_active_param_refs(expr: str, mode_id: str) -> set:
    s = _strip_outer_parens(str(expr or ""))
    if not s:
        return set()

    or_parts = _split_top_level(s, "||")
    if len(or_parts) > 1:
        refs = set()
        for p in or_parts:
            refs.update(extract_active_param_refs(p, mode_id))
            if _eval_mode_cond(p, mode_id) is True:
                break
        return refs

    and_parts = _split_top_level(s, "&&")
    if len(and_parts) > 1:
        refs = set()
        for p in and_parts:
            refs.update(extract_active_param_refs(p, mode_id))
            if _eval_mode_cond(p, mode_id) is False:
                break
        return refs

    tern = _find_top_level_ternary(s)
    if tern is not None:
        cond, br_a, br_b = tern
        cv = _eval_mode_cond(cond, mode_id)
        if cv is True:
            return extract_active_param_refs(br_a, mode_id)
        if cv is False:
            return extract_active_param_refs(br_b, mode_id)
        return (
            extract_active_param_refs(cond, mode_id)
            | extract_active_param_refs(br_a, mode_id)
            | extract_active_param_refs(br_b, mode_id)
        )

    refs = set()
    outside = []
    i = 0
    n = len(s)
    in_quote = None
    escaped = False
    while i < n:
        ch = s[i]
        if escaped:
            outside.append(ch)
            escaped = False
            i += 1
            continue
        if in_quote:
            outside.append(ch)
            if ch == "\\":
                escaped = True
            elif ch == in_quote:
                in_quote = None
            i += 1
            continue
        if ch in ("'", '"', "`"):
            in_quote = ch
            outside.append(ch)
            i += 1
            continue
        if ch == "(":
            depth = 1
            j = i + 1
            iq = None
            esc = False
            while j < n and depth > 0:
                cj = s[j]
                if esc:
                    esc = False
                elif iq:
                    if cj == "\\":
                        esc = True
                    elif cj == iq:
                        iq = None
                elif cj in ("'", '"', "`"):
                    iq = cj
                elif cj == "(":
                    depth += 1
                elif cj == ")":
                    depth -= 1
                j += 1
            if depth == 0:
                refs.update(extract_active_param_refs(s[i + 1 : j - 1], mode_id))
                outside.append(" ")
                i = j
                continue
        outside.append(ch)
        i += 1

    refs.update(PARAMS_REF_RE.findall(strip_js_strings("".join(outside))))
    return refs


# ------------------------------------------------------------------
# V2.1.4 Batched Node.js VM evaluator + safe Python JS-subset fallback
# ------------------------------------------------------------------
class _JSStr(str):
    def indexOf(self, sub):
        return self.find(str(sub))

    def includes(self, sub):
        return str(sub) in self

    def toUpperCase(self):
        return _JSStr(self.upper())

    def toLowerCase(self):
        return _JSStr(self.lower())

    def split(self, sep=None, maxsplit=-1):
        if sep is None:
            return _JSList([_JSStr(self)])
        return _JSList([_JSStr(p) for p in super().split(sep, maxsplit)])

    def charAt(self, idx):
        return _JSStr(self[idx]) if 0 <= idx < len(self) else _JSStr("")

    @property
    def length(self):
        return len(self)

    def __add__(self, other):
        if isinstance(other, float) and other.is_integer():
            other = int(other)
        return _JSStr(super().__add__(str(other)))

    def __radd__(self, other):
        if isinstance(other, float) and other.is_integer():
            other = int(other)
        return _JSStr(str(other) + str(self))


class _JSList(list):
    @property
    def length(self):
        return len(self)

    def indexOf(self, item):
        try:
            return self.index(item)
        except ValueError:
            return -1

    def includes(self, item):
        return item in self

    def join(self, sep=","):
        out = []
        for x in self:
            if isinstance(x, float) and x.is_integer():
                x = int(x)
            out.append(str(x))
        return _JSStr(str(sep).join(out))

    def slice(self, start=0, end=None):
        return _JSList(self[start:end])

    def pop(self, idx=-1):
        return super().pop(idx) if self else None


class _JSDict(dict):
    def __getattr__(self, key):
        if key in self:
            return self[key]
        return None


def _wrap_js_val(v):
    if isinstance(v, dict):
        return _JSDict({k: _wrap_js_val(val) for k, val in v.items()})
    if isinstance(v, list):
        return _JSList([_wrap_js_val(x) for x in v])
    if isinstance(v, str):
        return _JSStr(v)
    return v


class _JSMath:
    floor = staticmethod(math.floor)
    ceil = staticmethod(math.ceil)
    abs = staticmethod(abs)
    max = staticmethod(max)
    min = staticmethod(min)
    round = staticmethod(round)


class _JSObject:
    @staticmethod
    def keys(obj):
        return _JSList(list(obj.keys())) if isinstance(obj, dict) else _JSList([])


def _js_number(val):
    if isinstance(val, bool):
        return 1 if val else 0
    if isinstance(val, (int, float)):
        return val
    if val is None:
        return float("nan")
    s = str(val).strip()
    if not s:
        return 0
    try:
        f = float(s)
        return int(f) if f.is_integer() and "." not in s else f
    except ValueError:
        return float("nan")


def _js_string(val):
    if isinstance(val, float) and val.is_integer():
        val = int(val)
    if val is None:
        return _JSStr("")
    return _JSStr(str(val))


def _js_typeof(val):
    if val is None:
        return _JSStr("undefined")
    if isinstance(val, bool):
        return _JSStr("boolean")
    if isinstance(val, (int, float)):
        return _JSStr("number")
    if isinstance(val, str):
        return _JSStr("string")
    return _JSStr("object")


def _js_to_py_expr(expr: str):
    """Translate simple JS boolean/arithmetic expressions to Python for Node-less fallback."""
    s = str(expr or "").strip()
    # Skip expressions with JS closures, regex literals, or Array.from (need real Node.js)
    if re.search(r"\bfunction\b|=>|Array\.from|\.sort\s*\(|\.filter\s*\(|\.map\s*\(|\.some\s*\(|\.every\s*\(|(?<![A-Za-z0-9_\)])\/[^/\s]+\/[gimsuy]*\.test|\.(?:replace|match)\s*\(\s*\/", s):
        return None
    lits = []

    def _hold(m):
        lits.append(m.group(0))
        return f"__JSLIT{len(lits) - 1}__"

    s = JS_STRING_LITERAL_RE.sub(_hold, s)
    s = s.replace("===", "==").replace("!==", "!=")
    s = s.replace("&&", " and ").replace("||", " or ")
    s = re.sub(r"\btrue\b", "True", s)
    s = re.sub(r"\bfalse\b", "False", s)
    s = re.sub(r"\bnull\b|\bundefined\b", "None", s)
    s = re.sub(r"!(?!=)", " not ", s)
    s = re.sub(r"\btypeof\s+([A-Za-z_][A-Za-z0-9_\.\[\]]*)", r"_js_typeof(\1)", s)
    # Wrap array literals followed by method call like [...].join(...) or [...].indexOf(...)
    def _wrap_array_calls(txt: str) -> str:
        out = []
        i = 0
        n = len(txt)
        while i < n:
            if txt[i] == "[" and (i == 0 or txt[i - 1] in " (,?:=+-*/&|"):
                depth = 1
                j = i + 1
                while j < n and depth > 0:
                    if txt[j] == "[":
                        depth += 1
                    elif txt[j] == "]":
                        depth -= 1
                    j += 1
                if depth == 0 and j < n and txt[j] == ".":
                    out.append("_JSList(" + txt[i:j] + ")")
                    i = j
                    continue
            out.append(txt[i])
            i += 1
        return "".join(out)
    s = _wrap_array_calls(s)

    def _conv_ternary(t: str) -> str:
        t = _strip_outer_parens(t)
        tern = _find_top_level_ternary(t)
        if tern is not None:
            c, a, b = tern
            return f"(({_conv_ternary(a)}) if ({_conv_ternary(c)}) else ({_conv_ternary(b)}))"
        # Recurse inside parentheses
        out = []
        i = 0
        n = len(t)
        while i < n:
            if t[i] == "(":
                depth = 1
                j = i + 1
                while j < n and depth > 0:
                    if t[j] == "(":
                        depth += 1
                    elif t[j] == ")":
                        depth -= 1
                    j += 1
                if depth == 0:
                    out.append("(" + _conv_ternary(t[i + 1 : j - 1]) + ")")
                    i = j
                    continue
            out.append(t[i])
            i += 1
        return "".join(out)

    py = _conv_ternary(s)
    for idx, lit in enumerate(lits):
        py = py.replace(f"__JSLIT{idx}__", f"_JSStr({lit})")
    return py


def eval_js_batch(tasks: list):
    """
    Evaluate a batch of JS expressions using Node.js vm (primary) or safe Python fallback.
    Each task: {"expr": str, "as_bool": bool, "ctx": dict}
    Returns: (results_list, backend_name)
      each result: {"ok": bool, "value": any, "error": str|None, "skipped": bool}
    """
    if not tasks:
        return [], "none"
    node_bin = shutil.which("node")
    if node_bin:
        js_runner = (
            "const vm=require('vm');"
            "let buf='';"
            "process.stdin.on('data',d=>buf+=d);"
            "process.stdin.on('end',()=>{"
            "  const items=JSON.parse(buf);"
            "  const out=items.map(it=>{"
            "    try{"
            "      const ctx=vm.createContext(Object.assign("
            "        {Number,String,Boolean,Math,Array,Object,parseInt,parseFloat,isNaN,isFinite},"
            "        it.ctx||{}"
            "      ));"
            "      const code=it.as_bool ? ('Boolean(' + it.expr + ')') : ('(' + it.expr + ')');"
            "      const val=vm.runInContext(code,ctx,{timeout:500});"
            "      return {ok:true,value:val,error:null,skipped:false};"
            "    }catch(e){"
            "      return {ok:false,value:null,error:String(e),skipped:false};"
            "    }"
            "  });"
            "  process.stdout.write(JSON.stringify(out));"
            "});"
        )
        try:
            proc = subprocess.run(
                [node_bin, "-e", js_runner],
                input=json.dumps(tasks, ensure_ascii=False),
                capture_output=True,
                text=True,
                timeout=10,
                encoding="utf-8",
            )
            if proc.returncode == 0 and proc.stdout.strip():
                return json.loads(proc.stdout.strip()), "node"
        except Exception:
            pass

    # Pure-Python safe fallback when Node.js is not installed
    results = []
    for it in tasks:
        py_expr = _js_to_py_expr(it["expr"])
        if py_expr is None:
            results.append({"ok": True, "value": None, "error": "node_required", "skipped": True})
            continue
        env = {
            "__builtins__": {},
            "_JSStr": _JSStr,
            "_JSList": _JSList,
            "_js_typeof": _js_typeof,
            "Math": _JSMath,
            "Number": _js_number,
            "String": _js_string,
            "Boolean": bool,
            "Object": _JSObject,
            "parseInt": lambda x, base=10: int(str(x).strip(), base),
            "parseFloat": float,
            "isNaN": lambda x: isinstance(x, float) and math.isnan(x),
        }
        for k, v in (it.get("ctx") or {}).items():
            env[k] = _wrap_js_val(v)
        try:
            val = eval(py_expr, env, {})
            if it.get("as_bool"):
                val = bool(val)
            elif isinstance(val, _JSStr):
                val = str(val)
            elif isinstance(val, float) and val.is_integer():
                val = int(val)
            results.append({"ok": True, "value": val, "error": None, "skipped": False})
        except Exception as exc:
            results.append({"ok": False, "value": None, "error": str(exc), "skipped": False})
    return results, "python_fallback"


def extract_display_strings(obj, excluded_keys, parent_key=""):
    out = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in excluded_keys:
                continue
            out.extend(extract_display_strings(v, excluded_keys, k))
    elif isinstance(obj, list):
        for item in obj:
            out.extend(extract_display_strings(item, excluded_keys, parent_key))
    elif isinstance(obj, str):
        if parent_key not in excluded_keys and obj.strip():
            out.append(obj)
    return out


def extract_unit_values(obj, unit_keys, path=""):
    out = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            sub_path = f"{path}.{k}" if path else k
            if k in unit_keys:
                if isinstance(v, str) and v.strip():
                    out.append((sub_path, v.strip()))
                elif isinstance(v, list):
                    for idx, item in enumerate(v):
                        if isinstance(item, str) and item.strip():
                            out.append((f"{sub_path}[{idx}]", item.strip()))
            else:
                out.extend(extract_unit_values(v, unit_keys, sub_path))
    elif isinstance(obj, list):
        for idx, item in enumerate(obj):
            out.extend(extract_unit_values(item, unit_keys, f"{path}[{idx}]"))
    return out


def validate_unit_value(unit_val: str, is_hk1: bool):
    norm = norm_text(unit_val)
    if norm in FORBIDDEN_GLOBAL_UNITS:
        return f"out-of-grade unit '{unit_val}' is forbidden in Grade 2"
    if is_hk1 and norm in FORBIDDEN_HK1_UNITS:
        return f"HK2 unit '{unit_val}' is forbidden in HK1 KNTT"
    return None


def check_zero_leak_and_depth(obj, forbidden_keys, forbidden_lower, path="", depth=0, errors=None):
    if errors is None:
        errors = []
    if depth > 12:
        errors.append(f"{path}: nesting depth {depth} > 12")
        return errors
    if isinstance(obj, dict):
        if obj.get("editable") is True and "value" in obj:
            errors.append(f"{path}: editable field must not contain 'value'")
        for k, v in obj.items():
            if k in forbidden_keys or k.lower() in forbidden_lower:
                errors.append(f"{path}.{k}: ZERO-LEAK violation (forbidden key '{k}')")
            if k == "blanks" and isinstance(v, list):
                for idx, b in enumerate(v):
                    if not isinstance(b, dict) or not ID_RE.match(str(b.get("id", ""))):
                        errors.append(f"{path}.blanks[{idx}]: invalid blank id '{b}'")
                    elif "value" in b:
                        errors.append(f"{path}.blanks[{idx}]: blank must not contain prefilled 'value'")
            check_zero_leak_and_depth(v, forbidden_keys, forbidden_lower, f"{path}.{k}", depth + 1, errors)
    elif isinstance(obj, list):
        for idx, it in enumerate(obj):
            check_zero_leak_and_depth(it, forbidden_keys, forbidden_lower, f"{path}[{idx}]", depth + 1, errors)
    return errors


def build_student_context(prim: str, tv: dict, variant: dict):
    stu_in = str(tv.get("student_input", "")).strip()
    ctx = {"value": stu_in, "option_id": stu_in}
    if "selected_value" in tv:
        ctx["selected_value"] = tv["selected_value"]
    elif variant.get("renderer_routing", {}).get("renderer_id") == "D4":
        opts = variant.get("public_payload_example", {}).get("options", [])
        if isinstance(opts, list):
            for opt in opts:
                if isinstance(opt, dict) and str(opt.get("id", "")) == stu_in and "val" in opt:
                    ctx["selected_value"] = opt["val"]
                    break
    if prim in ("ROW_MAP", "SLOT_MAP"):
        parsed = parse_kv_map(stu_in)
        ctx["map"] = parsed if parsed is not None else {}
    elif prim == "UNORDERED_SET":
        ctx["set"] = [p.strip() for p in stu_in.split(",") if p.strip()]
    elif prim == "ORDERED_SEQ":
        ctx["seq"] = [p.strip() for p in stu_in.split(",") if p.strip()]
    elif prim == "EQUATION_ANSWER":
        m = EQUATION_PARSE_RE.match(stu_in)
        if m:
            n1_s, op_s, n2_s, res_s = m.group(1), m.group(2), m.group(3), m.group(4)
            ctx["n1"] = float(n1_s) if "." in n1_s else int(n1_s)
            ctx["op"] = op_s
            ctx["n2"] = float(n2_s) if "." in n2_s else int(n2_s)
            ctx["result"] = float(res_s) if "." in res_s else int(res_s)
    return ctx


def check_canonical_renderer_contract(vid: str, rr: dict, pp: dict, errors: list):
    """Gate 11: Enforce canonical schema contracts for D3, D4, D6, missing_digit, mental, CLUE_MAZE_STEPPER, DIGIT_CARD_TRAY."""
    rid = rr.get("renderer_id")
    qtype = rr.get("question_type")
    tid = rr.get("template_id")

    if rid == "D3" and qtype == "matching":
        for fk in ("left", "right", "allowManyToOne"):
            if fk in pp:
                errors.append(f"{vid}: D3 canonical contract forbids key '{fk}' (use leftItems/rightItems/mappingMode)")
        if not isinstance(pp.get("leftItems"), list) or not pp["leftItems"]:
            errors.append(f"{vid}: D3 canonical contract requires non-empty 'leftItems'")
        if not isinstance(pp.get("rightItems"), list) or not pp["rightItems"]:
            errors.append(f"{vid}: D3 canonical contract requires non-empty 'rightItems'")
        if "mappingMode" in pp and pp["mappingMode"] not in {
            "ONE_TO_ONE",
            "ONE_TO_ONE_SURPLUS_TARGET",
            "PAIR_TO_TARGET",
            "MANY_TO_ONE",
        }:
            errors.append(f"{vid}: D3 invalid mappingMode '{pp['mappingMode']}'")

    elif rid == "D4" and qtype == "choice":
        if "stem" in pp:
            errors.append(f"{vid}: D4 canonical contract forbids key 'stem' (use 'prompt')")
        if not isinstance(pp.get("prompt"), str) or not pp["prompt"].strip():
            errors.append(f"{vid}: D4 canonical contract requires non-empty 'prompt'")

    elif rid == "D6" and qtype == "drag_sort":
        for fk in ("cards", "targetOrder", "sortMode"):
            if fk in pp:
                errors.append(f"{vid}: D6 canonical contract forbids key '{fk}' (use mode/items/direction/buckets)")
        d6_mode = pp.get("mode")
        if d6_mode not in {"SORT_ORDER", "CATEGORY_BUCKETS"}:
            errors.append(f"{vid}: D6 canonical contract requires mode in ['SORT_ORDER', 'CATEGORY_BUCKETS'], got {d6_mode!r}")
        if not isinstance(pp.get("items"), list) or not pp["items"]:
            errors.append(f"{vid}: D6 canonical contract requires non-empty 'items'")
        if d6_mode == "SORT_ORDER" and pp.get("direction") not in {"ASC", "DESC"}:
            errors.append(f"{vid}: D6 SORT_ORDER requires direction in ['ASC', 'DESC']")
        if d6_mode == "CATEGORY_BUCKETS" and (not isinstance(pp.get("buckets"), list) or not pp["buckets"]):
            errors.append(f"{vid}: D6 CATEGORY_BUCKETS requires non-empty 'buckets'")

    elif rid == "" and qtype == "missing_digit":
        for fk in ("topPattern", "bottomPattern", "resultPattern"):
            if fk in pp:
                errors.append(f"{vid}: missing_digit canonical contract forbids '{fk}' (use op/rows/blanks)")
        if pp.get("op") not in {"+", "-"}:
            errors.append(f"{vid}: missing_digit requires op in ['+', '-']")
        rows = pp.get("rows")
        if not isinstance(rows, list) or len(rows) != 3 or not all(isinstance(r, str) and r.strip() for r in rows):
            errors.append(f"{vid}: missing_digit canonical contract requires 'rows' as list of 3 non-empty strings")
        blanks = pp.get("blanks")
        if not isinstance(blanks, list) or not blanks:
            errors.append(f"{vid}: missing_digit requires non-empty 'blanks'")
        else:
            for idx, b in enumerate(blanks):
                if not isinstance(b, dict) or not {"id", "row", "col"}.issubset(b.keys()):
                    errors.append(f"{vid}: missing_digit blanks[{idx}] must have keys id, row, col")

    elif rid == "" and qtype == "mental":
        for fk in ("blanks", "semester"):
            if fk in pp:
                errors.append(f"{vid}: mental canonical contract forbids key '{fk}'")
        if not isinstance(pp.get("prompt"), str) or not pp["prompt"].strip():
            errors.append(f"{vid}: mental canonical contract requires non-empty 'prompt'")

    elif rid == "D1" and tid == "CLUE_MAZE_STEPPER":
        data = pp.get("data", {})
        if isinstance(data, dict):
            cmode = data.get("mode")
            if cmode == "STAGE_LIST":
                for fk in ("startNode", "goalNode", "actor", "goal"):
                    if fk in data:
                        errors.append(f"{vid}: CLUE_MAZE_STEPPER STAGE_LIST forbids '{fk}' (use startLabel/goalLabel)")
                for rk in ("startLabel", "goalLabel"):
                    if not isinstance(data.get(rk), str) or not data[rk].strip():
                        errors.append(f"{vid}: CLUE_MAZE_STEPPER STAGE_LIST requires non-empty '{rk}'")
                stages = data.get("stages")
                if not isinstance(stages, list) or not stages:
                    errors.append(f"{vid}: CLUE_MAZE_STEPPER STAGE_LIST requires non-empty 'stages'")
                else:
                    for sidx, st in enumerate(stages):
                        if not isinstance(st, dict) or not st.get("stageId"):
                            errors.append(f"{vid}: CLUE_MAZE_STEPPER stages[{sidx}] requires 'stageId'")
                        chs = st.get("choices") if isinstance(st, dict) else None
                        if not isinstance(chs, list) or not chs or not all(
                            isinstance(c, dict) and "id" in c and "label" in c for c in chs
                        ):
                            errors.append(
                                f"{vid}: CLUE_MAZE_STEPPER stages[{sidx}].choices must be list of {{id, label}} objects"
                            )
            elif cmode == "GRAPH_BFS":
                for rk in ("startNode", "goalNode"):
                    if not isinstance(data.get(rk), str) or not data[rk].strip():
                        errors.append(f"{vid}: CLUE_MAZE_STEPPER GRAPH_BFS requires non-empty '{rk}'")
                nodes = data.get("nodes")
                if not isinstance(nodes, list) or not nodes or not all(
                    isinstance(nd, dict) and {"id", "label", "neighbors"}.issubset(nd.keys()) for nd in nodes
                ):
                    errors.append(
                        f"{vid}: CLUE_MAZE_STEPPER GRAPH_BFS requires non-empty 'nodes' with {{id, label, neighbors}}"
                    )
            else:
                errors.append(
                    f"{vid}: CLUE_MAZE_STEPPER data.mode must be 'STAGE_LIST' or 'GRAPH_BFS', got {cmode!r}"
                )

    elif rid == "D1" and tid == "DIGIT_CARD_TRAY":
        data = pp.get("data", {})
        if isinstance(data, dict):
            if data.get("mode") not in {"LIST_NUMBERS", "OPTIMIZE_TWO_NUMBER_SUM"}:
                errors.append(
                    f"{vid}: DIGIT_CARD_TRAY data.mode must be 'LIST_NUMBERS' or 'OPTIMIZE_TWO_NUMBER_SUM', got {data.get('mode')!r}"
                )
            if not isinstance(data.get("cards"), list) or not data["cards"]:
                errors.append(f"{vid}: DIGIT_CARD_TRAY requires non-empty data.cards")


def infer_semester_for_vector(meta: dict, gr: dict, sm: dict, tv_mid: str) -> str:
    if isinstance(sm, dict) and sm.get("semester_lock") in {"HK1", "HK2"}:
        return sm["semester_lock"]
    if gr.get("semester_lock") in {"HK1", "HK2"}:
        return gr["semester_lock"]
    sems = meta.get("semesters", [])
    if len(sems) == 1:
        return sems[0]
    mid_up = str(tv_mid or "").upper()
    if "HK1" in mid_up or "PV20" in mid_up or ("PV100" in mid_up and "PV1000" not in mid_up):
        return "HK1"
    if "HK2" in mid_up or "PV1000" in mid_up:
        return "HK2"
    return sems[-1] if sems else "HK2"


def validate_spec_data(spec: dict, guardrails: dict, eval_hooks: bool = True):
    errors = []
    warnings = []
    infos = []

    if list(spec.keys()) != EXPECTED_ROOTS:
        errors.append(f"Root keys must be exact order {EXPECTED_ROOTS}, got {list(spec.keys())}")
    if spec.get("schema_version") != "KL_SPEC_V2.1":
        errors.append(f"schema_version must be 'KL_SPEC_V2.1', got {spec.get('schema_version')!r}")

    meta = spec.get("meta", {})
    if not isinstance(meta, dict):
        return ["meta must be a JSON object"], warnings, infos

    gid = str(meta.get("group_id", ""))
    registry = guardrails.get("group_registry", {})
    if gid not in registry:
        errors.append(f"meta.group_id '{gid}' not found in global group_registry")
    elif meta.get("name") != registry[gid]:
        errors.append(
            f"meta.name '{meta.get('name')}' must match group_registry['{gid}'] = '{registry[gid]}'"
        )
    if not str(meta.get("name", "")).strip():
        errors.append("meta.name must be a non-empty string")

    sems = meta.get("semesters")
    if not isinstance(sems, list) or not sems or not set(sems).issubset({"HK1", "HK2"}):
        errors.append(f"meta.semesters must be non-empty subset of ['HK1','HK2'], got {sems!r}")

    lessons = meta.get("lessons")
    if not isinstance(lessons, list) or not lessons:
        errors.append("meta.lessons must be a non-empty list of KNTT lesson IDs")
    else:
        for lid in lessons:
            if not isinstance(lid, str) or not LESSON_ID_RE.match(lid):
                warnings.append(f"meta.lessons: lesson ID '{lid}' does not match standard toan_b01..toan_b75")

    if meta.get("extends_guardrails") != "schemas/specs/global_grade2_guardrails.json":
        errors.append("meta.extends_guardrails must equal 'schemas/specs/global_grade2_guardrails.json'")

    local_gr = meta.get("local_guardrails")
    if not isinstance(local_gr, dict):
        errors.append("meta.local_guardrails object is required in KL_SPEC_V2.1")
        local_gr = {}
    else:
        if not isinstance(local_gr.get("non_overlap_boundaries"), list):
            errors.append("meta.local_guardrails.non_overlap_boundaries must be a list")
        if not isinstance(local_gr.get("extra_forbidden_regex"), list):
            errors.append("meta.local_guardrails.extra_forbidden_regex must be a list")

    is_group_hk1_only = sems == ["HK1"]
    unit_keys = set(guardrails.get("scan_scope", {}).get("unit_value_keys", DEFAULT_UNIT_KEYS))

    vr = meta.get("value_range")
    if isinstance(vr, dict) and isinstance(vr.get("units"), list):
        for idx, u in enumerate(vr["units"]):
            if isinstance(u, str):
                u_err = validate_unit_value(u, is_group_hk1_only)
                if u_err:
                    errors.append(f"meta.value_range.units[{idx}]: {u_err}")

    global_patterns = [
        (p["id"], re.compile(p["regex"], re.IGNORECASE | re.UNICODE))
        for p in guardrails.get("forbidden_patterns", [])
    ]
    hk1_patterns = [
        (p["id"], re.compile(p["regex"], re.IGNORECASE | re.UNICODE))
        for p in guardrails.get("hk1_forbidden_patterns_kntt", [])
    ]
    local_patterns = []
    for idx, pat in enumerate(local_gr.get("extra_forbidden_regex", [])):
        try:
            local_patterns.append((f"LOCAL_{idx}", re.compile(pat, re.IGNORECASE | re.UNICODE)))
        except re.error as exc:
            errors.append(f"meta.local_guardrails.extra_forbidden_regex[{idx}]: invalid regex ({exc})")

    known_pattern_ids = {pid for pid, _ in (global_patterns + hk1_patterns + local_patterns)}
    all_patterns = global_patterns + local_patterns
    excluded_leaf_keys = set(guardrails["scan_scope"]["excluded_technical_leaf_keys"]) | unit_keys
    forbidden_leak_keys = set(guardrails["zero_leak_forbidden_keys"])
    forbidden_leak_lower = {k.lower() for k in forbidden_leak_keys}

    allowed_interactions = set(guardrails.get("widget_interaction_types", ALLOWED_INTERACTIONS))
    ownership_reg = guardrails.get("widget_ownership_registry", {})
    widget_catalog = spec.get("widget_catalog", [])
    if not isinstance(widget_catalog, list):
        errors.append("widget_catalog must be a list")
        widget_catalog = []
    catalog_map = {}
    catalog_templates = set()
    for w in widget_catalog:
        if not isinstance(w, dict):
            errors.append("widget_catalog item must be an object")
            continue
        tid = str(w.get("template_id", ""))
        if not ID_RE.match(tid):
            errors.append(f"widget_catalog: invalid template_id '{tid}'")
        elif tid in catalog_templates:
            errors.append(f"widget_catalog: duplicate template_id '{tid}'")
        else:
            catalog_templates.add(tid)
        if tid in EXISTING_D1_TEMPLATES:
            errors.append(f"widget_catalog: existing D1 template '{tid}' must NOT be redeclared")
        if ownership_reg:
            if tid in ownership_reg and ownership_reg[tid] != gid:
                errors.append(
                    f"widget_catalog.{tid}: owned by '{ownership_reg[tid]}' in widget_ownership_registry, cannot be declared in '{gid}'"
                )
            elif tid not in ownership_reg and ID_RE.match(tid):
                warnings.append(
                    f"widget_catalog.{tid}: not yet registered in global widget_ownership_registry"
                )
        if w.get("interaction_type") not in allowed_interactions:
            errors.append(f"widget_catalog.{tid}: invalid interaction_type '{w.get('interaction_type')}'")
        if not isinstance(w.get("uses_shared_keypad"), bool):
            errors.append(f"widget_catalog.{tid}: uses_shared_keypad must be boolean")
        covers = w.get("covers_variants")
        if not isinstance(covers, list) or not covers:
            errors.append(f"widget_catalog.{tid}: covers_variants must be a non-empty list")
        else:
            for cv in covers:
                if not isinstance(cv, str) or not ID_RE.match(cv):
                    errors.append(f"widget_catalog.{tid}: invalid variant id '{cv}'")
                elif cv in catalog_map:
                    errors.append(f"widget_catalog: duplicate cover for variant '{cv}'")
                else:
                    catalog_map[cv] = tid

    tts_policy = guardrails.get("tts_policy", {})
    banned_bare = set(tts_policy.get("banned_bare_symbols", [":"]))
    single_letter_units = set(tts_policy.get("single_letter_unit_symbols", ["m", "l"]))
    tts_rules = spec.get("tts_rules", [])
    if not isinstance(tts_rules, list):
        errors.append("tts_rules must be a list")
        tts_rules = []
    div_idx = None
    last_ratio_idx = -1
    for idx, rule in enumerate(tts_rules):
        if not isinstance(rule, dict):
            errors.append(f"tts_rules[{idx}]: item must be an object")
            continue
        sym = rule.get("symbol")
        read_as = rule.get("read_as")
        if not isinstance(sym, str) or not sym.strip():
            errors.append(f"tts_rules[{idx}]: empty symbol")
            continue
        if not isinstance(read_as, str) or not read_as.strip():
            errors.append(f"tts_rules[{idx}]: empty read_as for '{sym}'")
        if sym in banned_bare:
            errors.append(
                f"tts_rules[{idx}]: bare symbol '{sym}' is forbidden (use ' : ' -> ' chia ' to avoid misreading Vietnamese colons/clock times)"
            )
        if sym == " : ":
            div_idx = idx
        if RATIO_SYMBOL_RE.match(sym.strip()):
            last_ratio_idx = idx
        if sym in single_letter_units and not rule.get("match_boundary"):
            infos.append(
                f"tts_rules[{idx}]: single-letter unit '{sym}' requires runtime boundary '(?<=\\d\\s)'"
            )
    if div_idx is not None and last_ratio_idx > div_idx:
        errors.append(
            f"tts_rules: ratio rule at index {last_ratio_idx} must appear BEFORE division rule ' : ' at index {div_idx}"
        )

    constraint_policy = guardrails.get("constraint_policy", {})
    forbidden_c_tokens = constraint_policy.get("forbidden_tokens", ["mode_id", "typeof"])
    variant_by_id = {}
    variant_mode_ids = {}
    variant_mode_params = {}
    variant_submode_map = {}
    variant_hooks_by_code = {}
    variant_exec_constraints = {}

    for v in spec.get("variants", []):
        if not isinstance(v, dict):
            errors.append("variant item must be an object")
            continue
        vid = str(v.get("variant_id", ""))
        if vid in variant_by_id:
            errors.append(f"Duplicate variant_id '{vid}'")
        variant_by_id[vid] = v
        if not ID_RE.match(vid) or not vid.startswith(f"{gid}_"):
            errors.append(f"Invalid variant_id '{vid}' (expected prefix '{gid}_')")
        if v.get("level") not in {"LV1", "LV2", "LV3"}:
            errors.append(f"{vid}: invalid level '{v.get('level')}'")
        if not str(v.get("name", "")).strip():
            errors.append(f"{vid}: empty name")
        if not str(v.get("pedagogy_goal", "")).strip():
            errors.append(f"{vid}: empty pedagogy_goal")
        if not str(v.get("prompt_template", "")).strip():
            errors.append(f"{vid}: empty prompt_template")

        rr = v.get("renderer_routing", {})
        strat = rr.get("strategy")
        rid = rr.get("renderer_id")
        qtype = rr.get("question_type")
        if strat not in ALLOWED_STRATEGIES:
            errors.append(f"{vid}: invalid strategy '{strat}'")
        if rid == "D1":
            if strat == "REUSE_LEGACY":
                errors.append(f"{vid}: D1 cannot use REUSE_LEGACY")
            if qtype != "pictograph":
                errors.append(f"{vid}: D1 must use question_type='pictograph'")
            tid = str(rr.get("template_id", ""))
            if not ID_RE.match(tid):
                errors.append(f"{vid}: invalid template_id '{tid}'")
            if strat == "NEW_D1_WIDGET" and catalog_map.get(vid) != tid:
                errors.append(f"{vid}: NEW_D1_WIDGET '{tid}' not declared in widget_catalog for {vid}")
            if strat == "REUSE_D1" and tid not in EXISTING_D1_TEMPLATES:
                errors.append(f"{vid}: REUSE_D1 template '{tid}' not in existing D1 templates")
        else:
            if strat != "REUSE_LEGACY":
                errors.append(f"{vid}: non-D1 must use REUSE_LEGACY")
            if rid == "D8B":
                errors.append(f"{vid}: D8B is deprecated (use D8A)")
            elif rid not in ALLOWED_LEGACY_RENDERERS:
                errors.append(f"{vid}: invalid legacy renderer '{rid}'")
            if rid in {"D5", "D9"} and rr.get("e04Approved") is not True:
                errors.append(f"{vid}: renderer '{rid}' requires e04Approved: true")

        pp = v.get("public_payload_example", {})
        if "prompt" in pp and str(v.get("prompt_template", "")).strip() == str(pp.get("prompt", "")).strip():
            errors.append(f"{vid}: prompt_template duplicates public_payload_example.prompt")
        pp_str = json.dumps(pp, ensure_ascii=False)
        if len(pp_str) >= 16000:
            errors.append(f"{vid}: payload size {len(pp_str)} >= 16000")
        check_zero_leak_and_depth(pp, forbidden_leak_keys, forbidden_leak_lower, vid, 0, errors)

        if rid == "D1":
            if pp.get("schema") != "D1_MULTI_V1":
                errors.append(f"{vid}: D1 schema must equal 'D1_MULTI_V1'")
            if pp.get("templateId") != rr.get("template_id"):
                errors.append(f"{vid}: D1 templateId mismatch")
            if not isinstance(pp.get("data"), dict):
                errors.append(f"{vid}: D1 data must be object")

        # Gate 11: Canonical renderer schema contract
        check_canonical_renderer_contract(vid, rr, pp, errors)

        d4_option_ids = set()
        if rid == "D4":
            opts = pp.get("options")
            if not isinstance(opts, list) or len(opts) < 2:
                errors.append(f"{vid}: D4 options must have at least 2 entries")
            else:
                seen_labels = set()
                seen_vals = set()
                for idx, opt in enumerate(opts):
                    oid = str(opt.get("id", "")).strip()
                    lbl = str(opt.get("label", "")).strip()
                    if not oid or oid in d4_option_ids:
                        errors.append(f"{vid}: D4 bad/duplicate option id '{oid}'")
                    else:
                        d4_option_ids.add(oid)
                    if not lbl or norm_text(lbl) in seen_labels:
                        errors.append(f"{vid}: D4 bad/duplicate option label '{lbl}'")
                    else:
                        seen_labels.add(norm_text(lbl))
                    if "val" not in opt:
                        errors.append(f"{vid}: D4 option[{idx}] missing 'val'")
                    else:
                        vkey = json.dumps(opt["val"], ensure_ascii=False, sort_keys=True)
                        if vkey in seen_vals:
                            errors.append(f"{vid}: duplicate D4 option val {opt['val']!r}")
                        else:
                            seen_vals.add(vkey)

        gr = v.get("generator_rules", {})
        is_var_hk1 = is_group_hk1_only or gr.get("semester_lock") == "HK1"
        if is_group_hk1_only and gr.get("semester_lock") == "HK2":
            errors.append(f"{vid}: HK2 lock conflict with HK1-only group")
        for upath, uval in extract_unit_values(pp, unit_keys, f"{vid}.public_payload_example"):
            u_err = validate_unit_value(uval, is_var_hk1)
            if u_err:
                errors.append(f"{upath}: {u_err}")

        gs = v.get("grading_spec", {})
        if isinstance(gs.get("unit"), str) and gs["unit"].strip():
            u_err = validate_unit_value(gs["unit"], is_var_hk1)
            if u_err:
                errors.append(f"{vid}.grading_spec.unit: {u_err}")

        sub_modes = gr.get("sub_modes", [])
        mode_ids = []
        mode_params_map = {}
        sm_lookup = {}
        top_params = gr.get("params") if isinstance(gr.get("params"), dict) else {}
        solution_fields_used = set()

        for sm in sub_modes:
            mid = str(sm.get("mode_id", ""))
            if not ID_RE.match(mid):
                errors.append(f"{vid}: invalid mode_id '{mid}'")
            elif mid in mode_ids:
                errors.append(f"{vid}: duplicate mode_id '{mid}'")
            else:
                mode_ids.append(mid)
                sm_lookup[mid] = sm
            sm_params = sm.get("params")
            if not isinstance(sm_params, dict) or not sm_params:
                errors.append(f"{vid}.{mid}: sub_mode.params must be non-empty object")
                sm_params = {}
            mode_params_map[mid] = {**top_params, **sm_params}
            sm_prompt = str(sm.get("prompt_template", "")).strip()
            if not sm_prompt:
                errors.append(f"{vid}.{mid}: empty prompt_template")
            else:
                for ph in PLACEHOLDER_RE.findall(sm_prompt):
                    if ph not in mode_params_map[mid]:
                        warnings.append(f"{vid}.{mid}: placeholder '{{{ph}}}' not found in sub_mode.params")
            af = str(sm.get("answer_formula", "")).strip()
            if not af:
                errors.append(f"{vid}.{mid}: empty answer_formula")
            else:
                for pat in find_python_syntax(af):
                    errors.append(f"{vid}.{mid}: Python syntax '{pat}' in answer_formula '{af}'")
                af_clean = strip_js_strings(af)
                solution_fields_used.update(SOLUTION_REF_RE.findall(af_clean))
                if mode_params_map[mid]:
                    for pref in PARAMS_REF_RE.findall(af_clean):
                        if pref not in mode_params_map[mid]:
                            errors.append(f"{vid}.{mid}: answer_formula references undeclared params.{pref}")

                # Gate 12: missing_digit sub_mode equation '?' count vs answer_formula key count
                if qtype == "missing_digit" and "=" in sm_prompt:
                    eq_part = sm_prompt.rsplit(":", 1)[-1]
                    eq_q_cnt = eq_part.count("?")
                    af_keys = AF_MAP_KEY_RE.findall(af)
                    if eq_q_cnt > 0 and af_keys and eq_q_cnt != len(af_keys):
                        errors.append(
                            f"{vid}.{mid}: missing_digit equation has {eq_q_cnt} '?' blank(s) "
                            f"but answer_formula defines {len(af_keys)} key(s) {af_keys}"
                        )

        variant_mode_ids[vid] = set(mode_ids)
        variant_mode_params[vid] = mode_params_map
        variant_submode_map[vid] = sm_lookup
        if sub_modes:
            ex_mid = v.get("example_mode_id")
            if not ex_mid or ex_mid not in mode_ids:
                errors.append(f"{vid}: example_mode_id '{ex_mid}' missing or not in sub_modes {mode_ids}")

        if isinstance(gr.get("answer_formula"), str) and gr["answer_formula"].strip():
            top_af = gr["answer_formula"]
            for pat in find_python_syntax(top_af):
                errors.append(f"{vid}: Python syntax '{pat}' in generator_rules.answer_formula")
            solution_fields_used.update(SOLUTION_REF_RE.findall(strip_js_strings(top_af)))

        constraints = gr.get("constraints", [])
        needs_solver_hint = False
        exec_constraints = []
        for c_expr in constraints:
            c_str = str(c_expr)
            c_clean = strip_js_strings(c_str)
            c_static_ok = True
            if ALGORITHMIC_CONSTRAINT_HINTS.search(c_str):
                needs_solver_hint = True
            for pat in find_python_syntax(c_str):
                errors.append(f"{vid}: Python syntax '{pat}' in constraint '{c_str}'")
                c_static_ok = False
            for tok in forbidden_c_tokens:
                if re.search(rf"\b{re.escape(tok)}\b", c_clean):
                    errors.append(
                        f"{vid}: forbidden token '{tok}' in constraint '{c_str}' (use 'mode' scoping instead)"
                    )
                    c_static_ok = False
            # Gate 9 static: ban solution.* and pseudo-variables in constraints[]
            if re.search(r"\bsolution\b", c_clean):
                errors.append(
                    f"{vid}: constraint '{c_str}' references 'solution' (move post-conditions to solver_spec.invariant)"
                )
                c_static_ok = False
            pseudo_vars = find_pseudo_variables_in_constraint(c_str)
            if pseudo_vars:
                errors.append(
                    f"{vid}: constraint '{c_str}' uses non-executable pseudo-variable(s) {pseudo_vars}; "
                    f"move descriptive invariants to solver_spec.invariant"
                )
                c_static_ok = False
            if sub_modes:
                for mid, mp in mode_params_map.items():
                    active_refs = extract_active_param_refs(c_str, mid)
                    missing = sorted(active_refs - set(mp.keys()))
                    if missing:
                        errors.append(
                            f"{vid}.{mid}: constraint '{c_str}' references undeclared params {missing} on active branch"
                        )
                        c_static_ok = False
            elif top_params:
                for pref in PARAMS_REF_RE.findall(c_clean):
                    if pref not in top_params:
                        errors.append(f"{vid}: constraint references undeclared params.{pref}")
                        c_static_ok = False
            if c_static_ok:
                exec_constraints.append(c_str)
        variant_exec_constraints[vid] = exec_constraints

        all_known_params = dict(top_params)
        for mp in mode_params_map.values():
            all_known_params.update(mp)
        hook_lookup = {}
        seen_hook_keys = set()
        for eh in v.get("error_hooks", []):
            code = str(eh.get("code", ""))
            rjs = str(eh.get("rule_js", "")).strip()
            fb = str(eh.get("feedback_vi", "")).strip()
            eh_mid = eh.get("mode_id")
            if not ID_RE.match(code):
                errors.append(f"{vid}: invalid error_hook code '{code}'")
            hk_key = (code, eh_mid or "")
            if hk_key in seen_hook_keys:
                errors.append(f"{vid}: duplicate error_hook '{code}' for '{eh_mid}'")
            seen_hook_keys.add(hk_key)
            hook_lookup.setdefault(code, []).append(eh)
            if eh_mid is not None and sub_modes and eh_mid not in variant_mode_ids[vid]:
                errors.append(f"{vid}.{code}: error_hook mode_id '{eh_mid}' not in sub_modes")
            if not rjs:
                errors.append(f"{vid}.{code}: empty rule_js")
            if not fb:
                errors.append(f"{vid}.{code}: empty feedback_vi")
            for pat in find_python_syntax(rjs):
                errors.append(f"{vid}.{code}: Python syntax '{pat}' in rule_js '{rjs}'")
            rjs_clean = strip_js_strings(rjs)
            solution_fields_used.update(SOLUTION_REF_RE.findall(rjs_clean))
            if rid == "D4" and re.search(r"\bstudent\.value\b", rjs_clean):
                errors.append(f"{vid}.{code}: D4 error_hook must use student.selected_value, not student.value")
            hc_hits = find_hardcoded_constants(rjs)
            if hc_hits:
                warnings.append(f"{vid}.{code}: possible hard-coded numeric constant {hc_hits} in rule_js '{rjs}'")
            if eh_mid and eh_mid in mode_params_map:
                ref_scope = mode_params_map[eh_mid]
                for pref in PARAMS_REF_RE.findall(rjs_clean):
                    if pref not in ref_scope:
                        errors.append(f"{vid}.{code}: rule_js references undeclared params.{pref} in mode '{eh_mid}'")
            elif sub_modes:
                for pref in set(PARAMS_REF_RE.findall(rjs_clean)):
                    for sm_id, sm_mp in mode_params_map.items():
                        if pref not in sm_mp:
                            errors.append(
                                f"{vid}.{code}: global hook references params.{pref} missing in sub_mode '{sm_id}'"
                            )
            elif all_known_params:
                for pref in PARAMS_REF_RE.findall(rjs_clean):
                    if pref not in all_known_params:
                        errors.append(f"{vid}.{code}: rule_js references undeclared params.{pref}")

            df = eh.get("distractor_formula")
            if isinstance(df, str) and df.strip():
                for pat in find_python_syntax(df):
                    errors.append(f"{vid}.{code}: Python syntax '{pat}' in distractor_formula")
                df_clean = strip_js_strings(df)
                solution_fields_used.update(SOLUTION_REF_RE.findall(df_clean))
                if eh_mid and eh_mid in mode_params_map:
                    for pref in PARAMS_REF_RE.findall(df_clean):
                        if pref not in mode_params_map[eh_mid]:
                            errors.append(f"{vid}.{code}: distractor_formula references undeclared params.{pref}")
                elif sub_modes:
                    for pref in set(PARAMS_REF_RE.findall(df_clean)):
                        for sm_id, sm_mp in mode_params_map.items():
                            if pref not in sm_mp:
                                errors.append(
                                    f"{vid}.{code}: global distractor_formula references params.{pref} missing in '{sm_id}'"
                                )
        variant_hooks_by_code[vid] = hook_lookup

        # Gate 10: Mandatory solver_spec when solution.<field> (other than answer) is referenced
        solver_spec = gr.get("solver_spec")
        custom_solution_fields = sorted(solution_fields_used - {"answer"})
        if solver_spec is not None:
            if not isinstance(solver_spec, dict):
                errors.append(f"{vid}: solver_spec must be object")
            else:
                if not str(solver_spec.get("type", "")).strip():
                    errors.append(f"{vid}: solver_spec.type empty")
                steps = solver_spec.get("steps")
                if not isinstance(steps, list) or not steps or not all(isinstance(s, str) and s.strip() for s in steps):
                    errors.append(f"{vid}: solver_spec.steps invalid")
                if not str(solver_spec.get("invariant", "")).strip():
                    errors.append(f"{vid}: solver_spec.invariant empty")
        else:
            if needs_solver_hint:
                errors.append(
                    f"{vid}: constraints require algorithmic validation; generator_rules.solver_spec is mandatory"
                )
            elif custom_solution_fields:
                errors.append(
                    f"{vid}: references solution.{custom_solution_fields} but generator_rules.solver_spec is missing"
                )

        prim = gs.get("primitive")
        ans = str(gs.get("answer_example", "")).strip()
        sol_tpl = str(gs.get("solution_prompt_template", "")).strip()
        if prim not in ALLOWED_PRIMITIVES:
            errors.append(f"{vid}: invalid primitive '{prim}'")
        if not ans:
            errors.append(f"{vid}: empty answer_example")
        if not sol_tpl:
            errors.append(f"{vid}: empty solution_prompt_template")
        if prim in ("ROW_MAP", "SLOT_MAP") and ans:
            parsed_ans = parse_kv_map(ans)
            if not parsed_ans:
                errors.append(f"{vid}: invalid {prim} answer_example '{ans}'")
            else:
                if list(parsed_ans.keys()) != sorted(parsed_ans.keys()):
                    errors.append(f"{vid}: {prim} keys not sorted alphabetically: {list(parsed_ans.keys())}")
                if rid == "D1":
                    blanks = pp.get("data", {}).get("blanks")
                    if isinstance(blanks, list) and blanks:
                        b_ids = {str(b.get("id", "")) for b in blanks if isinstance(b, dict)}
                        a_ids = set(parsed_ans.keys())
                        if b_ids != a_ids:
                            errors.append(
                                f"{vid}: D1 data.blanks IDs {sorted(b_ids)} mismatch answer_example keys {sorted(a_ids)}"
                            )
                # Gate 12: missing_digit payload rows '?' count vs blanks vs answer_example keys
                if qtype == "missing_digit" and isinstance(pp.get("rows"), list) and isinstance(pp.get("blanks"), list):
                    row_q_cnt = sum(str(r).count("?") for r in pp["rows"])
                    b_ids = {str(b.get("id", "")) for b in pp["blanks"] if isinstance(b, dict)}
                    a_ids = set(parsed_ans.keys())
                    if row_q_cnt != len(pp["blanks"]) or b_ids != a_ids:
                        errors.append(
                            f"{vid}: missing_digit rows '?' count ({row_q_cnt}), blanks ({sorted(b_ids)}), "
                            f"and answer_example keys ({sorted(a_ids)}) must match"
                        )
        if rid == "D4" and prim == "EXACT_VALUE" and d4_option_ids and ans:
            for alt in ans.split("|"):
                if alt.strip() not in d4_option_ids:
                    errors.append(f"{vid}: D4 answer_example '{alt.strip()}' not in {sorted(d4_option_ids)}")

        exempt = set(gr.get("exempt_rules", []))
        for ex_id in exempt:
            if ex_id not in known_pattern_ids:
                errors.append(f"{vid}: unknown pattern id '{ex_id}' in exempt_rules")

        base_texts = [str(v.get("prompt_template", "")), sol_tpl] + extract_display_strings(pp, excluded_leaf_keys)
        var_patterns = list(all_patterns) + (hk1_patterns if is_var_hk1 else [])
        for txt in base_texts:
            for pid, rgx in var_patterns:
                if pid not in exempt and rgx.search(txt):
                    errors.append(f"{vid}: forbidden pattern '{pid}' matched student text: '{txt}'")
        for sm in sub_modes:
            if not isinstance(sm, dict) or not sm.get("prompt_template"):
                continue
            sm_txt = str(sm["prompt_template"])
            sm_mid = sm.get("mode_id", "?")
            sm_lock = sm.get("semester_lock")
            sm_is_hk1 = is_group_hk1_only or (sm_lock == "HK1") or (gr.get("semester_lock") == "HK1" and sm_lock != "HK2")
            for pid, rgx in list(all_patterns) + (hk1_patterns if sm_is_hk1 else []):
                if pid not in exempt and rgx.search(sm_txt):
                    errors.append(f"{vid}.{sm_mid}: forbidden pattern '{pid}' matched sub_mode prompt: '{sm_txt}'")

    for cv, tid in catalog_map.items():
        if cv not in variant_by_id:
            errors.append(f"widget_catalog.{tid}: covers_variants references unknown variant '{cv}'")
        else:
            rr = variant_by_id[cv].get("renderer_routing", {})
            if rr.get("strategy") != "NEW_D1_WIDGET" or rr.get("template_id") != tid:
                errors.append(
                    f"widget_catalog.{tid}: variant '{cv}' must have strategy='NEW_D1_WIDGET' and template_id='{tid}'"
                )

    test_vectors = spec.get("test_vectors", [])
    if not isinstance(test_vectors, list):
        errors.append("test_vectors must be a list")
        test_vectors = []
    seen_tv_ids = set()
    coverage = {vid: {"pass": 0, "fail": 0} for vid in variant_by_id}

    # Collect batched JS evaluation tasks for Gate 8 (FAIL expected_hook + PASS no-false-trigger) & Gate 9 (constraints + answer_formula)
    js_tasks = []
    js_meta = []

    for tv in test_vectors:
        if not isinstance(tv, dict):
            errors.append("test_vector item must be an object")
            continue
        tvid = str(tv.get("id", ""))
        if not ID_RE.match(tvid):
            errors.append(f"Invalid test_vector id '{tvid}'")
        elif tvid in seen_tv_ids:
            errors.append(f"Duplicate test_vector id '{tvid}'")
        else:
            seen_tv_ids.add(tvid)

        vid = tv.get("variant_id")
        v = variant_by_id.get(vid)
        if not v:
            errors.append(f"test_vector {tvid}: unknown variant_id '{vid}'")
            continue

        mids = variant_mode_ids.get(vid, set())
        tv_mid = tv.get("mode_id")
        if mids and (not tv_mid or tv_mid not in mids):
            errors.append(f"test_vector {tvid}: mode_id '{tv_mid}' missing or not in {vid} sub_modes {sorted(mids)}")

        ex_params = tv.get("example_params")
        if tv_mid and isinstance(ex_params, dict):
            sm_params_scope = variant_mode_params.get(vid, {}).get(tv_mid)
            if sm_params_scope is not None:
                expected_keys = set(sm_params_scope.keys())
                actual_keys = set(ex_params.keys())
                if expected_keys != actual_keys:
                    errors.append(
                        f"test_vector {tvid}: example_params drift for {vid}.{tv_mid} "
                        f"(missing={sorted(expected_keys - actual_keys)}, extra={sorted(actual_keys - expected_keys)})"
                    )

        exp_grade = tv.get("expected_grade")
        if not isinstance(exp_grade, bool):
            errors.append(f"test_vector {tvid}: expected_grade must be boolean")
            continue

        gs = v.get("grading_spec", {})
        prim = gs.get("primitive", "")
        ans_ex = gs.get("answer_example", "")
        actual = grade_input(prim, ans_ex, str(tv.get("student_input", "")))
        if actual != exp_grade:
            errors.append(f"test_vector {tvid}: graded {actual}, expected {exp_grade}")
        else:
            coverage[vid]["pass" if exp_grade else "fail"] += 1

        exp_hook = tv.get("expected_hook")
        if exp_hook:
            hook_list = variant_hooks_by_code.get(vid, {}).get(exp_hook, [])
            if not hook_list:
                errors.append(f"test_vector {tvid}: expected_hook '{exp_hook}' not found in {vid}.error_hooks")
            else:
                matched_hook = None
                for h in hook_list:
                    if not h.get("mode_id") or h.get("mode_id") == tv_mid:
                        matched_hook = h
                        break
                if matched_hook is None:
                    errors.append(
                        f"test_vector {tvid}: expected_hook '{exp_hook}' exists in {vid} but not for mode_id '{tv_mid}'"
                    )
                elif eval_hooks and isinstance(ex_params, dict):
                    rjs = matched_hook.get("rule_js", "")
                    uses_sol = bool(re.search(r"\bsolution\.", strip_js_strings(rjs)))
                    if not uses_sol or isinstance(tv.get("example_solution"), dict):
                        stu_ctx = build_student_context(prim, tv, v)
                        js_tasks.append({
                            "expr": rjs,
                            "as_bool": True,
                            "ctx": {
                                "params": ex_params,
                                "student": stu_ctx,
                                "solution": tv.get("example_solution") or {},
                            },
                        })
                        js_meta.append(("FAIL_HOOK", tvid, vid, exp_hook, rjs))

        # Gate 8 & Gate 9 runtime checks on PASS vectors
        if eval_hooks and exp_grade is True and isinstance(ex_params, dict):
            stu_ctx = build_student_context(prim, tv, v)
            gr = v.get("generator_rules", {})
            sm_obj = variant_submode_map.get(vid, {}).get(tv_mid) if tv_mid else None
            sem_val = infer_semester_for_vector(meta, gr, sm_obj, tv_mid)

            # Gate 8: Every applicable hook must evaluate to False on PASS vector
            for eh in v.get("error_hooks", []):
                eh_mid = eh.get("mode_id")
                if eh_mid and eh_mid != tv_mid:
                    continue
                rjs = str(eh.get("rule_js", "")).strip()
                if not rjs:
                    continue
                uses_sol = bool(re.search(r"\bsolution\.", strip_js_strings(rjs)))
                if uses_sol and not isinstance(tv.get("example_solution"), dict):
                    continue
                js_tasks.append({
                    "expr": rjs,
                    "as_bool": True,
                    "ctx": {
                        "params": ex_params,
                        "student": stu_ctx,
                        "solution": tv.get("example_solution") or {},
                    },
                })
                js_meta.append(("PASS_HOOK", tvid, vid, eh.get("code", "?"), rjs))

            # Gate 9a: Execute statically clean constraints[] on example_params
            for c_str in variant_exec_constraints.get(vid, []):
                js_tasks.append({
                    "expr": c_str,
                    "as_bool": True,
                    "ctx": {
                        "mode": tv_mid or "",
                        "semester": sem_val,
                        "params": ex_params,
                    },
                })
                js_meta.append(("CONSTRAINT", tvid, vid, tv_mid or "", c_str))

            # Gate 9b: Execute answer_formula on example_params and verify against answer_example
            af_expr = (sm_obj.get("answer_formula") if sm_obj else gr.get("answer_formula")) or ""
            af_expr = str(af_expr).strip()
            if af_expr:
                uses_sol = bool(re.search(r"\bsolution\.", strip_js_strings(af_expr)))
                if not uses_sol or isinstance(tv.get("example_solution"), dict):
                    js_tasks.append({
                        "expr": af_expr,
                        "as_bool": False,
                        "ctx": {
                            "mode": tv_mid or "",
                            "semester": sem_val,
                            "params": ex_params,
                            "solution": tv.get("example_solution") or {},
                        },
                    })
                    js_meta.append(("ANSWER_FORMULA", tvid, vid, prim, af_expr))

    if js_tasks:
        js_results, backend = eval_js_batch(js_tasks)
        if backend == "python_fallback":
            skipped_cnt = sum(1 for r in js_results if r.get("skipped"))
            infos.append(
                f"JS runtime fallback used (node not found): evaluated {len(js_results) - skipped_cnt}/{len(js_results)} "
                f"expressions ({skipped_cnt} closure/regex expressions skipped)"
            )
        for meta_info, res in zip(js_meta, js_results):
            if res.get("skipped"):
                continue
            kind, tvid, vid, tag, expr = meta_info
            if kind == "FAIL_HOOK":
                if not res.get("ok") or res.get("value") is not True:
                    errors.append(
                        f"test_vector {tvid}: expected_hook '{tag}' evaluated to {res.get('value')} "
                        f"(err={res.get('error')}) with rule_js='{expr}'"
                    )
            elif kind == "PASS_HOOK":
                if not res.get("ok"):
                    errors.append(
                        f"test_vector {tvid}: PASS vector hook '{tag}' threw JS error ({res.get('error')}) "
                        f"with rule_js='{expr}'"
                    )
                elif res.get("value") is True:
                    errors.append(
                        f"test_vector {tvid}: PASS vector false-triggered error_hook '{tag}' with rule_js='{expr}'"
                    )
            elif kind == "CONSTRAINT":
                if not res.get("ok") or res.get("value") is not True:
                    errors.append(
                        f"test_vector {tvid}: constraint evaluated to {res.get('value')} "
                        f"(err={res.get('error')}) on example_params: '{expr}'"
                    )
            elif kind == "ANSWER_FORMULA":
                if not res.get("ok"):
                    errors.append(
                        f"test_vector {tvid}: answer_formula threw JS error ({res.get('error')}): '{expr}'"
                    )
                else:
                    v = variant_by_id[vid]
                    gs = v.get("grading_spec", {})
                    ans_ex = str(gs.get("answer_example", "")).strip()
                    got_raw = res.get("value")
                    if isinstance(got_raw, float) and got_raw.is_integer():
                        got_raw = int(got_raw)
                    got_str = str(got_raw).strip()
                    matched = grade_input(tag, ans_ex, got_str)
                    if not matched and v.get("renderer_routing", {}).get("renderer_id") == "D4":
                        opts = v.get("public_payload_example", {}).get("options", [])
                        for opt in opts:
                            if isinstance(opt, dict) and str(opt.get("id", "")) == ans_ex and "val" in opt:
                                opt_val = opt["val"]
                                if isinstance(opt_val, float) and opt_val.is_integer():
                                    opt_val = int(opt_val)
                                if norm_text(got_str) == norm_text(str(opt_val)):
                                    matched = True
                                    break
                    if not matched:
                        errors.append(
                            f"test_vector {tvid}: answer_formula evaluated to {got_str!r}, "
                            f"mismatching answer_example {ans_ex!r} (formula='{expr}')"
                        )

    for vid, cov in coverage.items():
        if cov["pass"] < 1:
            errors.append(f"test_vectors coverage: variant '{vid}' missing PASS (expected_grade: true) vector")
        if cov["fail"] < 1:
            errors.append(f"test_vectors coverage: variant '{vid}' missing FAIL (expected_grade: false) vector")

    return errors, warnings, infos


def validate_spec_file(spec_path: Path, guardrails: dict, eval_hooks: bool = True):
    errors = []
    warnings = []
    infos = []
    raw_bytes = spec_path.read_bytes()

    if raw_bytes.startswith(b"\xef\xbb\xbf"):
        errors.append("Encoding error: UTF-8 BOM detected (must be UTF-8 without BOM)")
    if b"\r\n" in raw_bytes:
        errors.append("Line-ending error: CRLF detected (must be LF only)")

    try:
        spec = json.loads(raw_bytes.decode("utf-8"))
    except Exception as exc:
        return [f"JSON parse error: {exc}"], warnings, infos, None

    d_errs, d_warns, d_infos = validate_spec_data(spec, guardrails, eval_hooks=eval_hooks)
    errors.extend(d_errs)
    warnings.extend(d_warns)
    infos.extend(d_infos)
    return errors, warnings, infos, spec


def run_self_test(guardrails: dict):
    compiled = [
        (p["id"], re.compile(p["regex"], re.IGNORECASE | re.UNICODE))
        for p in guardrails["forbidden_patterns"]
    ]
    compiled_hk1 = [
        (p["id"], re.compile(p["regex"], re.IGNORECASE | re.UNICODE))
        for p in guardrails["hk1_forbidden_patterns_kntt"]
    ]

    must_catch = [
        ("Tìm x biết x + 5 = 12", "NO_ALGEBRAIC_X"),
        ("Lập phương trình tìm ẩn x", "NO_ALGEBRAIC_X"),
        ("12 = 5 + x", "NO_ALGEBRAIC_X"),
        ("Tính 3 × 3 = 9", "NO_NON_GRADE2_MULT_TABLES"),
        ("Tính 4 × 6 = 24", "NO_NON_GRADE2_MULT_TABLES"),
        ("Tính 3 × 10 = 30", "NO_NON_GRADE2_MULT_TABLES"),
        ("Tính 7 × 1 = 7", "NO_NON_GRADE2_MULT_TABLES"),
        ("Tính 24 : 3 = 8", "NO_NON_GRADE2_MULT_TABLES"),
        ("Tính 24:4 = 6", "NO_NON_GRADE2_MULT_TABLES"),
        ("Tính 12:3 = 4", "NO_NON_GRADE2_MULT_TABLES"),
        ("12 : 3 bạn được thưởng", "NO_NON_GRADE2_MULT_TABLES"),
        ("Tính 24 kg : 4 = 6 kg", "NO_NON_GRADE2_MULT_TABLES"),
        ("Tính 4! = 24", "NO_FACTORIAL_COMBINATORICS"),
        ("Tính 5!", "NO_FACTORIAL_COMBINATORICS"),
        ("Có 4! cách xếp", "NO_FACTORIAL_COMBINATORICS"),
        ("Số cách chọn là C(4, 2)", "NO_FACTORIAL_COMBINATORICS"),
        ("Dùng công thức giai thừa", "NO_FACTORIAL_COMBINATORICS"),
        ("Dùng giả thiết tạm cho 36 con 100 chân", "NO_CHICKEN_RABBIT_ASSUMPTION"),
        ("Điền ma phương 4×4 sau", "NO_LARGE_MAGIC_SQUARE_OR_SUDOKU"),
        ("Giải Sudoku 6×6", "NO_LARGE_MAGIC_SQUARE_OR_SUDOKU"),
        ("Tìm số tiếp theo của cấp số nhân", "NO_GEOMETRIC_PROGRESSION"),
        ("Tìm 1/2 số quả cam trong rổ", "NO_NEGATIVE_OR_UNIT_FRACTION"),
        ("Tìm một phần năm số bông hoa", "NO_NEGATIVE_OR_UNIT_FRACTION"),
        ("Lớp 2A có 1/2 số học sinh là nữ", "NO_NEGATIVE_OR_UNIT_FRACTION"),
        ("Xác suất tung ra mặt 4 là 1/6", "NO_NEGATIVE_OR_UNIT_FRACTION"),
        ("Tính 2/3 của 9", "NO_NEGATIVE_OR_UNIT_FRACTION"),
        ("1/2 số quả cam", "NO_NEGATIVE_OR_UNIT_FRACTION"),
        ("Phát hiện: 1/3 học sinh", "NO_NEGATIVE_OR_UNIT_FRACTION"),
        ("Tờ giấy gấp thành 1/4 hình vuông", "NO_NEGATIVE_OR_UNIT_FRACTION"),
        ("Kết quả là -5", "NO_NEGATIVE_OR_UNIT_FRACTION"),
        ("3 - 8 = -5", "NO_NEGATIVE_OR_UNIT_FRACTION"),
        ("Quả táo cân nặng 250 g", "NO_GRADE3_UNITS_AND_TIME"),
        ("Gói muối nặng 500 gam", "NO_GRADE3_UNITS_AND_TIME"),
        ("Hộp sữa có dung tích 180 ml", "NO_GRADE3_UNITS_AND_TIME"),
        ("Con kiến dài 5 mm", "NO_GRADE3_UNITS_AND_TIME"),
        ("Nhiệt độ phòng là 26 °C", "NO_GRADE3_UNITS_AND_TIME"),
        ("Nhiệt độ hôm nay là 30 độ C", "NO_GRADE3_UNITS_AND_TIME"),
        ("Chạy 100 m hết 20 giây", "NO_GRADE3_UNITS_AND_TIME"),
        ("Đồng hồ chỉ 8 giờ kém 10 phút", "NO_GRADE3_UNITS_AND_TIME"),
        ("Đồng hồ chỉ 7 giờ 20 phút", "NO_GRADE3_UNITS_AND_TIME"),
        ("Mua sách hết 20 000 đồng", "NO_LARGE_BANKNOTES"),
        ("Tờ tiền 200.000đ và 500 000 đồng", "NO_LARGE_BANKNOTES"),
        ("Tờ 1.000.000 đồng", "NO_LARGE_BANKNOTES"),
        ("Mua hết 2000đ", "NO_LARGE_BANKNOTES"),
        ("Tính chu vi hình chữ nhật ABCD", "NO_GRADE3_GEOMETRY"),
        ("Tính diện tích hình vuông là 16 cm2", "NO_GRADE3_GEOMETRY"),
        ("Dùng ê-ke kiểm tra góc vuông", "NO_GRADE3_GEOMETRY"),
        ("M là trung điểm của đoạn thẳng AB", "NO_GRADE3_GEOMETRY"),
        ("Quan sát biểu đồ cột bên dưới", "NO_GRADE3_4_STAT_PROB"),
        ("Tính số trung bình cộng của 3 tổ", "NO_GRADE3_4_STAT_PROB"),
        ("Khả năng lấy bóng xanh là 50%", "NO_GRADE3_4_STAT_PROB"),
        ("Rút bóng xanh có nhiều khả năng hơn bóng đỏ", "NO_GRADE3_4_STAT_PROB"),
        ("Vẽ nửa hình để biểu thị 2 quả", "NO_GRADE3_4_STAT_PROB"),
        ("Bài toán giải bằng 2 bước tính sau", "NO_GRADE3_WORD_MODELS"),
        ("Lời giải 1: Tìm thùng hai. Lời giải 2: Tìm cả hai.", "NO_GRADE3_WORD_MODELS"),
        ("Số bi của Hùng gấp lên 3 lần số bi của Dũng", "NO_GRADE3_WORD_MODELS"),
        ("Chia cho 5 bạn, mỗi bạn 3 quả còn thừa 2 quả", "NO_GRADE3_WORD_MODELS"),
        ("Giải bài toán rút về đơn vị", "NO_GRADE3_WORD_MODELS"),
        ("Quả trứng gà có dạng khối cầu", "NO_PSEUDO_SCIENCE_EGG_SPHERE"),
    ]
    for txt, exp_id in must_catch:
        hits = [pid for pid, rgx in compiled if rgx.search(txt)]
        assert exp_id in hits, f"SELF-TEST FAIL (missed {exp_id}): '{txt}' -> {hits}"

    must_pass = [
        "Điền hình còn thiếu vào hai ô ? trên lưới 3×3 sao cho mỗi hàng và cột đủ 3 hình",
        "Đường cong x và đường thẳng BC",
        "Đọc bài toán về độ cao hai ngọn núi rồi viết phép tính và đáp số",
        "Độ cao của ngọn núi Bà Đen là 986 m",
        "Thứ Sáu, 8/3 là ngày Quốc tế Phụ nữ",
        "Ngày Quốc tế Phụ nữ 8/3 là thứ mấy?",
        "Từ 18/7 đến 24/7 là tuần nhiều nắng nhất",
        "Kỳ thi bắt đầu 30/3, kết thúc 1/4",
        "1/6 là ngày Quốc tế Thiếu nhi",
        "Câu 1: 3 bạn thích màu xanh, 2 bạn thích màu đỏ",
        "4 × 2 = 8 và 6 × 5 = 30",
        "Bà Năm mua 5 chai nước mắm, mỗi chai 2 l: 2 × 5 = 10 (l)",
        "Cô giáo chia đều 15 hộp bánh cho 5 tổ: 15 : 5 = 3 (hộp bánh)",
        "Đáp số là 5! Em làm đúng rồi!",
        "Kết quả đúng là 10!",
        "Đồng hồ chỉ 08:30, 7 giờ 15 phút và 16 giờ 30 phút",
        "Tờ tiền 100 đồng, 200 đồng, 500 đồng và 1 000 đồng",
        "Tờ tiền 1.000đ",
        "Cân nặng của quả dưa là 2 kg (hai ki-lô-gam)",
        "Số lượng: 3, Màu đỏ: 4, Màu xanh: 6",
        "Bước nhảy -1 trên tia số",
    ]
    for txt in must_pass:
        hits = [pid for pid, rgx in compiled if rgx.search(txt)]
        assert not hits, f"SELF-TEST FALSE POSITIVE {hits} on '{txt}'"

    hk1_catch = [
        "Đổi 1 dm = 10 cm",
        "Cột cờ cao 8 m",
        "Quãng đường dài 2 km",
        "Mua cục tẩy hết 500 đồng",
        "Tính 2 × 5 = 10",
        "Tính 10 : 2 = 5",
        "Tính 10:2 = 5",
        "Tính 15 ÷ 5 = 3",
    ]
    for txt in hk1_catch:
        assert any(rgx.search(txt) for _, rgx in compiled_hk1), f"HK1 SELF-TEST MISSED: '{txt}'"

    hk1_pass = [
        "Xem đồng hồ chỉ 7 giờ 15 phút và 9 giờ 30 phút",
        "Quả mít cân nặng 5 kg (ki-lô-gam) và can nước 10 l",
        "Đoạn thẳng AB dài 12 cm (xăng-ti-mét)",
        "Câu 2: 5 bạn đi học",
        "Tổ 1: 2 bạn, Tổ 2: 5 bạn",
        "Ngày 15 tháng 10: 5 bạn trực nhật",
        "Lúc 7:05 sáng và 10:05",
        "Có 2×3 ô vuông (lưới)",
        "Trong bảng 2×5 có bao nhiêu ô?",
        "Hộp có 100 đồng xu",
    ]
    for txt in hk1_pass:
        hits = [pid for pid, rgx in compiled_hk1 if rgx.search(txt)]
        assert not hits, f"HK1 SELF-TEST FALSE POSITIVE {hits} on '{txt}'"

    assert grade_input("ROW_MAP", "a:300+60,b:600+7", "b:7+600,a:60+300") is True
    assert grade_input("ROW_MAP", "r0_w:tám trăm linh ba|tám trăm lẻ ba", "r0_w: Tám Trăm Lẻ Ba ") is True
    assert grade_input("ROW_MAP", "a:1", "") is False
    assert grade_input("ROW_MAP", "a:1", "malformed_no_colon") is False
    assert grade_input("UNORDERED_SET", "30,50,50", "30,30,50") is False
    assert grade_input("UNORDERED_SET", "30,50,50", "50,30,50") is True
    assert find_python_syntax("student.value === 'and' || student.value === 'https://a.b'") == []
    assert find_python_syntax("student.value == True and x // 2") != []
    assert find_hardcoded_constants("Number(student.selected_value) === 10 * params.tens + params.ones") == []
    assert find_hardcoded_constants("student.set.length === 4") == []
    assert find_hardcoded_constants("Number(student.map.so_ban_dau) === 27") != []
    assert find_hardcoded_constants("Number(student.selected_value) === 9") != []
    assert validate_unit_value("gam", False) is not None
    assert validate_unit_value("dm", True) is not None
    assert validate_unit_value("dm", False) is None
    assert validate_unit_value("cm", True) is None

    assert extract_active_param_refs("mode !== 'A' || params.x > 0", "A") == {"x"}
    assert extract_active_param_refs("mode !== 'A' || params.x > 0", "B") == set()
    assert extract_active_param_refs("mode === 'A' ? params.x : params.y", "A") == {"x"}
    assert extract_active_param_refs("mode === 'A' ? params.x : params.y", "B") == {"y"}
    assert extract_active_param_refs("mode === 'A' && params.x > 0", "B") == set()
    assert extract_active_param_refs("mode === 'A' && params.x > 0", "A") == {"x"}
    assert extract_active_param_refs("(mode === 'A' ? params.x : params.y) > 0", "A") == {"x"}

    # V2.1.4 Gate 9 pseudo-variable unit tests
    assert find_pseudo_variables_in_constraint("mode !== 'A' || (params.a + params.b <= 100)") == []
    assert find_pseudo_variables_in_constraint("semester === 'HK1' ? params.x <= 100 : params.x <= 1000") == []
    assert find_pseudo_variables_in_constraint("params.arr.every(function(t){ return t === 2 || t === 5; })") == []
    assert find_pseudo_variables_in_constraint("all_options_unique === true") == ["all_options_unique"]
    assert find_pseudo_variables_in_constraint("options.length === 4") == ["options"]

    # V2.1.3 + V2.1.4 combined bad_spec covering Gates 1..12
    bad_spec = {
        "schema_version": "KL_SPEC_V2.1",
        "meta": {
            "group_id": "D12",
            "name": "Sai tên nhóm",
            "semesters": ["HK1"],
            "lessons": ["toan_b01"],
            "value_range": {"min": 0, "max": 100, "units": []},
            "extends_guardrails": "schemas/specs/global_grade2_guardrails.json",
            "local_guardrails": {"non_overlap_boundaries": [], "extra_forbidden_regex": []},
        },
        "widget_catalog": [
            {
                "template_id": "ORDER_SEQUENCE_BOARD",
                "covers_variants": ["D12_01"],
                "interaction_type": "tap_choice",
                "uses_shared_keypad": False,
            }
        ],
        "variants": [
            {
                "variant_id": "D12_01",
                "name": "Demo Gate 1-10",
                "level": "LV1",
                "pedagogy_goal": "Demo",
                "renderer_routing": {
                    "strategy": "NEW_D1_WIDGET",
                    "renderer_id": "D1",
                    "question_type": "pictograph",
                    "template_id": "ORDER_SEQUENCE_BOARD",
                },
                "prompt_template": "Chọn:",
                "example_mode_id": "M1",
                "public_payload_example": {
                    "schema": "D1_MULTI_V1",
                    "templateId": "ORDER_SEQUENCE_BOARD",
                    "data": {"blanks": [{"id": "wrong_slot", "label": "Ô ?"}]},
                },
                "grading_spec": {
                    "primitive": "ROW_MAP",
                    "answer_example": "a:1",
                    "solution_prompt_template": "Đáp số 1.",
                },
                "generator_rules": {
                    "sub_modes": [
                        {
                            "mode_id": "M1",
                            "params": {"x": 1},
                            "prompt_template": "{x}",
                            "answer_formula": "'a:' + (params.x + 1)",
                        },
                        {
                            "mode_id": "M2",
                            "params": {"y": 2},
                            "prompt_template": "{y}",
                            "answer_formula": "solution.custom_map",
                        },
                    ],
                    "constraints": [
                        "mode_id !== 'M1' || params.x > 0",
                        "typeof params.y === 'undefined' || params.y > 0",
                        "params.x > 0",
                        "all_options_unique === true",
                        "solution.ok === true",
                        "mode !== 'M1' || params.x > 10",
                    ],
                },
                "error_hooks": [
                    {
                        "code": "BAD_GLOBAL",
                        "rule_js": "Number(student.map.a) === params.x",
                        "feedback_vi": "Sai",
                    }
                ],
            },
            {
                "variant_id": "D12_02",
                "name": "Demo Gate 11-12",
                "level": "LV1",
                "pedagogy_goal": "Demo missing_digit",
                "renderer_routing": {
                    "strategy": "REUSE_LEGACY",
                    "renderer_id": "",
                    "question_type": "missing_digit",
                },
                "prompt_template": "Điền chữ số:",
                "example_mode_id": "MD1",
                "public_payload_example": {
                    "op": "+",
                    "topPattern": "3?",
                    "bottomPattern": "47",
                    "resultPattern": "81",
                    "blanks": [{"id": "d0", "label": "Ô"}],
                },
                "grading_spec": {
                    "primitive": "SLOT_MAP",
                    "answer_example": "d0:4",
                    "solution_prompt_template": "4.",
                },
                "generator_rules": {
                    "sub_modes": [
                        {
                            "mode_id": "MD1",
                            "params": {"t": 3},
                            "prompt_template": "Điền: {t}? + 47 = 8?",
                            "answer_formula": "'d0:4'",
                        }
                    ],
                    "constraints": ["params.t >= 1"],
                },
                "error_hooks": [],
            },
            {
                "variant_id": "D12_03",
                "name": "Demo Gate 11 D4 stem & D6 cards",
                "level": "LV1",
                "pedagogy_goal": "Demo D4",
                "renderer_routing": {
                    "strategy": "REUSE_LEGACY",
                    "renderer_id": "D4",
                    "question_type": "choice",
                },
                "prompt_template": "Chọn:",
                "public_payload_example": {
                    "stem": "Câu hỏi dùng stem sai chuẩn",
                    "options": [
                        {"id": "A", "label": "1", "val": 1},
                        {"id": "B", "label": "2", "val": 2},
                    ],
                },
                "grading_spec": {
                    "primitive": "EXACT_VALUE",
                    "answer_example": "A",
                    "solution_prompt_template": "Chọn A.",
                },
                "generator_rules": {"params": {"k": 1}, "constraints": ["params.k === 1"]},
                "error_hooks": [],
            },
        ],
        "tts_rules": [
            {"symbol": " : ", "read_as": " chia "},
            {"symbol": "1 : 2", "read_as": "tỉ lệ một hai"},
            {"symbol": ":", "read_as": "chia"},
            {"symbol": "m", "read_as": "mét"},
        ],
        "test_vectors": [
            {
                "id": "TV_1",
                "variant_id": "D12_01",
                "mode_id": "M1",
                "example_params": {"x": 1, "extra": 9},
                "student_input": "a:1",
                "expected_grade": True,
            },
            {
                "id": "TV_2",
                "variant_id": "D12_01",
                "mode_id": "M1",
                "example_params": {"x": 1},
                "student_input": "a:2",
                "expected_grade": False,
            },
            {
                "id": "TV_3",
                "variant_id": "D12_02",
                "mode_id": "MD1",
                "example_params": {"t": 3},
                "student_input": "d0:4",
                "expected_grade": True,
            },
            {
                "id": "TV_4",
                "variant_id": "D12_02",
                "mode_id": "MD1",
                "example_params": {"t": 3},
                "student_input": "d0:5",
                "expected_grade": False,
            },
            {
                "id": "TV_5",
                "variant_id": "D12_03",
                "example_params": {"k": 1},
                "student_input": "A",
                "selected_value": 1,
                "expected_grade": True,
            },
            {
                "id": "TV_6",
                "variant_id": "D12_03",
                "example_params": {"k": 1},
                "student_input": "B",
                "selected_value": 2,
                "expected_grade": False,
            },
        ],
    }
    b_errs, _, b_infos = validate_spec_data(bad_spec, guardrails, eval_hooks=True)
    b_joined = "\n".join(b_errs)
    assert "must match group_registry" in b_joined, b_joined
    assert "owned by 'D02'" in b_joined, b_joined
    assert "bare symbol ':'" in b_joined, b_joined
    assert "must appear BEFORE division rule" in b_joined, b_joined
    assert "forbidden token 'mode_id'" in b_joined, b_joined
    assert "forbidden token 'typeof'" in b_joined, b_joined
    assert "undeclared params ['x'] on active branch" in b_joined, b_joined
    assert "global hook references params.x missing in sub_mode 'M2'" in b_joined, b_joined
    assert "mismatch answer_example keys" in b_joined, b_joined
    assert "example_params drift" in b_joined, b_joined
    assert any("single-letter unit 'm'" in msg for msg in b_infos), b_infos
    # V2.1.4 Gate 8-12 assertions
    assert "PASS vector false-triggered error_hook 'BAD_GLOBAL'" in b_joined, b_joined
    assert "uses non-executable pseudo-variable(s) ['all_options_unique']" in b_joined, b_joined
    assert "references 'solution' (move post-conditions to solver_spec.invariant)" in b_joined, b_joined
    assert "constraint evaluated to False" in b_joined, b_joined
    assert "answer_formula evaluated to 'a:2', mismatching answer_example 'a:1'" in b_joined, b_joined
    assert "references solution.['custom_map'] but generator_rules.solver_spec is missing" in b_joined, b_joined
    assert "missing_digit canonical contract forbids 'topPattern'" in b_joined, b_joined
    assert "missing_digit equation has 2 '?' blank(s) but answer_formula defines 1 key(s)" in b_joined, b_joined
    assert "D4 canonical contract forbids key 'stem'" in b_joined, b_joined

    print(
        f"SELF-TEST PASSED ({VALIDATOR_VERSION}): "
        f"{len(must_catch)} negative, {len(must_pass)} Grade 2 clean, "
        f"{len(hk1_catch)} HK1 caught, {len(hk1_pass)} HK1 clean, "
        f"16 V2.1.2 checks, 18 V2.1.3 gates, 14 V2.1.4 Gate 8-12 assertions PASS."
    )


def main():
    parser = argparse.ArgumentParser(
        description=f"Validate KidLearn KL_SPEC_V2.1 files ({VALIDATOR_VERSION})"
    )
    parser.add_argument("--guardrails", required=True, help="Path to global_grade2_guardrails.json")
    parser.add_argument("--self-test", action="store_true", help="Run built-in guardrail & engine self-test")
    parser.add_argument("--no-eval-hooks", action="store_true", help="Skip JS evaluation of error_hooks, constraints, answer_formula")
    parser.add_argument("--strict-warnings", action="store_true", help="Exit with code 1 if any warning is reported")
    parser.add_argument("--show-info", action="store_true", help="Print non-blocking runtime [INFO] notes")
    parser.add_argument("spec_files", nargs="*", help="Spec JSON files to validate")
    args = parser.parse_args()

    guardrails = json.loads(Path(args.guardrails).read_text(encoding="utf-8"))
    if args.self_test:
        run_self_test(guardrails)

    failed = False
    seen_groups = {}
    seen_new_widgets = {}

    for sf in args.spec_files:
        p = Path(sf)
        errs, warns, infos, spec = validate_spec_file(p, guardrails, eval_hooks=not args.no_eval_hooks)
        if spec is not None:
            gid = spec.get("meta", {}).get("group_id")
            if gid:
                if gid in seen_groups:
                    errs.append(f"Cross-file conflict: duplicate group_id '{gid}' (already in {seen_groups[gid]})")
                else:
                    seen_groups[gid] = str(p)
            for w in spec.get("widget_catalog", []):
                if isinstance(w, dict) and w.get("template_id"):
                    tid = w["template_id"]
                    if tid in seen_new_widgets:
                        errs.append(
                            f"Cross-file conflict: widget_catalog template_id '{tid}' "
                            f"already declared in {seen_new_widgets[tid]}"
                        )
                    else:
                        seen_new_widgets[tid] = str(p)

        if errs or (args.strict_warnings and warns):
            failed = True
            print(f"[FAIL] {p} ({len(errs)} errors, {len(warns)} warnings):")
            for e in errs:
                print(f"  - ERROR: {e}")
        else:
            print(f"[PASS] {p} (0 errors, {len(warns)} warnings)")
        for w in warns:
            print(f"  - WARN: {w}")
        if args.show_info:
            for info in infos:
                print(f"  - INFO: {info}")

    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
