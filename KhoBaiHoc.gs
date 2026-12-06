/**
 * KhoBaiHoc.gs - Nap truc tiep du lieu bai hoc JSON tu nhanh data-lessons tren GitHub.
 * Ho tro ca dang mang cau hoi (nhu toan_b20.json) va dang object { lesson, levels, sections, questions }.
 */
const KHO_BAI_HOC_VERSION = 'gh_json_v2';
const KHO_GH_MANIFEST_URL = 'https://raw.githubusercontent.com/Nguyennth19/new-lop-2/data-lessons/data/lessons/manifest.json';
const KHO_GH_RAW_BASE = 'https://raw.githubusercontent.com/Nguyennth19/new-lop-2/data-lessons/';

function khoTaiJsonGitHub_(url) {
  const res = UrlFetchApp.fetch(url, {
    muteHttpExceptions: true,
    headers: { 'Cache-Control': 'no-cache' }
  });
  const code = res.getResponseCode();
  if (code < 200 || code >= 300) {
    throw Error('Khong tai duoc du lieu GitHub (' + code + ') tu: ' + url);
  }
  const text = res.getContentText('UTF-8');
  try {
    return JSON.parse(text);
  } catch (err) {
    throw Error('JSON khong hop le tai ' + url + ': ' + err.message);
  }
}

function khoCacheGetChunked_(cache, baseKey) {
  if (!cache || !baseKey) return null;
  const metaRaw = cache.get(baseKey + '_meta');
  if (metaRaw) {
    try {
      const meta = JSON.parse(metaRaw);
      const count = Number(meta && meta.chunks || 0);
      if (count > 0 && count <= 20) {
        const keys = [];
        for (let i = 0; i < count; i++) keys.push(baseKey + '_c' + i);
        const map = cache.getAll(keys);
        let joined = '';
        for (let i = 0; i < count; i++) {
          const part = map[baseKey + '_c' + i];
          if (typeof part !== 'string') return null;
          joined += part;
        }
        return joined;
      }
    } catch (e) {}
  }
  return cache.get(baseKey);
}

function khoCachePutChunked_(cache, baseKey, rawStr, ttlSec) {
  if (!cache || !baseKey || typeof rawStr !== 'string') return;
  const ttl = Math.max(30, Math.min(21600, Number(ttlSec) || 120));
  const chunkSize = 80000;
  try {
    if (rawStr.length <= chunkSize) {
      cache.put(baseKey, rawStr, ttl);
      return;
    }
    const total = Math.ceil(rawStr.length / chunkSize);
    if (total > 20) return;
    const entries = {};
    for (let i = 0; i < total; i++) {
      entries[baseKey + '_c' + i] = rawStr.slice(i * chunkSize, (i + 1) * chunkSize);
    }
    entries[baseKey + '_meta'] = JSON.stringify({ chunks: total });
    cache.putAll(entries, ttl);
  } catch (e) {}
}

function khoCacheRemoveChunked_(cache, baseKey) {
  if (!cache || !baseKey) return;
  try {
    cache.remove(baseKey);
    const metaRaw = cache.get(baseKey + '_meta');
    const keys = [baseKey + '_meta'];
    let count = 6;
    if (metaRaw) {
      try {
        const m = JSON.parse(metaRaw);
        if (m && Number(m.chunks) > 0) count = Math.min(20, Number(m.chunks));
      } catch (e) {}
    }
    for (let i = 0; i < count; i++) keys.push(baseKey + '_c' + i);
    cache.removeAll(keys);
  } catch (e) {}
}

function khoLayManifest_(forceRefresh) {
  const cache = CacheService.getScriptCache();
  const cacheKey = 'kho_gh_manifest_' + KHO_BAI_HOC_VERSION;
  if (!forceRefresh) {
    const hit = khoCacheGetChunked_(cache, cacheKey);
    if (hit) {
      try {
        const parsed = JSON.parse(hit);
        if (parsed && Array.isArray(parsed.lessons)) return parsed;
      } catch (e) {}
    }
  }
  const manifest = khoTaiJsonGitHub_(KHO_GH_MANIFEST_URL);
  if (!manifest || !Array.isArray(manifest.lessons)) {
    throw Error('manifest.json thieu danh sach lessons');
  }
  try {
    khoCachePutChunked_(cache, cacheKey, JSON.stringify(manifest), 90);
  } catch (e) {}
  return manifest;
}

function khoTimEntryBaiHoc_(lessonId, forceRefresh) {
  const manifest = khoLayManifest_(forceRefresh);
  const entry = manifest.lessons.find(function(item) {
    return item && String(item.lesson_id || item.id || '').trim() === lessonId;
  });
  if (!entry) {
    throw Error('Khong tim thay bai ' + lessonId + ' trong manifest.json');
  }
  return entry;
}

