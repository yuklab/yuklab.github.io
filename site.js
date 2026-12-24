const main=document.querySelector('main'),nav=document.querySelector('nav'),button=document.querySelector('button')
let data,pages,research,members,mail
const link=(url,label)=>url?`<a href="${url}">${label} ↗</a>`:label
const picture=(src,title)=>src?`<img loading="lazy" src="${src}" alt="${title}">`:''
const storyList=n=>data.news.filter(r=>r.notice!=='yes').slice(0,n).map(({date,title,id})=>`<a class="row" href="${'#Community/News/'+encodeURIComponent(id)}"><time>${date}</time><span>${title}</span>↗</a>`).join('')
async function start(local){
 try{
  data=await loadData(local)
  data.news.forEach((item,i)=>{if(!item.id)item.id='row-'+(i+1)})
  pages=Object.create(null)
  for(const {menu,category} of data.menus){
   pages[menu]??=Object.create(null)
   if(category)pages[menu][category]=true
  }
  members=Object.create(null)
  for(const m of data.members)(members[m.category]??=[]).push([m.name,m.position,m.photo,m.research])
  research=Object.fromEntries(data.research.map(r=>[r.category,r]))
  for(const [menu,records] of [['Research',research],['Member',members]])for(const cat of Object.keys(records))pages[menu][cat]=true
  const c=data.contact[0]
  mail=link('mailto:'+c.email,c.email)
  document.querySelector('footer .wrap div').innerHTML=c.department+'<br>'+c.address
  window.onhashchange=render
  render()
 }catch(e){
  main.innerHTML='<div class="wrap inside"><h2>Unable to load site data</h2><p></p></div>'
  main.querySelector('p').textContent=e.message
  if(local)chooseFiles()
 }
}
function chooseFiles(){
 const label=document.createElement('label')
 label.textContent=`로컬 미리보기 · data 폴더의 CSV 파일 ${files.length}개를 모두 선택하세요. `
 const input=document.createElement('input')
 input.type='file';input.multiple=true;input.accept='.csv'
 input.onchange=()=>start(Array.from(input.files))
 label.append(input);label.className='wrap picker';main.append(label)
}
function highlights(){
 // Journal numbers follow the two rows of the original 976 × 534 cover sheet.
 const covers=[15,60,43,119,114,51,93,100,52,41]
 const tiles=covers.map((number,i)=>{
  const paper=data.journal.find(row=>row.number===String(number))
  const label=paper ? `${paper.title} (${paper.year})` : `Journal article #${number}`
  const url=paper?.url || '#Publication/Journal'
  const x=[11,203,397,593,788][i%5],y=i<5?4:270
  return `<a href="${url}" target="_blank" rel="noopener" aria-label="${label}">
   <svg viewBox="${x} ${y} 172 228" aria-hidden="true"><image href="images/publications/journal-covers.png" width="976" height="534"/></svg>
   <span>${label}</span></a>`
 }).join('')
 return `<section class="highlights"><h2>Publication Highlights</h2><div class="covers">${tiles}</div></section>`
}
function home(){const {affiliation,heading,lab,group,intro,joinTitle,joinText}=data.home[0];return `<section class="hero"><div class="wrap"><div class="welcome"><small>${affiliation}</small>
<h1>${heading}<br>${lab.replace(/^YUK/,'<span>YUK</span>')}</h1><h2>${group}</h2><p>${intro}</p><a class="cta" href="#Research">Explore research <b>↗</b></a></div><canvas class="crystal" tabindex="0" aria-label="Face-centered cubic lattice. Hover over a face, edge or corner for diffraction. Drag or use arrow keys to rotate. Space pauses or resumes rotation."></canvas></div></section>
<div class="wrap journals">${highlights()}</div>
<div class="wrap columns"><section><h2>Research</h2>${Object.keys(research).map((k,i)=>`<a class="row topic" href="#Research/${k}"><time>0${i+1}</time><span>${k}</span>→</a>`).join('')}</section><section><h2>News <a href="#Community">View all ↗</a></h2>${storyList(4)}</section></div>
<section class="join"><div class="wrap"><h2>${joinTitle}</h2><p>${joinText}</p>${mail}</div></section>`}
function content(p,t){
 if(p==='Research'){
  if(!research[t])return '';const {title,summary,example,images=''}=research[t]
  const sources=images.split('|').map(src=>src.trim()).filter(src=>/^images\/research\/[\w.-]+$/i.test(src))
  if(location.hostname==="127.0.0.1" || location.hostname==="localhost"){
   const i=sources.indexOf("images/research/machine-learning-1.png")
   if(i>=0)sources[i]+="?preview="+Date.now()
  }
  const controls=sources.length>1?`<div class="figures">${sources.map((src,i)=>`<button type="button" data-src="${src}" aria-pressed="${i===0}">Fig. ${i+1}</button>`).join('')}</div>`:''
  const gallery=sources.length?`<figure>${controls}<a href="${sources[0]}" target="_blank" rel="noopener"><img src="${sources[0]}" alt="${title} — Fig. 1"></a></figure>`:''
  return `<section class='study'><div><small>${t}</small><h2>${title}</h2>${[summary,example].join('\n').split('\n').filter(Boolean).map(text=>`<p>${text}</p>`).join('')}</div>${gallery}</section>`
 }
 if(p==='Member'){
  if(t==='Professor'&&members[t]?.length)return professorProfile(members[t][0])
  if(['Students','Researcher'].includes(t))return groupedMembers(t)
  if(t==='Staff')return `<section class="directory ${t} member-cards">${data.members.filter(m=>m.category===t).map(memberProfile).join('')}</section>`
  const profiles=(members[t]||[]).map(([name,role,photo,focus])=>`<article>${photo?`<img src='${photo}' alt='${name}'>`:''}<div><h2>${name}</h2>${role?`<small>${role}</small>`:''}${focus?`<p>${focus}</p>`:''}</div></article>`).join('')
  return `<section class='directory ${t}'>${profiles}</section>`
 }
 if(p==='Publication'){
  const lists={Journal:data.journal,Patent:data.patent,Conference:data.conference,'S/W Licence':data.software}
  return (lists[t]||[]).map(row=>publication(t,row)).join('')
 }
 if(p==='Facility')return `<div class="facilities">${data.facilities.map(facility).join('')}</div>`
 if(p==='Community'&&t==='News')return data.news.map(newsItem).join('')
 if(p==="Community")return photoBoard(location.hash.split("/")[2])
 if(p==='Link')return data.links.map(r=>`<p>${link(r.url,r.title)}</p>`).join('')
 if(p==='Lecture')return data.lectures.filter(r=>r.category===t).map(r=>`<p>${link(r.url,r.title)}</p>`).join('')
 if(p==='Contact'){
  const c=data.contact[0]
  return `<h2>${c.name}</h2><p>${c.description}</p>${mail}<p>Office · ${c.office}<br>KAIST, ${c.address}</p><p>Office &nbsp; ${c.officePhone}<br>Lab &nbsp; ${c.labPhone}</p>`
 }
 return ''
}
function menu(open){nav.classList.toggle('open',open);button.setAttribute('aria-expanded',open)}
button.onclick=()=>menu(!nav.classList.contains('open'))
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)})
nav.onclick=()=>menu(false)
let removeCrystal
function render(){
 removeCrystal?.()
 removeCrystal = null
 let [p,...rest]=location.hash.slice(1).split('/')
 if(!Object.hasOwn(pages,p))p='Home'
 const story=p==='Community'&&rest[0]==='News'&&rest.length===2
  ?data.news.findIndex(item=>encodeURIComponent(item.id)===rest[1]):-1
 if(story>=0)rest.pop()
 if(p==="Community"&&rest[0]==="Photo")rest.length=1
 const tabs=Object.keys(pages[p]||{}),t=tabs.find(k=>encodeURI(k)===rest.join('/'))||tabs[0]
 document.body.classList.toggle('home',p==='Home')
 document.title=p+' · YUK Lab | KAIST'
 nav.innerHTML=Object.keys(pages).map(k=>`<a href="#${k}" ${k===p?'aria-current="page"':''}>${k}</a>`).join('')
 menu(false)
 main.innerHTML=p==='Home'?home():`<div class="banner"><div class="wrap"><a href="#Home">Home</a> &nbsp; / &nbsp; ${p}<h1>${p}</h1></div></div><div class="wrap inside"><div class="tabs">${tabs.length>1?tabs.map(k=>`<a href="#${p}/${k}" ${k===t?'aria-current="page"':''}>${k}</a>`).join(''):''}</div>${content(p,t)}</div>`
 if(p==="Home") removeCrystal = mountCrystal(main.querySelector('.crystal'))
 main.querySelectorAll('.backdrop + img').forEach(img=>{
  if(img.naturalWidth)trimPreview(img)
  else img.addEventListener('load',()=>trimPreview(img),{once:true})
 })
 main.focus({preventScroll:true});scrollTo(0,0)
 if(story>=0){
  const article=main.querySelectorAll('.news-item')[story]
  article.open=true
  article.querySelector('summary').focus({preventScroll:true})
  article.scrollIntoView({block:'start'})
 }
}
if(location.protocol==='file:')chooseFiles();else start()

