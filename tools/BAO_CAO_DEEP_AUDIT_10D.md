# BAO CAO DEEP AUDIT TOAN BO HE THONG 10D (new-lop-2)

## 1. DANH SACH FILE GIAO DIEN (4x, 6x, 7x, 8x) & CORE TRONG QA
- 40_DemTuongTacHocTap.html (829 bytes)
- 41_HienThiCauHoiToan.html (6457 bytes)
- 42_TaiAnhTheoAssetID.html (8900 bytes)
- 43_CSS_ThanhPhanBaiToan.html (5411 bytes)
- 44_G75_NormalizerToanV2.html (5640 bytes)
- 45_DieuKhienGiongDocToan.html (3628 bytes)
- 46_CSS_GiongDocToan.html (925 bytes)
- 47_D2V12_Core.html (3843 bytes)
- 48_D2V12_View.html (7573 bytes)
- 49_D2V12_BaiHoc.html (6374 bytes)
- 60_Geometry_Fixtures.html (1868 bytes)
- 61_Pictograph_Fixtures.html (1322 bytes)
- 62_CSS_Geometry.html (3878 bytes)
- 63_CSS_Pictograph.html (2230 bytes)
- 64_SVG_Math_Public.html (2867 bytes)
- 65_D1_Type1.html (6494 bytes)
- 66_D3_Core.html (4892 bytes)
- 67_D3_View.html (7953 bytes)
- 68_D4_Core.html (3855 bytes)
- 69_D4_View.html (4499 bytes)
- 70_D5_View.html (6611 bytes)
- 71_D6_Core.html (4909 bytes)
- 72_D6_View.html (4814 bytes)
- 73_D7_Core.html (4871 bytes)
- 74_D7_View.html (5566 bytes)
- 75_D8_Core.html (5210 bytes)
- 76_D8_View.html (7972 bytes)
- 77_D8A_Core.html (4815 bytes)
- 78_D8A_View.html (10012 bytes)
- 79_D8B_View.html (8116 bytes)
- 80_D10_Core.html (4086 bytes)
- 81_D10_Adapter.html (5204 bytes)
- 82_CSS_OrchestratorModules.html (33802 bytes)
- 83_Visual_Orchestrator.html (27831 bytes)
- 84_CSS_Orchestrator.html (382 bytes)
- 85_Fluent_Asset_46.html (12230 bytes)
- 86_CSS_Fluent.html (303 bytes)
- 87_Characters_Drive_30.html (2246 bytes)
- 88_Visual_Semantic_Router.html (4115 bytes)
- 89_Asset_Unified_Resolver_TEST.html (6856 bytes)

