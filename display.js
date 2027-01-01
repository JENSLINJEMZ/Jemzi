// Fictional desktop recording. All text and state live on the canvas.
export const ramp = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)))
export function smooth(p, a, b) {
  const t = ramp(p, a, b)
  return t*t*(3-2*t)
}
const lime='#baff44', white='#f1f5fb', gray='#99aabb', orange='#ff793b'
const line='#344454', blue='#75d6ff', green='#8bfa50', paper='#090f15', bar='#141d27'
export function panel(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const c = canvas.getContext('2d')
  function box(x,y,w,h,color) {
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  function text(value,x,y,color='#e6f1e6',size=21) {
    c.fillStyle=color
    c.font='500 '+size+'px "IBM Plex Mono", monospace'
    c.fillText(value,x,y)
  }
  function ui(value,x,y,color=white,size=21,bold=false){
    c.fillStyle=color
    c.font=(bold?'bold ':'')+size+'px "Segoe UI",Arial,sans-serif'
    c.fillText(value,x,y)
  }
  return {canvas,c,box,text,ui}
}

export function codeScreen() {
  const {canvas,c,box,text,ui}=panel(720,1340)
  const gold='#ffcb49', violet='#ce98eb', sky='#46afff'
  box(0,0,720,1340,'#070c12')
  box(0,0,720,59,'#10151c')
  c.fillStyle='#169fff'
  c.fill(new Path2D('M17 22L23 17L35 27L49 12L59 16V45L49 49L35 34L23 44L17 39L29 30ZM38 30L49 38V22Z'))
  ui('engagement-lab',80,38,white,24,true)
  ui('⑂  main  ⌄',300,38,white,23)
  ui('•••      −      □      ×',519,38)
  box(0,58,720,2,line)
  box(0,60,266,782,'#0d1219')
  ui('EXPLORER',22,98,white,20,true)
  ui('•••',214,96,gray)
  box(0,114,266,38,bar)
  ui('⌄   ENGAGEMENT-LAB',12,141,white,20,true)
  const python=new Path2D('M5 10V5Q5 1 12 1T19 5V10Q19 13 15 13H8Q4 13 4 18H2Q-1 13 2 8H13V7H5Z')
  function py(x,y){
    c.save()
    c.translate(x,y)
    for(const color of [sky,gold]){
      c.fillStyle=color
      c.fill(python)
      box(8,4,2,2,paper)
      c.translate(23,26)
      c.rotate(Math.PI)
    }
    c.restore()
  }
  const files=[
    'recon/',' subfinder.txt',' httpx_live.txt',' nmap.xml','vulns/',' sqli/',' idor/',' auth/',
    '  bypass.py','  Xploit.py','  Hacking.py','  Scanning.py','scripts/',' admission.py',
    ' scan.py',' report.py','reports/',' target.md','docker/','README.md'
  ]
  for(const [x,i,n] of [[42,1,3],[42,5,7],[62,8,4],[42,13,3],[42,17,1]])box(x,154+i*34,1,n*34,line)
  files.forEach((path,i)=>{
    const name=path.trim(),x=38+(path.length-name.length)*20,y=179+i*34
    if(name==='bypass.py')box(0,y-26,266,34,'#413463')
    if(name.endsWith('/')){
      ui(['sqli/','idor/','docker/'].includes(name)?'›':'⌄',x-24,y,white,22)
      box(x,y-16,23,16,gold)
      box(x,y-20,11,6,gold)
    }else if(name.endsWith('.py'))py(x,y-21)
    else{
      box(x+2,y-19,17,21,name.endsWith('.md')?sky:gold)
      for(const dy of [14,10,6])box(x+5,y-dy,10,2,paper)
    }
    ui(name,x+33,y,white,22,name.endsWith('/'))
  })
  box(266,60,2,782,line)
  box(268,60,452,57,bar)
  box(268,60,213,57,paper)
  box(268,60,213,4,sky)
  py(288,75)
  py(498,75)
  ui('bypass.py   ×',322,96,white,22)
  ui('Xploit.py   ×',534,96,gray,22)
  ui('vulns  ›  auth  ›  bypass.py',285,147,'#bbcad9',21)
  const source=[
    'from pathlib import Path','import json','','# Engagement summary',
    'def report(items):','    summary = {','        "high": 2,','        "medium": 3,','        "low": 2',
    '    }','','    for item in items:', '        title = item["name"]','        print(title)',
    '    return summary','','# Render saved results','root = Path("reports")','file = root / "audit.json"',
    'data = file.read_text()','items = json.loads(data)','','result = report(items)',
    'print(result)'
  ]
  box(268,785,452,28,'#192432')
  for(const [x,y,h] of [[328,301,273],[378,328,80],[378,490,54]])box(x,y,1,h,line)
  source.forEach((row,i)=>{
    const y=185+i*27
    text(String(i+1).padStart(2),281,y,i===23?white:gray,19)
    let x=328
    for(const word of row.split(/(#.*|".*?"|\b\w+\b)/).filter(Boolean)){
      const color=word.startsWith('#')?'#8ac980':word.startsWith('"')?'#ffbf83':
        /^(def|import|from|return|for|in)$/.test(word)?violet:
        /^(Path|print|report|read_text|loads)$/.test(word)?'#ffec92':/^\d+$/.test(word)?green:blue
      text(word,x,y,color,21)
      x+=c.measureText(word).width
    }
  })
  box(709,158,10,183,'#34404b')
  box(0,842,720,2,line)
  ui('TERMINAL',24,881,white,21,true)
  ui('OUTPUT       TASKS',180,881,gray,21)
  ui('＋     ⌄     •••     ×',518,881,white,23)
  box(24,893,112,3,sky)
  box(0,1297,720,43,'#11223b')
  ui('⑂  main      ↻     ⊗ 0   △ 0',18,1326,white,20)
  ui('Ln 24, Col 14     UTF-8     Python   3.12',356,1326,white,19)
  const command='python scripts/scan.py -t target.com'
  const log=['Reconnaissance','Loading endpoints','Reviewing session log','Checking responses','Generating report']
  let last
  let start
  function paint(time){
    if(!time)start=undefined
    else start??=time
    const t=time?(time-start)%6.5:6
    const count=Math.min(command.length,Math.floor(t*36))
    const step=Math.min(log.length,Math.floor((t-1)*1.6))
    const frame=count+step
    if(frame===last)return false
    last=frame
    box(0,899,720,398,'#060c12')
    text('jemz@arch',22,933,green,25)
    text('~/engagement-lab',172,933,'#8daeff',25)
    text('$',22,969,green,25)
    text(command.slice(0,count),52,969,white,25)
    if(step<0)box(53+count*15,948,12,25,green)
    log.forEach((label,i)=>{
      if(i>step)return
      const y=1013+i*37
      text('[+]',22,y,'#ffe395',25)
      text(label+'...',83,y,white,25)
      text(i<step?'✓':'…',621,y,i<step?green:gold,27)
    })
    if(step===log.length){
      text('[✓] Done. Report: reports/target.md',22,1206,green,25)
      text('jemz@arch',22,1254,green,25)
      text('~/engagement-lab',172,1254,'#8daeff',25)
      text('$',22,1285,green,25)
      box(53,1265,12,24,green)
    }
    return true
  }
  paint()
  return {canvas,paint}
}

export function desktop() {
  const {canvas,c,text,box,ui}=panel(2100,900)
  const mockSession=Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('')
  const pointer=new Path2D('M0 0L2 40L12 29L20 46L29 42L21 25L36 25Z')
  function tab(label,x,y,w,selected=false){
    if(selected){
      box(x,y,w,43,bar)
      box(x,y+40,w,3,orange)
    }
    ui(label,x+18,y+29,white,23,selected)
  }
  function button(label,x,w,fill='#293443'){
    c.beginPath()
    c.roundRect(x,146,w,43,6)
    c.fillStyle=fill
    c.fill()
    c.strokeStyle='#c9e2ff45'
    c.lineWidth=2
    c.stroke()
    c.textAlign='center'
    ui(label,x+w/2,175,white,22,true)
    c.textAlign='left'
  }
  function toolbar(repeater,p){
    box(0,0,2100,900,paper)
    box(0,0,2100,52,bar)
    box(21,8,36,36,'#ff631a')
    c.fillStyle=white
    c.fill(new Path2D('M39 12L29 28H40L35 41L50 23H39L48 12Z'))
    ui('Burp Suite Professional v2025.10.3  –  Engagement Target  (JEMZ)',73,35,white,25,true)
    ui('Local simulation',1703,34,gray)
    ui('−       □       ×',1920,35,white,25)
    const tabs=['Dashboard','Target','Proxy','Intruder','Repeater','Sequencer','Decoder','Comparer','Logger','Organizer','Extensions']
    tabs.forEach((label,i)=>tab(label,12+i*157,52,157,i===(repeater?4:2)))
    box(0,95,2100,2,line)
    if(repeater){
      tab('1    ×',12,97,105,true)
      ui('＋',138,126,gray)
      button('Send',20,135,p>=38&&p<39?'#ff9548':'#da560e')
      button('Cancel',172,146)
      ui('‹       ›',366,176,gray,28)
    }else{
      if(p>=29)box(640,92,157,3,orange)
      tab('Intercept',12,97,163)
      tab('HTTP history',175,97,190,true)
      tab('WebSockets history',365,97,277)
      tab('Proxy settings',642,97,208)
      button('Intercept is on',20,222,'#0665e6')
      button('Forward',260,205)
      button('Drop',483,205)
      button('Action   ⌄',706,205)
      button('Open browser',929,220)
    }
    box(0,139,2100,2,line)
    ui('Target: https://target.com',1518,176,white,23,true)
    ui('✎     │    HTTP/1.1     ?',1837,176,white,23)
  }
  function history(){
    const columns=[26,158,336,834,977,1130,1312]
    const rows=[
      ['#','Method','URL','Status','Length','MIME type','Comment'],
      [1854,'GET','/',200,'9,428','HTML','–'],
      [1855,'GET','/assets/app.js',200,'184,221','script','–'],
      [1856,'POST','/api/auth/login',200,'1,562','JSON','Login request'],
      [1857,'GET','/api/user/profile',200,'894','JSON','Authenticated'],
      [1858,'GET','/api/admin/users',403,'721','JSON','Restricted'],
      [1859,'POST','/api/user/update',200,'1,302','JSON','–']
    ]
    rows.forEach((row,i)=>{
      const y=201+i*31
      box(10,y,1524,31,i===3?'#bb480e':!i?bar:i%2?paper:'#0e161e')
      row.forEach((s,j)=>{
        if(i===0&&j)box(columns[j]-18,y,2,31,line)
        if(!i)ui(s,columns[j],y+23,white,21,true)
        else text(s,columns[j],y+23,s===403?'#ff6556':white,21)
      })
    })
  }
  function inspector(p){
    function section(y,h,label){
      box(1546,y,544,h,line)
      box(1548,y+2,540,h-4,paper)
      ui(label,1565,y+30,white,24,true)
      ui('×',2047,y+29,gray)
    }
    section(200,254,'Inspector')
    const names=['Request attributes','Request query parameters','Request body parameters','Request cookies','Request headers','Response headers']
    names.forEach((s,i)=>{
      const y=240+i*35
      box(1560,y,516,32,bar)
      ui(s,1575,y+24)
      ui('('+[2,0,2,0,6,2][i]+')   ›',2002,y+24)
    })
    section(464,170,'Scan & Analysis')
    const percent=Math.round(78+22*ramp(p,26,39))
    const ready=percent===100
    const checks=['Active scan','Passive scan','Report']
    checks.forEach((s,i)=>{
      const y=528+i*34
      ui('✓    '+s,1574,y)
      ui(['Complete','Enabled',ready?'Ready':'Running…  '+percent+'%'][i],1898,y,i===2&&!ready?'#ffd1aa':green,21,true)
    })
    box(1575,609,486,10,line)
    box(1575,609,Math.round(486*percent/100),10,ready?green:orange)
    section(644,246,'Findings (7)')
    const colors=['#f45432','#ffb119','#3382ec']
    const levels=['High','Medium','Low']
    levels.forEach((s,i)=>{
      const x=1572+i*167
      box(x,693,34,30,colors[i])
      ui([2,3,2][i],x+10,716,white,21,true)
      ui(s,x+46,716,white,22,true)
    })
    const findings=['Session expiry','Access controls','Cookie settings','Response headers']
    findings.forEach((s,i)=>{
      c.beginPath()
      c.arc(1584,754+36*i,8,0,Math.PI*2)
      c.fillStyle=colors[Math.floor(i/2)]
      c.fill()
      ui(s,1609,762+36*i,white,22)
    })
  }
  function editors(repeater,received,typed){
    const y=repeater?200:420
    for(const x of [10,776]){
      box(x,y,758,748-y,line)
      box(x+2,y+2,754,744-y,paper)
      ui(x===10?'Request':'Response',x+16,y+29,white,24,true)
      ui('×',x+712,y+26,gray)
      tab('Pretty',x+2,y+33,112,true)
      tab('Raw',x+114,y+33,92)
      tab('Hex',x+206,y+33,90)
      if(x>10)tab('Render',x+296,y+33,121)
      ui('↵     ···     ⛶',x+605,y+62,gray)
      box(x+2,y+76,754,2,line)
      box(x+53,y+78,2,(repeater?615:668)-y,line)
      if(repeater)box(x+2,693,754,53,bar)
    }
    const request=['POST /api/auth/login HTTP/1.1','Host: target.com','User-Agent: Mozilla/5.0 (X11; Linux x86_64)',
      'Content-Type: application/json','Content-Length: 54','Accept: application/json','Origin: https://target.com',
      '{','  "email": "admin@target.com",','  "password": "'+typed+'"','}']
    const response=['HTTP/1.1 200 OK','Content-Type: application/json','Set-Cookie: session='+mockSession+';',
      '  HttpOnly; Secure','{','  "status": "success",','  "user": {','    "id": 1,',
      '    "email": "admin@target.com",','    "role": "admin",','    "access": "full"','  } }']
    const size=repeater?25:19
    const step=repeater?33:20
    for(const [x,lines] of [[10,request],[776,response]]){
      const reply=x===776
      if(repeater&&reply&&!received)continue
      lines.forEach((s,i)=>{
        const top=y+98+i*step+(repeater?14:0)
        text(String(i+1).padStart(2),x+10,top,gray,size-2)
        const colon=s.indexOf(': ')
        if(i===0)text(s,x+68,top,reply?'#74e6d1':blue,size)
        else if(colon<0)text(s,x+68,top,white,size)
        else{
          const field=s.trimStart().startsWith('"')
          text(s.slice(0,colon+1),x+68,top,field?(reply?green:'#ffe16c'):blue,size)
          const left=x+68+(colon+2)*size*.6
          const valueColor=s.startsWith('Set-Cookie:')?'#ffe16c':field?green:white
          text(s.slice(colon+2),left,top,valueColor,size)
          if(repeater&&!reply&&i===9&&!received)box(left+(typed.length+1)*15,top-22,3,28,lime)
        }
      })
      if(repeater)ui(x===10?'Search request':'200 OK      42 ms      1,562 bytes',x+22,726,x===10?gray:green,21)
    }
  }
  function events(p){
    box(10,754,1524,136,line)
    box(12,756,1520,132,paper)
    box(12,756,1520,34,bar)
    ui('Event log',26,781,white,21,true)
    box(15,787,134,3,orange)
    ui('Search        Collaborator',187,781,gray)
    const entries=['Loaded 1,859 history items','POST /api/auth/login  ·  200 OK',
      'Response received in 42 ms','Workspace ready']
    if(p>=29)entries.push('Sent item #1856 to Repeater')
    if(p>=38)entries.push('Request sent')
    if(p>=39)entries.push('Response received  ·  200 OK')
    entries.slice(-4).forEach((s,i)=>{
      const y=812+i*23
      text('[10:42:'+String(17+entries.length+i)+']',25,y,gray,19)
      text('[i]',174,y,blue,19)
      text(s,229,y,i===3?green:white,19)
    })
  }
  function menu(hovered){
    c.shadowColor='#000b'
    c.shadowBlur=30
    box(622,311,388,212,'#293440')
    c.shadowBlur=0
    if(hovered)box(627,410,378,51,'#375b86')
    const options=['Copy URL','Add comment','Send to Repeater','Highlight                         ›']
    options.forEach((s,i)=>ui(s,652,349+48*i,white,23,i===2))
    box(638,405,356,1,'#59616c')
  }
  const original='admin@123',demo="' OR 1=1--"
  let lastFrame
  function paint(progress) {
    const p=Math.min(39,Math.max(25,Math.round(progress*24)/24))
    if(lastFrame===p)return false
    lastFrame=p
    const repeater=p>=31,received=p>=39
    const typed=p<34.5
      ?original.slice(0,Math.round(original.length*(1-ramp(p,32.15,34.1))))
      :demo.slice(0,Math.round(demo.length*ramp(p,34.5,37.1)))
    toolbar(repeater,p)
    if(!repeater)history()
    editors(repeater,received,typed)
    inspector(p)
    events(p)
    if(p>=26.6&&p<29)menu(p>=27.9)
    const caret=303+typed.length*15
    const x=530+92*smooth(p,25,26)+192*smooth(p,26.7,28.1)-96*smooth(p,29,30.8)
      +(caret-718)*smooth(p,31,32)+(78-caret)*smooth(p,37.3,38)
    const y=284+26*smooth(p,25,26)+125*smooth(p,26.7,28.1)-362*smooth(p,29,30.8)+542*smooth(p,31,32)-450*smooth(p,37.3,38)
    c.save()
    c.translate(x,y)
    c.fillStyle=white
    c.strokeStyle='#080b0d'
    c.lineWidth=3
    c.stroke(pointer)
    c.fill(pointer)
    c.restore()
    return true
  }
  paint(0)
  return {canvas,paint}
}
