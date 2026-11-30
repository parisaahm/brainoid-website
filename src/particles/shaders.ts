import { ANATOMY_BEAD_COUNT } from './formations'

export const vertexShader = `#version 300 es
precision highp float;
in vec3 aFrom;
in vec3 aTo;
in vec4 aTraits;
in vec2 aGraph;
in float aLibrarySource;
in float aAnatomyBead;
uniform vec2 uSize, uCenter, uCategory;
uniform vec4 uRotation;
uniform float uScale, uDpr, uBlend, uTime;
uniform vec4 uStreams[5], uOrigins[5];
uniform float uLines[5];
uniform vec2 uGraph;
uniform vec3 uColors[4];
uniform float uLibraryWeight, uAnatomyWeight;
uniform vec2 uAnchorEmphasis;
uniform vec3 uClusterCenters[5];
uniform ivec3 uLinkIds;
uniform vec4 uLinkBeads[3];
uniform vec4 uAnatomyBeads[${ANATOMY_BEAD_COUNT}];
out vec3 vColor;
out float vAlpha;
out float vSize;
out float vDepthRadius;

void main() {
  int type = int(aTraits.x);
  int source = int(uLibraryWeight>0.0 && uLibraryWeight>=aTraits.z ? aLibrarySource : aTraits.w);
  vec3 p = mix(aFrom,aTo,uBlend);
  float seed = aTraits.z;
  if(type==2 && uAnatomyWeight>0.0 && uAnatomyWeight>=seed) source = int(fract(seed*23.0)*4.0);
  float anchor = step(1.0,aTraits.y);
  float phase = uTime * (0.22 + seed*0.16) + seed*74.0;
  p += vec3(sin(phase),cos(phase*1.13),sin(phase*0.7)) * mix(.015,.004,uGraph.x) * (1.0-anchor);

  vec4 route = uStreams[type];
  float join = 0.0;
  float streamFade = 0.0;
  if(route.w>0.0 && aTraits.y<=.083){
    vec4 origin = uOrigins[type];
    float travel = smoothstep(seed*.32,.68+seed*.32,route.w);
    join = smoothstep(.0,.17,route.w);
    vec3 ribbon = mix(origin.xyz,route.xyz,travel);
    float spread = .035 + .08*travel;
    vec3 grainOffset = vec3((seed-.5)*spread,sin(seed*41.0)*spread,cos(seed*17.0)*spread);
    float row = step(.5,seed);
    vec3 lineOffset = vec3((fract(seed*2.0)-.5)*mix(.70,.49,row),.075-row*.14+grainOffset.y*.10,grainOffset.z*.23);
    ribbon += mix(grainOffset,lineOffset,uLines[type]*smoothstep(.75,1.0,travel));
    ribbon.y += .18*sin(travel*3.14159);
    p = mix(p,ribbon,join);
    streamFade = origin.w*join;
  }

  int linkIndex = gl_VertexID==uLinkIds.x ? 0 : gl_VertexID==uLinkIds.y ? 1 : gl_VertexID==uLinkIds.z ? 2 : -1;
  float signal = 0.0;
  if(linkIndex>=0){
    vec4 link = uLinkBeads[linkIndex];
    p += (link.xyz-aFrom)*(1.0-uBlend);
    signal = link.w*(1.0-uBlend);
  }
  float anatomyBead = step(1.0,aAnatomyBead)*uAnatomyWeight;
  float anatomySignal = 0.0;
  if(anatomyBead>0.0){
    vec4 link = uAnatomyBeads[int(aAnatomyBead)-1];
    p = mix(p,link.xyz,anatomyBead);
    anatomySignal = link.w;
  }
  vec3 local = p-uClusterCenters[type];
  float cy = uRotation.x, sy = uRotation.y;
  float cx = uRotation.z, sx = uRotation.w;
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
  exposure *= 1.0 + uAnatomyWeight*(type==2 ? .17 : .10);
  const vec3 mineralTint[4] = vec3[4](vec3(1.0,.71,.36),vec3(.32,.78,.92),vec3(1.0,.53,.49),vec3(.59,.61,.93));
  float tint = clamp(.15 + seed*.31 + p.y*.08,0.0,.48);
  vec3 material = mix(uColors[source],mineralTint[source],tint);
  float beadEmphasis = mix(1.0,type==2 ? uAnchorEmphasis.y : uAnchorEmphasis.x,anchor);
  vColor = material * mix(exposure,1.24,anchor*beadEmphasis);
  vColor = mix(vColor,mineralTint[source],max(signal*.61,join*.75));
  float grain = 1.23 + 1.88*pow(aTraits.y,4.0)*beadEmphasis;
  float bead = mix(7.0*pow(aTraits.y,74.0),8.8*pow(aTraits.y,68.0),uCategory.x) + 4.0*anchor;
  float lens = clamp(uScale/135.0,.43,1.08);
  float diameter = (grain*mix(.67,1.0,lens) + bead*lens*beadEmphasis) * mix(.84,1.09,front) * perspective;
  diameter += signal*2.8 + join*1.10;
  vAlpha = (.54+front*.34+seed*.10) * (1.0-streamFade);
  vec3 beadLight = mix(material*1.45,vec3(1.0,.96,.86),.28);
  vColor = mix(vColor,beadLight,anatomyBead);
  diameter = mix(diameter,(3.9+3.1*lens+seed*.9)*perspective,anatomyBead);
  vAlpha = mix(vAlpha,anatomySignal,anatomyBead);
  if(uGraph.x>0.0){
    float onCycle = 1.0-abs(aGraph.x-1.0);
    float edge = step(.5,aGraph.x);
    float reached = smoothstep(-.12,.035,uGraph.y-aGraph.y);
    float head = (1.0-smoothstep(.015,.23,abs(uGraph.y-aGraph.y))) * onCycle * step(.01,uGraph.y);
    vec3 edgeColor = mix(uColors[1]*.48,uColors[0],onCycle*reached);
    edgeColor = mix(edgeColor,mineralTint[0],head*.85);
    vColor = mix(vColor,vColor*mix(.80,1.0,front),uGraph.x*(1.0-edge));
    vColor = mix(vColor,edgeColor*mix(.76,1.08,front),uGraph.x*edge);
    diameter = mix(diameter,(.93 + head*.83) * perspective,uGraph.x*edge);
    vAlpha = mix(vAlpha,.43+onCycle*reached*.28+head*.16,uGraph.x*edge);
  }
  gl_PointSize = diameter*uDpr;
  vSize = gl_PointSize;
  vDepthRadius = diameter / (2.0*uScale*perspective) * .055;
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