function professorProfile([name,role,photo,focus]){
 const c=data.contact[0]
 const contacts=[['Office',c.office],['Address',c.address],['Tel',c.officePhone],['Fax',c.fax],['Email',c.email&&mail]]
 const groups=new Map()
 for(const row of data.professor){
  if(!row.section||!row.title)continue
  if(!groups.has(row.section))groups.set(row.section,[])
  groups.get(row.section).push(row)
 }
 const history=Array.from(groups,([section,rows])=>`
  <section><h3>${section}</h3>
  ${rows.map(({period,title,organization,detail,url})=>`
   <div class="cv-row"><span>${period||''}</span><div>${link(url,title)}
   ${[organization,detail].filter(Boolean).map(value=>`<div class="cv-note">${value}</div>`).join('')}</div></div>`).join('')}
  </section>`).join('')
 return `<div class="professor">
  <div class="bio">${picture(photo,name)}<div>
  <h2>Prof. ${name}</h2><div class="affiliation">KAIST · ${c.department}</div>
  ${focus?`<p>${focus}</p>`:''}
  <dl>${contacts.filter(([,value])=>value).map(([key,value])=>`<dt>${key}</dt><dd>${value}</dd>`).join('')}</dl>
  </div></div>${history}</div>`
}

function groupedMembers(category){
 const groups=new Map([['PhD',[]],['MS',[]]])
 for(const member of data.members){
  if(member.category!==category)continue
  const degree=member.course||''
  const key=degree.toLowerCase().replace(/[.\s]/g,'').replace(/students?$/,'')
  const group=key==='phd'?'PhD':key==='ms'?'MS':degree||(category==='Students'?'Other students':'Other researchers')
  if(!groups.has(group))groups.set(group,[])
  groups.get(group).push(member)
 }
 const sections=Array.from(groups,([label,people])=>people.length?
  `<section><h2 class="degree">${label}</h2>${people.map(memberProfile).join('')}</section>`:'')
 return `<div class="directory ${category} grouped member-cards">${sections.join('')}</div>`
}

