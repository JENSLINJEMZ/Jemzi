// Fictional desktop recording. All text and state live on the canvas.
export const ramp = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)))
export function smooth(p, a, b) {
  const t = ramp(p, a, b)
  return t*t*(3-2*t)
}
const lime = '#c2ff29', white = '#e6f1e6', gray = '#93a49b', orange = '#ff8a44'
export function panel(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const c = canvas.getContext('2d')
  function box(x,y,w,h,color) {
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  function text(value,x,y,color=white,size=21) {
    c.fillStyle=color
    c.font='500 '+size+'px "IBM Plex Mono", monospace'
    c.fillText(value,x,y)
  }
  return {canvas,c,box,text}
}

export function codeScreen() {
  const {canvas,box,text}=panel(600,1060)
  box(0,0,600,1060,'#09110e')
  text('◆   JEMZ    /    city.js',22,40,lime,23)
  box(0,62,600,2,'#517040')
  const code=[
    'const scene = new Scene()','const light = new PointLight(0xbeff00)',
    'scene.add(light)','', 'function render(time) {','  requestAnimationFrame(render)',
    '  camera.position.z = path.at(time)','  scene.rotation.y += delta','  renderer.render(scene, camera)','}',
    '', 'const city = new Group()', 'for (const block of blocks) {','  const mesh = makeTower(block)',
    '  city.add(mesh)', '}', 'scene.add(city)', '', 'const path = getCameraPath()', 'render(0)'
  ]
  for(let i=0;i<36;i++){
    text(String(i+1).padStart(2),16,98+26*i,gray,16)
    text(code[i%code.length],60,98+26*i,[lime,'#93dec2',white,'#ffc271'][i%4],20)
  }
  return canvas
}

export function desktop() {
  const {canvas,c,text,box}=panel(2100,900)
  const line='#48505a', muted='#b7bdc6', blue='#87cdfd', mint='#83e2bd'
  const paper='#191d22', bar='#30343b', active='#ff773a'
  const pointer=new Path2D('M0 0L2 40L12 29L20 46L29 42L21 25L36 25Z')
  function ui(value,x,y,color=white,size=21,bold=false){
    c.fillStyle=color
    c.font=(bold?'bold ':'')+size+'px "Segoe UI",Arial,sans-serif'
    c.fillText(value,x,y)
  }
  function tab(label,x,y,w,selected){
    if(selected){
      box(x,y,w,49,bar)
      box(x,y+46,w,3,active)
    }
    ui(label,x+17,y+32,selected?white:muted,22,selected)
  }
  function button(label,x,y,w,fill=bar){
    c.fillStyle=fill
    c.beginPath()
    c.roundRect(x,y,w,44,6)
    c.fill()
    ui(label,x+19,y+30,fill===active?'#151619':white,21,true)
  }
  function postman(){
    box(1500,0,600,900,'#171819')
    box(1500,0,5,900,'#080b0d')
    c.beginPath()
    c.arc(1543,28,18,0,Math.PI*2)
    c.fillStyle='#ff6a35'
    c.fill()
    ui('↗',1533,36,white,22,true)
    ui('Postman',1574,36,white,23,true)
    ui('Workspaces  ˅',1733,36,muted)
    ui('−     □     ×',1960,36,muted)
    box(1505,57,595,51,'#222426')
    ui('GET',1531,91,mint,18,true)
    ui('Dashboard   ×',1582,91)
    box(1521,57,201,3,active)
    ui('POST',1742,91,'#ffce7d',18,true)
    ui('Login',1804,91,muted)
    ui('＋',1925,91,muted)
    ui('Collections   /   Admin   /   Dashboard',1532,155,white,23,true)
    box(1529,184,440,51,'#2b2d31')
    ui('GET  ˅',1544,217,mint,20,true)
    text('/api/admin/dashboard',1641,217,white,22)
    button('Send',1978,187,95,'#146fcf')
    ui('Params      Headers      Body      Scripts',1532,290,muted,22)
    box(1531,305,76,3,active)
    ui('Query Params',1532,351,white,21,true)
    box(1532,368,538,2,line)
    ui('Key',1583,401,muted)
    ui('Value',1801,401,muted)
    box(1532,416,538,1,line)
    ui('☑',1540,454,blue,23)
    text('view',1581,454)
    text('overview',1801,454)
    box(1505,499,595,3,line)
    ui('Body      Headers',1533,544)
    ui('200 OK',1801,544,mint,20,true)
    ui('34 ms    216 B',1919,544,muted,19)
    box(1532,558,51,3,active)
    ui('JSON   ˅       Preview',1532,608,muted)
    const rows=['{','  "page": "dashboard",','  "mode": "preview",','  "login": "/login",','  "status": "online"','}']
    rows.forEach((s,i)=>{
      text(i+1,1532,657+i*36,gray,19)
      text(s,1581,657+i*36,i>0&&i<5?mint:white,23)
    })
  }
  function history(selected){
    tab('Intercept',10,104,145,false)
    tab('HTTP history',155,104,186,true)
    tab('WebSockets history',341,104,248,false)
    tab('Proxy settings',589,104,195,false)
    box(14,165,1472,44,'#24292f')
    ui('Filter   ˅      All requests',35,195,muted)
    ui('Search history…',1257,195,gray)
    const columns=[23,117,411,586,966,1122,1291]
    const titles=['#','Host','Method','URL','Status','Length','MIME type']
    box(0,222,1500,43,bar)
    titles.forEach((s,i)=>ui(s,columns[i],252,muted,21,true))
    const paths=['/dashboard','/api/status','/api/admin/login','/api/admin/dashboard','/api/notifications']
    paths.forEach((path,i)=>{
      const y=265+42*i
      const focus=i===(selected?2:0)
      box(0,y,1500,42,focus?'#37537a':i%2?'#232830':paper)
      const row=[186+i,'studio.test',i===2?'POST':'GET',path,200,[1930,251,188,216,342][i],i===0?'HTML':'JSON']
      row.forEach((s,j)=>text(s,columns[j],y+29,j===2?i===2?orange:mint:focus?white:muted,22))
    })
    for(const x of columns.slice(1))box(x-16,222,1,253,line)
  }
  function editors(repeater,selected,granted,typed){
    const y=repeater?228:490
    for(const x of [0,750]){
      box(x,y,750,349+(repeater?262:0),paper)
      box(x,y,750,50,'#272c32')
      ui(x?'Response':'Request',x+22,y+34,white,24,true)
      ui('⋯',x+689,y+34,muted,28)
      tab('Pretty',x+8,y+50,110,true)
      tab('Raw',x+118,y+50,93,false)
      tab('Hex',x+211,y+50,87,false)
      if(x)tab('Render',x+298,y+50,124,false)
      box(x,y+99,750,1,line)
      box(x+59,y+100,1,741-y,line)
      box(x,839,750,2,line)
      ui('⌕   Search',x+24,879,gray)
      if(!x||!granted)ui('‹      ›',x+645,879,muted)
    }
    box(747,y,3,900-y,line)
    const request=[selected?'POST /api/admin/login HTTP/2':'GET /dashboard HTTP/2','Host: studio.test','Accept: application/json']
    if(repeater)request.push('X-Scene: preview','','')
    const response=['HTTP/2 200 OK','Content-Type: application/json','X-Scene: preview']
    for(const [x,rows] of [[0,request],[750,response]]){
      if(x&&repeater&&!granted)continue
      rows.forEach((s,i)=>{
        const top=y+139+i*40
        text(i+1,x+21,top,gray,20)
        text(s,x+79,top,i?blue:mint,repeater?27:24)
      })
    }
    if(!repeater)return
    box(62,545,683,44,'#223036')
    text('login=',78,576,white,28)
    text(typed,179,576,lime,28)
    if(!granted)box(180+typed.length*16.8,550,3,32,lime)
    if(granted){
      text(4,771,487,gray,20)
      text(5,771,527,gray,20)
      text('{',829,527,white,27)
      text(6,771,572,gray,20)
      text('  "status":',829,572,blue,25)
      c.shadowColor='#b1ff1b66'
      c.shadowBlur=14
      text('"ACCESS GRANTED"',1000,572,lime,34)
      c.shadowBlur=0
      text(',',1332,572,white,26)
      text(7,771,617,gray,20)
      text('  "next": "binary_city"',829,617,mint,25)
      text(8,771,660,gray,20)
      text('}',829,660,white,27)
      ui('200 OK      42 ms      188 bytes',1118,880,mint,20,true)
    }
  }
  function menu(hovered){
    c.shadowColor='#000b'
    c.shadowBlur=30
    box(626,392,388,212,'#383d46')
    c.shadowBlur=0
    if(hovered)box(631,491,378,51,'#446893')
    const options=['Copy URL','Add comment','Send to Repeater','Highlight                         ›']
    options.forEach((s,i)=>{
      ui(s,656,430+48*i,white,23,i===2)
    })
    box(642,486,356,1,'#59616c')
  }
  let lastFrame
  function paint(progress) {
    const p=Math.min(39,Math.max(25,Math.round(progress*24)/24))
    if(lastFrame===p)return false
    lastFrame=p
    const selected=p>=26, repeater=p>=31, granted=p>=39
    const typed='jemz.preview'.slice(0,Math.floor(12*ramp(p,32,37.3)))
    box(0,0,1500,900,'#20242a')
    box(0,0,1500,54,bar)
    box(17,12,30,30,active)
    ui('ϟ',26,37,white,27,true)
    ui('Burp Suite Professional',62,36,white,23,true)
    ui('Project     Proxy     Repeater     Window     Help',375,36,muted,20)
    ui('Local simulation',1200,36,muted,20)
    ui('−    □    ×',1380,36,muted)
    const tabs=['Dashboard','Target','Proxy','Intruder','Repeater','Sequencer','Decoder','Comparer','Logger','Extensions']
    tabs.forEach((s,i)=>tab(s,10+i*148,54,148,i===(repeater?4:2)))
    if(p>=29&&!repeater)box(603,99,148,4,active)
    if(repeater){
      tab('1    ×',11,104,105,true)
      ui('＋',137,138,muted)
      button('Send',20,169,116,p>=38&&!granted?'#ffad7a':active)
      button('Cancel',153,169,121)
      ui('‹       ›',314,199,muted,25)
      ui('Target    studio.test',1185,199,muted,22)
    }else history(selected)
    editors(repeater,selected,granted,typed)
    if(p>=26.6&&p<29)menu(p>=27.9)
    const x=486+138*smooth(p,25,26)+218*smooth(p,26.7,28.1)-179*smooth(p,29,30.8)-484*smooth(p,31,32)+typed.length*16.8-300*smooth(p,37.3,38)
    const y=305+65*smooth(p,25,26)+137*smooth(p,26.7,28.1)-425*smooth(p,29,30.8)+503*smooth(p,31,32)-390*smooth(p,37.3,38)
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
  postman()
  paint(0)
  return {canvas,paint}
}
