'use strict';
const readline = require('node:readline');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { randomInt } = require('node:crypto');
const extra = require('./extra');

const HELP = [
  ['HỆ THỐNG', [['menu','Danh sách lệnh'],['ping','Kiểm tra bot'],['status','Trạng thái'],['uptime','Thời gian chạy'],['id','UID và ID nhóm'],['time','Giờ Việt Nam']]],
  ['GIẢI TRÍ', [['roll','Tung xúc xắc'],['coin','Tung đồng xu'],['rps','Oẳn tù tì: /rps kéo'],['choose','Chọn ngẫu nhiên: /choose A | B'],['quiz','Đố vui'],['answer','Trả lời câu đố: /answer đáp án']]],
  ['NHÓM', [['info','Thông tin thành viên: /info [UID]'],['group','Thông tin nhóm'],['rank','Số tin nhắn của bạn'],['top','Bảng xếp hạng tương tác'],['tagall','Liệt kê thành viên (mô phỏng tag)'],['rules','Xem nội quy'],['setrules','Đổi nội quy (admin)']]],
  ['TIỆN ÍCH', [['calc','Tính toán: /calc 12*3'],['note','Lưu ghi chú: /note nội dung'],['notes','Xem ghi chú nhóm'],['delnote','Xóa ghi chú: /delnote 1 (chủ ghi chú/admin)'],['help','Cách chạy và giới hạn demo']]],
  ['ĐIỂM VÀ GAME', [['profile','Hồ sơ và XP'],['daily','Nhận 50 XP mỗi ngày'],['leaderboard','Top XP nhóm'],['guess','Bắt đầu đoán số 1-20'],['number','Đoán số: /number 10'],['math','Thử thách tính nhẩm'],['joke','Truyện cười'],['8ball','Bói vui: /8ball câu hỏi'],['reverse','Đảo chữ']]],
  ['BÌNH CHỌN VÀ BẢO VỆ NHÓM', [['poll','Tạo bình chọn: /poll Câu hỏi | A | B'],['vote','Bình chọn: /vote 1'],['results','Xem kết quả'],['closepoll','Đóng bình chọn'],['warn','Cảnh cáo: /warn UID lý do'],['warnings','Xem cảnh cáo: /warnings [UID]'],['clearwarn','Xóa cảnh cáo: /clearwarn UID'],['antispam','Bật/tắt giới hạn lệnh: /antispam on hoặc off'],['welcome','Đặt lời chào: /welcome nội dung hoặc off']]]
];
HELP.push(...extra.HELP);
const allCommands=new Set(HELP.flatMap(([,a])=>a.map(([c])=>c)));
const menu = '🤖 MẠNH BOT V4.2 — '+allCommands.size+' lệnh\n' + HELP.map(([category, cmds]) => '\n' + category + '\n' + cmds.map(([c,d])=>`/${c} — ${d}`).join('\n')).join('\n');
const quizBank = [
  {q:'Một tuần có bao nhiêu ngày?',a:['7','bảy','bay']},
  {q:'Thủ đô Việt Nam là gì?',a:['hà nội','ha noi']},
  {q:'9 nhân 8 bằng bao nhiêu?',a:['72']},
  {q:'Hành tinh nào được gọi là hành tinh đỏ?',a:['sao hỏa','sao hoa','mars']}
];
const mock = {isGroup:true, senderID:'10001', threadID:'20001', groupName:'Nhóm test Mạnh Bot', members:[{id:'10001',name:'Bạn',admin:true},{id:'10002',name:'Thành viên A'},{id:'10003',name:'Thành viên B'},{id:'bot',name:'Mạnh Bot'}]};
const normalize = s => s.trim().toLocaleLowerCase('vi');
function calculate(input) {
  const m = input.match(/^\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*([+*/%x×÷-])\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*$/i);
  if (!m) return 'Cú pháp: /calc 12*3 (hỗ trợ + - * / %).';
  const a=Number(m[1]), b=Number(m[3]); let n;
  switch(m[2].toLowerCase()) {case '+':n=a+b;break;case '-':n=a-b;break;case '*':case 'x':case '×':n=a*b;break;case '/':case '÷':if(b===0)return 'Không thể chia cho 0.';n=a/b;break;case '%':if(b===0)return 'Không thể chia cho 0.';n=a%b;break;}
  return Number.isFinite(n) ? `🧮 Kết quả: ${Number(n.toPrecision(12))}` : 'Số quá lớn hoặc không hợp lệ.';
}
function createBot({botId='bot', pick=n=>randomInt(n), now=()=>Date.now(), dataFile=null,aiRequest=extra.askAI}={}) {
  const groups=new Map(); const started=now(); const windows=new Map();
  if(dataFile && fs.existsSync(dataFile)){
    const raw=JSON.parse(fs.readFileSync(dataFile,'utf8'));
    if(![3,4].includes(raw.version) || !Array.isArray(raw.groups)) throw new Error('Dữ liệu bot không hợp lệ. Kiểm tra file trước khi chạy lại.');
    for(const [id,s] of raw.groups) groups.set(id,{...s,counts:new Map(s.counts),xp:new Map(s.xp),daily:new Map(s.daily),warnings:new Map(s.warnings),poll:s.poll?{...s.poll,votes:new Map(s.poll.votes)}:null});
  }
  function save(){if(!dataFile)return;const tmp=dataFile+'.tmp';fs.mkdirSync(path.dirname(path.resolve(dataFile)),{recursive:true});const data={version:4,groups:[...groups].map(([id,s])=>[id,{...s,counts:[...s.counts],xp:[...s.xp],daily:[...s.daily],warnings:[...s.warnings],poll:s.poll?{...s.poll,votes:[...s.poll.votes]}:null}])};fs.writeFileSync(tmp,JSON.stringify(data),{mode:0o600});fs.renameSync(tmp,dataFile);}
  function state(id){if(!groups.has(id)) groups.set(id,{counts:new Map(),rules:'Tôn trọng nhau, không spam.',notes:[],quiz:null,xp:new Map(),daily:new Map(),warnings:new Map(),guess:null,math:null,poll:null,antispam:false,welcome:''});return groups.get(id);}
  function gain(s,id,n){s.xp.set(id,(s.xp.get(id)||0)+n);}
  // Build an ISO calendar date independent of the ICU locale's output order.
  const dayFormat = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Ho_Chi_Minh',calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit'});
  function day(){
    const parts = Object.fromEntries(dayFormat.formatToParts(new Date(now())).map(({type,value})=>[type,value]));
    return `${parts.year.padStart(4,'0')}-${parts.month}-${parts.day}`;
  }
  function pollText(p){return '📊 '+p.question+(p.closed?' (đã đóng)':'')+'\n'+p.options.map((opt,i)=>`${i+1}. ${opt} — ${[...p.votes.values()].filter(v=>v===i).length} phiếu`).join('\n');}
  function handle(event){const result=dispatch(event);save();return result;}
  function onJoin(event){if(!event?.isGroup||!event.threadID||!event.memberName)return null;const s=state(event.threadID);return s.welcome?s.welcome.replaceAll('{name}',String(event.memberName).slice(0,80)):null;}

  function onLeave(event){if(!event?.isGroup||!event.threadID||!event.memberName)return null;const text=extra.ext(state(event.threadID)).goodbye;return text?text.replaceAll('{name}',String(event.memberName).slice(0,80)):null;}
  function dispatch(event){
    if(!event || !event.isGroup || event.senderID===botId || typeof event.body!=='string' || !event.senderID || !event.threadID) return null;
    const body=event.body.trim(); if(!body||body.length>4000)return null;
    const s=state(event.threadID); s.counts.set(event.senderID,(s.counts.get(event.senderID)||0)+1);
    if(!body.startsWith('/'))return null;
    const [cmd]=body.split(/\s+/); const arg=body.slice(cmd.length).trim();
    const members=Array.isArray(event.members)?event.members:[];
    const name=id=>members.find(m=>m.id===id)?.name||id;
    const admin=members.some(m=>m.id===event.senderID&&m.admin===true);
    const uid=event.senderID;
    const command=cmd.toLowerCase().slice(1);
    if(!extra.allow(s,uid,command,admin))return null;
    if(s.antispam&&!admin){const key=JSON.stringify([event.threadID,uid]);const t=now();const w=(windows.get(key)||[]).filter(x=>t-x<10000);if(w.length>=5)return null;w.push(t);windows.set(key,w);}
    if(extra.commands.has(command))return extra.run(command,arg,{s,uid,admin,members,name,pick,now,day,gain,event,botId,allCommands,aiRequest});
    switch(cmd.toLowerCase()){
      case '/profile': {const xp=s.xp.get(uid)||0;return `👤 ${name(uid)}\n⭐ ${xp} XP | Lv.${1+Math.floor(xp/500)}`;}
      case '/daily':if(s.daily.get(uid)===day())return 'Bạn đã nhận XP hôm nay.';s.daily.set(uid,day());extra.markDaily(s,uid,day());gain(s,uid,50);return '🎁 +50 XP!';
      case '/leaderboard':return '🏆 TOP XP\n'+([...s.xp].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([id,x],i)=>`${i+1}. ${name(id)} — ${x} XP`).join('\n')||'Chưa có điểm.');
      case '/guess':if(!s.guess)s.guess={n:pick(20)+1,attempts:0};return '🔢 Đoán số từ 1 đến 20: /number 10. Thưởng 30 XP, tối đa 6 lượt mỗi ván.';
      case '/number':{if(!s.guess)return 'Gõ /guess trước.';const n=Number(arg);if(!/^\d+$/.test(arg)||n<1||n>20)return 'Nhập số nguyên từ 1 đến 20.';if(n===s.guess.n){s.guess=null;gain(s,uid,30);return '🎉 Đúng! +30 XP';}s.guess.attempts++;if(s.guess.attempts>=6){const ans=s.guess.n;s.guess=null;return 'Hết lượt! Đáp án: '+ans;}return n<s.guess.n?'⬆️ Số cần tìm lớn hơn.':'⬇️ Số cần tìm nhỏ hơn.';}
      case '/math':{if(arg){if(!s.math)return 'Gõ /math trước.';if(!/^-?\d+$/.test(arg)||Number(arg)!==s.math.answer)return '❌ Sai rồi!';s.math=null;gain(s,uid,20);return '✅ +20 XP';}if(!s.math){const a=pick(19)+2,b=pick(11)+2;s.math={q:`${a} × ${b}`,answer:a*b};}return `🧮 ${s.math.q} = ?\nTrả lời: /math đáp án`;}
      case '/joke':{const jokes=['Tại sao máy tính lạnh? Vì nó mở quá nhiều cửa sổ.','Con gì đầu dê mình ốc? Con dốc.','Tại sao sách toán buồn? Vì có quá nhiều vấn đề.'];return '😂 '+jokes[pick(jokes.length)];}
      case '/8ball':if(!arg)return 'Cú pháp: /8ball câu hỏi';return '🔮 '+['Có thể lắm!','Chưa chắc đâu.','Hỏi lại sau nhé.','T nghĩ là không.'][pick(4)]+' (chỉ để vui)';
      case '/reverse':return arg?'🔄 '+Array.from(arg).reverse().join(''):'Cú pháp: /reverse văn bản';
      case '/poll':{if(s.poll&&!s.poll.closed)return 'Đang có bình chọn mở.';const parts=arg.split('|').map(x=>x.trim());if(parts.length<3||parts.length>11||parts.some(x=>!x||x.length>150)||new Set(parts.slice(1)).size!==parts.length-1)return 'Cú pháp: /poll Câu hỏi | A | B (2-10 lựa chọn khác nhau)';s.poll={question:parts[0],options:parts.slice(1),votes:new Map(),owner:uid,closed:false};return pollText(s.poll)+'\nGõ /vote số lựa chọn.';}
      case '/vote':{if(!s.poll||s.poll.closed)return 'Không có bình chọn mở.';const i=Number(arg)-1;if(!/^\d+$/.test(arg)||i<0||i>=s.poll.options.length)return 'Lựa chọn không hợp lệ.';s.poll.votes.set(uid,i);return '✅ Đã ghi nhận phiếu. Có thể đổi bằng /vote.';}
      case '/results':return s.poll?pollText(s.poll):'Chưa có bình chọn.';
      case '/closepoll':if(!s.poll||s.poll.closed)return 'Không có bình chọn mở.';if(!admin&&s.poll.owner!==uid)return '⛔ Chỉ chủ bình chọn hoặc admin.';s.poll.closed=true;return pollText(s.poll);
      case '/warn':{if(!admin)return '⛔ Chỉ admin.';const [id,...reason]=arg.split(/\s+/);if(!members.some(m=>m.id===id)||id===botId)return 'UID thành viên không hợp lệ.';if(!reason.length||reason.join(' ').length>250)return 'Cú pháp: /warn UID lý do';const w=s.warnings.get(id)||[];if(w.length>=50)return 'Đã đạt giới hạn cảnh cáo.';w.push(reason.join(' '));s.warnings.set(id,w);return `⚠️ ${name(id)}: ${w.length} cảnh cáo (lưu nội bộ bot).`;}
      case '/warnings':{const id=arg||uid;if(id!==uid&&!admin)return '⛔ Chỉ admin xem cảnh cáo người khác.';const w=s.warnings.get(id)||[];return `⚠️ ${name(id)}: ${w.length} cảnh cáo`+(w.length?'\n'+w.map((x,i)=>`${i+1}. ${x}`).join('\n'):'');}
      case '/clearwarn':if(!admin)return '⛔ Chỉ admin.';if(!arg)return 'Cú pháp: /clearwarn UID';s.warnings.delete(arg);return '✅ Đã xóa cảnh cáo nội bộ.';
      case '/antispam':if(!arg)return 'Giới hạn lệnh: '+(s.antispam?'on':'off');if(!admin)return '⛔ Chỉ admin.';if(!['on','off'].includes(arg))return 'Cú pháp: /antispam on hoặc off';s.antispam=arg==='on';return '✅ Giới hạn 5 lệnh/10 giây cho thành viên thường: '+arg;
      case '/welcome':if(!arg)return s.welcome?'Lời chào: '+s.welcome:'Chưa bật lời chào.';if(!admin)return '⛔ Chỉ admin.';if(arg.length>300)return 'Tối đa 300 ký tự.';s.welcome=arg==='off'?'':arg;return '✅ Đã lưu cấu hình chào mừng. Dùng {name} cho tên thành viên.';

      case '/menu':if(event.transport==='lite')return menu.replace('V4.2','Lite 1.0');return event.transport==='goatbot'?'Dùng prefix của GoatBot + manh + tên lệnh. Ví dụ /manh fish.\n'+menu:menu;
      case '/help':if(event.transport==='lite')return 'Mạnh Bot Lite. Gõ /menu. Coin là tiền ảo. AI cần API key và admin bật. /tracks xem nhạc, /play gửi nhạc có sẵn hoặc link YouTube. Không tự phát. /tagall chỉ liệt kê thành viên.';return 'Mạnh Bot V4.2. /menu xem lệnh. CLI offline; adapter GoatBot cần host đã đăng nhập. Coin là tiền ảo. AI cần admin bật và API key. /tracks xem thư viện; /play gửi file có sẵn qua host hoặc link YouTube. Không tự phát hay tải từ YouTube.';
      case '/ping':return '🏓 Pong!';
      case '/status':return event.transport==='lite'?'🟢 Mạnh Bot Lite: đang xử lý qua kết nối nhóm':event.transport==='goatbot'?'🟢 Đang xử lý qua GoatBot':'🟢 Online (demo offline)';
      case '/uptime':return `⏱️ Đã chạy ${Math.floor(Math.max(0,now()-started)/1000)} giây.`;
      case '/time':return '🕒 '+new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'medium'}).format(new Date(now()));
      case '/id':return `UID: ${event.senderID}\nID nhóm: ${event.threadID}`;
      case '/roll':return `🎲 Kết quả: ${pick(6)+1}/6`;
      case '/coin':return pick(2)===0?'🪙 Mặt ngửa':'🪙 Mặt sấp';
      case '/rps':{
        const opts=['kéo','búa','bao'];const aliases={'keo':'kéo','bua':'búa','rock':'búa','paper':'bao','scissors':'kéo'};const a=normalize(arg);const user=opts.indexOf(aliases[a]||a);if(user<0)return 'Cú pháp: /rps kéo, /rps búa hoặc /rps bao.';
        const bot=pick(3);return `Bạn: ${opts[user]} | Bot: ${opts[bot]}\n${user===bot?'🤝 Hòa!':(user+2)%3===bot?'🏆 Bạn thắng!':'🤖 Bot thắng!'}`;
      }
      case '/choose':{const a=arg.split('|').map(x=>x.trim()).filter(Boolean);if(a.length<2)return 'Cú pháp: /choose A | B | C';return '👉 T chọn: '+a[pick(a.length)];}
      case '/quiz':if(!s.quiz)s.quiz=quizBank[pick(quizBank.length)];return '❓ '+s.quiz.q+'\nGõ /answer đáp án.';
      case '/answer':if(!s.quiz)return 'Gõ /quiz trước.';if(!arg)return 'Cú pháp: /answer đáp án';if(!s.quiz.a.includes(normalize(arg)))return '❌ Sai rồi, thử lại!';s.quiz=null;gain(s,uid,100);return '✅ Chính xác! +100 XP';
      case '/info':{const id=arg||event.senderID;const m=members.find(m=>m.id===id);if(!m)return 'Không có thông tin thành viên này.';return `👤 ${m.name}\nUID: ${m.id}\nQuyền: ${m.admin?'Admin':'Thành viên'}${['goatbot','lite'].includes(event.transport)?'':'\n(Dữ liệu mô phỏng)'}`;}
      case '/group':return `👥 ${event.groupName||event.threadID}\nID: ${event.threadID}\nThành viên: ${members.length}${['goatbot','lite'].includes(event.transport)?'':'\n(Dữ liệu mô phỏng)'}`;
      case '/rank':return `📊 ${name(event.senderID)}: ${s.counts.get(event.senderID)} tin nhắn đã ghi nhận.`;
      case '/top':return '🏆 TOP TƯƠNG TÁC\n'+[...s.counts].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([id,n],i)=>`${i+1}. ${name(id)} — ${n}`).join('\n');
      case '/tagall':return '👥 Danh sách thành viên (chỉ mô phỏng, không gửi thông báo tag):\n'+members.filter(m=>m.id!==botId).map(m=>'@'+m.name).join('\n');
      case '/rules':return '📜 Nội quy: '+s.rules;
      case '/setrules':if(!admin)return '⛔ Chỉ admin nhóm mới được đổi nội quy.';if(!arg||arg.length>1000)return 'Cú pháp: /setrules nội quy (tối đa 1000 ký tự).';s.rules=arg;return '✅ Đã cập nhật nội quy.';
      case '/calc':return calculate(arg);
      case '/note':if(!arg||arg.length>500)return 'Cú pháp: /note nội dung (tối đa 500 ký tự).';if(s.notes.length>=50)return 'Đã đạt giới hạn 50 ghi chú.';s.notes.push({author:event.senderID,text:arg});return `✅ Đã lưu ghi chú #${s.notes.length}.`;
      case '/notes':return s.notes.length?'📝 Ghi chú nhóm:\n'+s.notes.map((n,i)=>`${i+1}. ${n.text}`).join('\n'):'Chưa có ghi chú. Gõ /note nội dung.';
      case '/delnote':{const i=Number(arg)-1;if(!/^\d+$/.test(arg)||!Number.isInteger(i)||i<0||i>=s.notes.length)return 'Không tìm thấy ghi chú. Gõ /notes.';if(!admin&&s.notes[i].author!==event.senderID)return '⛔ Chỉ người tạo ghi chú hoặc admin mới được xóa.';s.notes.splice(i,1);return '✅ Đã xóa ghi chú.';}
      default:return 'Lệnh không tồn tại. Gõ /menu.';
    }
  }
  return {handle,onJoin,onLeave};
}
const {handle}=createBot();
function test(){
  let count=0; const bot=createBot({pick:()=>0,now:()=>1700000000000});
  const run=(body,extra={})=>bot.handle({...mock,body,...extra});
  const eq=(actual,expected)=>{assert.equal(actual,expected);count++;};
  const match=(actual,re)=>{assert.match(actual,re);count++;};
  match(run('/menu'),/MẠNH BOT V4/); eq(run(' /PING '),'🏓 Pong!');eq(run('/status'),'🟢 Online (demo offline)');eq(run('/uptime'),'⏱️ Đã chạy 0 giây.');match(run('/time'),/🕒/);eq(run('/id'),'UID: 10001\nID nhóm: 20001');eq(run('/roll'),'🎲 Kết quả: 1/6');eq(run('/coin'),'🪙 Mặt ngửa');match(run('/rps kéo'),/Hòa/);match(run('/rps búa'),/Bạn thắng/);match(run('/rps bao'),/Bot thắng/);match(run('/rps sai'),/Cú pháp/);eq(run('/choose A | B'),'👉 T chọn: A');match(run('/choose A'),/Cú pháp/);match(run('/quiz'),/bao nhiêu ngày/);match(run('/answer 6'),/Sai/);eq(run('/answer 7'),'✅ Chính xác! +100 XP');eq(run('/answer 7'),'Gõ /quiz trước.');match(run('/info'),/Admin/);match(run('/info 10002'),/Thành viên A/);match(run('/group'),/Thành viên: 4/);match(run('/rank'),/tin nhắn/);match(run('/top'),/TOP/);match(run('/tagall'),/@Thành viên B/);match(run('/rules'),/không spam/);match(run('/setrules test',{senderID:'10002'}),/Chỉ admin/);match(run('/setrules Không spam link'),/Đã cập nhật/);match(run('/rules'),/Không spam link/);eq(run('/calc 12*3'),'🧮 Kết quả: 36');eq(run('/calc 5-8'),'🧮 Kết quả: -3');eq(run('/calc 2/0'),'Không thể chia cho 0.');match(run('/calc process.exit()'),/Cú pháp/);match(run('/notes'),/Chưa có/);match(run('/note abc'),/#1/);match(run('/notes'),/abc/);match(run('/delnote 1',{senderID:'10002'}),/Chỉ người tạo/);match(run('/delnote 1'),/Đã xóa/);match(run('/notes'),/Chưa có/);match(run('/help'),/offline/);eq(run('/unknown'),'Lệnh không tồn tại. Gõ /menu.');eq(run('hello'),null);eq(run('/ping',{senderID:'bot'}),null);eq(run('/ping',{isGroup:false}),null);match(run('/rules',{threadID:'other'}),/Tôn trọng nhau/);
  eq(HELP.flatMap(x=>x[1]).length,allCommands.size);
  match(run('/profile'),/100 XP/);match(run('/daily'),/50 XP/);match(run('/daily'),/đã nhận/);match(run('/leaderboard'),/150 XP/);
  match(run('/guess'),/1 đến 20/);match(run('/number 0'),/Nhập số/);match(run('/number 2'),/nhỏ hơn/);match(run('/number 1'),/30 XP/);match(run('/number 1'),/Gõ/);
  match(run('/math'),/2 × 2/);match(run('/math 5'),/Sai/);match(run('/math 4'),/20 XP/);match(run('/profile'),/200 XP/);
  match(run('/joke'),/máy tính/);match(run('/8ball'),/Cú pháp/);match(run('/8ball test'),/chỉ để vui/);eq(run('/reverse abc'),'🔄 cba');
  match(run('/poll test | a | a'),/Cú pháp/);match(run('/poll Ăn gì | Cơm | Phở'),/Ăn gì/);match(run('/poll test | a | b'),/Đang có/);match(run('/vote 0'),/không hợp lệ/);match(run('/vote 1'),/ghi nhận/);match(run('/vote 2'),/ghi nhận/);match(run('/results'),/Phở — 1 phiếu/);match(run('/closepoll',{senderID:'10002'}),/Chỉ chủ/);match(run('/closepoll'),/đã đóng/);match(run('/vote 1'),/Không có/);
  match(run('/warn 10002 spam',{senderID:'10002'}),/Chỉ admin/);match(run('/warn 10002 spam'),/1 cảnh cáo/);match(run('/warnings 10002'),/spam/);match(run('/warnings 10002',{senderID:'10003'}),/Chỉ admin/);match(run('/clearwarn 10002',{senderID:'10002'}),/Chỉ admin/);match(run('/clearwarn 10002'),/Đã xóa/);match(run('/warnings 10002'),/0 cảnh cáo/);
  match(run('/welcome Hi {name}',{senderID:'10002'}),/Chỉ admin/);match(run('/welcome Hi {name}'),/Đã lưu/);eq(bot.onJoin({...mock,memberName:'An'}),'Hi An');match(run('/welcome off'),/Đã lưu/);eq(bot.onJoin({...mock,memberName:'An'}),null);
  match(run('/antispam on',{senderID:'10002'}),/Chỉ admin/);match(run('/antispam on'),/5 lệnh/);const fresh=createBot({pick:()=>0,now:()=>1700000000000});fresh.handle({...mock,body:'/antispam on'});for(let i=0;i<5;i++)eq(fresh.handle({...mock,senderID:'10002',body:'/ping'}),'🏓 Pong!');eq(fresh.handle({...mock,senderID:'10002',body:'/ping'}),null);eq(fresh.handle({...mock,body:'/ping'}),'🏓 Pong!');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'manh-bot-'));try{const dataFile=path.join(dir,'data.json');const a=createBot({dataFile,pick:()=>0,now:()=>1700000000000});for(const body of ['/daily','/note saved','/setrules new rules','/poll test | a | b','/vote 2','/welcome Hi {name}','/warn 10002 spam','/antispam on'])a.handle({...mock,body});const b=createBot({dataFile,pick:()=>0,now:()=>1700000000000});for(const [body,re] of [['/profile',/50 XP/],['/daily',/đã nhận/],['/notes',/saved/],['/rules',/new rules/],['/results',/b — 1 phiếu/],['/warnings 10002',/spam/],['/antispam',/on/]])match(b.handle({...mock,body}),re);eq(b.onJoin({...mock,memberName:'An'}),'Hi An');match(b.handle({...mock,threadID:'new',body:'/profile'}),/0 XP/);const tomorrow=createBot({dataFile,now:()=>1700000000000+86400000});match(tomorrow.handle({...mock,body:'/daily'}),/50 XP/);}finally{fs.rmSync(dir,{recursive:true,force:true});}
  console.log(`${count}/${count} tests passed`);
}
if(require.main===module){
  if(process.argv.includes('--test'))test();
  else{const {handle}=createBot({dataFile:process.env.BOT_DATA_FILE||path.join(__dirname,'manh-bot-data.json')});console.log('MẠNH BOT V4.2 — OFFLINE. Gõ /menu hoặc /exit.');const rl=readline.createInterface({input:process.stdin,output:process.stdout,prompt:'Bạn: '});rl.prompt();rl.on('line',async body=>{if(body.trim()==='/exit')return rl.close();rl.pause();try{const reply=await handle({...mock,body});if(reply!==null)console.log('Bot:',reply);}catch(e){console.error('Lỗi xử lý:',e.message);}finally{rl.resume();rl.prompt();}});}
}
module.exports={createBot,handle,menu,allCommands,mock};
