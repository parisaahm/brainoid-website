// The opening sphere and the Connected sphere use the same light, pigments and bead profiles.
export const orbLighting = `
vec4 orbSurface(vec3 point, float mark, float variation, float baseDiameter) {
  float front = smoothstep(-.91,.98,point.z);
  float direction = clamp(dot(point,vec3(-.48,.65,.66)),-.65,1.0);
  return vec4(.64+.30*front+.20*direction+(variation-.5)*.21,
    clamp(.24+variation*.15+point.y*.075,.16,.48),
    baseDiameter*(.72+front*.23), .30+front*.57+mark*.06);
}
vec3 orbPigment(vec3 pigment,vec3 mineral,float tone,float tint) {
  float toneIndex = clamp(floor((tone-.31)/.085+.5),0.0,11.0);
  float tintIndex = clamp(floor((tint-.16)/.106+.5),0.0,3.0);
  return mix(pigment,mineral,.16+tintIndex*.106)*(.31+toneIndex*.085);
}
int orbProfile(float glint,float depth,float size) {
  return glint>.5 && smoothstep(-.91,.98,depth)>.55 ? 3 : size>2.85 ? 2 : size>1.64 ? 1 : 0;
}
`

export const orbBeads = `
const float shape[4] = float[4](.14,.51,.93,.83);
const float rimStart[4] = float[4](.1,.23,.39,.32);
const float highlights[4] = float[4](.075,.14,.24,.43);
`