/** Read only the public visual contract from a trusted lesson row. Never return a grading key. */
function khoVisualContract_(x) {
  const src = x || {};
  const vc = (src.visualContract && typeof src.visualContract === 'object' && !Array.isArray(src.visualContract))
    ? src.visualContract
    : {};
  const renderer = String(src.renderer_id || vc.rendererId || '').trim().toUpperCase();
  const skillId = String(src.skill_id || vc.skillId || '').trim();
  const visualIntent = String(src.visual_intent || vc.visualIntent || '').trim().toUpperCase();
  const assetId = String(src.asset_id || vc.assetId || '').trim();
  const semanticLabel = String(src.semantic_label || vc.semanticLabel || '').trim();
  const countUnit = String(src.count_unit || vc.countUnit || '').trim();
  const countText = String(src.exact_quantity || vc.exactQuantity || '').trim();

  let publicVariant = {};
  const rawJson = (src.public_variant_json !== undefined && src.public_variant_json !== '')
    ? src.public_variant_json
    : (vc.publicVariant !== undefined ? vc.publicVariant : '');

  if (rawJson) {
    if (typeof rawJson === 'string') {
      if (rawJson.length > 16000) return null;
      try {
        publicVariant = JSON.parse(rawJson);
      } catch (e) {
        return null;
      }
    } else if (typeof rawJson === 'object') {
      publicVariant = rawJson;
    }
    if (!publicVariant || Array.isArray(publicVariant) || typeof publicVariant !== 'object') return null;
    const forbidden = /^(?:answer|answers|answerKey|correctAnswer|correct|correctOptionId|expectedAnswer|expectedResult|expectedCarry|solution|solutionPrompt|gradingKey|isCorrect|teacherSolution|prefilledSolution|gradingState|grade|starCredit|starAmount|studentId|__proto__|constructor|prototype)$/;
    function safe(v, depth) {
      if (depth > 12) return false;
      if (Array.isArray(v)) return v.length <= 120 && v.every(function(a) { return safe(a, depth + 1); });
      if (v && typeof v === 'object') return Object.keys(v).every(function(k) { return !forbidden.test(k) && safe(v[k], depth + 1); });
      return v === null || typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && isFinite(v));
    }
    if (!safe(publicVariant, 0)) return null;
  }

  if (!renderer && !assetId && !semanticLabel && !(skillId && Object.keys(publicVariant).length > 0)) return null;
  if (renderer && !/^D(?:10|8A|8B|[1-9])$/.test(renderer)) return null;
  if ((renderer || Object.keys(publicVariant).length > 0) && !/^[A-Z0-9_\-]{3,90}$/.test(skillId)) return null;
  if (visualIntent && !['DECORATIVE', 'CHOICE', 'EXACT_COUNT'].includes(visualIntent)) return null;
  if (assetId && !/^(?:FLUENT:[a-z0-9_]+|KL_(?:SH|M)\d{2}_\d{3}|KL2_[A-Z0-9_]+)$/.test(assetId)) return null;
  if (semanticLabel.length > 120 || countUnit.length > 30) return null;
  if (countText && !/^(?:[1-9]|[1-4][0-9]|50)$/.test(countText)) return null;

  return {
    rendererId: renderer || null,
    skillId: skillId || null,
    visualIntent: visualIntent || 'DECORATIVE',
    assetId: assetId || null,
    semanticLabel: semanticLabel || null,
    countUnit: countUnit || null,
    exactQuantity: countText ? Number(countText) : null,
    publicVariant: publicVariant
  };
}

