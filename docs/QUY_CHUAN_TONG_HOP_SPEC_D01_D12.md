# QUY CHUẨN TỔNG HỢP FILE SPEC DẠNG BÀI TOÁN LỚP 2 (`KL_SPEC_V2.1.4`)

Tài liệu này quy định cấu trúc bắt buộc để hợp nhất các tài liệu nguồn rời rạc (luật sinh + schema) thành **1 file rào chắn dùng chung (`global_grade2_guardrails.json`, phiên bản `KL_GUARDRAILS_V1.3.1`)** và đúng **12 file đặc tả chuẩn (`d01_spec.json` → `d12_spec.json`, `schema_version: "KL_SPEC_V2.1"`)**, phục vụ thi công đồng loạt cả **Pha 1 (UI Widget)** lẫn **Pha 2 (Bộ sinh đề động)** trên VS Code Agent mà không cần suy diễn.

---

## 1. Quy ước tên file, thư mục & mã hóa

| Hạng mục | Quy định bắt buộc |
| :--- | :--- |
| **Thư mục lưu trữ** | `schemas/specs/` |
| **File rào chắn chung** | `schemas/specs/global_grade2_guardrails.json` *(thuần JSON, phiên bản `KL_GUARDRAILS_V1.3.1`, chứa `group_registry` D01–D12, `scope_profiles` HK1/HK2 KNTT, `constraint_policy`, `tts_policy`, `widget_ownership_registry`, `canonical_renderer_contracts`, `disambiguated_cross_group_boundaries`, `regex_flags: "iu"` & bộ regex chặn vượt cấp dùng chung)* |
| **12 file spec nhóm** | `d01_spec.json`, `d02_spec.json`, …, `d12_spec.json` *(chữ thường, 2 chữ số; không thêm hậu tố `_final`, `_v2`, `_2`)* |
| **Mã hóa & xuống dòng** | **UTF-8 (không BOM)**, xuống dòng chuẩn **LF (`\n`)**, JSON hợp lệ 100% (không comment, không trailing comma) |
| **Mã định danh (ID)** | Chỉ dùng chữ cái không dấu, chữ số và dấu gạch dưới (`^[A-Za-z0-9_]{1,40}$`). **Cấm dùng dấu chấm (`.`) hoặc dấu cách** trong `variant_id`, `slotId`, `template_id`, `mode_id`, `error_hooks[].code`, `test_vectors[].id` (ví dụ: dùng `D12_14`, không dùng `D12.14`) |

---

## 2. Cấu trúc bắt buộc của mỗi file `d0X_spec.json`

Mỗi file `d0X_spec.json` bắt buộc giữ nguyên **đúng 6 khóa gốc theo chính xác thứ tự sau** *(script kiểm định `validate_kl_spec_v2_1.py` `V2.1.4` so sánh trực tiếp thứ tự mảng khóa gốc — đảo vị trí hoặc thêm/bớt khóa sẽ bị báo lỗi `ERROR`)*:

```json
{
  "schema_version": "KL_SPEC_V2.1",
  "meta": { },
  "widget_catalog": [ ],
  "variants": [ ],
  "tts_rules": [ ],
  "test_vectors": [ ]
}
```

> **Lưu ý chống nhầm phiên bản:** Giá trị của `"schema_version"` trong 12 file `d0X_spec.json` **luôn giữ cố định là `"KL_SPEC_V2.1"`** (không ghi `"KL_SPEC_V2.1.4"` hay `"KL_GUARDRAILS_V1.3.1"`).

### Khối 1: `meta` (Phạm vi SGK & Rào chắn kế thừa)

* `group_id`: Mã nhóm (`"D01"` … `"D12"`, khớp tuyệt đối với `group_registry` trong `global_grade2_guardrails.json`).
* **`name`:** Tên chủ đề sư phạm tiếng Việt — **bắt buộc khớp nguyên văn 100% với `group_registry[group_id]`** *(Gate 1 đánh `ERROR` nếu lệch chuỗi)*.
* `semesters`: Mảng học kỳ (`["HK1"]`, `["HK2"]`, hoặc `["HK1", "HK2"]`).
* `lessons`: Danh sách mã bài học áp dụng theo SGK Toán 2 KNTT (`["toan_b01", "toan_b06", ...]`, khớp `^toan_b(0[1-9]|[1-6][0-9]|7[0-5])$`).
* `value_range`: Miền giá trị tổng quát (`{ "min": 0, "max": 1000, "units": ["cm", "dm", "m"] }`). Các đơn vị trong `units[]` phải tuân thủ `scope_profiles` theo học kỳ.
* **`extends_guardrails`:** Luôn trỏ tới `"schemas/specs/global_grade2_guardrails.json"` — **không copy lặp lại bộ regex toàn cục vào từng file**.
* **`local_guardrails`:** Chỉ ghi các luật đặc thù riêng của nhóm đó:
  * `non_overlap_boundaries`: Ranh giới không đếm trùng sang các nhóm khác (đồng bộ với 7 ranh giới phân tách đã chốt tại Mục 3D).
  * `extra_forbidden_regex`: Regex chặn vượt cấp đặc thù riêng của nhóm (dùng cùng cờ `iu`).

