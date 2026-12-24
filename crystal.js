// Project a monatomic FCC lattice onto the canvas, painting the farthest sites first.
function mountCrystal(canvas) {
  const ctx = canvas.getContext('2d')
  const sites = []
  // Four conventional cells per side, indexed in half-cell steps.
  const n = 9, center = (n-1)/2
  const grid = new Array(n**3)
  const index = (x,y,z) => x+n*y+n*n*z
  // Half of the 12 nearest-neighbor vectors, so each bond is drawn once.
  const offsets = [[-1,-1,0],[1,-1,0],[-1,0,-1],[1,0,-1],[0,-1,-1],[0,1,-1]]
  for (let z=0;z<n;z++) for (let y=0;y<n;y++) for (let x=0;x<n;x++) {
    if ((x+y+z)%2) continue
    const neighbors = []
    for (const [dx,dy,dz] of offsets) {
      const i=x+dx, j=y+dy, k=z+dz
      if (i>=0 && i<n && j>=0 && j<n && k>=0) neighbors.push(grid[index(i,j,k)])
    }
    const site = {x:x-center,y:y-center,z:z-center,neighbors}
    grid[index(x,y,z)] = site
    sites.push(site)
  }

  // Conventional cell corners lie on even half-cell indices.
  // Register each shared edge once, separately from the FCC nearest neighbors.
  const edges = []
  for (let z=0;z<n;z+=2) for (let y=0;y<n;y+=2) for (let x=0;x<n;x+=2) {
    const a = grid[index(x,y,z)]
    a.edges = []
    if (x) edges.push([a,grid[index(x-2,y,z)]])
    if (y) edges.push([a,grid[index(x,y-2,z)]])
    if (z) edges.push([a,grid[index(x,y,z-2)]])
  }

  function shadedSphere(stops) {
    const sphere = document.createElement('canvas')
    sphere.width = sphere.height = 80
    const brush = sphere.getContext('2d')
    const light = brush.createRadialGradient(28,23,1,40,40,39)
    for (const [stop,color] of stops) {
      light.addColorStop(stop,color)
    }
    brush.fillStyle = light
    brush.beginPath()
    brush.arc(40,40,39,0,2*Math.PI)
    brush.fill()
    return sphere
  }
  const atom = shadedSphere([[0,'#fff'],[.13,'#d1eaff'],[.36,'#76acfc'],[.7,'#275fc1'],[.92,'#123473'],[1,'#6598dc']])

  let yaw = -.48, pitch = -.29, pointer = null, lastX, lastY
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches
  let previous = 0, frame = 0, dirty = true
  // Keep corner references independent of the depth-sorted drawing order.
  const faces = []
  for (let axis=0; axis<3; axis++) {
    for (const sign of [-1,1]) {
      const corners = [[0,0],[1,0],[1,1],[0,1]].map(([i,j]) => {
        const xyz = [0,0,0]
        xyz[axis] = sign > 0 ? n-1 : 0
        xyz[(axis+1)%3] = i*(n-1)
        xyz[(axis+2)%3] = j*(n-1)
        return grid[index(...xyz)]
      })
      faces.push({axis,sign,corners})
    }
  }
  let hover = null, selected = null
  // A separate overlay keeps the lens circular even at the canvas edges.
  const lens = document.createElement('canvas')
  lens.hidden = true
  lens.setAttribute('aria-hidden','true')
  lens.style.cssText = 'position:absolute;pointer-events:none;transform:translate(-50%,-50%);z-index:2'
  canvas.after(lens)
  const view = lens.getContext('2d')
  let previousZone = null
  function diffraction(zone,sy,cy,sx,cx) {
    const box = canvas.getBoundingClientRect()
    const parent = canvas.offsetParent.getBoundingClientRect()
    const diameter = Math.min(188,box.width*.36)
    lens.style.left = (box.left-parent.left+hover.x*box.width)+'px'
    lens.style.top = (box.top-parent.top+hover.y*box.height)+'px'
    lens.hidden = false
    canvas.style.cursor = 'none'
    if (previousZone === zone.join()) return
    previousZone = zone.join()
    lens.style.width = diameter+'px'
    lens.width = lens.height = Math.round(diameter*Math.min(devicePixelRatio,2))
    const scale = lens.width/200
    view.setTransform(scale,0,0,scale,lens.width/2,lens.height/2)
    const bg = view.createRadialGradient(0,0,0,0,0,98)
    bg.addColorStop(0,'#112644')
    bg.addColorStop(1,'#020711fa')
    view.fillStyle = bg
    view.strokeStyle = '#a8dbff'
    view.lineWidth = 1.5
    view.beginPath()
    view.arc(0,0,98,0,2*Math.PI)
    view.fill()
    view.stroke()
    view.clip()
    // Orthonormal detector basis perpendicular to the selected zone axis.
    const normal = unit(zone)
    const u = unit(cross(normal, Math.abs(normal[2]) < .99 ? [0,0,1] : [0,1,0]))
    const v = cross(normal,u)
    const project = ([x,y,z]) => [x*cy+z*sy,y*cx-(z*cy-x*sy)*sx]
    const [ux,uy] = project(u), [vx,vy] = project(v)
    view.rotate(Math.atan2(uy-vx,ux+vy))
    view.shadowColor = '#73baff'
    view.shadowBlur = 6*scale
    for (const {x,y,r} of reflections(zone,u,v)) {
      view.globalAlpha = 1-.065*r
      view.fillStyle = r ? '#daf2ff' : '#fff'
      view.beginPath()
      view.arc(11*x,11*y,r ? 3.2-.22*r : 4.6,0,2*Math.PI)
      view.fill()
    }
  }

  function unit(a) {
    const length = Math.hypot(...a)
    return a.map(x=>x/length)
  }
  function cross([a,b,c],[x,y,z]) {
    return [b*z-c*y,c*x-a*z,a*y-b*x]
  }
  function dot(a,b) {
    return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  }
  // Zone law and F-centering. Spot brightness falls off schematically with radius.
  function* reflections(zone,u,v) {
    for (let h=-8;h<=8;h++) for (let k=-8;k<=8;k++) for (let l=-8;l<=8;l++) {
      if ((h-k)%2 || (k-l)%2) continue
      const g = [h,k,l]
      if (dot(g,zone)) continue
      const r = Math.hypot(...g)
      if (r<=8.4) yield {x:dot(g,u),y:dot(g,v),r}
    }
  }
  function hideLens() {
    lens.hidden = true
    canvas.style.cursor = ''
    previousZone = null
  }
  // Parallel (hkl) sections spaced by d_hkl. Coordinates use half-cell units.
  function sections(zone) {
    const layers = []
    const normal = unit(zone)
    const u = unit(cross(normal,Math.abs(normal[2])<.99 ? [0,0,1] : [0,1,0]))
    const v = cross(normal,u)
    const limit = center*dot(zone,zone)
    for (let level=-limit;level<=limit;level+=2) {
      const points = new Map()
      for (let i=0;i<3;i++) {
        if (!zone[i]) continue
        for (const a of [-center,center]) for (const b of [-center,center]) {
          const p = [0,0,0]
          p[(i+1)%3] = a
          p[(i+2)%3] = b
          p[i] = (level-dot(zone,p))/zone[i]
          if (Math.abs(p[i])<=center) points.set(p.join(),grid[index(...p.map(t=>t+center))])
        }
      }
      if (points.size<3) continue
      const angle = ({x,y,z})=>Math.atan2(dot([x,y,z],v),dot([x,y,z],u))
      layers.push({level,corners:[...points.values()].sort((a,b)=>angle(a)-angle(b))})
    }
    return layers
  }

  function highlightPlanes(zone,w,h) {
    const px = w/canvas.clientWidth
    const layers = sections(zone)
    ctx.save()
    ctx.lineJoin = 'round'
    ctx.fillStyle = '#ffb749'
    ctx.strokeStyle = '#ffcf7b'
    for (const {level,corners} of layers) {
      if (level===center) continue
      ctx.beginPath()
      for (const a of corners) ctx.lineTo(a.u,a.v)
      ctx.closePath()
      ctx.globalAlpha = .055
      ctx.fill()
      ctx.globalAlpha = .66
      ctx.lineWidth = 1.2*px
      ctx.stroke()
    }
    // Keep the original reference plane and its atoms prominent.
    const polygon = layers.find(layer=>layer.level===center).corners
    ctx.beginPath()
    for (const a of polygon) ctx.lineTo(a.u,a.v)
    ctx.closePath()
    ctx.globalAlpha = .21
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.lineWidth = 2*px
    ctx.stroke()
    ctx.lineWidth = 1.25*px
    for (const a of sites) {
      if (dot(zone,[a.x,a.y,a.z])!==center) continue
      ctx.beginPath()
      ctx.arc(a.u,a.v,a.r,0,Math.PI*2)
      ctx.stroke()
    }
    const distance = a=>Math.hypot(a.u-hover.x*w,a.v-hover.y*h)
    const anchor = polygon.reduce((a,b)=>distance(a)>distance(b)?a:b)
    const label = '('+zone.map(i=>i<0?'1\u0305':String(i)).join('')+')'
    ctx.font = '600 '+(14*px)+'px system-ui'
    const half = ctx.measureText(label).width/2+10*px
    const x = Math.max(half+px,Math.min(w-half-px,anchor.u))
    const y = Math.max(16*px,Math.min(h-16*px,anchor.v+(anchor.v<hover.y*h?-1:1)*30*px))
    ctx.beginPath()
    ctx.moveTo(anchor.u,anchor.v)
    ctx.lineTo(x,y)
    ctx.stroke()
    ctx.beginPath()
    ctx.roundRect(x-half,y-13*px,2*half,26*px,7*px)
    ctx.fillStyle = '#101422'
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#ffda97'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label,x,y)
    ctx.restore()
  }

  function draw() {
    const w = canvas.width, h = canvas.height
    const sy = Math.sin(yaw), cy = Math.cos(yaw)
    const sx = Math.sin(pitch), cx = Math.cos(pitch)
    ctx.globalAlpha = 1
    ctx.clearRect(0,0,w,h)
    for (const a of sites) {
      const x = a.x*cy + a.z*sy, z = a.z*cy - a.x*sy
      a.depth = a.y*sx + z*cx
      const scale = h*1.52/(24-a.depth)
      a.u = w/2 + x*scale
      a.v = h/2 + (a.y*cx-z*sx)*scale
      a.r = scale*.36
    }
    // Paint each edge before either endpoint so it stays behind the atoms.
    for (const a of sites) if (a.edges) a.edges.length = 0
    for (const [a,b] of edges) {
      if (a.depth < b.depth) a.edges.push(b)
      else b.edges.push(a)
    }
    for (const a of sites.sort((a,b)=>a.depth-b.depth)) {
      const brightness = .67 + a.depth*.048
      ctx.strokeStyle = '#85baff'
      ctx.lineWidth = h/570
      ctx.globalAlpha = brightness*.25
      ctx.beginPath()
      for (const b of a.neighbors) {
        ctx.moveTo(a.u,a.v)
        ctx.lineTo(b.u,b.v)
      }
      ctx.stroke()
      if (a.edges) for (const b of a.edges) {
        const alongZ = a.z !== b.z
        ctx.strokeStyle = alongZ ? '#91edff' : '#9cbeef'
        ctx.lineWidth = h/(alongZ ? 340 : 455)
        ctx.globalAlpha = brightness*(alongZ ? .94 : .64)
        ctx.beginPath()
        ctx.moveTo(a.u,a.v)
        ctx.lineTo(b.u,b.v)
        ctx.stroke()
      }
      ctx.globalAlpha = brightness
      ctx.drawImage(atom,a.u-a.r,a.v-a.r,2*a.r,2*a.r)
    }
    pickFeature(w,h,sy,cy,sx,cx)
    if (selected) highlightPlanes(selected,w,h)
  }
  function pickFeature(w,h,sy,cy,sx,cx) {
    selected = null
    if (!hover || pointer !== null) return hideLens()
    const camera = [-sy*cx,sx,cy*cx]
    const visible = faces.filter(f=>24*camera[f.axis]*f.sign > center)
    const x = hover.x*w, y = hover.y*h
    const px = w/canvas.clientWidth
    const threshold = Math.min(18*px,h*.042)
    let nearest = threshold
    const axes = ['x','y','z']
    // Visible corners take priority over edges, including the outer silhouette.
    for (const {corners} of visible) for (const a of corners) {
      const distance = Math.hypot(x-a.u,y-a.v)
      if (distance >= nearest) continue
      nearest = distance
      selected = axes.map(key=>Math.sign(a[key]))
    }
    if (!selected) {
      nearest = threshold*.62
      for (const {corners} of visible) for (let i=0;i<4;i++) {
        const a = corners[i], b = corners[(i+1)%4]
        const dx = b.u-a.u, dy = b.v-a.v
        const t = Math.max(0,Math.min(1,((x-a.u)*dx+(y-a.v)*dy)/(dx*dx+dy*dy || 1)))
        const distance = Math.hypot(x-a.u-t*dx,y-a.v-t*dy)
        if (distance >= nearest) continue
        nearest = distance
        selected = axes.map(key=>Math.sign(a[key]+b[key]))
      }
    }
    if (!selected) for (const face of visible) {
      ctx.beginPath()
      for (const a of face.corners) ctx.lineTo(a.u,a.v)
      ctx.closePath()
      if (!ctx.isPointInPath(x,y)) continue
      selected = axes.map((_,i)=>i===face.axis ? face.sign : 0)
      break
    }
    if (selected) diffraction(selected,sy,cy,sx,cx)
    else hideLens()
  }

  function tick(now) {
    frame = 0
    if (!canvas.isConnected) return
    if (!paused && pointer === null && !selected) {
      yaw += Math.min(50,now-previous)*.00016
      dirty = true
    }
    previous = now
    if (dirty) draw()
    dirty = false
    if (!paused && pointer === null && !selected) frame = requestAnimationFrame(tick)
  }
  function refresh() {
    dirty = true
    if (!frame) frame = requestAnimationFrame(tick)
  }
  canvas.onpointerdown = e => {
    if (pointer !== null || e.button !== 0) return
    hover = null
    refresh()
    pointer = e.pointerId
    canvas.setPointerCapture(pointer)
    lastX = e.clientX
    lastY = e.clientY
  }
  canvas.onpointerleave = () => {
    hover = null
    refresh()
  }
  canvas.onpointermove = e => {
    if (pointer === null && e.pointerType !== 'touch') {
      const rect = canvas.getBoundingClientRect()
      hover = {x:(e.clientX-rect.left)/rect.width,y:(e.clientY-rect.top)/rect.height}
      refresh()
      return
    }
    if (pointer !== e.pointerId) return
    const speed = 5/canvas.clientWidth
    yaw += (e.clientX-lastX)*speed
    pitch -= (e.clientY-lastY)*speed
    lastX = e.clientX
    lastY = e.clientY
    refresh()
  }
  canvas.onlostpointercapture = canvas.onpointerup = canvas.onpointercancel = e => {
    if (pointer !== e.pointerId) return
    pointer = null
    refresh()
  }
  canvas.onkeydown = e => {
    previousZone = null
    switch (e.key) {
      case ' ': paused = !paused; break
      case 'ArrowLeft': yaw -= .12; break
      case 'ArrowRight': yaw += .12; break
      case 'ArrowUp': pitch += .12; break
      case 'ArrowDown': pitch -= .12; break
      default: return
    }
    e.preventDefault()
    refresh()
  }
  const resize = new ResizeObserver(() => {
    previousZone = null
    const ratio = Math.min(devicePixelRatio,2)
    canvas.width = Math.round(canvas.clientWidth*ratio)
    canvas.height = Math.round(canvas.clientHeight*ratio)
    refresh()
  })
  resize.observe(canvas)
  return () => {
    lens.remove()
    resize.disconnect()
    cancelAnimationFrame(frame)
  }
}
