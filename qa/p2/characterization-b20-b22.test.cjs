'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');

function readJsonIfExists(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) return null;
  return JSON.parse(fs.readFileSync(full, 'utf8').replace(/^\uFEFF/, ''));
}

function getQuestions(doc) {
  if (!doc) return [];
  if (Array.isArray(doc)) return doc;
  if (Array.isArray(doc.questions)) return doc.questions;
  return [];
}

function runCharacterization() {
  const candidates = [
    ['toan_b20', ['du-lieu/authoring/toan_b20.authoring.json', 'data/lessons/toan_b20.json']],
    ['toan_b21', ['du-lieu/authoring/toan_b21.authoring.json', 'data/lessons/toan_b21.json']],
    ['toan_b22', ['du-lieu/authoring/toan_b22.authoring.json', 'data/lessons/toan_b22.json']]
  ];

  let checkedFiles = 0;
  for (const [lessonId, paths] of candidates) {
    for (const rel of paths) {
      const data = readJsonIfExists(rel);
      if (!data) continue;
      checkedFiles += 1;
      const qs = getQuestions(data);
      assert.ok(qs.length > 0, `${rel} phai co it nhat 1 cau hoi`);

      const ids = new Set();
      for (const q of qs) {
        const qid = q.question_id || q.id;
        assert.ok(qid, `${rel} co cau hoi thieu question_id`);
        assert.ok(!ids.has(qid), `${rel} bi trung question_id: ${qid}`);
        ids.add(qid);

        if (q.rows && Array.isArray(q.rows)) {
          for (const r of q.rows) {
            assert.ok(r && typeof r === 'object', `${qid} co row khong hop le`);
            if (r.left !== undefined || r.right !== undefined) {
              assert.equal(typeof r.left, 'object', `${qid} row ${r.id} thieu left object`);
              assert.equal(typeof r.right, 'object', `${qid} row ${r.id} thieu right object`);
            }
          }
        }
      }
      console.log(`PASS Characterization ${lessonId} (${rel}): ${qs.length} cau hoi, 0 trung ID.`);
    }
  }

  // Kiểm tra 4 tệp JSON Schema vừa tạo ở B1.N1.H1
  const schemaFiles = [
    'schemas/authoring.schema.json',
    'schemas/lesson-row-30col.schema.json',
    'schemas/manifest.schema.json',
    'schemas/grading-contract.schema.json'
  ];
  for (const sf of schemaFiles) {
    const s = readJsonIfExists(sf);
    assert.ok(s && s.$schema && s.properties, `Schema ${sf} khong hop le`);
  }

  console.log(`TOTAL_CHECKED_LESSON_DOCS=${checkedFiles}`);
}

runCharacterization();