### Khối 2: `widget_catalog` (Danh sách widget D1 mới — nếu có)

Chỉ khai báo các widget tương tác **thực sự mới** (`strategy: "NEW_D1_WIDGET"`). Không khai báo lại 9 widget `D1_MULTI_V1` cốt lõi đã có, và **không khai báo trùng `template_id` đã thuộc quyền sở hữu của nhóm khác trong `widget_ownership_registry`** *(Gate 7 đánh `ERROR` nếu trùng quyền sở hữu, `WARNING` nếu phát sinh `template_id` mới chưa đăng ký)*. Nếu cả nhóm tái sử dụng 100% renderer có sẵn thì để mảng rỗng `[]`.

* `template_id`: Tên template viết hoa gạch dưới (ví dụ `"BALANCE_SCALE_SOLVER"`).
* `covers_variants`: Danh sách `variant_id` mà widget này gánh chung (nên gom 3–5 biến thể cùng họ vào 1 widget dùng cờ `mode`).
* `interaction_type`: Kiểu thao tác chính (`"tap_numeric_slot"`, `"tap_choice"`, `"word_chips"`, `"stepper_plus_minus"`, `"card_tray"`, `"path_stepper"`, hoặc `"hybrid_slot_and_choice"` cho widget kết hợp cả ô nhập số và nút chọn chữ).
* `uses_shared_keypad`: `true` nếu có ô nhập số (mặc định nối bàn phím `#mlDock` dùng chung của hệ thống, **không tự thiết kế bàn phím số riêng trong thẻ**).

### Khối 3: `variants[]` (Danh sách từng biến thể — phần cốt lõi)

Mỗi phần tử trong `variants` bắt buộc có đủ các trường sau:

1. **`variant_id`, `name`, `level`, `pedagogy_goal`:** Mã biến thể (`"D12_14"`, đúng tiền tố `<group_id>_`), tên ngắn, cấp độ (`"LV1"` | `"LV2"` | `"LV3"`), mục tiêu sư phạm.
2. **`renderer_routing` (Định tuyến bắt buộc):**
   * `strategy`: `"REUSE_LEGACY"` | `"REUSE_D1"` | `"NEW_D1_WIDGET"`.
   * `renderer_id`: `"D1"` … `"D10"` (hoặc `""` nếu dùng dạng cơ bản `mental` / `missing_digit`).
   * `question_type`: Với mọi widget `D1_MULTI_V1`, **bắt buộc dùng carrier `"pictograph"`**; với `D2–D10` giữ đúng `type` tương ứng (xem bảng Mục 3A).
   * `template_id`: Bắt buộc có khi `renderer_id === "D1"`.
   * **`e04Approved` (Bắt buộc bằng `true` khi `renderer_id` là `"D5"` hoặc `"D9"`):** Khai báo trực tiếp trong `renderer_routing` để bộ biên dịch tự động xuất vào **`manifest.json` → `visual_renderer_policy_json[]`**.
3. **`prompt_template`:** Câu dẫn ngoài thẻ (ngắn gọn, rõ yêu cầu, không trùng nguyên văn với `public_payload_example.prompt`).
4. **`example_mode_id` (Bắt buộc khi biến thể có `generator_rules.sub_modes[]`):** Chỉ rõ `mode_id` mà `public_payload_example` và `grading_spec.answer_example` đang minh họa.
5. **`public_payload_example` (Zero-Leak & Chuẩn hóa Hợp đồng Renderer `V2.1.4`):**
   * Dữ liệu JSON mẫu gửi xuống trình duyệt để vẽ giao diện. **Tuyệt đối không chứa đáp án** hoặc bất kỳ khóa cấm nào (xem Mục 5).
   * Mọi ô trống (`editable: true` hoặc trong `blanks[]`) **không được chứa trường `value`**.
   * **Tuân thủ tuyệt đối Hợp đồng Schema chuẩn (`canonical_renderer_contracts`, Gate 11):** Xem chi tiết tại Mục 3A–3B (ví dụ `D3` dùng `leftItems`/`rightItems`, `D4` dùng `prompt` cấm `stem`, `D6` dùng `mode` + `items` cấm `cards`/`targetOrder`/`sortMode`, `missing_digit` dùng `op`/`rows`/`blanks` cấm `topPattern`, `mental` bắt buộc `prompt` cấm `blanks`/`semester`, `CLUE_MAZE_STEPPER` khóa 2 mode `STAGE_LIST` / `GRAPH_BFS`, `DIGIT_CARD_TRAY` khóa 2 mode `LIST_NUMBERS` / `OPTIMIZE_TWO_NUMBER_SUM`).
   * **Cấu trúc bắt buộc khi `renderer_id === "D1"`:** Đủ 3 khóa gốc `"schema": "D1_MULTI_V1"`, `"templateId"` và `"data"`. Với `ROW_MAP`/`SLOT_MAP`, tập `id` trong `data.blanks[]` phải khớp 100% tập khóa của `grading_spec.answer_example` *(Gate 4B)*.
   * **Chống học vẹt dãy Đ/S (`TF_STATEMENT_MATRIX`):** Khuyến nghị bật `"shuffleStatements": true` trong `data` để runtime chạy Fisher-Yates trên 4 mệnh đề Đ/S và ánh xạ đáp án/hook theo `statement.id` gốc.
   * Với `D4` (`choice`), mỗi option bắt buộc có `"val"` (giá trị ngữ nghĩa) và bộ biên dịch phải lược bỏ (strip) `"val"` trước khi ghi vào `public_variant_json`.
   * Với `missing_digit`, tổng số dấu `?` trong `rows[]` bắt buộc khớp `blanks.length` và khớp số khóa trong `grading_spec.answer_example` *(Gate 12)*.
   * Payload luôn dưới giới hạn **16.000 ký tự**, độ sâu lồng nhau tối đa **12 tầng**.
