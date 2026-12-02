(function(){
  var f=document.getElementById('quote-form'),st=document.getElementById('quote-status');
  if(!f) return;
  f.addEventListener('submit',function(e){
    e.preventDefault();
    var bad=null;
    f.querySelectorAll('[required]').forEach(function(el){
      var ok=el.value.trim()!=='' && (el.type!=='email' || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(el.value.trim()));
      el.classList.toggle('invalid',!ok); if(!ok && !bad) bad=el;
    });
    if(bad){st.className='status err';st.textContent='Please fill in the highlighted fields.';bad.focus();return;}
    var btn=f.querySelector('.submit');btn.disabled=true;btn.textContent='Sending...';st.className='status';st.textContent='';
    fetch(f.action,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(f)))})
      .then(function(r){return r.json().then(function(j){return {ok:r.ok&&j.success!==false,j:j};});})
      .then(function(res){
        if(res.ok){if(window.goatcounter&&window.goatcounter.count)window.goatcounter.count({path:'quote-form-sent',title:'Quote form sent',event:true});f.reset();st.className='status ok';st.textContent="Thanks! Your request is in. We'll reply by email within two business days.";}
        else throw new Error(res.j&&res.j.message);
      })
      .catch(function(){st.className='status err';st.innerHTML='Something went wrong. Please email us at <a href="mailto:enquiries@strangelyserious.com">enquiries@strangelyserious.com</a>.';})
      .finally(function(){btn.disabled=false;btn.textContent='Send request';});
  });
  f.addEventListener('input',function(e){e.target.classList.remove('invalid');});
  var type=f.querySelector('[name=project_type]'),note=document.getElementById('audit-note');
  function syncNote(){note.hidden=type.value!=='AI search visibility audit';}
  type.addEventListener('change',syncNote);
  f.addEventListener('reset',function(){setTimeout(syncNote,0);});
})();

/* Landing tunnel: one WebGL canvas draws an endless round grid tunnel on the GPU.
   The grid spacing divides the tunnel's circumference exactly, so the pattern wraps around with no seam. Lines are anti-aliased per pixel and fade out before they get small enough to shimmer.
   Runs at the screen's refresh rate, pauses when the landing is covered or the tab is hidden,
   draws a single still frame for "reduce motion", and falls back to the CSS grid if WebGL is unavailable. */
