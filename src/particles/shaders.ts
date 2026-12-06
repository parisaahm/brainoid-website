import { OPENING_SPHERE_RADIUS, MEMORY_ORB_RADIUS } from './memory-grains'
import { orbLighting, orbBeads } from './orb-material'

export const vertexShader = `#version 300 es
precision highp float;
in vec3 aFrom;
in vec3 aTo;
in vec4 aTraits;
in vec4 aOpeningGrain;
in vec2 aGraph;
in float aRidgeFinish;
uniform vec2 uSize, uCenter;
uniform vec4 uPointer;
uniform float uBlend;
uniform bool uSeparating;
uniform vec3 uPeelPhases[4], uSourceTravel[4];
// Ridge material weight and selected source group.
uniform vec2 uCategory;
uniform vec4 uRotation;
uniform float uScale, uDpr, uTime, uRidgeDiameter;
uniform vec4 uStreams[5], uOrigins[5];
uniform float uLines[5];
uniform vec2 uGraph;
uniform float uHeroLights[5];
uniform float uHeroIntake;
uniform float uOpeningWeight;
uniform vec3 uColors[4];
uniform vec3 uRidgeColors[4];
uniform vec2 uAnchorEmphasis;
uniform vec3 uClusterCenters[5];
out vec3 vColor;
out float vAlpha;
out float vSize;
out float vDepthRadius;
flat out int vOrbProfile;

${orbLighting}

void main() {
  int type = int(aTraits.x);
  int source = int(aTraits.w);
  float ridge = uCategory.x;
  vec3 p = mix(aFrom,aTo,uBlend);
  float seed = aTraits.z;
  if(uSeparating){
    vec3 weights = uPeelPhases[source];
    vec2 outward = vec2(source%2==0 ? -1.0 : 1.0, source<2 ? 1.0 : -1.0);
    float edge = clamp(.38*dot(outward,aFrom.xy)-.35+(seed-.5)*.28,-.5,.6);
    p = mix(aFrom,aTo,weights.x) + uSourceTravel[source]*(weights.y+weights.z*edge)
      + weights.z*vec3(outward*vec2(.32,.46),.45);
  }
  float anchor = step(1.0,aTraits.y);
  float phase = uTime * (0.22 + seed*0.16) + seed*74.0;
  p += vec3(sin(phase),cos(phase*1.13),sin(phase*0.7)) * mix(.015,.004,uGraph.x) * (1.0-ridge) * (1.0-anchor) * (1.0-uOpeningWeight);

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

  vec3 local = p-uClusterCenters[type];
  float cy = uRotation.x, sy = uRotation.y;
  float cx = uRotation.z, sx = uRotation.w;
  p = vec3(cy*p.x+sy*p.z,p.y,-sy*p.x+cy*p.z);
  p = vec3(p.x,cx*p.y-sx*p.z,sx*p.y+cx*p.z);
  float perspective = mix(6.5/(6.5-p.z),1.0,uOpeningWeight);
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
    xy = mix(mix(mix(start,bend,travel),mix(bend,xy,travel),travel),xy,uOpeningWeight);
    intakePresence = 1.0-smoothstep(.18,.75,progress);
  }
  // uPointer is in the same projected CSS-pixel space as xy, at any screen density.
  vec2 away = xy-uPointer.xy;
  float distanceToMouse = length(away);
  if(uPointer.w>0.0 && distanceToMouse<uPointer.z){
    float t = distanceToMouse/uPointer.z;
    vec2 direction = distanceToMouse>.001 ? away/distanceToMouse : vec2(cos(seed*6.2831853),sin(seed*6.2831853));
    float depthWeight = mix(.28,1.0,smoothstep(-1.05,.95,p.z))*(1.0-ridge*anchor);
    xy += direction*(.55*uPointer.z*uPointer.w*depthWeight*(1.0-t)*(1.0-t)*(1.0+2.0*t));
  }
  gl_Position = vec4(xy*2.0/uSize,-p.z*.11,1.0);

  float front = smoothstep(-1.45,1.52,p.z);
  float exposure = clamp(.85 + p.y*.28 - p.x*.05 + p.z*.03 + (seed-.5)*.35,.37,1.19);
  float clusterLight = clamp(.92 + dot(local,vec3(-.23,.66,.22)) + (seed-.5)*.42,.36,1.35);
  float selected = 1.0-step(.5,abs(float(type)-uCategory.y));
  float emphasis = mix(1.0,mix(.86,1.14,selected),step(0.0,uCategory.y)*uCategory.x);
  exposure = mix(exposure,clusterLight,uCategory.x)*emphasis;
  exposure *= 1.0 + uCategory.x*(type==2 ? .17 : .10);
  float ridgeExposure = (.29+.95*aRidgeFinish+seed*.11)*mix(.83,1.16,front)*emphasis;
  exposure = mix(exposure,ridgeExposure,ridge);
  const vec3 mineralTint[4] = vec3[4](vec3(1.0,.71,.36),vec3(.32,.78,.92),vec3(1.0,.53,.49),vec3(.59,.61,.93));
  float tint = clamp(.15 + seed*.31 + p.y*.08,0.0,.48);
  tint = mix(tint,.10+.16*seed,ridge);
  vec3 material = mix(uColors[source],mineralTint[source],tint);
  float beadEmphasis = mix(1.0,type==2 ? uAnchorEmphasis.y : uAnchorEmphasis.x,anchor);
  vColor = material * mix(exposure,1.24,anchor*beadEmphasis);
  vec3 ridgePigment = uRidgeColors[source]*(.30+.99*aRidgeFinish)*mix(.94,1.05,front);
  vColor = mix(vColor,ridgePigment,ridge);
  vColor = mix(vColor,mineralTint[source],join*.75);
  float grain = 1.23 + 1.88*pow(aTraits.y,4.0)*beadEmphasis;
  float bead = mix(7.0*pow(aTraits.y,74.0),8.8*pow(aTraits.y,68.0),uCategory.x) + 4.0*anchor;
  bead *= 1.0 - .52*ridge;
  float lens = clamp(uScale/135.0,.43,1.08);
  float diameter = (grain*mix(.67,1.0,lens) + bead*lens*beadEmphasis) * mix(.84,1.09,front) * perspective;
  diameter += join*1.10;
  diameter = mix(diameter,max(diameter,2.7),intakePresence);
  vAlpha = (.54+front*.34+seed*.10) * (1.0-streamFade);
  diameter *= mix(1.0,.48+.45*aRidgeFinish,ridge);
  vAlpha *= mix(1.0,.44+.56*aRidgeFinish,ridge);
  diameter *= mix(1.0,uRidgeDiameter,ridge);
  vAlpha = min(1.0,vAlpha*(1.0+.22*ridge));
  float light = anchor*uHeroLights[type];
  vColor = mix(vColor,vec3(1.0,.96,.84),light*.90);
  diameter += light*8.0*lens;
  vAlpha = mix(vAlpha,1.0,light);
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
  vOrbProfile = 0;
  if(uOpeningWeight>0.0){
    vec3 orb = p / ${OPENING_SPHERE_RADIUS};
    vec4 surface = orbSurface(orb,aOpeningGrain.y,aOpeningGrain.z,abs(aOpeningGrain.x));
    vColor = mix(vColor,orbPigment(uColors[source],mineralTint[source],surface.x,surface.y),uOpeningWeight);
    diameter = mix(diameter,surface.z*uScale*${OPENING_SPHERE_RADIUS / MEMORY_ORB_RADIUS},uOpeningWeight);
    vAlpha = mix(vAlpha,aOpeningGrain.x>0.0 ? surface.w : 0.0,uOpeningWeight);
    vOrbProfile = orbProfile(aOpeningGrain.w,orb.z,surface.z);
  }
  gl_PointSize = diameter*uDpr;
  vSize = gl_PointSize;
  vDepthRadius = diameter / (2.0*uScale*perspective) * .055 * (1.0-uOpeningWeight);
}`

export const fragmentShader = `#version 300 es
precision highp float;
in vec3 vColor;
in float vAlpha;
in float vSize;
in float vDepthRadius;
flat in int vOrbProfile;
uniform float uOpeningWeight;
out vec4 color;
${orbBeads}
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
  float grain = smoothstep(1.65,5.5,vSize);
  float surface = mix(grain,shape[vOrbProfile],uOpeningWeight);
  float rim = 1.0-smoothstep(mix(max(.18,1.0-2.3/vSize),rimStart[vOrbProfile],uOpeningWeight),1.0,radius);
  vec3 lit = vColor*mix(.93,.25+.91*diffuse,surface) + vec3(1.0,.95,.86)*highlight*mix(.07+.27*grain,highlights[vOrbProfile],uOpeningWeight);
  gl_FragDepth = gl_FragCoord.z - face*vDepthRadius;
  color = vec4(lit,rim*vAlpha);
}`