6. **`grading_spec` (Chuẩn chấm điểm máy chủ `TienDoHocTap.gs`):**
   * `primitive`: `"EXACT_VALUE"` | `"ROW_MAP"` | `"UNORDERED_SET"` | `"ORDERED_SEQ"` | `"EQUATION_ANSWER"` | `"SLOT_MAP"`.
   * `answer_example`: Chuỗi đáp án khớp chính xác với `public_payload_example` (khóa `ROW_MAP`/`SLOT_MAP` xếp theo bảng chữ cái).
   * `solution_prompt_template`: Lời giải thích sư phạm ngắn gọn (1–2 câu, thân thiện học sinh lớp 2).
7. **`generator_rules` (Luật sinh đề, `constraints[]` thực thi & `solver_spec` tách bạch — `V2.1.4`):**
   * `params`: Khai báo miền sinh số khớp tên 1–1 với công thức; dùng `"derived": "<js_expr>"` cho tham số dẫn xuất đơn giản để tránh tắc rejection sampling.
   * **`sub_modes[]`:** Mỗi phần tử bắt buộc đủ `mode_id`, `params`, `prompt_template`, `answer_formula` (tùy chọn `semester_lock`). Với `missing_digit`, số dấu `?` trong phương trình của `sub_mode.prompt_template` phải bằng đúng số khóa trong `sub_mode.answer_formula` *(Gate 12)*.
   * **`exempt_rules` (Tùy chọn):** Miễn trừ có chủ đích (ví dụ `["NO_NON_GRADE2_MULT_TABLES"]` cho Bài 37–38 KNTT).
   * **`constraints[]` (Quy chuẩn `constraint_policy` `V2.1.4` — Gate 2, Gate 3 & Gate 9):**
     * **100% JavaScript thuần thực thi trực tiếp trên bộ biến ngữ cảnh đóng `{ mode, semester, params }`** (Pre-condition).
     * **Cấm tuyệt đối** `mode_id`, `typeof`, `solution.*` và mọi cờ mô tả giả (pseudo-booleans như `all_options_unique === true`, `bfs_reachable === true`, `no_regrouping === true`, `options.length === 4`). Mọi bất biến hậu kiểm phải chuyển sang `solver_spec.invariant`.
     * Mọi `params.<x>` riêng của từng `sub_mode` phải cô lập bằng `mode !== 'MODE_A' || (...)`, `mode === 'MODE_A' && (...)`, hoặc toán tử ba ngôi `?:`.
     * Validator `V2.1.4` thực thi trực tiếp toàn bộ `constraints[]` và `answer_formula` trên `test_vectors[].example_params` (ca `PASS`) — nếu sai hoặc lỗi JS sẽ đánh `ERROR`.
   * **`solver_spec` (Bắt buộc — Gate 10):** Bắt buộc khai báo `{ type, steps[], invariant }` cho mọi biến thể cần thuật toán kiểm chứng nghiệm duy nhất/sinh xuôi (constructive generation) **HOẶC** bất kỳ biến thể nào tham chiếu `solution.<field>` (ngoài `solution.answer`) trong `answer_formula` hay `error_hooks`.
   * `distractor_rules`: Luật sinh phương án nhiễu (với câu chọn đáp án).
8. **`error_hooks[]` (Chẩn đoán lỗi & sinh nhiễu có chủ đích — Gate 4A & Gate 8):**
   * **Cấm tuyệt đối hard-code số của câu mẫu**, cấm cú pháp Python.
   * Hook toàn cục (không gắn `mode_id`) chỉ được dùng `params.*` tồn tại ở **mọi `sub_modes[]`**.
   * **Bắt buộc không kích hoạt nhầm trên đáp án đúng (Gate 8):** Validator `V2.1.4` chạy toàn bộ hook áp dụng trên mọi ca `PASS` trong `test_vectors[]` — nếu bất kỳ hook nào trả về `true` trên ca `PASS` sẽ đánh `ERROR`.
   * **Từ điển biến chuẩn hóa bắt buộc (100% JavaScript thuần):**