(function(){
  var hero=document.querySelector('.hero'),cv=hero&&hero.querySelector('.tunnel');
  if(!cv) return;
  var gl=cv.getContext('webgl',{antialias:false,alpha:false,depth:false,stencil:false,powerPreference:'low-power',preserveDrawingBuffer:false});
  if(!gl||!gl.getExtension('OES_standard_derivatives')) return;
  var vs='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var fs=[
  '#extension GL_OES_standard_derivatives : enable',
  '#ifdef GL_FRAGMENT_PRECISION_HIGH',
  'precision highp float;',
  '#else',
  'precision mediump float;',
  '#endif',
  'uniform vec2 R;uniform float T;uniform vec2 C;uniform float D;',
  'void main(){',
  '  vec2 p=(gl_FragCoord.xy-.5*R)/(.5*R.y);',
  '  p.y-=.06;',
  '  float asp=R.x/R.y;',
  '  vec3 ro=vec3(C,0.);',
  '  vec3 rd=normalize(vec3(p,-1.7));',
  '  float Rr=1.12*max(1.,sqrt(asp));',
  '  float P=6.2831853*Rr;',
  '  float L=P/floor(P/.48+.5);',
  '  vec2 o=ro.xy,dir=rd.xy;',
  '  float qa=max(dot(dir,dir),1e-8),qb=dot(o,dir),qc=dot(o,o)-Rr*Rr;',
  '  float t=(-qb+sqrt(max(qb*qb-qa*qc,0.)))/qa;',
  '  vec3 h=ro+rd*t;',
  '  float s=Rr*(atan(h.y,h.x)+3.1415927);',
  '  float z=h.z-T*.085;',
  '  vec2 g=vec2(s+z,s-z)/L;',
  '  vec2 g2=vec2(mod(s+.5*P,P)+z,mod(s+.5*P,P)-z)/L;',
  '  vec2 fw=max(min(fwidth(g),fwidth(g2)),1e-5);',
  '  vec2 d=abs(fract(g-.5)-.5)/fw;',
  '  float w=.95*D;',
  '  float a=max(1.-smoothstep(w-.9*D,w+.9*D,d.x),1.-smoothstep(w-.9*D,w+.9*D,d.y));',
  '  float cell=1./max(fw.x,fw.y);',
  '  a*=smoothstep(7.*D,22.*D,cell);',
  '  float fog=exp(-max(-h.z,0.)*.2);',
  '  vec3 col=vec3(.039,.039,.047);',
  '  col+=vec3(.486,.549,1.)*.11*exp(-dot(p,p)*2.2);',
  '  col+=mix(vec3(.55,.6,1.),vec3(1.),.55)*a*fog*.13;',
  '  gl_FragColor=vec4(col,1.);',
  '}'].join('\n');
  function sh(t,s){var o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return gl.getShaderParameter(o,gl.COMPILE_STATUS)?o:null;}
  var v=sh(gl.VERTEX_SHADER,vs),f=sh(gl.FRAGMENT_SHADER,fs);if(!v||!f) return;
  var pr=gl.createProgram();gl.attachShader(pr,v);gl.attachShader(pr,f);gl.linkProgram(pr);
  if(!gl.getProgramParameter(pr,gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  var al=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(al);gl.vertexAttribPointer(al,2,gl.FLOAT,false,0,0);
  var uR=gl.getUniformLocation(pr,'R'),uT=gl.getUniformLocation(pr,'T'),uC=gl.getUniformLocation(pr,'C'),uD=gl.getUniformLocation(pr,'D');
  hero.classList.add('gl');

  var still=window.matchMedia('(prefers-reduced-motion: reduce)');
  var fine=window.matchMedia('(pointer: fine)');
  var dpr=1,visible=true,raf=0,t0=performance.now(),tx=0,ty=0,cx=0,cy=0;
  function size(){
    dpr=Math.min(window.devicePixelRatio||1,2);
    var r=cv.getBoundingClientRect(),w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));
    if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;gl.viewport(0,0,w,h);}
    draw(performance.now());
  }
  function draw(now){
    cx+=(tx-cx)*.06;cy+=(ty-cy)*.06;
    gl.uniform2f(uR,cv.width,cv.height);gl.uniform1f(uT,still.matches?0:(now-t0)/1000);
    gl.uniform2f(uC,cx,cy);gl.uniform1f(uD,dpr);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function loop(now){raf=0;draw(now);if(visible&&!still.matches) raf=requestAnimationFrame(loop);}
  function start(){if(!raf&&visible&&!still.matches) raf=requestAnimationFrame(loop);}
  // Stop drawing once the next card fully covers the landing (it stays on the page underneath).
  function vis(){var v=window.scrollY<hero.offsetHeight;if(v!==visible){visible=v;if(v) start();}}
  window.addEventListener('scroll',vis,{passive:true});vis();
  if('ResizeObserver' in window) new ResizeObserver(size).observe(cv); else window.addEventListener('resize',size);
  window.addEventListener('pointermove',function(e){
    if(!fine.matches||still.matches) return;
    tx=(e.clientX/window.innerWidth-.5)*-.22;ty=(e.clientY/window.innerHeight-.5)*.16;
  },{passive:true});
  if(still.addEventListener) still.addEventListener('change',function(){size();start();});
  size();start();
})();

/* Stacked cards: a card taller than the screen sticks by its bottom edge, so all of it can be read
   before the next card slides over it. Recalculated only when sizes change, never while scrolling. */
(function(){
  var cards=[].slice.call(document.querySelectorAll('main > .card'));
  if(!cards.length) return;
  var bar=document.querySelector('header'),queued=false;
  function fit(){
    queued=false;
    var vh=window.innerHeight,head=bar?bar.offsetHeight:0;
    cards.forEach(function(c){
      var h=c.offsetHeight,top=h>vh-head?vh-h:head;
      c.style.setProperty('--stick',top+'px');
      c.style.setProperty('--oy',Math.round(Math.max(0,-top)+(vh-Math.max(top,0))/2)+'px');
    });
  }
  function queue(){if(!queued){queued=true;requestAnimationFrame(fit);}}
  if('ResizeObserver' in window){var ro=new ResizeObserver(queue);cards.forEach(function(c){ro.observe(c);});}
  window.addEventListener('resize',queue);
  fit();
})();
