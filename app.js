"use strict";
const el=id=>document.getElementById(id);
const storeKey="number-rush-history-v1";
const TOTAL=50, LIMIT=6000;
let level=1, questions=[], index=0, correct=0, wrong=0, timeouts=0, state="home", serial=0, clock, guard, nextTimer, deadline, utterance;
const units=["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"];
const tens=["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];
function numberWords(n){
 if(n<20)return units[n];
 if(n<100)return tens[Math.floor(n/10)]+(n%10?"-"+units[n%10]:"");
 if(n<1000)return units[Math.floor(n/100)]+" hundred"+(n%100?" "+numberWords(n%100):"");
 return numberWords(Math.floor(n/1000))+" thousand"+(n%1000?" "+numberWords(n%1000):"");
}
function makeQuestions(l){
 const min=10**(l-1),max=10**l-1, out=[]; let seen=new Set();
 while(out.length<TOTAL){
  if(seen.size===max-min+1)seen.clear();
  const n=min+Math.floor(Math.random()*(max-min+1));
  if(!seen.has(n)&&n!==out.at(-1)){seen.add(n);out.push(n);}
 }
 return out;
}
function show(id){document.querySelectorAll(".section").forEach(x=>x.classList.toggle("active",x.id===id));el("nav").hidden=id==="quiz"||id==="history";window.scrollTo(0,0);}
function renderLevels(){
 el("levels").replaceChildren();
 for(let i=1;i<=6;i++){
  const b=document.createElement("button");b.className="level"+(i===level?" selected":"");b.setAttribute("aria-pressed",i===level);
  b.innerHTML="<strong>"+i+" basamak</strong><small>"+(10**(i-1)).toLocaleString("tr-TR")+" – "+(10**i-1).toLocaleString("tr-TR")+"</small>"+(i===level?"<span class='chosen'>✓</span>":"");
  b.onclick=()=>{level=i;renderLevels();};el("levels").appendChild(b);
 }
}
const synth=window.speechSynthesis;
function getVoice(){
 const voices=synth?.getVoices()||[];
 return voices.find(v=>v.lang.toLowerCase()==="en-us"&&v.localService)||voices.find(v=>v.lang.toLowerCase()==="en-us")||null;
}
function voiceInfo(){
 if(!synth){el("voiceStatus").textContent="Bu tarayıcı seslendirmeyi desteklemiyor.";return;}
 const v=getVoice();
 el("voiceStatus").textContent=v?.localService?"Cihaz içi Amerikan İngilizcesi: "+v.name:"Çevrimdışı ses için iPhone’da English (US) sesini indirin.";
}
if(synth){synth.addEventListener("voiceschanged",voiceInfo);synth.getVoices();}voiceInfo();
if("serviceWorker" in navigator){
 navigator.serviceWorker.register("./sw.js").then(()=>navigator.serviceWorker.ready).then(()=>{el("offline").textContent="✓ Uygulama çevrimdışı açılmaya hazır";}).catch(()=>{el("offline").textContent="Çevrimdışı kurulum başarısız. Sayfayı HTTPS üzerinden açın.";});
}else el("offline").textContent="Çevrimdışı kurulum bu bağlantıda desteklenmiyor.";
function cancelTimers(){clearInterval(clock);clearTimeout(guard);clearTimeout(nextTimer);}
function stop(){serial++;cancelTimers();if(synth&&(synth.speaking||synth.pending))synth.cancel();}
function home(){el("answer").blur();stop();state="home";show("home");}
function start(){
 if(!synth){el("homeError").textContent="Seslendirme için Safari veya başka desteklenen tarayıcı kullan.";return;}
 el("homeError").textContent="";
 questions=makeQuestions(level);index=correct=wrong=timeouts=0;show("quiz");newQuestion();
}
function newQuestion(){
 stop();state="listening";
 el("question").textContent="Soru "+(index+1)+" / "+TOTAL;
 el("quizLevel").textContent=level+" basamak";
 el("progress").style.width=((index+1)/TOTAL*100)+"%";
 el("answer").value="";el("answer").maxLength=level;el("answer").removeAttribute("aria-invalid");
 el("feedback").textContent="";el("feedback").className="feedback";
 el("audioError").textContent="";
 el("retry").hidden=true;el("next").hidden=true;el("submit").hidden=false;el("submit").disabled=true;
 el("timer").textContent="—";el("timer").classList.remove("urgent");el("phase").textContent="Sayıyı dinle";
 el("liveScore").textContent=correct+" doğru · "+wrong+" yanlış · "+timeouts+" süre doldu";
 el("answer").focus({preventScroll:true});
 speak();
}
function speak(){
 const token=++serial;clearTimeout(guard);state="listening";
 el("phase").textContent="Sayıyı dinle";el("timer").textContent="—";el("audioError").textContent="";el("retry").hidden=true;el("submit").disabled=true;
 utterance=new SpeechSynthesisUtterance("Ready. ... "+numberWords(questions[index]));
 utterance.lang="en-US";utterance.rate=.90;const voice=getVoice();if(voice)utterance.voice=voice;
 const fail=()=>{if(token!==serial||state!=="listening")return;clearTimeout(guard);state="audio-error";el("phase").textContent="Ses çalınamadı";el("audioError").textContent="Ses ayarını ve Amerikan İngilizcesi sesini kontrol et; yeniden dene.";el("retry").hidden=false;};
 utterance.onend=()=>{if(token!==serial||state!=="listening")return;clearTimeout(guard);beginTimer();};
 utterance.onerror=fail;
 guard=setTimeout(()=>{fail();synth.cancel();},18000);
 try{synth.speak(utterance);}catch(e){fail();}
}
function beginTimer(){
 state="answering";el("answer").value="";el("phase").textContent="Şimdi yaz";el("timer").textContent="6.0";el("answer").focus({preventScroll:true});deadline=performance.now()+LIMIT;
 clock=setInterval(()=>{if(state!=="answering")return;const ms=deadline-performance.now();if(ms<=0){finishAnswer(true);return;}el("timer").textContent=(Math.ceil(ms/100)/10).toFixed(1);el("timer").classList.toggle("urgent",ms<2000);},50);
}
el("answer").addEventListener("beforeinput",e=>{if(state!=="answering")e.preventDefault();});
el("answer").addEventListener("input",()=>{
 if(state!=="answering"){return;}
 el("answer").value=el("answer").value.replace(/\D/g,"").slice(0,level);
 el("submit").disabled=!el("answer").value;
 if(el("answer").value.length===level)finishAnswer(false);
});
el("answer").addEventListener("keydown",e=>{if(e.key==="Enter"&&state==="answering"&&el("answer").value){e.preventDefault();finishAnswer(false);}});
function finishAnswer(expired){
 if(state!=="answering")return;clearInterval(clock);if(performance.now()>=deadline)expired=true;
 state="feedback";const value=el("answer").value;const n=questions[index];const ok=!expired&&value===String(n);
 if(expired)timeouts++;else if(ok)correct++;else wrong++;
 if(expired)el("timer").textContent="0.0";
 el("phase").textContent=ok?"Doğru!":expired?"Süre doldu":"Yanlış cevap";
 el("feedback").className="feedback "+(ok?"correct":"wrong");
 el("feedback").textContent="Doğru sayı: "+n.toLocaleString("tr-TR");
 el("answer").setAttribute("aria-invalid",!ok);
 el("submit").hidden=true;el("next").hidden=false;el("next").textContent=index+1===TOTAL?"Sonuç hazırlanıyor…":"Sonraki soru (otomatik)";nextTimer=setTimeout(advance,1500);
 el("liveScore").textContent=correct+" doğru · "+wrong+" yanlış · "+timeouts+" süre doldu";
}
function historyData(){try{const a=JSON.parse(localStorage.getItem(storeKey)||"[]");return Array.isArray(a)?a:[];}catch(e){return [];}}
function advance(){if(state!=="feedback")return;clearTimeout(nextTimer);index++;if(index===TOTAL)result();else newQuestion();}
function result(){
 el("answer").blur();
 stop();state="result";show("result");
 const score=Math.round(correct/TOTAL*100);
 el("score").textContent=score+"%";el("resultText").textContent=level+" basamak · "+TOTAL+" soru";
 el("correct").textContent=correct;el("wrong").textContent=wrong;el("timeout").textContent=timeouts;
 const data=historyData();data.unshift({date:new Date().toISOString(),level,correct,wrong,timeouts,total:TOTAL});
 try{localStorage.setItem(storeKey,JSON.stringify(data));el("saved").textContent="✓ Sonuç bu cihaza kaydedildi.";}
 catch(e){el("saved").textContent="Sonuç kaydedilemedi. Tarayıcı depolamasını kontrol et.";}
}
function history(){
 stop();state="history";show("history");const root=el("records");root.replaceChildren();
 const d=historyData();if(!d.length){root.textContent="Henüz tamamlanmış sınav yok.";return;}
 for(const r of d){const row=document.createElement("div");row.className="history-row";const left=document.createElement("div");left.textContent=r.level+" basamak · "+r.correct+"/"+r.total+" doğru";const sub=document.createElement("small");sub.textContent=new Date(r.date).toLocaleString("tr-TR")+" · "+r.wrong+" yanlış · "+r.timeouts+" süre doldu";left.appendChild(sub);const right=document.createElement("b");right.textContent=Math.round(r.correct/r.total*100)+"%";row.append(left,right);root.append(row);}
}
el("start").onclick=start;el("submit").onclick=()=>finishAnswer(false);el("next").onclick=advance;
el("retry").onclick=()=>{el("answer").focus({preventScroll:true});speak();};
el("nav").onclick=history;el("viewHistory").onclick=history;el("again").onclick=home;el("back").onclick=home;
el("quit").onclick=()=>{if(confirm("Sınavı bitirmek istiyor musun? Tamamlanmayan sınav kaydedilmez."))home();};
renderLevels();