| Kiểu chấm (`primitive`) / Renderer | Biến dùng trong `constraints[]` / `error_hooks[].rule_js` | Ví dụ biểu thức JS chuẩn |
| :--- | :--- | :--- |
| Ngữ cảnh tiểu dạng (`constraints[]`) | `mode`, `semester`, `params.*` *(tuyệt đối không dùng `solution.*`)* | `mode !== 'HK1_ADDSUB_2STEP' \|\| (params.a + params.b <= 100)` |
| `EXACT_VALUE` trên `D4` (`choice`) | `student.selected_value` *(giải mã từ `option.val`)* | `Number(student.selected_value) === params.before + params.after` |
| `EXACT_VALUE` nhập ô đơn (`mental`, `D8`) | `student.value` | `Number(student.value) === params.end_tick + 1` |
| `ROW_MAP` / `SLOT_MAP` (`D1`, `D2`, `D3`, `D7`) | `student.map.<slotId>` | `Number(student.map.tong_bat_tay) === params.n * (params.n - 1)` |
| `UNORDERED_SET` / `ORDERED_SEQ` (`D5`, `D6`, `D1`) | `student.set` / `student.seq` *(mảng chuỗi)* | `student.set.some(function(s){ return s.indexOf('0') === 0; })` |
| `EQUATION_ANSWER` (`D10` `word_problem`) | `student.op`, `student.n1`, `student.n2`, `student.result`, `student.value` | `student.op === '-'` hoặc `student.n1 === params.group_count && student.n2 === params.unit_value` |

### Khối 4 & 5: `tts_rules[]` và `test_vectors[]`

* **`tts_rules[]` (Chuẩn `tts_policy`, Gate 6):** Cấm `{"symbol": ":", ...}` trần; bắt buộc dùng `{"symbol": " : ", "read_as": " chia "}`; nhóm có đồng hồ điện tử bổ sung `:00`, `:15`, `:30`; quy tắc tỉ lệ `1 : k` đặt **trước** `" : "`; runtime áp dụng ranh giới `(?<=\d\s)` cho `"m"`, `"l"`.
* **`test_vectors[]` (Gate 5, Gate 8 & Gate 9):** Phủ 100% biến thể (tối thiểu 1 `PASS` + 1 `FAIL`), gắn `mode_id`, khóa `example_params` khớp 1–1 `sub_mode.params`, gắn `selected_value` (với `D4`) và `expected_hook` cho ca `FAIL`.

---

## 3. Bảng tham chiếu Renderer, Hợp đồng Schema chuẩn, Widget & 7 Ranh giới liên nhóm

### A. Các Renderer chuyên dụng & Hợp đồng Schema chuẩn (`canonical_renderer_contracts`, Gate 11)

| Renderer | `question_type` | Chức năng & Hợp đồng khóa `public_payload_example` chuẩn |
| :--- | :--- | :--- |
| *(Legacy)* | `mental` | Tính nhẩm điền 1 ô — **Bắt buộc:** `prompt`; **Tùy chọn:** `expression`, `unit`; **Cấm:** `blanks`, `semester` |
| *(Legacy)* | `missing_digit` | Điền chữ số ẩn cột dọc — **Bắt buộc:** `op` (`"+"` \| `"-"`), `rows` *(mảng 3 chuỗi)*, `blanks: [{ id, row, col }]`; **Cấm:** `topPattern`, `bottomPattern`, `resultPattern` |
| `D2` | `vertical` | Đặt tính rồi tính cộng/trừ 2–3 chữ số có nhớ thủ công |
| `D3` | `matching` | Nối cặp 2 cột (`ROW_MAP`) — **Bắt buộc:** `leftItems`, `rightItems` (`[{ id, label }]`); **Tùy chọn:** `mappingMode` (`ONE_TO_ONE`, `ONE_TO_ONE_SURPLUS_TARGET`, `PAIR_TO_TARGET`, `MANY_TO_ONE`); **Cấm:** `left`, `right`, `allowManyToOne` |
| `D4` | `choice` | Trắc nghiệm 1 đáp án đúng — **Bắt buộc:** `prompt`, `options: [{ id, label, val }]` *(strip `val` khi compile)*; **Cấm:** `stem` |
| `D5` | `geometry` | Chọn hình học / ghép hình *(bắt buộc `e04Approved: true`)* |
| `D6` | `drag_sort` | Kéo thả sắp xếp hoặc phân loại — **Bắt buộc:** `mode` (`SORT_ORDER` \| `CATEGORY_BUCKETS`) + `items: [{ id, label }]`; nếu `SORT_ORDER` bắt buộc `direction` (`ASC` \| `DESC`); nếu `CATEGORY_BUCKETS` bắt buộc `buckets`; **Cấm:** `cards`, `targetOrder`, `sortMode` |
| `D7` | `comparison` | Điền dấu `<`, `>`, `=` (1 dòng hoặc nhiều dòng) |
| `D8` | `measurement` | Đo độ dài bằng thước kẻ / xem đồng hồ |
| `D8A` | `capacity` / `weight` | Đọc dung tích (lít) và cân nặng (kg) — dùng thống nhất `D8A` (cấm `D8B`) |
| `D9` | `pictograph` | Biểu đồ tranh tương tác *(bắt buộc `e04Approved: true`)* |
| `D10` | `word_problem` | Bài toán có lời văn (điền phép tính `n1 op n2 = res` và đáp số) |

### B. 9 Widget `D1_MULTI_V1` cốt lõi (`REUSE_D1`, `question_type: "pictograph"`)

