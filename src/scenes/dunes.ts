import { each, lighten, luminance, mix } from '../color';
import { HEAD } from './shared';
import type { Scene } from './types';

/** The luminance that the grain can add or take away. */
const GRAIN = 0.01;

export const dunes: Scene = {
  id: 'dunes',
  fragment: `${HEAD}
float rd(float x,float i){float z=1.+i*.12;
 return .43-.085*i+(.075+.018*i)*sin(x*(1.5-.12*i)+i*2.4+.6)+.05*sin(x*(2.9-.2*i)+i*4.1)+.03*(noise(vec2(x*1.3,i*7.))-.5);}
void main(){
 vec2 uv=gl_FragCoord.xy/R;float x=(uv.x-.5)*R.x/R.y,y=uv.y,px=1./R.y;
 vec3 ink=mix(AC,FG,.25);
 vec3 sky=mix(BG*.92,mix(BG,AC,.17),smoothstep(1.,.5,y));vec3 c=sky;
 // In a wide window the moon stands further right, clear of the text of a chat.
 vec2 mc=vec2(max(.56,.5*R.x/R.y-.2),.775);float md=length(vec2(x,y)-mc),mr=.085;
 c=mix(c,mix(ink,FG,.35),smoothstep(px,-px,md-mr));
 for(int j=0;j<6;j++){float i=float(j),h=rd(x,i);
  if(y<h+2.*px){
   float s=h-y,sl=(rd(x+.004,i)-rd(x-.004,i))/.008;
   float li=smoothstep(-.18,.26,sl);
   vec3 body=mix(mix(BG,AC,.13-.022*i),BG*(.90-.05*i),mix(.6,.35,li));
   float sp=.0088+.0016*i;
   float u=s+.010*sin(x*(5.+i)+i*2.+s*9.)+.006*sin(x*17.+i+T*.12)*smoothstep(0.,.06,s)+T*.0006;
   float th=mix(.10,.62,li)*exp(-s*(3.4-.25*i))*smoothstep(-.02,.03,s+.012);
   th*=.75+.5*noise(vec2(x*6.+i*3.,s*22.));
   float dl=abs(fract(u/sp)-.5)*2.,aw=2.*px/sp;
   float ln=smoothstep(th+aw,th-aw,dl)*smoothstep(0.02,.09,th);
   vec3 d=mix(body,mix(BG,ink,.74-.05*i),ln);
   d=mix(d,mix(BG,ink,.88),smoothstep(1.6*px,.4*px,abs(s-px))*mix(.25,1.,li));
   c=mix(c,d,smoothstep(px,-px,y-h));
  }}
 c+=grain()/120.;
 o=vec4(mix(c,BG,DIM),1);}`,
  bounds: ({ bg, text, accent }) => {
    const ink = mix(accent, text, 0.25);
    const moon = mix(ink, text, 0.35);
    const lines = mix(bg, ink, 0.88);
    const drawn = [each(bg, (value) => value * 0.82), bg, mix(bg, accent, 0.17), lines, moon].sort((a, b) => luminance(a) - luminance(b));
    return [lighten(drawn[0]!, -GRAIN), lighten(drawn.at(-1)!, GRAIN)];
  },
};
