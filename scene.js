(() => {
  'use strict';
  const canvas = document.getElementById('scene');
  const orbit = document.getElementById('orbit');
  const hero = document.querySelector('.hero');
  const pause = document.querySelector('.stop');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const names = ['Torus Knot', 'Wave Field', 'Orbital'];
  const { cos, sin, sqrt, abs, pow, PI } = Math;
  const TAU = 2 * PI;
  const small = matchMedia('(max-width: 720px)').matches;
  const gl = canvas.getContext('webgl', { alpha:true, antialias:false, depth:false, powerPreference:'low-power' });
  const ctx = gl ? null : canvas.getContext('2d');
  if (!gl && !ctx) {
    document.querySelector('.art').style.background = 'url(assets/figure.webp) center/contain no-repeat';
    document.querySelector('.scenes').style.display = "none";
    return;
  }
  // Each sample has an identity shared by all three parametric surfaces.
  // Interpolation stays on the GPU, including the response to a pointer.
  const paths = gl ? (small ? 112 : 162) : 76;
  const samples = gl ? (small ? 570 : 860) : 270;
  const count = paths * samples;
  const shapes = names.map(() => new Float32Array(count * 3));
  const style = new Float32Array(count * 4);
  let seed = 87233;
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  function geometry() {
    for (let j = 0; j < paths; j++) {
      const row = j / paths, start = random();
      const energy = .48 + pow(random(), 3) * .85;
      const dust = row > .87, space = row > .963;
      const phase = random()*TAU;
      for (let i=0; i<samples; i++) {
        const k = j*samples+i;
        const u = (i + start + .38 * random()) / samples;
        const t = TAU*u, v = TAU*row/.87;
        const r = random();
        const amp = dust ? pow(random(), 1.65) * 1.05 : .004 * random();
        const off = amp * cos(TAU * random());
        const a = v + 3*t + .42*sin(4*t+v) + off;
        const rad = .76+.13*sin(3*t+v*2)+.052*cos(7*t+v*5)+off;
        // A trefoil with a moving cross-section in a perpendicular frame.
        const x = sin(t) + 2*sin(2*t), y = cos(t) - 2*cos(2*t), z = -1.14*sin(3*t);
        const dx = cos(t) + 4*cos(2*t), dy = -sin(t) + 4*sin(2*t), dz = -3.42*cos(3*t);
        const l = sqrt(dx*dx+dy*dy), s = sqrt(l*l+dz*dz);
        const ca = rad*cos(a), sa = rad*sin(a);
        shapes[0][3*k] = x + (dy*ca + dx*dz*sa/s)/l;
        shapes[0][3*k+1] = y + .33 + (-dx*ca + dy*dz*sa/s)/l;
        shapes[0][3*k+2] = z - l*sa/s;
        // A rippled sheet folded back on itself.
        const h = ((dust ? random() : row/.87)-.5)*5.45, w = (u-.5)*7.3;
        shapes[1][3*k] = .86*w + .34*sin(h+w) + off;
        shapes[1][3*k+1] = .82*sin(w*1.35+h*.88)+.63*cos(h*1.56-.7*w)-h*.21+off+.25;
        shapes[1][3*k+2] = .76*h + .42*cos(w*2.15+h*.72);
        // Long, twisting meridians on a spherical shell.
        const b = PI * ((dust ? random() : row/.87) - .5);
        const shell = 2.92 + .16*sin(4*t+b*9) + .09*cos(7*t - 6*b) + off;
        shapes[2][3*k] = shell*cos(t)*cos(b);
        shapes[2][3*k+1] = shell*sin(b);
        shapes[2][3*k+2] = shell*sin(t)*cos(b);
        if (space) {
          const px = 12*random()-6, py = 11*random()-5.5, pz = 8*random()-4;
          for (const shape of shapes) {
            shape[3*k] = px;
            shape[3*k+1] = py;
            shape[3*k+2] = pz;
          }
        }
        style[k*4] = space ? r*.5 : dust ? .26+r*.48 : energy*(.38+.72*r);
        style[k*4+1] = random();
        style[k*4+2] = t;
        style[k*4+3] = phase;
      }
    }
  }
  geometry();
  const vertex = `
    precision highp float;
    attribute vec3 knot, sheet, orb;
    attribute vec4 info;
    uniform vec3 blend;
    uniform vec2 scale, pointer, tilt;
    uniform float t, pixel, force, impact, alpha, mode;
    uniform vec2 origin;
    varying vec4 color;
    mat2 rot(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
    void main() {
      vec3 p = knot*blend.x + sheet*blend.y + orb*blend.z;
      float u = info.z;
      p *= 1.0+.026*sin(6.0*u + t*1.4 + info.w*.04);
      p.y += .25*blend.y*sin(p.x*1.9+t*1.5+p.z);
      p.yz = rot(.29+.19*sin(.35*t)+tilt.x)*p.yz;
      p.xz = rot(-.26+.32*sin(.25*t)+tilt.y+t*.19*blend.z)*p.xz;
      p.xy = rot(-.30+.13*sin(.3*t))*p.xy;
      float depth = smoothstep(-2.2,2.4,p.z);
      vec2 pos = p.xy*(1.0+.061*p.z);
      vec2 delta = pos-pointer;
      float dist = length(delta);
      float bend = force*exp(-dist*dist*1.6);
      pos += delta*(.6+info.y*.54)*bend;
      pos += bend*.06*vec2(cos(info.y*50.+t),sin(info.w*2.+t));
      delta = pos-origin;
      float wave = length(delta)-impact*4.8;
      float shock = exp(-wave*wave*3.4)*max(0.,1.0-impact*.56);
      pos += shock*(.24+.32*info.y)*delta/max(.01,length(delta));
      float flash = pow(.5+.5*cos(u*3.0 - t*.94 + info.w*.023), 12.0);
      float sparkle = step(.993,info.y) * (.5+.5*sin(2.*t+info.w+90.*u));
      vec3 low = vec3(.035,.36,.78);
      vec3 high = vec3(.12,1.,.805);
      vec3 tint = mix(low,high, smoothstep(.015,.87,depth+.08*pos.y+.19));
      tint = mix(tint, vec3(.77,1.,.977),.5*depth*depth+.33*flash);
      tint += .35*shock + .24*bend + .14*sparkle;
      float energy = info.x*(.27 + .65*depth + .38*flash) + .22*shock + .35*sparkle;
      if (mode==1.) {
        float strand=.32+.68*pow(.5+.5*sin(info.w*2.),3.);
        energy=(.02+.27*depth+.10*flash)*strand;
        if(u<.011 || u>6.272) energy=0.;
      } else if(mode==2.) {
        energy=energy*.025;
      }
      color = vec4(tint,energy*alpha);
      gl_Position=vec4(pos*scale,0.,1.);
      gl_PointSize = pixel*(1.05+info.y*.98+.62*depth+1.65*sparkle+shock*.7)*(mode==2.?6.:1.);
    }`;
  const fragment = `
    precision highp float;
    uniform float mode;
    varying vec4 color;
    void main() {
      vec2 q=gl_PointCoord*2.0-1.0;
      float a = mode==1. ? color.a : pow(max(0.,1.-dot(q,q)),2.)*color.a;
      gl_FragColor=vec4(color.rgb*a,a);
    }`;
  let program, loc = {};
  function init() {
    program = gl.createProgram();
    function attach(type, code) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader,code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER,vertex);
    attach(gl.FRAGMENT_SHADER,fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    ['knot','sheet','orb','info'].forEach((name,i)=>{
      const idx = gl.getAttribLocation(program,name);
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,i===3 ? style : shapes[i],gl.STATIC_DRAW);
      gl.enableVertexAttribArray(idx);
      gl.vertexAttribPointer(idx,i===3 ? 4 : 3, gl.FLOAT, false,0,0);
    });
    'blend scale pointer tilt t pixel force impact alpha mode origin'.split(' ').forEach(name => loc[name]=gl.getUniformLocation(program,name));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE);
  }
  if (gl) init();
  let selected=0, unit, pixel, heat, ratio, time = 0, last = 0;
  let hover = 0, force = 0, clickTime = 3, rx = 0, ry = 0, tx = 0, ty = 0;
  let pointer = [0,0], origin = [0,0], drag = null, automatic = !reduced.matches;
  let visible=true, frame=0, lost=false;
  const mix = [1,0,0];
  function resize() {
    const rect = orbit.getBoundingClientRect();
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth*ratio);
    canvas.height = Math.round(canvas.clientHeight*ratio);
    unit = Math.min(rect.width/7.9,rect.height/7.5);
    pixel = Math.max(.77,unit/75) * ratio;
    heat = (small?1.06:.86) * Math.min(1,pow(unit / (small?46:65),1.6));
    if(gl) gl.viewport(0,0,canvas.width,canvas.height);
    schedule();
  }
  function drawGL() {
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform3fv(loc.blend,mix);
    gl.uniform2f(loc.scale,2*unit*ratio/canvas.width,2*unit*ratio/canvas.height);
    gl.uniform2fv(loc.pointer,pointer);
    gl.uniform2fv(loc.origin,origin);
    gl.uniform2f(loc.tilt,rx,ry);
    gl.uniform1f(loc.t,time);
    gl.uniform1f(loc.pixel,pixel);
    gl.uniform1f(loc.alpha,heat);
    gl.uniform1f(loc.force,force);
    gl.uniform1f(loc.impact,clickTime);
    gl.uniform1f(loc.mode,1);
    gl.drawArrays(gl.LINE_STRIP,0,Math.floor(paths*.87)*samples);
    gl.uniform1f(loc.mode,2);
    gl.drawArrays(gl.POINTS,0,Math.floor(count*.18));
    gl.uniform1f(loc.mode,0);
    gl.drawArrays(gl.POINTS,0,count);
  }
  function draw2D() {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.globalCompositeOperation = 'lighter';
    const a=rx+.29+.19*sin(.35*time), b=ry-.26+.32*sin(.25*time)+.19*time*mix[2], c=-.3+.13*sin(.3*time);
    const ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b),cc=cos(c),sc=sin(c);
    const [k,s,o]=shapes, [f,g,h]=mix;
    let group = -1;
    const palette=['#123058','#0a7e9f','#1dc3bd','#31ebc7','#bbfff1'];
    for(let i=0;i<count;i++){
      let j=i*3;
      const x=k[j]*f+s[j]*g+o[j]*h;
      const y=k[++j]*f+s[j]*g+o[j]*h+.12*sin(6*style[i*4+2]+time);
      const z=k[++j]*f+s[j]*g+o[j]*h;
      const xx=x*cb-(y*sa+z*ca)*sb, yy=y*ca-z*sa, zz=x*sb+(y*sa+z*ca)*cb;
      let u=(xx*cc-yy*sc)*(1+.061*zz), v=(xx*sc+yy*cc)*(1+.061*zz);
      const dx=u-pointer[0],dy=v-pointer[1];
      const bend=force*.76*Math.exp(-(dx*dx+dy*dy)*1.6);
      const wave=clickTime>1.8?0:.32*Math.exp(-3*(Math.hypot(u-origin[0],v-origin[1])-clickTime*4.8)**2);
      u+=dx*bend+wave*(u-origin[0]);v+=dy*bend+wave*(v-origin[1]);
      const color=Math.max(0,Math.min(4,Math.floor(2.4+zz*.91+v*.45)));
      if(group!==color) ctx.fillStyle=palette[group=color];
      const size=(.32+style[i*4+1]*1.68)*pixel;
      ctx.globalAlpha=Math.min(1,(.6+zz*.095)*style[i*4]*1.38);
      ctx.fillRect(canvas.width/2+u*unit*ratio,canvas.height/2-v*unit*ratio,size,size);
    }
  }
  function schedule() {
    if(!frame && visible && !document.hidden && !lost) frame=requestAnimationFrame(render);
  }
  function render(now) {
    frame=0;
    if(!visible || document.hidden || lost) return;
    if(last && now-last < (gl ? 15 : 31)) return schedule();
    const dt=Math.min(.05,(now-last)/1000 || .016);
    last=now;
    if(automatic) time+=dt;
    const ease=reduced.matches ? 1 : 1-Math.exp(-dt*10);
    const morph=(!automatic || reduced.matches) ? 1 : 1-Math.exp(-dt*5);
    clickTime+=dt;
    force+=(hover-force)*ease;
    rx+=(tx-rx)*ease; ry+=(ty-ry)*ease;
    mix.forEach((v,i)=>mix[i]+=((i===selected ? 1 : 0)-v)*morph);
    if(gl) drawGL(); else draw2D();
    if(automatic) schedule();
  }
  function choose(step) {
    selected = (selected+step+names.length)%names.length;
    tx=ty=0;
    document.getElementById('shape').textContent=names[selected];
    document.getElementById('shape-n').textContent='0'+(selected+1);
    schedule();
  }
  function motion(on) {
    automatic=on;
    pause.setAttribute('aria-label',on?'Приостановить анимацию':'Включить анимацию');
    pause.querySelector('use').setAttribute('href',on?'#pause':'#play');
    if (!on) { hover=force=0; clickTime=3; }
    schedule();
  }
  function point(e) {
    const box=orbit.getBoundingClientRect();
    return [(e.clientX-box.x-box.width*.5)/unit,(box.y+box.height*.5-e.clientY)/unit];
  }
  hero.addEventListener('pointermove',e=>{
    pointer=point(e);
    hover=automatic?1:0;
    if (automatic && e.pointerType==='mouse') {
      hero.style.setProperty('--x', e.clientX+'px');
      hero.style.setProperty('--y', e.clientY-hero.getBoundingClientRect().top+'px');
    }
    if(drag && drag.id===e.pointerId){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(Math.hypot(dx,dy)>5) drag.moved=true;
      tx=drag.rx-dy*.009;
      ty=drag.ry+dx*.009;
      if (!automatic) {rx=tx; ry=ty;}
      schedule();
    } else if(automatic && e.pointerType!=='touch'){
      tx=Math.max(-.26,Math.min(.26,pointer[1]*.052));
      ty=Math.max(-.36,Math.min(.36,pointer[0]*.05));
    }
  });
  orbit.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button!==0) return;
    orbit.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,rx,ry,moved:false};
    pointer=point(e); hover=automatic?1:0;
  });
  function release(e){
    if(drag && e.pointerId===drag.id) {
      if(e.type==='pointerup' && !drag.moved && automatic){ origin=point(e); clickTime=0; }
      drag=null; hover=0;
      if(automatic) tx=ty=0;
      schedule();
    }
  }
  orbit.addEventListener('pointerup',release);
  orbit.addEventListener('pointercancel',release);
  hero.addEventListener('pointerleave',()=>{hover=0;if(!drag && automatic) tx=ty=0;});
  document.querySelector('.prev').onclick=()=>choose(-1);
  document.querySelector('.next').onclick=()=>choose(1);
  pause.onclick=()=>motion(!automatic);
  reduced.addEventListener('change',()=>motion(!reduced.matches));
  new ResizeObserver(resize).observe(orbit);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule();}).observe(hero);
  document.addEventListener('visibilitychange',schedule);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;});
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;init();resize();});
  resize();
  motion(automatic);
})();