1. `DIGIT_CARD_TRAY`: Khay ghép thẻ số — **Bắt buộc `data.mode`:** `"LIST_NUMBERS"` (`D01_15–17, 25`) hoặc `"OPTIMIZE_TWO_NUMBER_SUM"` (`D12_05`), kèm `data.cards[]`.
2. `HUNDRED_CHART_GRID`: Mảnh cắt bảng 1–100 (chữ thập, chữ L).
3. `VISUAL_CLUSTER_EST`: Ước lượng theo cụm/tầng (`COUNT_TENS`, `ESTIMATE_AND_COUNT`, `SCALED_LAYER`, `REVERSE_CHOICE`).
4. `NUMBER_LINE_SLOTS`: Tia số điền trực tiếp nhiều ô `?` dưới vạch.
5. `BASE_TEN_CANVAS`: Mô hình khối nghìn/tấm trăm/thanh chục/ô rời 2 chiều (`<= 1000`).
6. `EXPANDED_BUILDER`: Khai triển tổng trăm–chục–đơn vị (`EXPAND_SLOTS`, `COMPOSE_SUM`, `COMPARE_SUM`).
7. `PLACE_VALUE_BOARD`: Bảng cấu tạo số đa cột (`THOUSANDS` → `ONES`, `NUMBER`, `WORDS_VI`).
8. `PACKAGING_SCENE`: Đóng gói thập phân 100–10–1 hai chiều.
9. `CLUE_MAZE_STEPPER`: Mê cung chỉ dẫn từng chặng — **Bắt buộc khóa đúng 1 trong 2 `data.mode`:**
   * **`"STAGE_LIST"`** (`D01_10`, `D02_27`, `D08_29`, `D12_11`): bắt buộc `startLabel`, `goalLabel`, `stages: [{ stageId, clue?, choices: [{ id, label }] }]`; **cấm** `startNode`, `goalNode`, `actor`, `goal`.
   * **`"GRAPH_BFS"`** (`D07_21`): bắt buộc `startNode`, `goalNode`, `nodes: [{ id, label, neighbors }]`.

### C. Sổ đăng ký 28 Widget `NEW_D1_WIDGET` toàn hệ thống (`D01`–`D12`, ổn định không đổi tên)

| Nhóm | Số lượng | Danh sách `template_id` độc quyền |
| :--- | :---: | :--- |
| **D01** | 0 | *(Tái sử dụng hoàn toàn `REUSE_D1` và `REUSE_LEGACY`)* |
| **D02** | 2 | `ORDER_SEQUENCE_BOARD`, `STATEMENT_CHIP_LIST` |
| **D03** | 1 | `VERTICAL_AUDIT_BOARD` |
| **D04** | 1 | `STEP_EXPR_BOARD` |
| **D05** | 2 | `COMPONENT_TABLE_BOARD`, `RELATION_DIAGRAM_BOARD` |
| **D06** | 2 | `TF_STATEMENT_MATRIX`, `MULTI_SELECT_QUIZ_BOARD` |
| **D07** | 1 | `COLOR_CLASSIFY_BOARD` |
| **D08** | 5 | `GEOM_LINE_POINT_CANVAS`, `SHAPE_COUNTING_BOARD`, `POLYLINE_LAB_CANVAS`, `GEOM_PATTERN_SEQUENCE`, `GEOM_CONSTRUCT_TRANSFORM` |
| **D09** | 5 | `BALANCE_SCALE_SOLVER`, `LENGTH_MEASURE_LAB`, `CLOCK_SCHEDULE_BOARD`, `CALENDAR_MONTH_EXPLORER`, `VND_WALLET_COUNTER` |
| **D10** | 3 | `TALLY_COUNT_BOARD`, `PICTOGRAPH_STUDIO_BOARD`, `PROBABILITY_EXPERIMENT_LAB` |
| **D11** | 2 | `WORD_SEMANTIC_ROLE_LAB`, `WORD_MULTIMODAL_STUDIO` |
| **D12** | 4 | `REVERSE_PUZZLE_BOARD`, `COMBO_SWAP_BOARD`, `MAZE_MAGIC_MATCH_LAB`, `LOGIC_RIDDLE_STUDIO` |

### D. 7 ranh giới phân tách liên nhóm đã chốt (`disambiguated_cross_group_boundaries`)

