import { connectionTiming } from './choreography'
import { KNOWLEDGE_BEAD_COUNT, KNOWLEDGE_LINKS, KNOWLEDGE_LINK_RANGE } from './formations'

export const vertexShader = `#version 300 es
precision highp float;
in vec3 aFrom;
in vec3 aTo;
in vec4 aTraits;
in vec2 aGraph;
in float aLibrarySource;
in float aKnowledgeBead;
in float aShellFinish;
in float aRidgeFinish;
uniform vec2 uSize, uCenter, uBlend;
// Source material weight, selected group, loose-ridge material weight.
uniform vec3 uCategory;
uniform vec4 uRotation;
uniform float uScale, uDpr, uTime, uRidgeDiameter;
uniform vec4 uStreams[5], uOrigins[5];
uniform float uLines[5];
uniform vec2 uGraph;
uniform float uHeroLights[5];
uniform float uHeroIntake;
uniform float uOrbCover;
uniform vec3 uConnection;
uniform vec3 uColors[4];
uniform vec3 uRidgeColors[4];
uniform float uLibraryWeight;
uniform vec2 uAnchorEmphasis;
uniform vec3 uClusterCenters[5];
uniform vec4 uKnowledgeBeads[${KNOWLEDGE_BEAD_COUNT}];
uniform vec3 uKnowledgeCurves[${KNOWLEDGE_LINKS.length*4}];
out vec3 vColor;
out float vAlpha;
out float vSize;
out float vDepthRadius;

vec3 knowledgePath(int source,float progress){
  float t=${KNOWLEDGE_LINK_RANGE}*progress;
  float inv=1.0-t;
  int i=source*4;
  return inv*inv*inv*uKnowledgeCurves[i]
    + 3.0*inv*inv*t*uKnowledgeCurves[i+1]
    + 3.0*inv*t*t*uKnowledgeCurves[i+2]
    + t*t*t*uKnowledgeCurves[i+3];
}

void main() {
  int type = int(aTraits.x);
  int source = int(uLibraryWeight>0.0 && uLibraryWeight>=aTraits.z ? aLibrarySource : aTraits.w);
  float shell = type==2 ? uCategory.z : uCategory.x;
  float finish = mix(aShellFinish,aRidgeFinish,uCategory.z);
  vec3 p = mix(aFrom,aTo,type==2 ? uBlend.y : uBlend.x);
  float seed = aTraits.z;
  int knowledgeSource = int(fract(seed*23.0)*4.0);
  if(type==2 && uCategory.x>0.0 && uCategory.x>=seed) source = knowledgeSource;
  float flightOpacity = 1.0;
  if(type==2 && uConnection.z>0.0){
    float departure = ${connectionTiming.departure}+seed*${connectionTiming.departureSpread}+float(knowledgeSource)*${connectionTiming.routeDelay};
    float flight = clamp((uConnection.x-departure)/${connectionTiming.flight},0.0,1.0);
    if(flight>0.0){
      float travel = smoothstep(.08,.84,flight);
      vec3 path = knowledgePath(knowledgeSource,travel);
      path += vec3(0.0,(aTraits.y-.5)*.11,sin(seed*74.0)*.10)*sin(travel*3.14159);
      vec3 arrival = mix(path,aTo,smoothstep(.72,1.0,flight));
      p = mix(aFrom,arrival,smoothstep(0.0,.29,flight));
      flightOpacity -= .68*smoothstep(.15,.55,flight)*(1.0-smoothstep(.72,1.0,flight));
    }
  }
  float anchor = step(1.0,aTraits.y);
  float phase = uTime * (0.22 + seed*0.16) + seed*74.0;
  p += vec3(sin(phase),cos(phase*1.13),sin(phase*0.7)) * mix(.015,.004,max(uGraph.x,uCategory.z)) * (1.0-anchor);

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

  float knowledgeBead = step(1.0,aKnowledgeBead)*uConnection.y*smoothstep(.015,.14,uConnection.x);
  float beadOpacity = 0.0;
  if(knowledgeBead>0.0){
    vec4 link = uKnowledgeBeads[int(aKnowledgeBead)-1];
    p = mix(p,link.xyz,knowledgeBead);
    beadOpacity = link.w;
  }
  vec3 local = p-uClusterCenters[type];
  float cy = uRotation.x, sy = uRotation.y;
  float cx = uRotation.z, sx = uRotation.w;
  p = vec3(cy*p.x+sy*p.z,p.y,-sy*p.x+cy*p.z);
  p = vec3(p.x,cx*p.y-sx*p.z,sx*p.y+cx*p.z);
  float perspective = 6.5/(6.5-p.z);
  vec2 xy = p.xy*uScale*perspective + uCenter;
  float intakePresence = 0.0;
  if(uHeroIntake<1.0 && aTraits.y<.92 && fract(seed*37.0+aTraits.y*19.0)<.0065){
    // Reserve a few original grains offscreen until the second question draws them in.
    float stagger = fract(seed*23.0+aTraits.y*41.0);
    float departure = .72*mix(stagger,stagger*stagger,.52);
    float progress = clamp((uHeroIntake-departure)/(.20+seed*.07),0.0,1.0);
    float side = source==0 || source==2 ? -1.0 : 1.0;
    float band = source<2 ? 1.0 : -1.0;
    vec2 start = vec2(side*(uSize.x*.506+5.0+seed*9.0),uCenter.y+uScale*(band*.74+(seed-.5)*.72));
    vec2 bend = mix(start,xy,.48)+vec2(0.0,band*uScale*.32);
    float travel = progress*(1.0+progress*(1.0-progress));
    xy = mix(mix(start,bend,travel),mix(bend,xy,travel),travel);
    intakePresence = 1.0-smoothstep(.18,.75,progress);
  }
  gl_Position = vec4(xy*2.0/uSize,-p.z*.11,1.0);

  float front = smoothstep(-1.45,1.52,p.z);
  float exposure = clamp(.85 + p.y*.28 - p.x*.05 + p.z*.03 + (seed-.5)*.35,.37,1.19);
  float clusterLight = clamp(.92 + dot(local,vec3(-.23,.66,.22)) + (seed-.5)*.42,.36,1.35);
  float selected = 1.0-step(.5,abs(float(type)-uCategory.y));
  float emphasis = mix(1.0,mix(.86,1.14,selected),step(0.0,uCategory.y)*uCategory.x);
  exposure = mix(exposure,clusterLight,uCategory.x)*emphasis;
  exposure *= 1.0 + uCategory.x*(type==2 ? .17 : .10);
  float shellExposure = (.29+.95*finish+seed*.11)*mix(.83,1.16,front)*emphasis;
  exposure = mix(exposure,shellExposure,shell);
  const vec3 mineralTint[4] = vec3[4](vec3(1.0,.71,.36),vec3(.32,.78,.92),vec3(1.0,.53,.49),vec3(.59,.61,.93));
  float tint = clamp(.15 + seed*.31 + p.y*.08,0.0,.48);
  tint = mix(tint,.10+.16*seed,shell);
  vec3 material = mix(uColors[source],mineralTint[source],tint);
  float beadEmphasis = mix(1.0,type==2 ? uAnchorEmphasis.y : uAnchorEmphasis.x,anchor);
  vColor = material * mix(exposure,1.24,anchor*beadEmphasis);
  vec3 ridgePigment = uRidgeColors[source]*(.30+.99*aRidgeFinish)*mix(.94,1.05,front);
  vColor = mix(vColor,ridgePigment,uCategory.z);
  vColor = mix(vColor,mineralTint[source],join*.75);
  float grain = 1.23 + 1.88*pow(aTraits.y,4.0)*beadEmphasis;
  float bead = mix(7.0*pow(aTraits.y,74.0),8.8*pow(aTraits.y,68.0),uCategory.x) + 4.0*anchor;
  bead *= 1.0 - .52*uCategory.z;
  float lens = clamp(uScale/135.0,.43,1.08);
  float diameter = (grain*mix(.67,1.0,lens) + bead*lens*beadEmphasis) * mix(.84,1.09,front) * perspective;
  diameter += join*1.10;
  diameter = mix(diameter,max(diameter,2.7),intakePresence);
  vAlpha = (.54+front*.34+seed*.10) * (1.0-streamFade)*flightOpacity;
  diameter *= mix(1.0,.48+.45*finish,shell);
  vAlpha *= mix(1.0,.44+.56*finish,shell);
  diameter *= mix(1.0,uRidgeDiameter,uCategory.z);
  vAlpha = min(1.0,vAlpha*(1.0+.22*uCategory.z));
  float light = anchor*uHeroLights[type];
  vColor = mix(vColor,vec3(1.0,.96,.84),light*.90);
  diameter += light*8.0*lens;
  vAlpha = mix(vAlpha,1.0,light);
  float orbRoute = step(.001,uOrbCover);
  vec3 beadLight = mix(material*1.45,vec3(1.0,.96,.86),.28*(1.0-orbRoute));
  vColor = mix(vColor,beadLight,knowledgeBead);
  diameter = mix(diameter,(3.9+3.1*lens+seed*.9)*perspective*mix(1.0,.48,orbRoute),knowledgeBead);
  vAlpha = mix(vAlpha,beadOpacity,knowledgeBead);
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
  if(type==2) vAlpha *= 1.0-uOrbCover;
  gl_PointSize = diameter*uDpr;
  vSize = gl_PointSize;
  vDepthRadius = diameter / (2.0*uScale*perspective) * .055;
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