File trong thu muc qa/ (54 file):
- qa\be-hoc-d2-auto\d2-auto.browser.test.cjs
- qa\be-hoc-d2-auto\d2-auto.test.cjs
- qa\be-hoc-d2-auto\private-scoring-policy.qa-only.cjs
- qa\be-hoc-d2-auto\private-scoring-policy.test.cjs
- qa\be-hoc-d2-gas\browser-lesson.test.cjs
- qa\be-hoc-d2-gas\trusted-gas.test.cjs
- qa\be-hoc-d2-manual\manual-browser.test.cjs
- qa\be-hoc-d2-manual\manual-contract.test.cjs
- qa\be-hoc-d2-manual\private-manual-grade.test.cjs
- qa\be-hoc-d2-manual\private-manual-grader.qa-only.cjs
- qa\be-hoc-d2-v12\d2-browser.test.cjs
- qa\be-hoc-d2-v12\d2-contract.test.cjs
- qa\be-hoc-lop-a\layer-a.test.cjs
- qa\be-hoc-lop-a\refs\b20-variant-adapter.html
- qa\be-hoc-lop-a\refs\column-v12-core.js
- qa\be-hoc-lop-a\refs\column-v12-view.js
- qa\be-hoc-lop-a\refs\structured-diagram-core.cjs
- qa\be-hoc-lop-a\refs\tts-math-normalizer-v2.js
- qa\be-hoc-orchestrator\drive-png-master-pins.test.cjs
- qa\be-hoc-orchestrator\fluent-46.test.cjs
- qa\be-hoc-orchestrator\orchestrator-browser.test.cjs
- qa\be-hoc-orchestrator\orchestrator-contract.test.cjs
- qa\be-hoc-orchestrator\semantic-character-contract.test.cjs
- qa\be-hoc-orchestrator\structured-auto-binding.test.cjs
- qa\be-hoc-orchestrator\structured-source-ingestion.test.cjs
- qa\be-hoc-tts-v2\tts-browser.test.cjs
- qa\be-hoc-tts-v2\tts-v2.test.cjs
- qa\be-hoc-ui\test_p1_4_ux_regression.cjs
- qa\be-hoc-visual\binary-integrity.test.cjs
- qa\be-hoc-visual\visual-browser.test.cjs
- qa\be-hoc-visual\visual-contract.test.cjs
- qa\p1-2\build_layered_packages.cjs
- qa\p1-2\test_layered_packages.cjs
- qa\p1-2-b\original_variant_preview_generator.cjs
- qa\p1-2-b\test_checkpoint.cjs
- qa\p1-2-b\test_content_hydration_and_admission.cjs
- qa\p1-2-b\test_primary_pdf_evidence_and_visual_semantics.cjs
- qa\p1-3\p1-3-c1-browser-smoke.html
- qa\p1-3\test_characters_30.cjs
- qa\p1-3\test_p1_3_b2_governance.cjs
- qa\p1-3\test_p1_3_b3_runtime_fallback.cjs
- qa\p1-3\test_p1_3_b_characters.cjs
- qa\p1-3\test_p1_3_c1_fluent_hardening.cjs
- qa\p1-3\test_p1_3_c2_desktop_mobile.cjs
- qa\p1-3\test_p1_3_c2_gas_gate.cjs
- qa\p1-3\test_p1_3_c3_live_gas.cjs
- qa\p1-3\test_p1_3_c3_rollback_drill.cjs
- qa\p1-3\test_p1_3_c_unified_resolver.cjs
- qa\p1-3\test_png_master_288.cjs
- qa\p1-4\test_p1_4_b_final_source_lock.cjs
- qa\p2\characterization-b20-b22.test.cjs
- qa\p2\contract-6-primitives.test.cjs
- qa\p2\playwright-geometry-a11y.spec.cjs
- qa\p2\visual-harness.html

## 2. HOP DONG COMPILER (tools/lesson-compiler.cjs)
(Khong tim thay bang ROUTE bang regex, in 45 dong dau:)
/* File: tools/lesson-compiler.cjs */
'use strict';
const { renderSvg } = require('./svg-asset-engine.cjs');

const ARCHETYPE_MAP = Object.freeze({
  mental_blank: { type: 'mental', rendererId: 'D1', legacy: true },
  vertical_calc: { type: 'vertical', rendererId: 'D2', legacy: true },
  vertical_puzzle: { type: 'missing_digit', rendererId: 'D2', legacy: true },
  missing_digit: { type: 'missing_digit', rendererId: 'D2', legacy: true },
  matching_pairs: { type: 'matching', rendererId: 'D3', legacy: false },
  multiple_choice: { type: 'choice', rendererId: 'D4', legacy: false },
  geometry_visual: { type: 'geometry', rendererId: 'D5', legacy: false },
  drag_sort: { type: 'drag_sort', rendererId: 'D6', legacy: false },
  comparison_sign: { type: 'comparison', rendererId: 'D7', legacy: false },
  measure_ruler_clock: { type: 'measurement', rendererId: 'D8', legacy: false },
  capacity_liter: { type: 'capacity', rendererId: 'D8A', legacy: false },
  weight_scale: { type: 'weight', rendererId: 'D8B', legacy: false },
  capacity_weight: { type: 'capacity', rendererId: 'D8A', legacy: false },
  pictograph_count: { type: 'pictograph', rendererId: 'D9', legacy: false },
  word_problem: { type: 'word_problem', rendererId: 'D10', legacy: true }
});

const THEMES = ['pink', 'blue', 'yellow', 'green', 'purple', 'orange'];