1. **`D07_21` ↔ `D08_29`:** `D08_29` giữ độc quyền mê cung nhận dạng hình khối 3D; `D07_21` chỉ giữ mê cung theo kết quả phép tính đơn hoặc tính chất số đơn.
2. **`D12_04` ↔ `D05_22`:** `D05_22` giữ tháp số 3 tầng tuyến tính 1 chiều; `D12_04` giữ cầu tháp 4 đáy khuyết so le 2 chiều và tam giác tổng cạnh liên kết.
3. **`D12_05` ↔ `D01_15–17, D01_25`:** `D01_15–17` và `D01_25` giữ liệt kê, tìm max/min/hiệu và lọc điều kiện từ **3 thẻ chữ số**; `D12_05` giữ tối ưu hóa ghép **4 thẻ chữ số (có thẻ 0)** thành 2 số hạng đạt tổng bé nhất.
4. **`D12_08` ↔ `D02_26`:** `D02_26` giữ đổi chỗ 1 cặp để sắp xếp dãy 4 số tăng/giảm; `D12_08` giữ đổi chỗ 1 cặp thẻ/kiện hàng giữa hai nhóm để cân bằng tổng bằng nhau.
5. **`D12_11` ↔ `D01_10`:** `D01_10` giữ mê cung chỉ dẫn đọc cấu tạo số thuần túy; `D12_11` giữ mê cung suy luận chuỗi biến đổi liên hoàn theo chặng.
6. **`D09_02` ↔ `D12_16`:** `D12_16` (`ARCHIMEDES_BOAT_WEIGH`) giữ độc quyền bài toán mẹo cân voi bằng thuyền đá (Bài 73 KNTT); `D09_02` giữ thuần đọc cân đĩa (trừ ngược cùng bên, cộng đối diện) và cân đồng hồ (`kg`).
7. **`D08_25` ↔ `D09_07`:** `D08_25` (`BRIDGE_POST_INTERVALS_M`) giữ độc quyền cầu gỗ đường gấp khúc hở 3 nhịp (cọc cách `1 m`); `D09_07` (`FENCEPOST_GAPS_M`) giữ độc quyền đoạn cầu thẳng đơn nhịp (`post_count: 4..11`, `gap_m ∈ {1, 2, 5}`).

*Ghi chú chống trùng khi lắp ráp đề kiểm tra (`exam_assembly_notes`):* Các cặp giao thoa chủ đích giữa nhóm đề thi `D06` với nhóm kỹ năng (`D06_09↔D09_06`, `D06_11↔D09_23`, `D06_12↔D10_16`, `D06_13↔D02_12`, `D06_19↔D09_01`) và giữa `D04_20/25` với `D09_04` cần gắn khóa `dedup_group` ở tầng lắp ráp đề kiểm tra để không rút trùng cốt lõi trong cùng một đề.

---

## 4. Khuôn mẫu Demo chuẩn (`d12_spec.json` rút gọn theo `KL_SPEC_V2.1.4`)

