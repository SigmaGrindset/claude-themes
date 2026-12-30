import { each, mix } from '../color';
import { HEAD } from './shared';
import type { Scene } from './types';

export const contour: Scene = {
  id: 'contour',
  fragment: `${HEAD}
void main(){
 vec2 p=(gl_FragCoord.xy-.5*R)/R.y;
 float h=fbm(p*1.5+vec2(T*.02,3.7))+.35*noise(p*.9+T*.015);
 float k=h*17.,f=abs(fract(k-.5)-.5)/fwidth(k),g=step(.5,fract(floor(k+.5)/5.+.01)*5.-3.5);
 float ln=(1.-smoothstep(.4,1.4,f))*mix(.11,.24,g);
 vec3 c=BG*mix(1.12,.86,smoothstep(.2,1.,h));
 c=mix(c,mix(BG,FG,.75),ln);
 o=vec4(mix(c,BG,DIM),1);}`,
  // The ground at its darkest and brightest, bare and under a line.
  bounds: ({ bg, text }) =>
    [0.86, 1.12].flatMap((shade) => {
      const ground = each(bg, (value) => value * shade);
      return [ground, mix(ground, mix(bg, text, 0.75), 0.24)];
    }),
};
