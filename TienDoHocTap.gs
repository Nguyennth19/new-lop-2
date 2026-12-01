/**
- G5/G6 – Tiến độ học từ máy chủ (đọc duy nhất sổ nộp và sổ sao).
- Không tin localStorage của học sinh, không ghi Sheet khi mở trang.
- Chỉ một học sinh: achProfile_() cấu hình tập trung ở CauHinh.gs.
 */
function layTienDoHocTap(lessonId){
 const targetId=/^toan_b\d{1,3}$/.test(String(lessonId||''))?String(lessonId):'toan_b20';
 const prefix=targetId+'_';
 const attempts=achRows_(achS_(ACH_ATTEMPTS,ACH_HEADERS_ATTEMPTS))
  .filter(x=>x.profile_id===achProfile_()&&x.lesson_id===targetId);
 const events=achRows_(achS_(ACH_LEDGER,ACH_HEADERS_LEDGER))
  .filter(x=>x.profile_id===achProfile_());
 const completedLevels={LV1:false,LV2:false,LV3:false};
 const correctQuestions={};
 events.forEach(x=>{
  if(x.event_type==='level_done'&&x.lesson_id===targetId&&Object.prototype.hasOwnProperty.call(completedLevels,x.level)){
   completedLevels[x.level]=true;
  }
 });
 attempts.forEach(x=>{
  let ids=[];try{ids=JSON.parse(String(x.correct_ids||'[]'))}catch(e){}
  if(Array.isArray(ids))ids.forEach(id=>{if(String(id).indexOf(prefix)===0)correctQuestions[id]=true;});
 });
 return {lessonId:targetId,completedLevels,correctQuestions,attemptCount:attempts.length,
  serverTime:new Date().toISOString(),source:'server'};
}