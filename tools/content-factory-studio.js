'use strict';
(function () {
  var ROUTE_BY_ARCH = {
    mental_blank: 'd1',
    vertical_calc: 'd2',
    missing_digit: 'd2',
    matching_pairs: 'd3',
    multiple_choice: 'd4',
    geometry_visual: 'd5',
    drag_sort: 'd6',
    comparison_sign: 'd7',
    measure_ruler_clock: 'd8',
    capacity_weight: 'd8a',
    pictograph_count: 'd9',
    word_problem: 'd10'
  };
  function byId(id) { return document.getElementById(id); }
  function hasSpoiler(text) {
    var s = String(text || '');
    if (/\(\s*(?:dài nhất|ngắn nhất|nhiều nhất|ít nhất|lớn nhất|bé nhất)\s*\)/i.test(s)) return true;
    if (/\(\s*dài\s+\d+/i.test(s)) return true;
    return false;
  }
  function parseLines(rawText, isLeft) {
    return String(rawText || '')
      .split(/\r?\n/)
      .map(function (line) { return line.trim(); })
      .filter(Boolean)
      .map(function (line, i) {
        var parts = line.split('|').map(function (x) { return x.trim(); });
        var obj = { id: parts[0] || ((isLeft ? 'L' : 'R') + (i + 1)), text: parts[1] || '' };
        if (isLeft && parts[2]) obj.asset_id = parts[2];
        return obj;
      });
  }
  function init() {
    var state = {
      sections: [{ section_id: 'sec_1', section_title: 'Luyện tập tổng hợp' }],
      questions: [],
      editingIndex: -1
    };
    function toggleFields() {
      var arch = byId('archetype') ? byId('archetype').value : 'multiple_choice';
      if (byId('choiceFields')) byId('choiceFields').classList.toggle('hidden', arch !== 'multiple_choice');
      if (byId('matchFields')) byId('matchFields').classList.toggle('hidden', arch !== 'matching_pairs');
    }
    function suggestQuestionId() {
      var lesson = ((byId('lessonId') && byId('lessonId').value) || 'toan_b22').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
      var lvl = ((byId('level') && byId('level').value) || 'LV3').trim().toLowerCase();
      var arch = byId('archetype') ? byId('archetype').value : 'multiple_choice';
      var route = ROUTE_BY_ARCH[arch] || 'd1';
      var prefix = lesson + '_' + lvl + '_' + route + '_';
      var count = state.questions.filter(function (q) { return String(q.question_id || '').indexOf(prefix) === 0; }).length + 1;
      var numStr = count < 10 ? ('0' + count) : String(count);
      if (byId('questionId')) byId('questionId').value = prefix + numStr;
    }
    function syncSectionSelect(preferredId) {
      var sel = byId('questionSection');
      if (!sel) return;
      var prev = preferredId || sel.value;
      sel.textContent = '';
      state.sections.forEach(function (s) {
        var opt = document.createElement('option');
        opt.value = s.section_id;
        opt.textContent = s.section_id + ' — ' + s.section_title;
        sel.appendChild(opt);
      });
      if (prev && state.sections.some(function (s) { return s.section_id === prev; })) {
        sel.value = prev;
      }
    }
    function getPayload() {
      return {
        lesson_id: ((byId('lessonId') && byId('lessonId').value) || '').trim() || 'toan_b22',
        sections: state.sections.map(function (s) { return { section_id: s.section_id, section_title: s.section_title }; }),
        questions: state.questions.slice()
      };
    }
    function audit() {
      var box = byId('auditBox');
      if (!box) return;
      var warns = [];
      var secMap = {};
      for (var sIdx = 0; sIdx < state.sections.length; sIdx++) {
        var sec = state.sections[sIdx];
        if (!sec.section_id || !sec.section_title) warns.push('Có mục trong sections thiếu mã hoặc tiêu đề.');
        else if (secMap[sec.section_id]) warns.push('Trùng section_id: ' + sec.section_id);
        else secMap[sec.section_id] = true;
      }
      for (var i = 0; i < state.questions.length; i++) {
        var q = state.questions[i];
        if (!q.section_id || !secMap[q.section_id]) {
          warns.push('[' + q.question_id + '] Dùng section_id "' + (q.section_id || '') + '" chưa khai báo trong sections.');
        }
        if (hasSpoiler(q.prompt) || hasSpoiler(q.explanation)) {
          warns.push('[' + q.question_id + '] Nghi chứa gợi ý/đáp án cấm.');
        }
        if (Array.isArray(q.options)) {
          if (q.options.length > 3) warns.push('[' + q.question_id + '] Vượt quá 3 lựa chọn trắc nghiệm.');
          for (var j = 0; j < q.options.length; j++) {
            if (hasSpoiler(q.options[j].text)) warns.push('[' + q.question_id + '] Lựa chọn nghi lộ kết quả.');
          }
        }
      }
      if (!warns.length) {
        box.className = 'notice ok';
        box.textContent = 'Đạt chuẩn Hiến pháp: 0 cảnh báo (' + state.sections.length + ' mục, ' + state.questions.length + ' câu).';
      } else {
        box.className = 'notice';
        box.textContent = warns.join(' | ');
      }
    }
    function loadQuestionToForm(q, idx) {
      state.editingIndex = idx;
      if (byId('btnAdd')) byId('btnAdd').textContent = 'Cập nhật câu #' + (idx + 1);
      if (byId('btnCancelEdit')) byId('btnCancelEdit').classList.remove('hidden');
      if (byId('questionId')) byId('questionId').value = q.question_id || '';
      if (byId('level')) byId('level').value = q.level || 'LV3';
      if (byId('archetype')) byId('archetype').value = q.archetype || 'multiple_choice';
      toggleFields();
      syncSectionSelect(q.section_id);
      if (byId('prompt')) byId('prompt').value = q.prompt || '';
      if (byId('assetId')) byId('assetId').value = q.visual_asset_id || '';
      if (byId('answer')) byId('answer').value = q.answer || '';
      if (byId('explanation')) byId('explanation').value = q.explanation || '';
      if (q.archetype === 'multiple_choice' && Array.isArray(q.options)) {
        if (byId('optA')) byId('optA').value = (q.options[0] && q.options[0].text) || '';
        if (byId('optB')) byId('optB').value = (q.options[1] && q.options[1].text) || '';
        if (byId('optC')) byId('optC').value = (q.options[2] && q.options[2].text) || '';
      } else if (q.archetype === 'matching_pairs') {
        if (byId('leftLines')) {
          byId('leftLines').value = (q.left || []).map(function (it) {
            return it.id + '|' + it.text + (it.asset_id ? '|' + it.asset_id : '');
          }).join('\n');
        }
        if (byId('rightLines')) {
          byId('rightLines').value = (q.right || []).map(function (it) { return it.id + '|' + it.text; }).join('\n');
        }
      }
      if (byId('svgName')) byId('svgName').value = (q.svg_template && q.svg_template.name) || '';
      if (byId('svgSpec')) byId('svgSpec').value = (q.svg_template && q.svg_template.spec) ? JSON.stringify(q.svg_template.spec) : '';
    }
    function resetEditState() {
      state.editingIndex = -1;
      if (byId('btnAdd')) byId('btnAdd').textContent = 'Thêm câu hỏi vào bài';
      if (byId('btnCancelEdit')) byId('btnCancelEdit').classList.add('hidden');
    }
    function render() {
      syncSectionSelect();
      var secList = byId('sectionList');
      if (secList) {
        secList.textContent = '';
        state.sections.forEach(function (s, sIdx) {
          var chip = document.createElement('div');
          chip.className = 'q-item';
          var label = document.createElement('span');
          label.textContent = (sIdx + 1) + '. [' + s.section_id + '] ' + s.section_title;
          var delSec = document.createElement('button');
          delSec.type = 'button';
          delSec.className = 'danger';
          delSec.textContent = 'Xóa mục';
          delSec.addEventListener('click', function () { state.sections.splice(sIdx, 1); render(); });
          chip.appendChild(label);
          chip.appendChild(delSec);
          secList.appendChild(chip);
        });
      }
      var list = byId('questionList');
      if (list) {
        list.textContent = '';
        state.questions.forEach(function (q, idx) {
          var row = document.createElement('div');
          row.className = 'q-item';
          var txt = document.createElement('span');
          txt.textContent = (idx + 1) + '. [' + q.section_id + ' · ' + q.level + ' · ' + q.archetype + '] ' + q.question_id + ' — ' + (q.prompt || '(chưa có đề)');
          var actions = document.createElement('div');
          actions.className = 'btns';
          var edit = document.createElement('button');
          edit.type = 'button';
          edit.textContent = 'Sửa';
          edit.addEventListener('click', function () { loadQuestionToForm(q, idx); });
          var del = document.createElement('button');
          del.type = 'button';
          del.className = 'danger';
          del.textContent = 'Xóa';
          del.addEventListener('click', function () {
            state.questions.splice(idx, 1);
            if (state.editingIndex === idx) resetEditState();
            render();
          });
          actions.appendChild(edit);
          actions.appendChild(del);
          row.appendChild(txt);
          row.appendChild(actions);
          list.appendChild(row);
        });
      }
      if (byId('jsonPreview')) byId('jsonPreview').textContent = JSON.stringify(getPayload(), null, 2);
      audit();
    }
    if (byId('archetype')) byId('archetype').addEventListener('change', toggleFields);
    if (byId('btnSuggestId')) byId('btnSuggestId').addEventListener('click', suggestQuestionId);
    if (byId('btnAddSection')) {
      byId('btnAddSection').addEventListener('click', function () {
        var sid = ((byId('newSectionId') && byId('newSectionId').value) || '').trim();
        var stitle = ((byId('newSectionTitle') && byId('newSectionTitle').value) || '').trim();
        if (!sid || !stitle) return;
        var existing = state.sections.find(function (s) { return s.section_id === sid; });
        if (existing) existing.section_title = stitle;
        else state.sections.push({ section_id: sid, section_title: stitle });
        if (byId('newSectionId')) byId('newSectionId').value = '';
        if (byId('newSectionTitle')) byId('newSectionTitle').value = '';
        render();
        syncSectionSelect(sid);
      });
    }
    if (byId('btnCancelEdit')) {
      byId('btnCancelEdit').addEventListener('click', function () { resetEditState(); });
    }
    if (byId('btnAdd')) {
      byId('btnAdd').addEventListener('click', function () {
        var arch = byId('archetype') ? byId('archetype').value : 'multiple_choice';
        var pText = byId('prompt') ? byId('prompt').value.trim() : '';
        var chosenSec = ((byId('questionSection') && byId('questionSection').value) || '').trim() || (state.sections[0] ? state.sections[0].section_id : 'sec_1');
        var q = {
          question_id: ((byId('questionId') && byId('questionId').value) || '').trim() || ('q_' + (state.questions.length + 1)),
          section_id: chosenSec,
          level: byId('level') ? byId('level').value : 'LV3',
          archetype: arch,
          prompt: pText,
          audio_text: pText,
          visual_asset_id: ((byId('assetId') && byId('assetId').value) || '').trim(),
          answer: ((byId('answer') && byId('answer').value) || '').trim(),
          explanation: ((byId('explanation') && byId('explanation').value) || '').trim()
        };
        if (arch === 'multiple_choice') {
          q.options = [
            { id: 'A', text: ((byId('optA') && byId('optA').value) || '').trim() },
            { id: 'B', text: ((byId('optB') && byId('optB').value) || '').trim() },
            { id: 'C', text: ((byId('optC') && byId('optC').value) || '').trim() }
          ].filter(function (o) { return Boolean(o.text); });
        } else if (arch === 'matching_pairs') {
          q.left = parseLines(byId('leftLines') ? byId('leftLines').value : '', true);
          q.right = parseLines(byId('rightLines') ? byId('rightLines').value : '', false);
        }
        var svgName = byId('svgName') ? byId('svgName').value : '';
        if (svgName) {
          var specObj = {};
          var rawSpec = ((byId('svgSpec') && byId('svgSpec').value) || '').trim();
          if (rawSpec) { try { specObj = JSON.parse(rawSpec); } catch (_) { specObj = {}; } }
          q.svg_template = { name: svgName, spec: specObj };
        }
        if (state.editingIndex >= 0 && state.editingIndex < state.questions.length) {
          state.questions[state.editingIndex] = q;
          resetEditState();
        } else {
          state.questions.push(q);
          suggestQuestionId();
        }
        render();
      });
    }
    if (byId('btnClearList')) {
      byId('btnClearList').addEventListener('click', function () { state.questions = []; resetEditState(); render(); });
    }
    if (byId('btnSample')) {
      byId('btnSample').addEventListener('click', function () {
        resetEditState();
        if (byId('lessonId')) byId('lessonId').value = 'toan_b21';
        state.sections = [
          { section_id: 'sec_d3_1', section_title: 'Nối độ dài đường bay với kết quả' },
          { section_id: 'sec_d4_1', section_title: 'Chọn con đường ngắn nhất' }
        ];
        state.questions = [
          {
            question_id: 'toan_b21_lv3_d3_01',
            section_id: 'sec_d3_1',
            level: 'LV3',
            archetype: 'matching_pairs',
            prompt: 'Tính nhẩm độ dài đường bay của ong, chuồn chuồn, cào cào rồi nối với kết quả đúng ở cột bên phải:',
            audio_text: 'Tính nhẩm độ dài đường bay của ong, chuồn chuồn, cào cào rồi nối với kết quả đúng ở cột bên phải.',
            visual_asset_id: '',
            left: [
              { id: 'L1', text: 'Ong: 24 cm + 35 cm', asset_id: 'KL_SH05_009' },
              { id: 'L2', text: 'Chuồn chuồn: 38 cm + 25 cm', asset_id: 'KL_SVG_chuon_chuon' },
              { id: 'L3', text: 'Cào cào: 37 cm + 17 cm', asset_id: 'KL_SVG_cao_cao' }
            ],
            right: [
              { id: 'R1', text: '63 cm' },
              { id: 'R2', text: '54 cm' },
              { id: 'R3', text: '59 cm' }
            ],
            answer: 'L1:R3,L2:R1,L3:R2',
            explanation: '24 + 35 = 59 cm; 38 + 25 = 63 cm; 37 + 17 = 54 cm.'
          },
          {
            question_id: 'toan_b21_lv3_d4_01',
            section_id: 'sec_d4_1',
            level: 'LV3',
            archetype: 'multiple_choice',
            prompt: 'Quan sát sơ đồ ba con đường: Đường 1 gồm 49 cm và 11 cm; Đường 2 gồm 19 cm và 45 cm; Đường 3 dài 72 cm. Em hãy chọn con đường ngắn nhất:',
            audio_text: 'Quan sát sơ đồ ba con đường. Đường 1 gồm 49 xăng-ti-mét và 11 xăng-ti-mét; Đường 2 gồm 19 xăng-ti-mét và 45 xăng-ti-mét; Đường 3 dài 72 xăng-ti-mét. Em hãy chọn con đường ngắn nhất.',
            visual_asset_id: 'KL_SH07_003',
            options: [
              { id: 'A', text: 'A. Đường 1' },
              { id: 'B', text: 'B. Đường 2' },
              { id: 'C', text: 'C. Đường 3' }
            ],
            answer: 'A',
            explanation: 'Đường 1 dài 60 cm, Đường 2 dài 64 cm, Đường 3 dài 72 cm nên Đường 1 ngắn nhất.'
          }
        ];
        render();
      });
    }
    if (byId('fileImport')) {
      byId('fileImport').addEventListener('change', function (ev) {
        var file = ev.target && ev.target.files && ev.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var parsed = JSON.parse(String(reader.result || '{}'));
            resetEditState();
            if (parsed.lesson_id && byId('lessonId')) byId('lessonId').value = String(parsed.lesson_id);
            state.sections = Array.isArray(parsed.sections) ? parsed.sections.map(function (s) {
              return { section_id: String(s.section_id || ''), section_title: String(s.section_title || '') };
            }) : [];
            state.questions = Array.isArray(parsed.questions) ? parsed.questions.slice() : [];
            render();
          } catch (err) {
            var box = byId('auditBox');
            if (box) { box.className = 'notice'; box.textContent = 'Lỗi đọc file JSON: ' + err.message; }
          }
        };
        reader.readAsText(file, 'utf-8');
      });
    }
    if (byId('btnDownload')) {
      byId('btnDownload').addEventListener('click', function () {
        var payload = getPayload();
        var blob = new Blob([JSON.stringify(payload, null, 2) + '\n'], { type: 'application/json;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = payload.lesson_id + '.authoring.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      });
    }
    if (byId('btnCopy')) {
      byId('btnCopy').addEventListener('click', function () {
        var preview = byId('jsonPreview');
        var box = byId('auditBox');
        var txt = preview ? (preview.textContent || '{}') : '{}';
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(txt).then(function () {
            if (box) { box.className = 'notice ok'; box.textContent = 'Đã sao chép Authoring JSON vào clipboard.'; }
          }).catch(function () {
            if (box) { box.className = 'notice'; box.textContent = 'Trình duyệt chặn clipboard trên file://, hãy chọn và copy trực tiếp khung JSON.'; }
          });
        }
      });
    }
    toggleFields();
    render();
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }
})();