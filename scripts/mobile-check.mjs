import {appendFileSync, writeFileSync} from 'node:fs';
import {promisify} from 'node:util';
import {execFile,spawn} from 'node:child_process';
const run = promisify(execFile);
const server = spawn('python3',['-m','http.server','4173','--bind','127.0.0.1','--directory','dist'],{stdio:'ignore'});
function check(){
  const [lang,width,size] = location.search.slice(1).split(',');
  localStorage.clear();
  localStorage.setItem('app-language',lang);
  localStorage.setItem('onboarding-complete','1');
  localStorage.setItem('qadha-prayer-counts','{"fajr":12345}');
  history.replaceState({},'','/qadha');
  document.documentElement.style.fontSize = size+'px';
  setTimeout(()=>{
    const nav = [...document.querySelectorAll('nav.fixed li')];
    const controls = [...document.querySelectorAll('.balance-controls button')];
    const fits = el => {
      const r=el.getBoundingClientRect();
      return r.left>=-1 && r.right<=innerWidth+1 && r.width>=47.9 && r.height>=47.9 && el.scrollWidth<=el.clientWidth+1;
    };
    const ok = nav.length===5 && controls.length===15 && [...nav,...controls].every(fits)
      && document.documentElement.lang===lang && (lang!=='ar'||document.documentElement.dir==='rtl');
    parent.postMessage(JSON.stringify({ok,lang,width:innerWidth,size,nav:nav.length,controls:controls.length,
      failed:[...nav,...controls].filter(el=>!fits(el)).map(el=>[el.innerText,el.offsetWidth,el.offsetHeight,el.scrollWidth])}),location.origin);
  },1600);
}
writeFileSync('dist/check.html','<script>onmessage=e=>document.body.innerText=e.data</script><body><script>const f=document.createElement("iframe");f.width=location.search.split(",")[1];f.height=800;f.src="/"+location.search;document.body.append(f)</script>');
appendFileSync('dist/index.html','<script>('+check.toString()+')()</script>');
try {
  let failed=false;
  for (const lang of ['sv','ar','en','tr']) for (const [width,size] of [[360,16],[320,32]]) {
    const {stdout}=await run('google-chrome',['--headless','--disable-gpu','--hide-scrollbars','--virtual-time-budget=2600','--dump-dom','--window-size='+width+',800','http://127.0.0.1:4173/check.html?'+[lang,width,size]],{maxBuffer:3000000,timeout:20000});
    const result=stdout.match(/<body[^>]*>(\{.*?\})<\/body>/s)?.[1];
    console.log(lang,width,result?.slice(0,600));
    if(!result || !JSON.parse(result).ok) failed=true;
  }
  if(failed) process.exitCode=1;
} finally { server.kill(); }
