export const vertexShader = `#version 300 es
precision highp float;
in vec3 aFrom;
in vec3 aTo;
in vec4 aTraits;
in vec2 aGraph;
uniform vec2 uSize, uCenter, uAngles, uCategory;
uniform float uScale, uDpr, uBlend, uTime, uCopy, uCopyAlpha, uDetail;
uniform vec4 uStreams[5], uOrigins[5];
uniform float uLines[5];
uniform vec3 uCopyOrigin;
uniform vec4 uCopyReceiver;
uniform vec2 uGraph;
uniform vec3 uColors[5];
uniform vec3 uClusterCenters[5];
uniform ivec3 uLinkIds;
uniform vec4 uLinkBeads[3];
out vec3 vColor;
out float vAlpha;
out float vSize;
out float vDepthRadius;

void main() {
  int type = int(aTraits.x);
  float copy = aTraits.w;
  vec3 p = mix(aFrom,aTo,uBlend);
  float seed = aTraits.z;
  float anchor = step(1.0,aTraits.y);
  float phase = uTime * (0.22 + seed*0.16) + seed*74.0;
  p += vec3(sin(phase),cos(phase*1.13),sin(phase*0.7)) * mix(.015,.004,uGraph.x) * (1.0-copy) * (1.0-anchor);

  vec4 route = uStreams[type];
  vec4 origin = uOrigins[type];
  float chosen = step(aTraits.y,0.083);
  float travel = smoothstep(seed*.32,.68+seed*.32,route.w);
  float join = smoothstep(.0,.17,route.w)*chosen;
  vec3 ribbon = mix(origin.xyz,route.xyz,travel);
  float spread = .035 + .08*travel;
  vec3 grainOffset = vec3((seed-.5)*spread,sin(seed*41.0)*spread,cos(seed*17.0)*spread);
  float row = step(.5,seed);
  vec3 lineOffset = vec3((fract(seed*2.0)-.5)*mix(.70,.49,row),.075-row*.14+grainOffset.y*.10,grainOffset.z*.23);
  ribbon += mix(grainOffset,lineOffset,uLines[type]*smoothstep(.75,1.0,travel));
  ribbon.y += .18*sin(travel*3.14159);
  p = mix(p,ribbon,join);

  float transfer = smoothstep(seed*.45, .53 + seed*.45,uCopy);
  vec3 c = mix(uCopyOrigin,uCopyReceiver.xyz+aTo*uCopyReceiver.w,transfer);
  c.y += sin(transfer*3.14159) * (.17+seed*.13);
  p = mix(p,c,copy);

  int linkIndex = gl_VertexID==uLinkIds.x ? 0 : gl_VertexID==uLinkIds.y ? 1 : gl_VertexID==uLinkIds.z ? 2 : -1;
  float signal = 0.0;
  if(linkIndex>=0){
    vec4 link = uLinkBeads[linkIndex];
    p += (link.xyz-aFrom)*(1.0-uBlend);
    signal = link.w*(1.0-uBlend);
  }
  vec3 local = p-uClusterCenters[type];
  float cy = cos(uAngles.x), sy = sin(uAngles.x);
  float cx = cos(uAngles.y), sx = sin(uAngles.y);
  p = vec3(cy*p.x+sy*p.z,p.y,-sy*p.x+cy*p.z);
  p = vec3(p.x,cx*p.y-sx*p.z,sx*p.y+cx*p.z);
  float perspective = 6.5/(6.5-p.z);
  vec2 xy = p.xy*uScale*perspective + uCenter;
  gl_Position = vec4(xy*2.0/uSize,-p.z*.11,1.0);

  float front = smoothstep(-1.45,1.52,p.z);
  float exposure = clamp(.85 + p.y*.28 - p.x*.05 + p.z*.03 + (seed-.5)*.35,.37,1.19);
  float clusterLight = clamp(.92 + dot(local,vec3(-.23,.66,.22)) + (seed-.5)*.42,.36,1.35);
  float selected = 1.0-step(.5,abs(float(type)-uCategory.y));
  float emphasis = mix(1.0,mix(.86,1.14,selected),step(0.0,uCategory.y)*uCategory.x);
  exposure = mix(exposure,clusterLight,uCategory.x)*emphasis;
  const vec3 mineralTint[5] = vec3[5](vec3(1.0,.71,.36),vec3(.32,.78,.92),vec3(.98,.88,.76),vec3(1.0,.53,.49),vec3(.59,.61,.93));
  float tint = clamp(.15 + seed*.31 + p.y*.08,0.0,.48);
  vColor = mix(uColors[type],mineralTint[type],tint) * mix(exposure,1.24,anchor);
  vColor = mix(vColor,vec3(.98,.96,.93),signal*.61);
  vColor = mix(vColor,mix(uColors[type],vec3(1.0,.96,.88),.30),join*.75);
  vColor = mix(vColor,mix(uColors[type],vec3(1.0,.86,.87),.30),copy*.75);
  float onCycle = 1.0-abs(aGraph.x-1.0);
  float edge = step(.5,aGraph.x);
  float reached = smoothstep(-.12,.035,uGraph.y-aGraph.y);
  float head = (1.0-smoothstep(.015,.23,abs(uGraph.y-aGraph.y))) * onCycle * step(.01,uGraph.y);
  vec3 edgeColor = mix(vec3(.29,.34,.41),vec3(.93,.69,.37),onCycle*reached);
  edgeColor = mix(edgeColor,vec3(1.0,.90,.70),head*.85);
  vColor = mix(vColor,vColor*mix(.80,1.0,front),uGraph.x*(1.0-edge));
  vColor = mix(vColor,edgeColor*mix(.76,1.08,front),uGraph.x*edge);

  float grain = 1.23 + 1.88*pow(aTraits.y,4.0);
  float bead = mix(7.0*pow(aTraits.y,74.0),8.8*pow(aTraits.y,68.0),uCategory.x) + 4.0*anchor;
  float lens = clamp(uScale/135.0,.43,1.08);
  float diameter = (grain*mix(.67,1.0,lens) + bead*lens) * mix(.84,1.09,front) * perspective;
  diameter += signal*2.8 + join*1.10;
  diameter = mix(diameter,(.93 + head*.83) * perspective,uGraph.x*edge);
  diameter = mix(diameter,1.45+seed*.7,copy);
  gl_PointSize = diameter*uDpr*uDetail;
  vSize = gl_PointSize;
  vDepthRadius = diameter / (2.0*uScale*perspective) * .055;
  vAlpha = mix(.54+front*.34+seed*.10,uCopyAlpha*.82,copy);
  vAlpha *= 1.0-origin.w*join;
  vAlpha = mix(vAlpha,.43+onCycle*reached*.28+head*.16,uGraph.x*edge);
  if(linkIndex>=0) vAlpha *= mix(1.0,.06+.94*uLinkBeads[linkIndex].w,1.0-uBlend);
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