function memberProfile({category,name,position,research,photo,email,school}){
 const heading=category==='Staff'?'h2':'h3'
 return `<article>
  <div class="portrait">${picture(photo,name)}</div>
  <div><div class="member-name"><${heading}>${name}</${heading}>
   ${position?`<small>${position}</small>`:''}</div>
   ${research?`<p>${research}</p>`:''}
   <dl>
   ${category==='Staff'?'':`<dt>Alma mater</dt><dd>${(school||'').split('|').map(s=>s.trim()).join('<br>')}</dd>`}
   <dt>Email</dt><dd>${email?`<a href="mailto:${email}">${email}</a>`:''}</dd></dl>
  </div>
 </article>`
}
main.addEventListener('error',event=>{
 if(event.target.matches?.('.member-cards .portrait img'))event.target.remove()
},true)

main.addEventListener('click',event=>{
 const selected=event.target.closest('.figures button')
 if(!selected||selected.getAttribute('aria-pressed')==='true')return
 const figure=selected.closest('figure')
 for(const option of figure.querySelectorAll('button'))option.setAttribute('aria-pressed',String(option===selected))
 const img=figure.querySelector('img')
 img.alt=figure.closest('.study').querySelector('h2').textContent+' — '+selected.textContent
 figure.querySelector('a').href=img.src=selected.dataset.src
})

