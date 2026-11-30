import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const [, , inputJsonArg, lessonIdArg, titleArg, rawUrlBaseArg] = process.argv;

if (!inputJsonArg || !lessonIdArg) {
  console.error(
    "Cách dùng: node qa-template/export-lesson-hybrid.mjs <standardized.json> <lesson_id> [title] [raw_base_url]"
  );
  process.exit(1);
}

const repoRoot = process.cwd();
const outDir = path.join(repoRoot, "data", "lessons");
fs.mkdirSync(outDir, { recursive: true });

const absInput = path.resolve(repoRoot, inputJsonArg);
const rawText = fs.readFileSync(absInput, "utf8").replace(/^\uFEFF/, "");
const parsed = JSON.parse(rawText);
const questions = Array.isArray(parsed) ? parsed : parsed.questions;

if (!Array.isArray(questions) || questions.length === 0) {
  console.error("❌ Không tìm thấy mảng câu hỏi hợp lệ trong file đầu vào.");
  process.exit(1);
}

// Chuẩn hóa từng câu hỏi để đảm bảo đủ trường & không dư khoảng trắng 2 đầu
const normalizedQuestions = questions.map((q, idx) => ({
  ...q,
  lesson_id: q.lesson_id || lessonIdArg,
  order: Number(q.order) || idx + 1
}));

const canonicalJson = JSON.stringify(normalizedQuestions, null, 2) + "\n";
const sha256 = crypto.createHash("sha256").update(canonicalJson, "utf8").digest("hex");
const versionHash = sha256.slice(0, 12);

const outFileRel = `data/lessons/${lessonIdArg}.json`;
const outFileAbs = path.join(repoRoot, outFileRel);
fs.writeFileSync(outFileAbs, canonicalJson, "utf8");

// Đọc hoặc khởi tạo manifest.json
const manifestAbs = path.join(outDir, "manifest.json");
let manifest = {
  schemaVersion: "KIDLEARN_HYBRID_MANIFEST_V1",
  updatedAt: new Date().toISOString(),
  lessons: []
};

if (fs.existsSync(manifestAbs)) {
  const mRaw = fs.readFileSync(manifestAbs, "utf8").replace(/^\uFEFF/, "");
  const mParsed = JSON.parse(mRaw);
  if (mParsed && Array.isArray(mParsed.lessons)) {
    manifest = { ...manifest, ...mParsed, lessons: [...mParsed.lessons] };
  }
}

const defaultRawUrl =
  rawUrlBaseArg ||
  "https://raw.githubusercontent.com/Nguyennth19/new-lop-2/main/data/lessons";
const rawUrl = `${defaultRawUrl.replace(/\/+$/, "")}/${lessonIdArg}.json`;

const entry = {
  lesson_id: lessonIdArg,
  title: titleArg || lessonIdArg,
  file: outFileRel,
  rawUrl,
  questionCount: normalizedQuestions.length,
  version: versionHash,
  sha256,
  updatedAt: new Date().toISOString()
};

const existingIdx = manifest.lessons.findIndex((x) => x.lesson_id === lessonIdArg);
if (existingIdx >= 0) {
  manifest.lessons[existingIdx] = entry;
} else {
  manifest.lessons.push(entry);
}
manifest.updatedAt = new Date().toISOString();

fs.writeFileSync(manifestAbs, JSON.stringify(manifest, null, 2) + "\n", "utf8");

console.log("✅ Đã xuất file tĩnh & cập nhật manifest:");
console.log(" - File bài học :", outFileRel, `(${normalizedQuestions.length} câu)`);
console.log(" - Phiên bản hash:", versionHash);
console.log(" - Raw URL mặc định:", rawUrl);
console.log(" - Manifest file:", "data/lessons/manifest.json");