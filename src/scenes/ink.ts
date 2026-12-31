import { mix } from '../color';
import { BAYER } from './pixels';
import { HEAD, TABLE } from './shared';
import type { Scene } from './types';

/** How far the brightest dots are from the accent to white. */
const BRIGHT = 0.55;

/** A planet with rings, drawn with dots in the accent color. */
export const ink: Scene = {
  id: 'ink',
  cell: 2,
  // The clouds of the planet, from a simulation of gas in bands: a map of the whole globe, made for this scene.
  picture: { path: '/textures/planet.webp', edges: 'repeated' },
  fragment: `${HEAD}${TABLE}${BAYER}
uniform sampler2D PIC;
const vec3 AXIS=normalize(vec3(-.25,.92,.135)),SUN=normalize(vec3(-.80,.46,.30));
const float INNER=1.30,OUTER=2.25;
/** Few bright stars and many faint ones. */
float stars(vec2 px,float size){float c=0.;for(int k=0;k<3;k++){float s=size*(26.+22.*float(k));vec2 q=px/s+float(k)*17.3,i=floor(q),f=q-i,h=r2(i+3.),g=r2(i+91.);
  if(g.x>.55)continue;float m=pow(g.y,7.)*1.3+.09;float d=length(f-.15-.7*h)*s/size;
  c+=m*(exp(-d*d*1.6)+.10*m*exp(-d*.9))*(.85+.15*sin(T*(.5+h.x)+h.y*40.));}return c;}
/** How solid and how bright the rings are, this far from the middle of the planet. */
vec2 ring(float r){float u=(r-INNER)/(OUTER-INNER);if(u<=0.||u>=1.)return vec2(0);
 float a=mix(mix(.33,.90,smoothstep(.17,.21,u)),.58,smoothstep(.62,.66,u))*(1.+.35*sn(vec2(u*38.,2.))+.25*sn(vec2(u*95.,5.)));
 a*=smoothstep(0.,.06,u)*smoothstep(1.,.95,u)*(1.-smoothstep(.595,.605,u)*smoothstep(.66,.645,u));
 float b=.57+.25*sn(vec2(u*30.,8.));return vec2(clamp(a,0.,1.),mix(.49,.87,b)*(.65+.6*b));}
/** What the light does: the lit planet, thin air at its edge, and rings, which shade each other. */
float planet(vec2 p,float c,float px){
 vec3 d=normalize(vec3(p,-1.9)),C=vec3(R.x/R.y-.55,-.20,-3.6);
 vec3 X=normalize(cross(AXIS,vec3(.2,.1,1.))),Z=cross(X,AXIS);
 float b=dot(d,C),h2=dot(C,C)-b*b,near=sqrt(max(h2,0.)),cover=clamp((1.-near)*1.9/(px*length(C))+.5,0.,1.),t=1e9;
 // Where the planet is hit, and beside it the closest place on its edge, because the differences to the next pixels are needed.
 float hit=b-sqrt(max(1.-h2,0.));vec3 n=normalize(d*hit-C);
 float lat=asin(clamp(dot(n,AXIS),-1.,1.)),lon=atan(dot(n,Z),dot(n,X));vec2 uv=vec2(lon/6.2831853+.30+T*.0007,lat/3.14159265+.5);
 // The map starts over at one line, where the browser would pick its smallest version.
 vec2 gx=dFdx(uv),gy=dFdy(uv);gx.x-=round(gx.x);gy.x-=round(gy.x);
 float out_=max(near-1.,0.);c+=.64*smoothstep(-.35,.75,dot(normalize(d*b-C),SUN))*(.55*exp(-out_*70.)+.086*exp(-out_*13.));
 if(cover>0.){
  t=hit;
  // Light from the side brings out the relief of the clouds.
  vec3 east=normalize(cross(AXIS,n));vec2 side=vec2(dot(SUN,east)/max(cos(lat),.2)/2.,dot(SUN,cross(n,east)));
  float relief=textureGrad(PIC,uv-side*.0010,gx*4.,gy*4.).x-textureGrad(PIC,uv+side*.0022,gx*4.,gy*4.).x;
  float mu=dot(n,SUN),lit=smoothstep(-.12,1.,mu+relief*.22);lit*=.45+.55*lit;
  float far=-dot(n,AXIS)/dot(SUN,AXIS);if(far>0.)lit*=1.-.82*ring(length(n+SUN*far)).x;
  float s=textureGrad(PIC,uv,gx,gy).x,gas=mix(mix(.225,.525,smoothstep(.10,.50,s)),.89,smoothstep(.46,.92,s))*(1.+relief*.25);
  float rim=1.-max(dot(n,-d),0.);
  float body=gas*(1.-.225*smoothstep(.35,.0,mu))*lit*mix(.62,1.,pow(1.-rim,.45))+.45*pow(rim,3.4)*smoothstep(-.18,.6,mu)+.044*pow(rim,2.5);
  c=mix(c,body,cover);
 }
 float tr=dot(C,AXIS)/dot(d,AXIS);
 if(tr>0.&&(tr<t||cover<1.)){vec3 q=d*tr-C;vec2 g=ring(length(q));
  float along=dot(q,SUN),lit=along<0.?smoothstep(.985,1.02,length(q-SUN*along)):1.;
  c=mix(c,g.y*(.03+.97*lit)*(dot(AXIS,SUN)*dot(AXIS,-d)<0.?.55:1.),g.x*(tr<t?1.:1.-cover)*.96);}
 return c;}
void main(){
 vec2 p=(gl_FragCoord.xy-.5*R)/R.y;
 float l=planet(p,stars(gl_FragCoord.xy,R.y/900.),1./R.y);
 l=max(pow(max(l,0.),.80)*1.12-.055,0.)*2.12;l=l<.05?0.:l+bayer(ivec2(gl_FragCoord.xy));
 vec3 c=l<1.?BG:l<2.?AC:mix(AC,vec3(1),${BRIGHT});
 o=vec4(mix(c,BG,DIM),1);}`,
  bounds: ({ bg, accent }) => [bg, accent, mix(accent, [255, 255, 255], BRIGHT)],
};
