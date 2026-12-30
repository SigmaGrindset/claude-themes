import type { Rgb } from '../color';
import { HEAD } from './shared';
import type { Scene } from './types';

const each = ([r, g, b]: Rgb, change: (value: number) => number): Rgb => [change(r), change(g), change(b)];

export const paper: Scene = {
  id: 'paper',
  fragment: `${HEAD}
float H(vec2 p){return .5+.62*gn(p*1.15+vec2(5.9,T*.02+2.4))+.20*gn(p*2.5+vec2(4.+T*.015,6.2));}
vec3 tone(float n){float k=clamp(n/6.,0.,1.);
 vec3 a=mix(vec3(.44,.62,.70),vec3(.62,.75,.80),smoothstep(0.,.45,k));a=mix(a,vec3(.935,.955,.955),smoothstep(.4,1.,k));
 vec3 d=mix(BG*.62,BG*1.02+.075,k);return mix(d,a,LIGHT);}
void main(){
 vec2 p=(gl_FragCoord.xy-.5*R)/R.y;const float N=8.;const vec2 L=vec2(-.62,.78);
 float f=(H(p)-.05)*N-.6,n=floor(f),w=fwidth(f);
 float s=0.,ws=0.,near=0.;
 for(int i=1;i<=10;i++){float d=float(i)*.0062,g=(H(p+L*d)-.05)*N-.6,k=1.-float(i)/11.;
  s+=k*smoothstep(n+1.-.02,n+1.+.05,g);ws+=k;if(i==1)near=smoothstep(n+1.-.03,n+1.+.03,g);}
 s/=ws;
 vec3 c=tone(n);
 c*=1.-mix(.42,.30,LIGHT)*s-.10*near;
 float e=fract(f),aa=smoothstep(0.,1.3*w,e);
 float lit=smoothstep(3.6*w,1.2*w,e)*smoothstep(-.2,.9,dot(normalize(vec2(dFdx(f),dFdy(f))),-L)*1.);
 c+=lit*mix(.035,.07,LIGHT);
 c=mix(tone(n-1.)*.80,c,aa);
 vec2 g=gl_FragCoord.xy;
 float fib=noise(g*vec2(.55,.09))+noise(g*vec2(.08,.6)+9.)-1.;
 c*=1.+fib*.016+grain()*.022;
 o=vec4(mix(c,BG,DIM),1);}`,
  bounds: ({ bg, light }) =>
    light
      ? [[70, 98, 111], [255, 255, 255]]
      : [each(bg, (value) => value * 0.3), each(bg, (value) => Math.min(255, value + 25))],
};