function khoChuyenCauHoi_(x) {
  const src = x || {};
  const allowed = ['vertical', 'mental', 'word_problem', 'missing_digit'];
  const structured = ['matching', 'choice', 'geometry', 'drag_sort', 'comparison', 'measurement', 'capacity', 'weight', 'pictograph', 'counting', 'number_input', 'interactive'];
  const visualContract = khoVisualContract_(src);

  const qId = String(src.question_id || src.id || '').trim();
  const level = String(src.level || '').trim();
  const sectionId = String(src.section_id || src.sectionId || '').trim();
  const qType = String(src.type || '').trim();

  const structuredValid = structured.includes(qType) &&
    !!visualContract &&
    !!visualContract.skillId &&
    !!qId &&
    !!sectionId &&
    !!level &&
    !!(src.public_variant_json || (visualContract && visualContract.publicVariant && Object.keys(visualContract.publicVariant).length > 0));

  let puzzle = null;
  if (src.puzzle_json) {
    try {
      puzzle = typeof src.puzzle_json === 'string' ? JSON.parse(src.puzzle_json) : src.puzzle_json;
    } catch (e) {}
  } else if (Array.isArray(src.puzzle)) {
    puzzle = src.puzzle;
  }

  const puzzleValid = Array.isArray(puzzle) &&
    puzzle.length > 0 &&
    puzzle.some(function(row) {
      return Array.isArray(row) && row.some(function(cell) {
        return cell && typeof cell === 'object' && cell.ans !== undefined;
      });
    });

  const ansVal = src.answer !== undefined ? src.answer : src.ans;
  const valid = (allowed.includes(qType) && (qType === 'missing_digit' ? puzzleValid : Boolean(src.prompt && (ansVal !== undefined && ansVal !== '')))) || structuredValid;

  return {
    id: qId,
    level: level,
    sectionId: sectionId,
    order: Number(src.order) || 0,
    label: src.label || '',
    type: qType,
    prompt: src.prompt || '',
    n1: src.n1 !== undefined ? src.n1 : '',
    op: src.op || '',
    n2: src.n2 !== undefined ? src.n2 : '',
    unit: src.unit || '',
    group: src.group || '',
    theme: src.theme || '',
    summary: src.summary || '',
    svg: src.svg || '',
    puzzle: puzzle,
    visualContract: visualContract,
    displayOnly: structuredValid,
    valid: valid,
    issue: valid ? '' : 'Thieu de bai hoac du lieu o so trong JSON'
  };
}

function khoRendererPolicies_(lessonObj, entryFallback) {
  const rawPolicy = (lessonObj && lessonObj.visual_renderer_policy_json) ||
    (entryFallback && entryFallback.visual_renderer_policy_json) ||
    '';
  let list = [];
  if (Array.isArray(lessonObj && lessonObj.rendererPolicies)) {
    list = lessonObj.rendererPolicies;
  } else if (Array.isArray(rawPolicy)) {
    list = rawPolicy;
  } else {
    const raw = String(rawPolicy || '').trim();
    if (!raw || raw.length > 24000) return [];
    try {
      list = JSON.parse(raw);
    } catch (e) {
      return [];
    }
  }
  if (!Array.isArray(list) || list.length > 12) return [];
  const supported = ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D8A', 'D8B', 'D9', 'D10'];
  const result = [];
  const seen = {};
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (!p || typeof p !== 'object' || Array.isArray(p)) continue;
    const rendererId = String(p.rendererId || '').trim().toUpperCase();
    const type = String(p.questionType || p.type || '').trim();
    const skillId = String(p.skillId || '').trim();
    const evidenceId = String(p.evidenceId || '').trim();
    if (!supported.includes(rendererId) || seen[rendererId]) continue;
    if (!/^[a-z_]{3,40}$/.test(type) || !/^[A-Z0-9_\-]{3,90}$/.test(skillId)) continue;
    if (p.qaStatus !== 'PASS' || !/^[-A-Za-z0-9_.:/]{8,160}$/.test(evidenceId)) continue;
    if ((rendererId === 'D5' || rendererId === 'D9') && p.e04Approved !== true) continue;
    seen[rendererId] = true;
    result.push({
      rendererId: rendererId,
      type: type,
      skillId: skillId,
      qaStatus: 'PASS',
      evidenceId: evidenceId,
      e04Approved: p.e04Approved === true
    });
  }
  return result;
}

function khoTenCapDo_(lvlCode) {
  const map = {
    'LV1': 'Học kiến thức',
    'LV2': 'Luyện tập',
    'LV3': 'Vận dụng nâng cao'
  };
  return map[lvlCode] || lvlCode;
}

