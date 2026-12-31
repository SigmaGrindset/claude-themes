import { parseHex, type Hex } from '../color';
import { BAYER, palette } from './pixels';
import { HEAD, TABLE } from './shared';
import type { Scene } from './types';

const SKY: Hex[] = ['#0a0d24', '#121a42', '#1d2b66', '#30478f', '#4f73b8', '#86abd6'];
const SNOW: Hex[] = ['#0c1230', '#182452', '#2c417f', '#4f73b2', '#8fb6dc', '#d3e4ee', '#fbf4dc'];
const ROCK: Hex[] = ['#0a0f28', '#121b46', '#1f3068', '#365293', '#6488c0'];

/** Snowy mountains by a lake in the moonlight, in large pixels. */
export const peaks: Scene = {
  id: 'peaks',
  cell: 3,
  fragment: `${HEAD}${TABLE}${BAYER}${palette('SKY', SKY)}${palette('SNOW', SNOW)}${palette('ROCK', ROCK)}
vec3 nd(vec2 x){vec2 i=floor(x),f=x-i,u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.);
 float a=r2(i).x,b=r2(i+vec2(1,0)).x,c=r2(i+vec2(0,1)).x,d=r2(i+1.).x;
 return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y,du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx));}
const mat2 M2=mat2(.8,-.6,.6,.8);
const vec2 SEED=vec2(91.4,5.5);const float FREQ=.33,AMP=2.9,LOW=.70;
/** Height of the land. Steep places get less detail, which leaves ridges and gullies as water would. */
float land(vec2 x,int n){vec2 p=x*FREQ+SEED,d=vec2(0);float a=0.,b=1.;
 for(int i=0;i<n;i++){vec3 v=nd(p);d+=v.yz;a+=b*v.x/(1.+.85*dot(d,d));b*=.46;p=M2*p*2.;}
 float side=smoothstep(.2,4.6,abs(x.x-.9)),deep=smoothstep(3.8,8.5,x.y);
 return (a*AMP-LOW)*mix(.34,1.,side)*deep*mix(.85,1.35,smoothstep(7.,14.,x.y))-.08;}
void main(){
 ivec2 cell=ivec2(gl_FragCoord.xy);float B=bayer(cell),as=R.x/R.y,time=floor(T*6.)/6.;vec2 p=vec2((gl_FragCoord.x/R.x-.5)*as,gl_FragCoord.y/R.y);
 vec2 M=vec2(as*.5-.175,.70);float H=.20,mr=.085,wet=0.,deep=0.;
 if(p.y<H){deep=(H-p.y)/H;float z=.05/(H-p.y+.010),w=sn(vec2(p.x*z*7.,z*15.-time*.30))+.6*sn(vec2(p.x*z*17.+4.,z*34.+time*.45));wet=1.;p.y=2.*H-p.y+w*(.004+.030*deep);p.x+=w*.006;}
 float y=p.y-H,md=length((p-M)*vec2(1.,wet>0.?.75:1.));
 float l=.04+.40*exp(-y*3.4)+.46*exp(-md*3.4)+.05*sn(vec2(p.x*1.3-time*.01,p.y*8.));vec3 c;
 c=SKY_(l*(1.-.30*wet),B);
 vec2 h=r2(floor(gl_FragCoord.xy)+7.);if(wet<.5&&h.x>.9968&&l<.40)c=mix(c,SNOW[h.y>.6?5:3],step(.25,fract(h.y*9.+time*.12)));
 if(md<mr){vec2 m=(p-M)/mr;float s=.88-.34*smoothstep(.05,.45,.5*sn(m*1.7+2.3)+.35*sn(m*3.9+8.)+.12);c=SNOW_(s+.05-.12*wet,B);}
 vec3 d=normalize(vec3(p.x,y-.012,1.30)),ro=vec3(0,.10,0),L=normalize(vec3(.80,.46,-.30));float z=3.6,dz=0.;bool hit=false;
 for(int i=0;i<90&&z<19.;i++){vec3 q=ro+d*z;float g=q.y-land(q.xz,5);if(g<.0025*z){hit=true;break;}if(q.y>2.9&&d.y>0.)break;dz=max(g*.42,.012*z*.5);z+=dz;}
 if(hit){vec3 q=ro+d*z;float e=.0055*z;vec2 X=q.xz;float h0=land(X,6);
  vec3 n=normalize(vec3(h0-land(X+vec2(e,0),6),e,h0-land(X+vec2(0,e),6)));
  float sh=1.,s=.05;for(int i=0;i<16;i++){vec3 g=vec3(X.x,h0+.01,X.y)+L*s;float k=g.y-land(g.xz,4);sh=min(sh,7.*k/s);s+=clamp(k*.7,.05,.35);if(sh<.02||g.y>2.9)break;}sh=clamp(sh,0.,1.);
  float face=max(dot(n,L),0.)*sh,sky=.5+.5*n.y;
  float snow=smoothstep(.46,.62,n.y+.10*sn(X*5.)+.16*(h0-.7))*smoothstep(.12,.40,h0+.10*sn(X*2.5));
  float far=smoothstep(5.,17.,z),mist=smoothstep(.36,.0,q.y)*.55*smoothstep(4.,9.,z);
  float a=.04+.20*sky+.66*face,b=.03+.15*sky+.52*face;
  a=mix(a,.36,far*.50+mist*.7)*(1.-.30*wet);b=mix(b,.46,far*.55+mist*.7)*(1.-.30*wet);
  c=snow>bayer(cell+ivec2(3,5))?SNOW_(a,B):ROCK_(b,B);}
 if(wet>0.){float g=exp(-pow((p.x-M.x)/(.05+.16*deep),2.));float w=sn(vec2(p.x*9./(deep+.12),1.6/(deep+.10)-time*.5));if(!hit)c=mix(c,SNOW_(.55+.5*w,B),step(1.-g*.55*smoothstep(-.1,.4,w),B));if(deep<.018)c=SKY[1];}
 c=mix(c,BG,DIM);o=vec4(c,1);}`,
  // The first and the last of its colors, whatever the theme.
  bounds: () => [parseHex(SKY[0]!), parseHex(SNOW.at(-1)!)],
};
