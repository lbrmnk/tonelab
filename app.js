const APP_VERSION="1.0.3";const $=id=>document.getElementById(id);let ctx,stream,analyser,raf,lastPitch=null,lastSpectrogramAt=0,spectrogramSize="";const names=["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"];
function noteFor(f,ref){let m=69+12*Math.log2(f/ref),n=Math.round(m);return{name:names[(n%12+12)%12],oct:Math.floor(n/12)-1,cents:(m-n)*100,target:ref*2**((n-69)/12)}}
function needle(c){let el=$("needle"),g=el.getContext("2d"),w=el.width,h=el.height,x=w/2,y=h*.88,r=Math.min(w*.43,h*1.35);g.clearRect(0,0,w,h);g.lineWidth=18;g.lineCap="round";g.strokeStyle="#2b3d49";g.beginPath();g.arc(x,y,r,Math.PI,2*Math.PI);g.stroke();for(let [a,b,col] of [[-50,-8,"#e5a354"],[-8,8,"#57e0b3"],[8,50,"#e5a354"]]){g.strokeStyle=col;g.beginPath();g.arc(x,y,r,Math.PI+(a+50)/100*Math.PI,Math.PI+(b+50)/100*Math.PI);g.stroke()}if(c!==null){let a=Math.PI+(Math.max(-50,Math.min(50,c))+50)/100*Math.PI;g.strokeStyle="#fff";g.lineWidth=5;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*(r-35),y+Math.sin(a)*(r-35));g.stroke();g.fillStyle="#57e0b3";g.beginPath();g.arc(x,y,9,0,7);g.fill()}}
function yin(b,sr){let half=b.length/2,min=Math.max(2,Math.floor(sr/10000)),max=Math.min(half-1,Math.floor(sr/20)),d=new Float32Array(max+1),c=new Float32Array(max+1),sum=0;for(let t=min;t<=max;t++){let s=0;for(let i=0;i<half;i++){let v=b[i]-b[i+t];s+=v*v}d[t]=s;sum+=s;c[t]=sum?d[t]*t/sum:1}let t=-1;for(let i=min;i<=max;i++)if(c[i]<.15){while(i+1<=max&&c[i+1]<c[i])i++;t=i;break}if(t<0)return null;let a=Math.max(min,t-1),z=Math.min(max,t+1),den=2*(2*c[t]-c[z]-c[a]),shift=den?(c[z]-c[a])/den:0;return{f:sr/(t+Math.max(-1,Math.min(1,shift))),q:1-c[t]}}
function drawSpectrum(data,sr,maxHz){let el=$("fft"),g=el.getContext("2d"),dpr=devicePixelRatio||1,w=el.clientWidth,h=el.clientHeight;if(el.width!==w*dpr||el.height!==h*dpr){el.width=w*dpr;el.height=h*dpr}g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);let l=38,r=8,t=8,bot=24,pw=w-l-r,ph=h-t-bot;g.strokeStyle="#263b48";g.fillStyle="#91a4b2";g.font="10px monospace";for(let f of [20,50,100,200,500,1000,2000,5000,10000,20000].filter(v=>v<=maxHz)){let x=l+Math.log(f/20)/Math.log(maxHz/20)*pw;g.beginPath();g.moveTo(x,t);g.lineTo(x,t+ph);g.stroke();g.fillText(f>=1000?f/1000+"k":f,x-8,h-7)}for(let db=-80;db<=0;db+=20){let y=t-db/80*ph;g.beginPath();g.moveTo(l,y);g.lineTo(l+pw,y);g.stroke();g.fillText(db,3,y+3)}g.beginPath();g.strokeStyle="#57e0b3";g.lineWidth=2;for(let x=0;x<pw;x++){let f=20*(maxHz/20)**(x/pw),i=Math.round(f/(sr/2)*(data.length-1)),v=Math.max(-80,Math.min(0,data[i]??-80)),y=t-v/80*ph;x?g.lineTo(l+x,y):g.moveTo(l+x,y)}g.stroke()}

function drawSpectrogram(data,sr,maxHz){
  const el=$("spectrogram"),dpr=Math.min(devicePixelRatio||1,2),w=Math.max(1,Math.floor(el.clientWidth*dpr)),h=Math.max(1,Math.floor(el.clientHeight*dpr));
  if(!el.clientWidth||!el.clientHeight)return;
  if(el.width!==w||el.height!==h){el.width=w;el.height=h;spectrogramSize=w+"x"+h;}
  const g=el.getContext("2d");
  g.drawImage(el,0,0,w,h-1,0,1,w,h-1);
  const row=g.createImageData(w,1),minHz=20;
  const stops=[[0,8,15,35],[.25,15,58,105],[.5,0,174,190],[.72,53,218,126],[.88,245,218,74],[1,255,86,55]];
  for(let x=0;x<w;x++){
    const f=minHz*Math.pow(maxHz/minHz,x/Math.max(1,w-1));
    const bin=Math.max(0,Math.min(data.length-1,Math.round(f/(sr/2)*(data.length-1))));
    const db=Math.max(-90,Math.min(0,data[bin]??-90)),v=(db+90)/90;
    let a=stops[0],b=stops[stops.length-1];
    for(let i=1;i<stops.length;i++)if(v<=stops[i][0]){a=stops[i-1];b=stops[i];break;}
    const t=(v-a[0])/(b[0]-a[0]||1),p=x*4;
    row.data[p]=Math.round(a[1]+(b[1]-a[1])*t);
    row.data[p+1]=Math.round(a[2]+(b[2]-a[2])*t);
    row.data[p+2]=Math.round(a[3]+(b[3]-a[3])*t);
    row.data[p+3]=255;
  }
  g.putImageData(row,0,0);
}

