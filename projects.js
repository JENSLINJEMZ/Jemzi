export const stops=[60,68,76,84]

export function projectSigns(stop,seek){
  const links=Array.from(document.querySelectorAll('.work a'))
  const modal=document.querySelector('dialog')
  const district=document.querySelector('.district')
  const state={links,focus:0,selected:0,index:0}
  let opened=false
  links.forEach((a,i)=>{
    a.dataset.number='0'+(i+1)
    a.onclick=e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!document.body.classList.contains('immersive'))return
      e.preventDefault()
      stop()
      state.selected=i
      modal.querySelector('.eyebrow').textContent=a.querySelector('small').textContent
      modal.querySelector('h2').textContent=a.querySelector('strong').textContent
      modal.querySelector('p').textContent=a.dataset.description
      modal.querySelector('a').href=a.href
      opened=true
      modal.showModal()
    }
  })
  modal.querySelector('button').onclick=()=>modal.close()
  modal.onclick=e=>{if(e.target===modal&&!modal.matches(':hover'))modal.close()}
  modal.onclose=()=>{opened=false}
  function step(dir){
    seek(stops[(state.index+dir+stops.length)%stops.length])
  }
  district.firstElementChild.onclick=()=>step(-1)
  district.lastElementChild.onclick=()=>step(1)
  state.update=(p,dt,still)=>{
    state.index=stops.findLastIndex(stop=>p>=stop-4)
    if(state.index<0)state.index=0
    const label='0'+(state.index+1)+' / 04'
    if(district.children[1].textContent!==label)district.children[1].textContent=label
    const target=Number(opened&&!still)
    state.focus+=(target-state.focus)*(1-Math.exp(-dt*6))
  }
  return state
}
