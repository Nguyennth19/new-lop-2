import fs from "node:fs";
import path from "node:path";

const inputFile = process.argv[2];
if (!inputFile) {
  console.error("Cách dùng: node qa-template/audit-lesson-template.mjs <path-to-standardized.json>");
  process.exit(1);
}

const REQUIRED_COLS = [
  "question_id", "lesson_id", "level", "section_id", "order", "label",
  "type", "prompt", "n1", "op", "n2", "answer", "unit", "group",
  "theme", "summary", "solution_prompt", "tts", "svg", "puzzle_json", "metadata_json"
];

const raw = fs.readFileSync(path.resolve(inputFile), "utf8").replace(/^\uFEFF/, "");
const rows = JSON.parse(raw);

if (!Array.isArray(rows) || rows.length === 0) {
  console.error("❌ File JSON phải là mảng câu hỏi khác rỗng.");
  process.exit(1);
}

const errors = [];
const seenIds = new Set();
const byLevel = { LV1: 0, LV2: 0, LV3: 0, OTHER: 0 };

rows.forEach((q, idx) => {
  const tag = q.question_id || `row_${idx + 1}`;

  // 1. Kiểm tra đủ 21 cột
  for (const col of REQUIRED_COLS) {
    if (!(col in q)) errors.push(`[${tag}] Thiếu cột chuẩn: ${col}`);
  }

  // 2. Kiểm tra trùng ID
  if (!q.question_id) {
    errors.push(`[row_${idx + 1}] Thiếu question_id`);
  } else if (seenIds.has(q.question_id)) {
    errors.push(`[${tag}] Trùng question_id`);
  } else {
    seenIds.add(q.question_id);
  }

  // 3. Kiểm tra level
  if (["LV1", "LV2", "LV3"].includes(q.level)) {
    byLevel[q.level]++;
  } else {
    byLevel.OTHER++;
    errors.push(`[${tag}] level không hợp lệ: ${q.level}`);
  }

  // 4. Kiểm tra lỗi dấu câu & khoảng trắng thừa
  for (const textField of ["prompt", "summary", "solution_prompt"]) {
    const val = String(q[textField] ?? "");
    const cleanedMath = val.replace(/=\s+\?/g, "="); if (/\s+[.,?!:;]/.test(cleanedMath)) {
      errors.push(`[${tag}] Khoảng trắng thừa trước dấu câu ở ${textField}: "${val}"`);
    }
    if (/\s{2,}/.test(val)) {
      errors.push(`[${tag}] Nhiều khoảng trắng liên tiếp ở ${textField}: "${val}"`);
    }
  }

  // 5. Kiểm tra JSON hợp lệ trong puzzle_json & metadata_json
  for (const jsonField of ["puzzle_json", "metadata_json"]) {
    const val = q[jsonField];
    if (val !== null && val !== undefined && String(val).trim() !== "") {
      try {
        if (typeof val === "string") JSON.parse(val);
      } catch (e) {
        errors.push(`[${tag}] ${jsonField} không phải JSON hợp lệ: ${e.message}`);
      }
    }
  }
});

console.log("=== KẾT QUẢ HARD QA/QC THEO KHUÔN MẪU CHUẨN ===");
console.log(`File: ${inputFile}`);
console.log(`Tổng số câu: ${rows.length} | LV1: ${byLevel.LV1} | LV2: ${byLevel.LV2} | LV3: ${byLevel.LV3} | Khác: ${byLevel.OTHER}`);
console.log(`Tổng số lỗi phát hiện: ${errors.length}`);

if (errors.length > 0) {
  console.log("\nChi tiết lỗi:");
  errors.forEach((e) => console.log(" - " + e));
  process.exitCode = 1;
} else {
  console.log("✅ ĐẠT CHUẨN 100% — Sẵn sàng đồng bộ Google Sheets!");
}