function drawWave(data){let el=$("wave"),g=el.getContext("2d"),dpr=devicePixelRatio||1,w=el.clientWidth,h=el.clientHeight;if(el.width!==w*dpr||el.height!==h*dpr){el.width=w*dpr;el.height=h*dpr}g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);g.strokeStyle="#263b48";g.beginPath();g.moveTo(0,h/2);g.lineTo(w,h/2);g.stroke();g.strokeStyle="#57e0b3";g.lineWidth=2;g.beginPath();for(let x=0;x<w;x++){let y=h/2-(data[Math.floor(x/w*data.length)]||0)*h*.43;x?g.lineTo(x,y):g.moveTo(x,y)}g.stroke()}
function frame(){if(!analyser)return;let n=analyser.fftSize,time=new Float32Array(n),freq=new Float32Array(analyser.frequencyBinCount);analyser.getFloatTimeDomainData(time);analyser.getFloatFrequencyData(freq);let rms=Math.sqrt(time.reduce((s,v)=>s+v*v,0)/n),p=rms>.003?yin(time,ctx.sampleRate):null;if(p&&p.q>.55&&p.f>=20&&p.f<=20000){lastPitch=p;let v=noteFor(p.f,+$("ref").value);$("note").textContent=v.name+v.oct;$("hz").textContent=p.f.toFixed(1);$("cents").textContent=(v.cents>0?"+":"")+v.cents.toFixed(1)+" cent · "+(Math.abs(v.cents)<=5?"SPRÁVNĚ":v.cents>0?"PŘEVÝŠENO":"PODLADĚNO");$("cents").style.color=Math.abs(v.cents)<=5?"#57e0b3":"#f1ad5b";$("target").textContent=v.target.toFixed(2)+" Hz";$("octave").textContent=v.oct;$("confidence").textContent=Math.round(p.q*100)+" %";needle(v.cents)}else{$("note").textContent="—";$("hz").textContent="—";$("cents").textContent="Čekám na čistý tón";$("target").textContent="—";$("octave").textContent="—";$("confidence").textContent="—";needle(null)}$("level").textContent=(20*Math.log10(Math.max(rms,1e-6))).toFixed(0)+" dBFS";$("rate").textContent=(ctx.sampleRate/1000).toFixed(1)+" kHz";if(!$("spectrum").classList.contains("hidden")){const maxHz=+$("range").value;drawSpectrum(freq,ctx.sampleRate,maxHz);if(performance.now()-lastSpectrogramAt>45){drawSpectrogram(freq,ctx.sampleRate,maxHz);lastSpectrogramAt=performance.now()}let peak=-Infinity,ix=0;for(let i=1;i<freq.length;i++)if(freq[i]>peak){peak=freq[i];ix=i}$("peak").textContent=(ix*ctx.sampleRate/(2*freq.length)).toFixed(1)+" Hz"}if(!$("scope").classList.contains("hidden"))drawWave(time);raf=requestAnimationFrame(frame)}
$("start").addEventListener("click",async()=>{
  const button=$("start");
  button.disabled=true;
  $("status").textContent="● ŽÁDÁM O PŘÍSTUP K MIKROFONU";
  $("status").style.color="#f1ad5b";
  try{
    if(!window.isSecureContext)throw new Error("Mikrofon vyžaduje zabezpečené HTTPS připojení.");
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw new Error("Tento prohlížeč neposkytuje přístup k mikrofonu. Otevři aplikaci v Chrome.");
    stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
    const AudioContextClass=window.AudioContext||window.webkitAudioContext;
    if(!AudioContextClass)throw new Error("Prohlížeč nepodporuje Web Audio API.");
    ctx=new AudioContextClass();
    await ctx.resume();
    analyser=ctx.createAnalyser();
    analyser.fftSize=8192;
    lastSpectrogramAt=0;
    analyser.smoothingTimeConstant=.18;
    ctx.createMediaStreamSource(stream).connect(analyser);
    $("stop").disabled=false;
    $("status").textContent="● MIKROFON AKTIVNÍ";
    $("status").style.color="#57e0b3";
    frame();
  }catch(e){
    stream?.getTracks().forEach(t=>t.stop());
    stream=null;
    if(ctx&&ctx.state!=="closed")await ctx.close().catch(()=>{});
    ctx=analyser=null;
    button.disabled=false;
    $("status").textContent="● CHYBA MIKROFONU";
    $("status").style.color="#ff6b70";
    alert("Mikrofon se nepodařilo spustit: "+(e.message||e.name));
  }
});
$("stop").onclick=()=>{cancelAnimationFrame(raf);stream?.getTracks().forEach(t=>t.stop());ctx?.close();stream=ctx=analyser=null;$("start").disabled=false;$("stop").disabled=true;$("status").textContent="● MIKROFON VYPNUTÝ";$("status").style.color="";};
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".view").forEach(x=>x.classList.toggle("hidden",x.id!==b.dataset.view));if(analyser)frame()});window.addEventListener("pagehide",()=>$("stop").click());$("range").addEventListener("change",()=>{const el=$("spectrogram");el.getContext("2d").clearRect(0,0,el.width,el.height)});needle(null);$("appVersion")&&($("appVersion").textContent="v"+APP_VERSION);
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(console.warn));