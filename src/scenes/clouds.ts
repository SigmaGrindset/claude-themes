import { HEAD, TABLE } from './shared';
import type { Scene } from './types';

/** Heaps of pink clouds under a violet sky. */
export const clouds: Scene = {
  id: 'clouds',
  fragment: `${HEAD}${TABLE}
const mat2 TW=mat2(.80,.60,-.60,.80);
const vec3 PINK=vec3(1.,.465,.866),SHADE=vec3(.500,.446,.940);
const vec2 L=vec2(-.6607,.7507);
/** Round heaps with creases between them, with smaller ones on top of the large ones. Gives the sum after two and after four sizes. */
vec2 heap(vec2 p){vec2 v;v.x=.5*abs(sn(p));p=TW*p*2.08+3.1;v.x+=.28*abs(sn(p));p=TW*p*2.08+3.1;v.y=v.x+.1568*abs(sn(p));p=TW*p*2.08+3.1;v.y+=.0878*abs(sn(p));return v;}
/** One bank of clouds: its color and cover, and the glow around its edge. */
vec4 bank(float k,float x,float y,float t,out float halo){
 float s=k*11.3+1.7;halo=0.;
 vec2 p=vec2(x*mix(1.30,1.,k)+t*mix(.6,1.5,k)+k*4.7,y*mix(1.22,1.,k));
 float top=mix(.50,.43,k)+.66*sn(vec2(p.x*.66+mix(.4,6.55,k),k*5.+t*.3))+.22*sn(vec2(p.x*1.9,7.+k));
 float big=(top-p.y)*1.15;if(big<-.78)return vec4(0);
 float lump=.50*sn(p*1.45+s*2.),low=big+lump;if(low<-.42)return vec4(0);
 vec2 q=p*1.75+s;q+=.20*vec2(sn(p*2.1+s),sn(p*2.1+s+9.));
 vec2 h=heap(q);float d=low+1.15*(h.y-.15);
 if(d<-.20)return vec4(0);
 if(d<.30){vec2 e=q;for(int i=0;i<4;i++)e=TW*e*2.08+3.1;d+=1.15*(.0492*abs(sn(e))+.0275*abs(sn(TW*e*2.08+3.1)));}else d+=.017;
 float a=smoothstep(-.004,.026,d);
 halo=smoothstep(-.12,.01,d)*(1.-a);halo*=halo*mix(.4,1.,k);
 if(a<=0.)return vec4(0);
 float near=h.y-heap(q+L*.055).y;
 vec2 g=q+L*.24;float far=h.x-.5*abs(sn(g))-.28*abs(sn(TW*g*2.08+3.1))+.42*(lump-.50*sn((p+L*.16)*1.45+s*2.));
 float lum=mix(.38,.50,k)+2.35*near+2.2*far;
 lum+=.34*smoothstep(.16,.0,d)*smoothstep(-.12,.10,far+near);
 float haze=.5+.75*sn(p*1.25+vec2(20.,t))+.3*sn(p*2.9+31.);
 lum*=mix(.58,1.28,smoothstep(.10,.85,haze));
 lum=mix(lum,.18+.50*haze,smoothstep(.30,1.05,d)*.50);
 return vec4(mix(SHADE,PINK,smoothstep(-.02,.98,lum)),a);}
void main(){
 vec2 uv=gl_FragCoord.xy/R;float as=R.x/R.y,x=(uv.x-.5)*as,y=uv.y,t=T*.010,glow,rim;
 vec4 front=bank(1.,x,y,t,glow);vec3 c=front.rgb;
 if(front.a<1.){
  vec3 sky=mix(vec3(.520,.447,.935),vec3(.440,.442,.950),smoothstep(.0,.62,y));c=sky;
  vec4 back=bank(0.,x,y,t,rim);
  if(back.a<1.&&y>.25){float ci=.5+.9*sn(vec2(x*.9-t*1.5,y*2.6)+3.)+.4*sn(vec2(x*2.1-t*2.,y*6.)+7.);c=mix(c,vec3(.62,.45,.92),.34*smoothstep(.48,1.05,ci)*smoothstep(.25,.9,y));}
  c=mix(c,PINK,.18*rim);c=mix(c,mix(back.rgb,sky,.40),back.a);
  c=mix(c,PINK,.18*glow);c=mix(c,front.rgb,front.a);
 }
 c+=grain()/110.;
 o=vec4(mix(c,BG,DIM),1);}`,
  // From the sky to the brightest pink, whatever the theme. Everything else lies between them.
  bounds: () => [[110, 111, 240], [255, 120, 223]],
};
