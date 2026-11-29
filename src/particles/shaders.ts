export const vertexShader = `#version 300 es
precision highp float;
in vec3 aFrom;
in vec3 aTo;
in float aGroup;
in vec2 aDiagramMarks;
uniform float uMix;
uniform float uTime;
uniform float uScale;
uniform float uDpr;
uniform float uChoice;
uniform float uChoiceOn;
uniform float uModel;
uniform float uShell;
uniform float uRecall;
uniform float uGraph;
uniform float uFounderPlot;
uniform vec2 uResolution;
uniform vec2 uCenter;
uniform vec2 uPointer;
uniform vec2 uTurn;
out vec4 vMaterial;
out float vAngle;
out float vRecall;
out vec2 vDiagramMarks;

mat2 rotate(float a) { float s = sin(a), c = cos(a); return mat2(c, s, -s, c); }
float hash(float a) { return fract(sin(a * 0.1749 + 0.415) * 43758.545); }

void main() {
  float id = float(gl_VertexID);
  float grain = hash(id + 3.0);
  float shard = hash(id + 8.0);
  vec3 p = mix(aFrom, aTo, uMix);
  float remembered = (1.0 - step(0.15, abs(floor(aGroup) - uChoice))) * uChoiceOn;
  float t = uTime;
  float motion = 1.0 - max(uGraph, uFounderPlot);
  p += 0.055 * vec3(sin(p.y*3.1 + t*0.61), cos(p.x*2.7 + t*0.57), sin(p.x*2.5 - t*0.41)) * (0.36 + grain) * motion;
  float shell = step(0.1, fract(aGroup)) * uShell;
  p.xz = rotate(uModel * shell) * p.xz;
  p.y += shell * 0.22 * sin(uModel + grain * 4.0);
  p.xy = rotate(uTurn.y) * p.xy;
  p.xz = rotate(uTurn.x + uPointer.x*0.15*motion) * p.xz;
  p.yz = rotate(uPointer.y*0.12*motion) * p.yz;
  float persp = 6.0 / (6.0 - p.z);
  vec2 px = p.xy * persp * uScale + uCenter;
  vec2 pointer = uPointer * uResolution * 0.5;
  vec2 away = px - pointer;
  px += away * exp(-dot(away,away) / 17500.0) * length(uPointer) * 0.14 * motion;
  gl_Position = vec4(px * 2.0 / uResolution, -p.z * 0.05, 1.0);
  float light = clamp(0.50 + p.z*0.24 + p.y*0.16 + grain*0.39, 0.13, 1.0);
  float reflector = pow(max(0.0, cos(p.x*2.0 + p.y*3.4 + p.z*1.1)), 9.0);
  float shadow = smoothstep(-1.8, 1.6, p.z + 0.28 * p.y);
  float size = 0.88 + pow(grain, 3.0)*1.8 + reflector * 0.39 + remembered*(0.2 + uRecall*0.8);
  size = mix(size, 1.35 + step(1.5, aDiagramMarks.y) * 0.40, uGraph);
  size = mix(size, 1.45 + step(2.5, aDiagramMarks.x) * 0.56, uFounderPlot);
  gl_PointSize = size * uDpr * persp;
  vMaterial = vec4(light, reflector, shadow, shard);
  vAngle = p.x + p.y*0.81 + grain*1.9;
  vRecall = remembered;
  vDiagramMarks = aDiagramMarks;
}
`

export const fragmentShader = `#version 300 es
precision mediump float;
in vec4 vMaterial;
in float vAngle;
in float vRecall;
in vec2 vDiagramMarks;
uniform vec3 uTint;
uniform vec3 uBrandGold;
uniform vec3 uBrandBlue;
uniform vec3 uBrandSky;
uniform highp float uGraph;
uniform highp float uFounderPlot;
out vec4 color;
void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float c = cos(vAngle), s = sin(vAngle);
  uv = mat2(c, s, -s, c) * uv;
  float edge = abs(uv.x) * 0.72 + abs(uv.y) * (1.08 + 0.51 * vMaterial.w);
  float alpha = (1.0 - smoothstep(0.31, 1.02, edge)) * (0.33 + 0.53 * vMaterial.z + vMaterial.y*0.14);
  vec3 material = mix(vec3(0.38, 0.36, 0.33), vec3(0.99, 0.97, 0.92), vMaterial.x);
  material = mix(material, uBrandBlue, (1.0-vMaterial.z)*0.12);
  material = mix(material, uBrandGold, vMaterial.y*0.44);
  vec3 edgeColor = mix(vec3(0.42, 0.40, 0.37), uBrandGold, step(0.5, vDiagramMarks.y));
  vec3 graphColor = mix(edgeColor, vec3(0.95, 0.95, 0.85), step(1.5, vDiagramMarks.y));
  vec3 founderColor = mix(vec3(0.53, 0.50, 0.46), uBrandGold, step(0.5, vDiagramMarks.x));
  founderColor = mix(founderColor, uBrandSky, step(1.5, vDiagramMarks.x));
  founderColor = mix(founderColor, vec3(0.97, 0.95, 0.90), step(2.5, vDiagramMarks.x));
  material = mix(material, founderColor, uFounderPlot);
  material = mix(material, graphColor, uGraph);
  color = vec4(mix(material, uTint, vRecall*0.96), mix(alpha, max(alpha,0.55), vRecall));
}
`