```json
{
  "schema_version": "KL_SPEC_V2.1",
  "meta": {
    "group_id": "D12",
    "name": "Bài toán ngược, Tổ hợp, Mê cung & Đố vui",
    "semesters": ["HK1", "HK2"],
    "lessons": ["toan_b19", "toan_b25", "toan_b51", "toan_b73"],
    "value_range": { "min": 0, "max": 1000, "units": ["bạn", "phút", "nhát cưa"] },
    "extends_guardrails": "schemas/specs/global_grade2_guardrails.json",
    "local_guardrails": {
      "non_overlap_boundaries": [
        "Tách khỏi D01–D02: liệt kê 3 thẻ thuộc D01_15–17, mê cung cấu tạo số thuộc D01_10, đổi chỗ sắp xếp thuộc D02_26.",
        "Tách khỏi D07–D09: mê cung phép tính đơn thuộc D07_21; mê cung khối 3D thuộc D08_29; đọc cân đĩa/đồng hồ thuộc D09_02."
      ],
      "extra_forbidden_regex": []
    }
  },
  "widget_catalog": [],
  "variants": [
    {
      "variant_id": "D12_14",
      "name": "Đố vui xếp hàng (±1), đố vịt đi hàng và bài toán số nhát cưa gỗ",
      "level": "LV3",
      "pedagogy_goal": "Phân biệt khoảng cách và số mốc khi đếm thứ tự xếp hàng hoặc số lần cưa gỗ",
      "renderer_routing": {
        "strategy": "REUSE_LEGACY",
        "renderer_id": "D4",
        "question_type": "choice"
      },
      "prompt_template": "Đọc kỹ tình huống và chọn đáp án đúng:",
      "example_mode_id": "BEFORE_PLUS_1_PLUS_AFTER",
      "public_payload_example": {
        "prompt": "Trong hàng dọc, có 5 bạn đứng trước An và 4 bạn đứng sau An. Hỏi hàng đó có tất cả bao nhiêu bạn?",
        "options": [
          { "id": "A", "label": "9 bạn", "val": 9 },
          { "id": "B", "label": "10 bạn", "val": 10 },
          { "id": "C", "label": "8 bạn", "val": 8 },
          { "id": "D", "label": "11 bạn", "val": 11 }
        ]
      },
      "grading_spec": {
        "primitive": "EXACT_VALUE",
        "answer_example": "B",
        "solution_prompt_template": "Số bạn trong hàng gồm 5 bạn đứng trước, 4 bạn đứng sau và chính bạn An: 5 + 4 + 1 = 10 (bạn)."
      },
      "generator_rules": {
        "sub_modes": [
          {
            "mode_id": "BEFORE_PLUS_1_PLUS_AFTER",
            "semester_lock": "HK1",
            "params": {
              "before": { "min": 2, "max": 15 },
              "after": { "min": 2, "max": 15 }
            },
            "prompt_template": "Trong hàng dọc, có {before} bạn đứng trước An và {after} bạn đứng sau An. Hỏi hàng đó có tất cả bao nhiêu bạn?",
            "answer_formula": "params.before + 1 + params.after"
          },
          {
            "mode_id": "RANK_FRONT_PLUS_BACK_MINUS_1",
            "semester_lock": "HK1",
            "params": {
              "rank_front": { "min": 3, "max": 15 },
              "rank_back": { "min": 3, "max": 15 }
            },
            "prompt_template": "An đứng thứ {rank_front} tính từ đầu hàng và đứng thứ {rank_back} tính từ cuối hàng. Hỏi hàng đó có tất cả bao nhiêu bạn?",
            "answer_formula": "params.rank_front + params.rank_back - 1"
          },
          {
            "mode_id": "SAWING_N_MINUS_1",
            "semester_lock": "HK2",
            "params": {
              "pieces": { "min": 3, "max": 9 },
              "time_per_cut": [2, 5]
            },
            "prompt_template": "Bác thợ mộc cưa một khúc gỗ thành {pieces} đoạn, mỗi lần cưa hết {time_per_cut} phút. Hỏi bác cưa xong hết bao nhiêu phút?",
            "answer_formula": "params.time_per_cut * (params.pieces - 1)"
          }
        ],
        "constraints": [
          "mode !== 'BEFORE_PLUS_1_PLUS_AFTER' || (params.before + 1 + params.after <= 100)",
          "mode !== 'RANK_FRONT_PLUS_BACK_MINUS_1' || (params.rank_front + params.rank_back - 1 <= 100)",
          "mode !== 'SAWING_N_MINUS_1' || (params.time_per_cut * (params.pieces - 1) <= 50)"
        ],
        "solver_spec": {
          "type": "DIRECT_FORMULA",
          "steps": [
            "Chọn 1 mode trong sub_modes[] phù hợp học kỳ và sinh params trong miền cho phép",
            "Tính đáp án theo answer_formula",
            "Sinh phương án nhiễu từ error_hooks[].distractor_formula khớp mode_id, loại trùng lặp và giá trị <= 0"
          ],
          "invariant": "options.length === 4 && unique_correct_option === true"
        },
        "distractor_rules": [
          "Ưu tiên lấy giá trị từ error_hooks[].distractor_formula của đúng mode_id",
          "Bù thêm phương án lệch ±1 hoặc ±2 nếu chưa đủ 3 phương án nhiễu"
        ]
      },
      "error_hooks": [
        {
          "code": "FORGOT_SELF_IN_QUEUE",
          "mode_id": "BEFORE_PLUS_1_PLUS_AFTER",
          "rule_js": "Number(student.selected_value) === params.before + params.after",
          "distractor_formula": "params.before + params.after",
          "feedback_vi": "Em nhớ cộng thêm chính bạn An đang đứng ở giữa nữa nhé."
        },
        {
          "code": "DOUBLE_COUNTED_SELF",
          "mode_id": "RANK_FRONT_PLUS_BACK_MINUS_1",
          "rule_js": "Number(student.selected_value) === params.rank_front + params.rank_back",
          "distractor_formula": "params.rank_front + params.rank_back",
          "feedback_vi": "Bạn An đã được đếm ở cả hai lượt nên em nhớ trừ đi 1 nhé."
        },
        {
          "code": "CUTS_EQUAL_PIECES",
          "mode_id": "SAWING_N_MINUS_1",
          "rule_js": "Number(student.selected_value) === params.time_per_cut * params.pieces",
          "distractor_formula": "params.time_per_cut * params.pieces",
          "feedback_vi": "Muốn chia thành n đoạn thì chỉ cần cưa (n - 1) lần thôi nhé."
        }
      ]
    }
  ],
  "tts_rules": [
    { "symbol": " : ", "read_as": " chia " },
    { "symbol": "±1", "read_as": "cộng trừ một" }
  ],
  "test_vectors": [
    {
      "id": "TV_D12_14_PASS",
      "variant_id": "D12_14",
      "mode_id": "BEFORE_PLUS_1_PLUS_AFTER",
      "example_params": { "before": 5, "after": 4 },
      "student_input": "B",
      "selected_value": 10,
      "expected_grade": true
    },
    {
      "id": "TV_D12_14_FAIL_FORGOT_SELF",
      "variant_id": "D12_14",
      "mode_id": "BEFORE_PLUS_1_PLUS_AFTER",
      "example_params": { "before": 5, "after": 4 },
      "student_input": "A",
      "selected_value": 9,
      "expected_grade": false,
      "expected_hook": "FORGOT_SELF_IN_QUEUE"
    }
  ]
}
```

---

## 5. Sáu nguyên tắc bất biến & Checklist nghiệm thu `V2.1.4` (12 Gates)

### 6 nguyên tắc bất biến

