import { each } from '../color';
import { HEAD } from './shared';
import type { Scene } from './types';

export const aurora: Scene = {
  id: 'aurora',
  fragment: `${HEAD}
float ridge(float x,float f,float s){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*(1.-abs(2.*noise(vec2(x*f,s))-1.));f*=2.1;a*=.47;s+=3.;}return v;}
void main(){
 vec2 uv=gl_FragCoord.xy/R;float as=R.x/R.y,x=(uv.x-.5)*as,y=uv.y,px=1./R.y,t=T*.55;
 vec3 c=mix(vec3(.052,.098,.165),vec3(.018,.030,.072),smoothstep(.12,.8,y));
 for(int i=0;i<3;i++){float k=float(i);
  float xx=x*(1.-.12*k)+k*3.1;
  float e=.40+.15*k+.085*sin(xx*1.5+t*.11+k*2.)+.13*(noise(vec2(xx*1.05+t*.035,k*5.+t*.03))-.5);
  float dy=y-e;
  float X=xx+dy*(.10+.05*k)+.055*sin(xx*6.+t*.22+k)+.03*sin(xx*13.-t*.17);
  float r1=noise(vec2(X*24.,t*.20+k*7.)),r2=noise(vec2(X*85.,t*.32+k*3.)),r=r1*.62+r2*.38;
  float H=.13+.20*noise(vec2(X*4.,k+t*.06));
  float a=smoothstep(-.016-.02*r1,.022,dy)*exp(-max(dy,0.)/H*(1.75-.9*r));
  float b=smoothstep(.22,.74,noise(vec2(xx*.85-t*.03+4.,k*3.+t*.022)));
  vec3 co=mix(vec3(.24,.86,.66),vec3(.26,.62,.86),smoothstep(.0,.13,dy));
  co=mix(co,vec3(.47,.36,.86),smoothstep(.07,.26,dy));co=mix(co,vec3(.72,.30,.60),smoothstep(.22,.46,dy));
  c+=co*a*(.16+.95*r*r)*b*(.86-.16*k);
  c+=co*.055*b*exp(-abs(dy)*6.);
 }
 float m1=.155+.150*ridge(x+7.,.85,2.),m2=.085+.125*ridge(x+31.,1.25,9.);
 vec3 far=mix(vec3(.040,.074,.125),vec3(.058,.105,.160),smoothstep(m1-.12,m1,y));
 c=mix(c,far,smoothstep(px,-px,y-m1));
 c=mix(c,mix(vec3(.022,.040,.075),vec3(.034,.062,.104),smoothstep(m2-.1,m2,y)),smoothstep(px,-px,y-m2));
 float tr=smoothstep(px,-px,y-.035-.03*noise(vec2(x*1.8,20.)));
 for(int j=0;j<3;j++){float n=float(j),f=26.+13.*n,g=x*f+n*17.3,id=floor(g);
  float h1=hash(vec2(id,n+2.)),h2=hash(vec2(id,n+8.));if(h1<.22)continue;
  float cx=.5+(h2-.5)*.7,w=abs(fract(g)-cx)/f;
  float base=.024+.03*noise(vec2(x*1.8,20.)),hh=.030+.062*h1*(.6+.6*noise(vec2(x*2.6,n)));
  float v=(y-base)/hh;if(v>1.)continue;
  float tier=fract(v*6.5),hw=hh*.20*(1.-v)*(.62+.55*(1.-tier));
  tr=max(tr,smoothstep(px*.8,-px*.8,w-hw));}
 c=mix(c,vec3(.012,.022,.044),tr);
 c+=grain()/110.;
 vec3 l=mix(BG,BG*(.55+.9*c/(max(c.r,max(c.g,c.b))+.12)),.55*smoothstep(.05,.7,max(c.g,c.b)));
 l=mix(l,BG*.9,smoothstep(px,-px,y-m1)*.6);
 c=mix(c,l,LIGHT);
 o=vec4(mix(c,BG,DIM),1);}`,
  // The dark sky has its own colors, whatever the theme. The bright ends are the most of each channel in twelve hours of northern lights.
  bounds: ({ bg, light }) => (light ? [each(bg, (value) => value * 0.93), [214, 255, 255]] : [[2, 4, 10], [96, 236, 243]]),
};
