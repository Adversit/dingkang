// The print is flat. Only the thin metal is raised. A long softbox sweeps
// across the individual ridges, with a second, sharper reflection at the rim.
export function surface(canvas, flat = false) {
  const gl = !flat && canvas.getContext('webgl2', {
    alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: 'low-power',
  });
  if (!gl) return brushed(canvas);

  function shader(kind, code) {
    const result = gl.createShader(kind);
    gl.shaderSource(result, code);
    gl.compileShader(result);
    if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(result));
    return result;
  }
  const program = gl.createProgram();
  const vertex = shader(gl.VERTEX_SHADER, `#version 300 es
out vec2 uv;
void main(){
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = vec2(p.x,1.-p.y);
  gl_Position = vec4(p*2.-1.,0.,1.);
}`);
  const fragment = shader(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;
in vec2 uv;
out vec4 pixel;
uniform vec2 tilt;
uniform sampler2D paper, layer, motif, accents;
uniform mat3 inversePose;
uniform bool moving;
float grain(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3,p3.yzx + 33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float lamp(float x, float width){
  return exp2(-x*x/(width*width));
}
void main(){
  vec4 metal = texture(layer,uv);
  vec3 paperColor = texture(paper,uv).rgb;
  vec2 stepUV = vec2(.72 / 360., .72 / 504.);
  float l = texture(layer,uv-vec2(stepUV.x,0.)).a;
  float r = texture(layer,uv+vec2(stepUV.x,0.)).a;
  float t = texture(layer,uv-vec2(0.,stepUV.y)).a;
  float b = texture(layer,uv+vec2(0.,stepUV.y)).a;
  vec2 slope = vec2(l-r,t-b);
  float lift = texture(layer,uv-stepUV).a;
  if(moving && uv.y < .58){
    vec2 size = vec2(360.,288.);
    vec2 f = (inversePose*vec3(uv*vec2(360.,504.),1.)).xy/size;
    vec2 e = vec2(.72)/size;
    vec4 ink = texture(motif,f);
    vec4 trim = texture(accents,f);
    float shade = .24*texture(motif,f-vec2(1.1,1.7)/size).a;
    float amount = min(1.,ink.a+trim.a);
    paperColor = ink.rgb + paperColor*(1.-ink.a)*(1.-shade);
    metal.rgb *= 1.-shade;
    metal = trim + metal*(1.-trim.a)*(1.-ink.a);
    if(amount > .001){
      float a = texture(accents,f-vec2(e.x,0.)).a;
      float b = texture(accents,f+vec2(e.x,0.)).a;
      float c = texture(accents,f-vec2(0.,e.y)).a;
      float d = texture(accents,f+vec2(0.,e.y)).a;
      slope = mix(slope,vec2(a-b,c-d),amount);
      lift = mix(lift,texture(accents,f-e).a,amount);
    }
  }
  vec2 p = (uv-.5) * vec2(1.,1.4);
  float speck = grain(floor(uv*vec2(983.,1376.)));
  float thread = grain(vec2(floor(uv.y*1533.),floor(uv.x*153.)));
  vec2 axis = normalize(vec2(1.+tilt.y*.22,.44+tilt.y*.34));
  float pass = dot(p,axis) - tilt.x*.57 - tilt.y*.29 + .09;
  float window = lamp(pass,.25) + .25 * lamp(pass+.36,.12);
  float rim = dot(slope,normalize(vec2(-.74,-.82)+tilt*.55));
  float angle = pass + dot(slope,axis)*.096 + (thread-.5)*.02;
  float shine = lamp(angle,.069) + .64*lamp(angle-.28,.027) + .81*lamp(angle+.41,.047);
  float light = .5 + .5*cos(15.*angle - 1.1);
  float spark = smoothstep(.939,1.,speck) * lamp(angle+(thread-.5)*.7,.044);
  vec3 linen = paperColor*(.92 + .13*window-.24*lift) + vec3(.036,.028,.016)*window;
  linen += vec3(.15,.118,.067)*max(rim,0.) + .009*(speck-.5);
  vec3 enamel = metal.rgb / max(.001,metal.a);
  vec3 copper = enamel * vec3(.84,.65,.48);
  vec3 gold = mix(copper,enamel,.49+.48*light);
  gold *= .93 + .16*window + .18*rim + (speck-.5)*.18 + (thread-.5)*.06;
  gold += vec3(.17,.23,.32)*shine + vec3(.69,.70,.85)*spark;
  gold = mix(gold,vec3(1.,.989,.898),smoothstep(.53,1.11,shine)*.72);
  pixel = vec4(mix(linen,gold,metal.a),1.);
}`);
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const tilt = gl.getUniformLocation(program, 'tilt');
  const inversePose = gl.getUniformLocation(program,'inversePose');
  const moving = gl.getUniformLocation(program,'moving');
  for (const [unit, name] of ['paper', 'layer', 'motif', 'accents'].entries()) {
    gl.uniform1i(gl.getUniformLocation(program,name), unit);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  function texture(unit,image) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    if (image) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  }
  let current;
  return {
    mode: 'webgl2',
    upload(art) {
      if (art !== current) {
        texture(0,art.paper);
        texture(2,art.foreground?.paper);
        texture(3,art.foreground?.metal);
        gl.uniform1i(moving,Boolean(art.foreground));
        current = art;
      }
      texture(1,art.metal);
    },
    draw(x,y,animate = true) {
      if (current.foreground) {
        const {a,b,c,d,e,f} = current.foreground.pose(animate ? x : 0, animate ? y : 0).inverse();
        gl.uniformMatrix3fv(inversePose,false,[a,b,0,c,d,0,e,f,1]);
      }
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform2f(tilt, x,y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

// The same two physical plates also work without a GPU. Light is painted into
// the metal in a separate canvas, leaving the paper's original pigment intact.
function brushed(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const glint = document.createElement('canvas');
  const c = glint.getContext('2d');
  let plate;
  return {
    mode: 'canvas',
    upload(art) {
      plate = art;
      if (glint.width !== canvas.width) {
        glint.width = canvas.width;
        glint.height = canvas.height;
      }
    },
    draw(x,y,animate = true) {
      const { width: w, height: h } = canvas;
      const center = w*(.42+x*.51+y*.25);
      const ray = c.createLinearGradient(center-w*.98, h*(.2-.1*y), center+w*.98, h*(.8+.1*y));
      for (const [stop, color] of [
        [0,'#ae66364d'], [.29,'#fff4ceb8'], [.37,'#92511d66'],
        [.45,'#ffd36f36'], [.5,'#ffffedee'], [.56,'#eff2d943'],
        [.6,'#80371166'], [.65,'#ffedbbb5'], [.7,'#bf914722'], [1,'#bf763a5b'],
      ]) ray.addColorStop(stop, color);
      c.globalCompositeOperation = 'copy';
      c.drawImage(plate.metal, 0,0,w,h);
      ctx.drawImage(plate.paper, 0,0,w,h);
      if (plate.foreground) {
        const {paper,metal,pose} = plate.foreground;
        const transform = pose(animate ? x : 0, animate ? y : 0);
        for (const brush of [ctx,c]) {
          brush.save();
          brush.setTransform(new DOMMatrix().scale(w/360,h/504).multiply(transform));
          if (brush === c) c.globalCompositeOperation = 'destination-out';
          brush.drawImage(paper,0,0,360,288);
          if (brush === c) {
            c.globalCompositeOperation = 'source-over';
            c.drawImage(metal,0,0,360,288);
          }
          brush.restore();
        }
      }
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = ray;
      c.fillRect(0,0,w,h);
      ctx.drawImage(glint, 0,0);
    },
  };
}
