export const vertexShader = `#version 300 es
precision highp float;
in vec3 aPoint, aTraits;
uniform vec2 uSize;
uniform vec4 uRotation;
uniform float uScale, uDpr, uTime;
uniform vec3 uColors[5];
out vec3 vColor;
out float vAlpha, vSize, vDepthRadius;
void main() {
  int type = int(aTraits.x);
  float mark = aTraits.y, seed = aTraits.z;
  float anchor = step(1.0,mark);
  float phase = uTime*(.22+seed*.16)+seed*74.0;
  vec3 p = aPoint + vec3(sin(phase),cos(phase*1.13),sin(phase*.7))*.015*(1.0-anchor);
  p = vec3(uRotation.x*p.x+uRotation.y*p.z,p.y,-uRotation.y*p.x+uRotation.x*p.z);
  p = vec3(p.x,uRotation.z*p.y-uRotation.w*p.z,uRotation.w*p.y+uRotation.z*p.z);
  float perspective = 6.5/(6.5-p.z);
  gl_Position = vec4(p.xy*uScale*perspective*2.0/uSize,-p.z*.11,1.0);
  float front = smoothstep(-1.45,1.52,p.z);
  float exposure = clamp(.85+p.y*.28-p.x*.05+p.z*.03+(seed-.5)*.35,.37,1.19);
  const vec3 tints[5] = vec3[5](vec3(1,.71,.36),vec3(.32,.78,.92),vec3(.98,.88,.76),vec3(1,.53,.49),vec3(.59,.61,.93));
  vColor = mix(uColors[type],tints[type],clamp(.15+seed*.31+p.y*.08,0.0,.48))*mix(exposure,1.24,anchor);
  float lens = clamp(uScale/135.0,.43,1.08);
  float diameter = ((1.23+1.88*pow(mark,4.0))*mix(.67,1.0,lens)+(7.0*pow(mark,74.0)+4.0*anchor)*lens)*mix(.84,1.09,front)*perspective;
  vAlpha = .54+front*.34+seed*.1;
  gl_PointSize = diameter*uDpr;
  vSize = gl_PointSize;
  vDepthRadius = diameter/(2.0*uScale*perspective)*.055;
}`

export const fragmentShader = `#version 300 es
precision highp float;
in vec3 vColor;
in float vAlpha;
in float vSize;
in float vDepthRadius;
out vec4 color;
void main() {
  vec2 pt = gl_PointCoord*2.0-1.0;
  float radius = dot(pt,pt);
  if(radius > 1.0 || vAlpha < .01) discard;

  // Reconstruct the sphere's visible surface so beads can shade and occlude each other.
  float face = sqrt(1.0-radius);
  vec3 normal = vec3(pt.x,-pt.y,face);
  vec3 key = normalize(vec3(-.48,.65,.66));
  vec3 halfVector = normalize(key+vec3(0,0,1));
  float diffuse = max(0.0,dot(normal,key));
  float highlight = pow(max(0.0,dot(normal,halfVector)),18.0);
  float surface = smoothstep(1.65,5.5,vSize);
  float rim = 1.0-smoothstep(max(.18,1.0-2.3/vSize),1.0,radius);
  vec3 lit = vColor*mix(.93,.25+.91*diffuse,surface) + vec3(1.0,.95,.86)*highlight*(.07+.27*surface);
  gl_FragDepth = gl_FragCoord.z - face*vDepthRadius;
  color = vec4(lit,rim*vAlpha);
}`