function khoChuanHoaDuLieuBai_(rawData, entry) {
  const isArrayPayload = Array.isArray(rawData);
  const srcLesson = (!isArrayPayload && rawData && typeof rawData.lesson === 'object' && !Array.isArray(rawData.lesson))
    ? rawData.lesson
    : (!isArrayPayload && rawData && typeof rawData === 'object' ? rawData : {});

  const lessonId = String(srcLesson.id || srcLesson.lesson_id || (entry && entry.lesson_id) || '').trim();
  const title = String(srcLesson.title || (entry && entry.title) || lessonId).trim();
  const subject = String(srcLesson.subject || (entry && entry.subject) || 'Toan').trim();
  const series = String(srcLesson.series || (entry && entry.series) || 'Ket noi tri thuc').trim();

  const rawItems = isArrayPayload
    ? rawData
    : (Array.isArray(rawData && rawData.questions) ? rawData.questions : []);

  const questions = rawItems.map(khoChuyenCauHoi_);

  let levels = (!isArrayPayload && Array.isArray(rawData && rawData.levels))
    ? rawData.levels.map(function(x) {
        return {
          id: String(x.id || x.level_id || x.level || '').trim(),
          level: String(x.level || x.id || '').trim(),
          name: String(x.name || khoTenCapDo_(x.level || x.id) || '').trim()
        };
      })
    : [];

  let sections = (!isArrayPayload && Array.isArray(rawData && rawData.sections))
    ? rawData.sections.map(function(x) {
        return {
          id: String(x.id || x.section_id || '').trim(),
          levelId: String(x.levelId || x.level_id || '').trim(),
          name: String(x.name || '').trim(),
          type: String(x.type || x.question_type || '').trim()
        };
      })
    : [];

  if (!levels.length || !sections.length) {
    const levelMap = {};
    const sectionMap = {};
    for (let i = 0; i < rawItems.length; i++) {
      const item = rawItems[i] || {};
      const lvlCode = String(item.level || 'LV1').trim();
      if (!levelMap[lvlCode]) {
        levelMap[lvlCode] = { id: lvlCode, level: lvlCode, name: khoTenCapDo_(lvlCode) };
      }
      const secId = String(item.section_id || item.sectionId || (lvlCode + '_sec')).trim();
      if (!sectionMap[secId]) {
        sectionMap[secId] = {
          id: secId,
          levelId: lvlCode,
          name: String(item.section_title || item.section_name || secId).trim(),
          type: String(item.type || item.question_type || 'vertical').trim()
        };
      }
    }
    if (!levels.length) {
      levels = Object.keys(levelMap).map(function(k) { return levelMap[k]; });
    }
    if (!sections.length) {
      sections = Object.keys(sectionMap).map(function(k) { return sectionMap[k]; });
    }
  }

  return {
    lesson: {
      id: lessonId,
      title: title,
      subject: subject,
      series: series,
      rendererPolicies: khoRendererPolicies_(srcLesson, entry)
    },
    levels: levels,
    sections: sections,
    questions: questions,
    source: 'github_json',
    version: String((entry && (entry.version || entry.sha256)) || ''),
    readAt: new Date().toISOString()
  };
}

function khoLayBaiHoc_(lessonId) {
  const id = String(lessonId || '').trim();
  if (!/^[a-z0-9_]{3,64}$/.test(id)) throw Error('ID bai hoc khong hop le');

  const entry = khoTimEntryBaiHoc_(id, false);
  const revTag = String(entry.sha256 || entry.version || entry.updatedAt || 'v0').slice(0, 16);
  const cache = CacheService.getScriptCache();
  const cacheKey = 'kho_bai_' + KHO_BAI_HOC_VERSION + '_' + id + '_' + revTag;
  const hit = khoCacheGetChunked_(cache, cacheKey);
  if (hit) {
    try {
      return JSON.parse(hit);
    } catch (e) {}
  }

  const fileRel = String(entry.file || ('data/lessons/' + id + '.json')).replace(/^\/+/, '');
  const jsonUrl = String(entry.rawUrl || (KHO_GH_RAW_BASE + fileRel)).trim();
  const rawData = khoTaiJsonGitHub_(jsonUrl);
  const result = khoChuanHoaDuLieuBai_(rawData, entry);

  try {
    khoCachePutChunked_(cache, cacheKey, JSON.stringify(result), 300);
  } catch (e) {}

  return result;
}

function khoLamMoiBai_(lessonId) {
  const id = String(lessonId || '').trim();
  if (!/^[a-z0-9_]{3,64}$/.test(id)) throw Error('ID bai hoc khong hop le');
  const cache = CacheService.getScriptCache();
  khoCacheRemoveChunked_(cache, 'kho_gh_manifest_' + KHO_BAI_HOC_VERSION);
  cache.remove('kho_lo_trinh_v1');
  try {
    const entry = khoTimEntryBaiHoc_(id, true);
    const revTag = String(entry.sha256 || entry.version || entry.updatedAt || 'v0').slice(0, 16);
    khoCacheRemoveChunked_(cache, 'kho_bai_' + KHO_BAI_HOC_VERSION + '_' + id + '_' + revTag);
  } catch (e) {}
}

function khoLamMoiToanBoDuLieuGitHub_() {
  const cache = CacheService.getScriptCache();
  khoCacheRemoveChunked_(cache, 'kho_gh_manifest_' + KHO_BAI_HOC_VERSION);
  cache.remove('kho_lo_trinh_v1');
  try {
    const manifest = khoLayManifest_(true);
    if (manifest && Array.isArray(manifest.lessons)) {
      manifest.lessons.forEach(function(item) {
        const id = String(item && (item.lesson_id || item.id) || '').trim();
        if (!id) return;
        const revTag = String(item.sha256 || item.version || item.updatedAt || 'v0').slice(0, 16);
        khoCacheRemoveChunked_(cache, 'kho_bai_' + KHO_BAI_HOC_VERSION + '_' + id + '_' + revTag);
      });
    }
  } catch (e) {}
  return { ok: true, refreshedAt: new Date().toISOString() };
}