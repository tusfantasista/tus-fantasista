// Each exposure is a curved quad mesh. Bend, tilt and depth are continuous at the splices.
const vertex = `
precision highp float;
attribute vec2 uv;
uniform float time, offset, bend, roll, zoom, aspect, shift, row;
varying vec2 vUv;
varying float edge, distanceZ, world;
void main() {
  float u = uv.x - .5 + offset;
  float v = (.5-uv.y)*.826;
  float az = .98*u + .59*time + row;
  float z = bend*(.16*sin(az*1.6) + .235*(cos(1.65*u + .63*time)-1.) - .16*u*u);
  float turn = bend*(.135*cos(az*1.6) + .13*sin(1.31*u + time*.38));
  float y = v*cos(turn) + bend*(.158*sin(u*1.75 + .59*time)+.049*cos(az*1.2));
  float x = u - .05*bend*sin(az);
  float d = 1.-z-v*sin(turn);
  vec2 p = mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*vec2(x,y);
  gl_Position=vec4(p.x*zoom/aspect, p.y*zoom + shift*d, 0., d);
  vUv=uv;
  edge=turn;
  distanceZ=d;
  world=u;
}`;
const fragment = `
precision highp float;
uniform sampler2D film;
uniform float time, bend, row;
varying vec2 vUv;
varying float edge, distanceZ, world;
float band(float x, float s){return exp(-x*x/(s*s));}
void main() {
  float v=abs(vUv.y-.5)*2.;
  float u=abs(vUv.x-.5)*2.;
  float lamp=world*1.7 + .22*vUv.y - 1.6*sin(.96*time+row*1.6) + edge;
  vec3 spec=vec3(1.,.73,.42)*band(lamp,.36);
  vec3 rim=vec3(.77,.5,.21)+vec3(.25,.23,.18)*cos(world*4.+time*1.1);
  float holes=abs(fract(vUv.x*14.)-.5);
  float gold=band(v-.996,.009)+.8*band(v-.826,.006);
  vec3 base=vec3(.042,.046,.064)+rim*(.064+.021*cos(v*170.));
  if(v>.848 && v<.971) {
    float hole=length(max(vec2(holes*.086,abs(v-.91)) - vec2(.018,.026),vec2(0.)));
    if(hole<.005) discard;
    gold+=.85*band(hole-.007,.002);
  }
  vec3 tint=vec3(.64,.79,1.)*band(lamp+2.,.7);
  vec3 color=base + rim*gold + (spec*.15+tint*.06)*(1.+gold*1.4);
  if(v<.798 && u<.956) {
    vec2 coord = (vUv-.5)/vec2(.956,.798)+.5;
    color=texture2D(film,coord).rgb;
    color*=1.-bend*(.11*pow(v,2.)+.06*u*u);
    color+=bend*(spec*.083+tint*.038+vec3(.015,.012,.01));
  }
  color*=mix(1.,clamp(1.13-.34*(distanceZ-.48),.34,1.),bend);
  gl_FragColor=vec4(color,1.);
}`;

export function renderer(canvas:HTMLCanvasElement, images:HTMLImageElement[]) {
  const gl=canvas.getContext('webgl',{preserveDrawingBuffer:true, antialias:true,alpha:true})!;
  if(!gl)throw new Error("WebGL is required for the offline renderer.");
  const program=gl.createProgram()!;
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const) {
    const shader=gl.createShader(type)!;gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader)!);
    gl.attachShader(program,shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program)!);
  gl.useProgram(program);
  const verts=[];
  for(let i=0;i<=80;i++)verts.push(i/80,0,i/80,1);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
  const uv=gl.getAttribLocation(program,'uv');gl.enableVertexAttribArray(uv);
  gl.vertexAttribPointer(uv,2,gl.FLOAT,false,0,0);
  const textures=images.map((img,i)=>{
    const tex=gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D,tex);
    const c=document.createElement('canvas'); c.width=1024;c.height=1024;
    const ctx=c.getContext('2d')!;
    const w=img.naturalWidth,h=img.naturalHeight,ratio=1.45;
    const cw=Math.min(w,h*ratio),ch=Math.min(w/ratio,h);
    const anchor=i===0?.1:.42;
    ctx.drawImage(img,(w-cw)*.5,(h-ch)*anchor,cw,ch,0,0,1024,1024);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return tex;
  });
  function set(k:string,v:number){gl.uniform1f(gl.getUniformLocation(program,k),v)}
  return (time:number,pos:number,zoom:number,bend:number,roll:number,shift:number,row:number)=>{
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    set('time',time);set('aspect',canvas.width/canvas.height);set('zoom',zoom);set('bend',bend);
    set('roll',roll);set('shift',shift);set('row',row);
    const start=Math.round(pos);
    const draw=(n:number)=>{
      set('offset',n-pos);const len=textures.length;
      gl.bindTexture(gl.TEXTURE_2D,textures[(n%len+len)%len]);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,verts.length/2);
    };
    for(let i=5;i>=1;i--){draw(start-i);draw(start+i)}
    draw(start);
  }
}