const FORBIDDEN_PATTERNS = [
  /\(\s*(?:dài nhất|ngắn nhất|nhiều nhất|ít nhất|lớn nhất|bé nhất)\s*\)/i,
  /\(\s*dài\s+\d+[^)]*\)/i,
  /\b(?:correctAnswer|correctOptionIds|solution|expectedAnswer)\b/i
];

function assertNoSpoiler(text, fieldName) {
  const str = String(text ?? '');
  for (const re of FORBIDDEN_PATTERNS) {
    if (re.test(str)) {
      throw new Error(`Phát hiện nội dung lộ đáp án/gợi ý cấm tại ${fieldName}: ${str}`);
    }
  }
  return str;
}

function resolveRouteInfo(q) {
  const base = ARCHETYPE_MAP[q.archetype];
  if (!base) {
    throw new Error(`Archetype chưa hỗ trợ tại ${q.question_id}: ${q.archetype}`);
  }
Cac archetype duoc xu ly rieng:

## 3. ANH XA DU LIEU TU SHEET -> CLIENT (KhoBaiHoc.gs)
- svg: CO (2 cho)
- svgPreview: KHONG CO (BI ROI!)
- visualContract: CO (4 cho)
- publicVariant: CO (7 cho)
- public_variant_json: CO (2 cho)
- pilotPrompt: KHONG CO (BI ROI!)
- rendererId: CO (9 cho)
- displayOnly: CO (1 cho)
- visual_asset_id: KHONG CO (BI ROI!)
- assetId: CO (6 cho)

## 4. REGISTRY & NHANH CHAN (83_Visual_Orchestrator.html)
(Khong tim thay REGISTRY)

Cac dong chan / bypass / svg-preview:
  L362: if((p.rendererId==='D5'||p.rendererId==='D9')&&p.e04Approved!==true)continue;
  L388: if(!host)return {ok:false,reason:'HOST_NOT_FOUND'};
  L404: if(depth>12)return {ok:false,reason:'DEPTH_LIMIT'};
  L406: if(typeof value==='number'&&!Number.isFinite(value))return {ok:false,reason:'INVALID_NUMBER'};
  L410: if(value.length>120)return {ok:false,reason:'TOO_MANY_ITEMS'};
  L415: if(!value||typeof value!=='object'||!isPlain)return {ok:false,reason:'INVALID_OBJECT'};
  L417: if(FORBIDDEN.has(k)||/^(__proto__|constructor|prototype)$/.test(k))return {ok:false,reason:'PRIVATE_FIELD'};
  L429: if(!assets)return {ok:false,reason:'FLUENT_NOT_LOADED'};
  L432: if(role==='EXACT_COUNT'&&(!Number.isSafeInteger(exactQuantity)||exactQuantity<1||exactQuantity>50))return {ok:false,reason:'BAD_COUNT'};
  L436: if(!assets)return {ok:false,reason:'ASSET_LIBRARY_NOT_LOADED'};
  L440: if(role==='EXACT_COUNT')return {ok:false,reason:'WEBP_EXACT_COUNT_UNIT_NOT_PINNED'};
  L441: return {ok:false,reason:'UNSUPPORTED_VISUAL_INTENT'};
  L445: if(!e||typeof e!=='object'||Array.isArray(e))return {ok:false,reason:'INVALID_ENVELOPE'};
  L447: if(!type)return {ok:false,reason:'UNKNOWN_RENDERER'};
  L448: if(!/^toan_b\d{1,4}$/.test(e.lessonId||'')||!/^[-\w]{2,90}$/.test(e.questionId||''))return {ok:false,reason:'INVALID_IDS'};
  L450: if(!policy)return {ok:false,reason:'LESSON_POLICY_NOT_APPROVED'};
  L451: if(e.questionType!==policy.type||e.skillId!==policy.skillId)return {ok:false,reason:'SKILL_TYPE_MISMATCH'};
  L455: if(!core||(type.kind==='COMPILE_VIEW'&&!view))return {ok:false,reason:'RENDERER_RUNTIME_MISSING'};
  L459: if(!host?.ownerDocument)return {ok:false,reason:'MISSING_HOST'};
  L464: if(r.kind==='D2_MANUAL')return {ok:false,reason:'D2_DELEGATED_TO_MANUAL_CARRY_HOST'};
  L467: if(!baseCard)return {ok:false,reason:'WORD_CARD_NOT_FOUND'};
  L469: if(!p?.ok)return p||{ok:false,reason:'COMPILE_FAILED'};
  L474: if(!r.core.validPublic(r.publicPlan))return {ok:false,reason:'INVALID_D1_PUBLIC'};
  L479: if(!p?.ok)return p||{ok:false,reason:'COMPILE_FAILED'};
  L495: return result||{ok:false,reason:'VIEW_FAILED'};
  L498: if(!data?.lesson?.id||!q||typeof q!=='object')return {ok:false,reason:'INVALID_QUESTION'};
  L500: if(!c||typeof c!=='object'||Array.isArray(c))return {ok:false,reason:'NO_VISUAL_CONTRACT'};
  L507: if(explicit&&matches.length&& !matches.includes(explicit)&& !LESSONS[data.lesson.id]?.[explicit])return {ok:false,reason:'RENDERER_POLICY_MISMATCH'};
  L508: if(!explicit&&matches.length>1)return {ok:false,reason:'AMBIGUOUS_RENDERER_POLICY',candidates:matches};
  L510: if(rendererId&&!skillId)return {ok:false,reason:'SKILL_REQUIRED'};
  L515: const assetPlan=intent?(root.BE_HOC_VISUAL_SEMANTIC?.plan(intent)||{ok:false,reason:'SEMANTIC_ROUTER_MISSING'}):null;
  L516: if(assetPlan&&!assetPlan.ok)return {ok:false,reason:assetPlan.reason,assetPlan};
  L517: if(!rendererId&&!assetPlan)return {ok:false,reason:'NO_ROUTABLE_RESOURCE'};
  L520: if(envelope){const grant=resolve(envelope);if(!grant.ok)return {ok:false,reason:grant.reason};}
  L526: if(!data?.lesson||!screen?.querySelector||!Array.isArray(data.questions))return {ok:false,reason:'INVALID_LESSON'};
  L530: if(q.level!==level){ignored++;continue;}
  L532: if(!q.visualContract){ignored++;continue;}
  L550: if(planned.rendererId==='D2'){ignored++;continue;} // existing trusted B20 D2 host
  L554: if(host.dataset){delete host.dataset.g74Reason;host.dataset.g74Mounted=planned.rendererId;}/* kl-svg-preview-v1 */{const _rawSvg=(planned&&planned.envelope&&planned.envelope.publicVariant&&planned.envelope.publicVariant.svgPreview)||(q&&q.svg)||"";if(typeof _rawSvg==="string"&&_rawSvg.trim().startsWith("<svg")&&!/<script|onerror=|onload=|javascript:/i.test(_rawSvg)&&!host.querySelector(".kl-svg-preview")){const _box=doc.createElement("div");_box.className="kl-svg-preview";_box.style.cssText="display:flex;justify-content:center;margin:8px 0 12px;padding:8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;";_box.innerHTML=_rawSvg;host.insertBefore(_box,host.firstChild);}}
  L571: semanticPlan:(intent)=>root.BE_HOC_VISUAL_SEMANTIC?.plan(intent)||{ok:false,reason:'SEMANTIC_ROUTER_MISSING'},
  L572: coverage:(data)=>root.BE_HOC_VISUAL_SEMANTIC?.coverage(data)||{ok:false,reason:'SEMANTIC_ROUTER_MISSING'},

## 5. DANH SACH WORKFLOW & FILE KHOA HASH (.github/workflows)
- be-hoc-d2-auto-no-deploy.yml: 52_D2_ManualCarry.html, 49_D2V12_BaiHoc.html, 50_CSS_D2V12.html, 47_D2V12_Core.html, 48_D2V12_View.html, MayChu.gs, 26_ChamCauHoiToan.html, ThanhTichMayChu.gs
- be-hoc-d2-gas.yml: D2ChamTinCayTest.gs, 49_D2V12_BaiHoc.html, ThanhTichMayChu.gs, KhoBaiHoc.gs, 26_ChamCauHoiToan.html, MayChu.gs, 47_D2V12_Core.html, 48_D2V12_View.html
- be-hoc-d2-v12-chromium.yml: 19_KhongGianHocToan.html, 47_D2V12_Core.html, 48_D2V12_View.html, 49_D2V12_BaiHoc.html, 52_D2_ManualCarry.html, 50_CSS_D2V12.html
- be-hoc-d2-v12-no-deploy.yml: 19_KhongGianHocToan.html, 47_D2V12_Core.html, 48_D2V12_View.html, 49_D2V12_BaiHoc.html, 52_D2_ManualCarry.html, 50_CSS_D2V12.html, MayChu.gs, ThanhTichMayChu.gs, 26_ChamCauHoiToan.html
- be-hoc-g7-288-binary.yml: 59_Visual_Public_Assets.html, 57_Visual_Lab_Host.html, 19_KhongGianHocToan.html
- be-hoc-layer-a-no-deploy.yml: 19_KhongGianHocToan.html, 43_CSS_ThanhPhanBaiToan.html, 89_Asset_Unified_Resolver_TEST.html, 90_C2_Test_Integration_Bridge.html, DongBoGitHub.gs, NhatKyP2.gs, P13_C2_CauHinhTEST.gs, 11_TrangChuDieuHuong.html, 12_DuLieuLoTrinh.html, 13_HienThiLoTrinh.html, 21_LyThuyetToan.html, 34_HinhAnhDungChung.html, 39_DongBoTienDo.html, 41_HienThiCauHoiToan.html, 82_CSS_OrchestratorModules.html, 83_Visual_Orchestrator.html, DuLieuToanSheet.gs, KhoBaiHoc.gs, ThanhTichMayChu.gs, TienDoHocTap.gs, MayChu.gs, 26_ChamCauHoiToan.html
- be-hoc-orchestrator.yml: 19_KhongGianHocToan.html, KhoBaiHoc.gs
- be-hoc-p1-4-b-crossbranch-no-loss.yml: (khong ghi ten file cu the)
- be-hoc-p1-4-b-final-source-lock.yml: (khong ghi ten file cu the)
- be-hoc-p1-4-b-p12-structural.yml: (khong ghi ten file cu the)
- be-hoc-p1-4-ui-regression.yml: 19_KhongGianHocToan.html, 41_HienThiCauHoiToan.html, 43_CSS_ThanhPhanBaiToan.html
- be-hoc-tts-v2-chromium.yml: 19_KhongGianHocToan.html, 41_HienThiCauHoiToan.html, 44_G75_NormalizerToanV2.html, 45_DieuKhienGiongDocToan.html, 46_CSS_GiongDocToan.html
- be-hoc-tts-v2-no-deploy.yml: 19_KhongGianHocToan.html, 41_HienThiCauHoiToan.html, 44_G75_NormalizerToanV2.html, 45_DieuKhienGiongDocToan.html, 46_CSS_GiongDocToan.html, MayChu.gs, ThanhTichMayChu.gs, 26_ChamCauHoiToan.html
- be-hoc-visual-no-deploy.yml: 19_KhongGianHocToan.html, ThanhTichMayChu.gs, 53_Geometry_Core.html, 54_Tangram_V12.html, 55_Pictograph_Core.html, 56_Pictograph_View.html
- master-be-hoc-backup.yml: (khong ghi ten file cu the)
- p1-3-assets-qa.yml: (khong ghi ten file cu the)
- p1-3-b-character-qa.yml: (khong ghi ten file cu the)
- p1-3-c-unified-qa.yml: 89_Asset_Unified_Resolver_TEST.html
- p1-3-c2-gas-test-qa.yml: P13_C2_CauHinhTEST.gs, 90_C2_Test_Integration_Bridge.html
- p1-3-c3-readiness-qa.yml: (khong ghi ten file cu the)
- p2-quality-gate.yml: (khong ghi ten file cu the)