1. **Zero-Leak (Cấm rò đáp án xuống Client):** Tuyệt đối không đặt các khóa cấm (`answer`, `correctAnswer`, `solution`, `valid_path_ids`, `exact_count`, ...) trong `public_payload_example`; ô `editable: true` hoặc `blanks[]` không có `value`.
2. **Dùng chung bàn phím hệ thống `#mlDock` & Chuẩn hóa Hợp đồng Renderer:** Không vẽ bàn phím riêng trong thẻ; tuân thủ tuyệt đối `canonical_renderer_contracts` cho `D3`, `D4`, `D6`, `missing_digit`, `mental`, `CLUE_MAZE_STEPPER`, `DIGIT_CARD_TRAY` *(Gate 11)*.
3. **100% JS thực thi sạch trong `constraints[]` & Tách bạch `solver_spec.invariant`:** `constraints[]` chỉ chạy trên `{ mode, semester, params }` — cấm `mode_id`, `typeof`, `solution.*`, pseudo-booleans *(Gate 2, 3, 9)*; cấm hard-code số mẫu và cú pháp Python trong `error_hooks`; ca `PASS` tuyệt đối không được kích hoạt nhầm `error_hook` *(Gate 8)*.
4. **Khóa quyền sở hữu Widget & 7 ranh giới liên nhóm:** Giữ ổn định 28 `NEW_D1_WIDGET` trong `widget_ownership_registry`, 7 cặp `disambiguated_cross_group_boundaries`, đồng bộ `data.blanks[]` ↔ `answer_example` và số dấu `?` của `missing_digit` *(Gate 4B, 7, 12)*.
5. **Kế thừa rào chắn chung & quét đúng chuỗi lá hiển thị:** Trỏ `meta.extends_guardrails` về `global_grade2_guardrails.json` (`KL_GUARDRAILS_V1.3.1`), loại trừ đủ 60 khóa kỹ thuật `excluded_technical_leaf_keys`, không `JSON.stringify()` cả object.
6. **Chuẩn hóa TTS an toàn tiếng Việt (`tts_policy`):** Cấm dấu `:` trần (bắt buộc `" : "` → `" chia "`), đặt tỉ lệ `1 : k` đứng trước `" : "`, bổ sung `:00`/`:15`/`:30` cho nhóm đồng hồ và áp dụng ranh giới `(?<=\d\s)` ở runtime cho `"m"`, `"l"` *(Gate 6)*.

### Checklist nghiệm thu trước khi bàn giao (`V2.1.4` — 12 Gates)

* [ ] Đã có `global_grade2_guardrails.json` (`KL_GUARDRAILS_V1.3.1`) và đủ 12 tệp `d01_spec.json` → `d12_spec.json` (UTF-8 không BOM, LF, đúng thứ tự 6 khóa gốc, `"schema_version": "KL_SPEC_V2.1"`).
* [ ] **(Gate 1)** `meta.name` của cả 12 tệp khớp nguyên văn 100% `group_registry[group_id]`; `lessons` khớp `toan_b01..toan_b75`; đơn vị tuân thủ phân kỳ HK1/HK2.
* [ ] **(Gate 2 & 3)** 100% `constraints[]` chỉ dùng `mode` (0 `mode_id`, 0 `typeof`) và cô lập nhánh `params.*` an toàn theo từng `sub_mode`.
* [ ] **(Gate 4)** 100% `error_hooks` toàn cục chỉ dùng `params.*` có ở mọi `sub_modes[]`; mọi widget `D1` chấm `ROW_MAP`/`SLOT_MAP` khớp 100% `data.blanks[]` ↔ `answer_example`.
* [ ] **(Gate 5)** `test_vectors[]` phủ 100% biến thể (đủ `PASS` + `FAIL`), tập khóa `example_params` khớp 1–1 `sub_mode.params`.
* [ ] **(Gate 6)** `tts_rules[]` sạch 0 dấu `:` trần, tỉ lệ `1 : k` đứng trước `" : "`, đủ `:00`/`:15`/`:30` cho nhóm có đồng hồ điện tử.
* [ ] **(Gate 7)** 28 `NEW_D1_WIDGET` khớp 1–1 `widget_ownership_registry`; 0 xung đột liên file; `D5`/`D9` có `e04Approved: true`; `capacity`/`weight` dùng `D8A`.
* [ ] **(Gate 8)** 100% ca `PASS` không kích hoạt nhầm bất kỳ `error_hook` nào; 100% ca `FAIL` kích hoạt đúng `expected_hook` (bao gồm cả `EQUATION_ANSWER`).
* [ ] **(Gate 9)** 0 biến giả (pseudo-variables) và 0 `solution.*` trong `constraints[]`; 100% `constraints[]` trả `true` và 100% `answer_formula` khớp `answer_example` khi chạy thực thi trên `example_params`.
* [ ] **(Gate 10)** 100% biến thể tham chiếu `solution.<field>` (ngoài `solution.answer`) đều có `solver_spec` tường minh.
* [ ] **(Gate 11)** 100% biến thể `D3`, `D4`, `D6`, `missing_digit`, `mental`, `CLUE_MAZE_STEPPER`, `DIGIT_CARD_TRAY` khớp tuyệt đối `canonical_renderer_contracts`.
* [ ] **(Gate 12)** 100% biến thể `missing_digit` khớp chính xác số dấu `?` trong `rows[]`/`prompt_template` với `blanks[]` và `answer_formula`.
* [ ] Chạy `python validate_kl_spec_v2_1.py --self-test --strict-warnings --show-info --guardrails global_grade2_guardrails.json d01_spec.json ... d12_spec.json` (`V2.1.4`) đạt **`0 errors, 0 warnings`**.