function publication(tab,r){
 let details
 if(tab==='Journal'){
  const journal=r.relatedLabel&&/^https?:\/\//i.test(r.relatedUrl)
   ?r.journal.replace(r.relatedLabel,()=>link(r.relatedUrl,r.relatedLabel)):r.journal
  details=[r.year,journal].filter(Boolean).join(' · ')
 }else if(tab==='Conference'){
  details=[r.conference,r.location,r.date,r.note].filter(Boolean).join(' · ')
 }else{
  const fields=tab==='Patent'
   ?['country','applicationNumber','applicationDate','publicationNumber','publicationDate','registrationNumber','registrationDate','patentNumber']
   :['copyrightNumber','registrationDate']
  details=fields.filter(k=>r[k]).map(k=>{
   const label=k[0].toUpperCase()+k.slice(1).replace(/[A-Z]/g,c=>' '+c.toLowerCase())
   return label+': '+r[k]
  }).join('; ')
 }
 return `<section class="paper">
  <div>${r.number?`<span class="paper-number">#${r.number}</span>`:''}${details}</div>
  <h3>${link(r.url,r.title)}</h3>
  ${r.inventors?'Inventor: '+r.inventors:r.authors||''}
 </section>`
}

function preview(photo,name){
 return photo?`<img class="backdrop" loading="lazy" src="${photo}" alt="">${picture(photo,name)}`:''
}

// Some photos already have white padding baked into the file.
function trimPreview(img){
 const canvas=document.createElement('canvas')
 const scale=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight))
 const w=canvas.width=Math.round(img.naturalWidth*scale)
 const h=canvas.height=Math.round(img.naturalHeight*scale)
 const ctx=canvas.getContext('2d')
 ctx.drawImage(img,0,0,w,h)
 let pixels
 try{pixels=ctx.getImageData(0,0,w,h).data}
 catch{return} // Local file previews may disallow pixel access.
 function blank(start,step,count){
  for(let i=start;count--;i+=step){
   if(pixels[i+3] && Math.min(pixels[i],pixels[i+1],pixels[i+2])<246)return false
  }
  return true
 }
 let top=0,bottom=h,left=0,right=w
 while(top<h && blank(top*w*4,4,w))top++
 while(bottom>top && blank((bottom-1)*w*4,4,w))bottom--
 while(left<w && blank(left*4,w*4,h))left++
 while(right>left && blank((right-1)*4,w*4,h))right--
 if(right<=left || bottom<=top || Math.max(top,h-bottom,left,w-right)<5)return
 canvas.width=right-left
 canvas.height=bottom-top
 ctx.drawImage(img,-left,-top,w,h)
 img.previousElementSibling.src=img.src=canvas.toDataURL()
}

function facility({name,description,photo}){
 const lines=description.split('\n').filter(Boolean)
 const info=lines.length>2
  ?`<details><summary>Details</summary><ul>${lines.map(line=>`<li>${line}</li>`).join('')}</ul></details>`
  :lines.map(line=>`<p>${line}</p>`).join('')
 return `<section>${photo?`<a href="${photo}" target="_blank" rel="noopener">${preview(photo,name)}</a>`:''}<h2>${name}</h2>${info}</section>`
}

function newsItem({date,title,body='',links='',notice}){
 const resources=links.split('\n').filter(u=>u.startsWith('#Community/News/')||/^https?:\/\//i.test(u))
 const sources=resources.map((u,i)=>link(u,'Link '+(i+1)))
 return `<details class="news-item"><summary class="row"><time>${date}</time><span>${notice==='yes'?'<small>Notice</small> ':''}${title}</span></summary>
 <div class="news-body">${body?`<p>${body}</p>`:''}${sources.join(' ')}</div></details>`
}

// One CSV row is one event. Keep the original document number in the address.
function photoPosts(rows){
 return rows.map((row,index)=>{
  const images=row.photo.split('|').map(s=>s.trim()).filter(s=>/^images\/community\/[\w.-]+$/i.test(s)||/^https?:\/\//i.test(s))
  const id=encodeURIComponent(row.id||images[0]?.match(/\/(\d+)-\d+\./)?.[1]||images[0]||row.title||String(index))
  return {...row,id,images,href:'#Community/Photo/'+id}
 })
}
function photoBoard(id){
 const posts=photoPosts(data.photos)
 const index=posts.findIndex(p=>p.id===id)
 const back='<a href="#Community/Photo">← All albums</a>'
 if(id&&index<0)return back+'<p>Album not found.</p>'
 if(index<0)return '<div class="albums">'+posts.map(p=>`
  <section><a style="display:block;color:inherit" href="${p.href}">
   <div class="album-photo">${preview(p.images[0],'')}</div>
   <h2>${p.title}</h2><small>${p.images.length} photo${p.images.length===1?'':'s'}</small>
  </a></section>`).join('')+'</div>'
 const post=posts[index]
 const photos=post.images.map((src,i)=>`
  <figure style="margin:30px 0">
   <a style="display:block;cursor:zoom-in" href="${src}" target="_blank" rel="noopener">
    <img style="display:block;max-width:100%;height:auto;margin:auto" ${i?'loading="lazy"':''} src="${src}" alt="${post.title} — photo ${i+1}">
   </a>
   <figcaption style="margin-top:8px;text-align:center"><small>${i+1} / ${post.images.length}</small></figcaption>
  </figure>`).join('')
 return `<section style="max-width:1000px;margin:auto">
  ${back}<h2 style="margin:24px 0 10px">${post.title}</h2>
  <small>${post.date?post.date+' · ':''}${post.images.length} photo${post.images.length===1?'':'s'}</small>
  ${post.body?`<p style="white-space:pre-line">${post.body}</p>`:''}
  ${photos}${post.url?link(post.url,'Related link'):''}
  <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:16px;border-top:1px solid var(--line);padding-top:24px">
   ${index>0?`<a href="${posts[index-1].href}">← Newer album</a>`:''}
   <a href="#Community/Photo">All albums</a>
   ${index+1<posts.length?`<a href="${posts[index+1].href}">Older album →</a>`:''}
  </div></section>`
}
