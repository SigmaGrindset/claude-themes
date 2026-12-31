import type { PictureId } from '../pictures';
import { HEAD, TABLE } from './shared';
import type { Scene } from './types';

/**
 * A picture that fills the window and moves a little. `move` sets `c`, the color of this pixel. It starts with `q`, its place in the picture
 * from 0 to 1, and `p`, the same with x stretched so that both directions are as long. `ZOOM` leaves room for the movement at the edges,
 * and `TOP` is 1 for a picture whose top must stay in the window.
 */
const photo = (id: PictureId, zoom: number, move: string, top = false): Scene => ({
  id,
  picture: { path: `/pictures/${id}.webp`, edges: 'mirrored' },
  still: true,
  fragment: `${HEAD}${TABLE}
uniform sampler2D PIC;
/** How wide the picture is for its height. */
float W;
vec3 pic(vec2 q){return texture(PIC,q).rgb;}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
/** Turns clockwise by \`a\`. */
mat2 turn(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
/** A slow stir that never repeats: how far away each place gets its color from. */
vec2 stir(vec2 p,float t){return vec2(sn(p+vec2(t,3.1))+.5*sn(p*2.1+vec2(1.7,-t*1.3)),sn(p+vec2(8.3,-t*.9))+.5*sn(p*2.1+vec2(t*1.1,5.2)));}
/** Moves along \`v\` without end. Two copies take turns, and each jumps back while it can't be seen. */
vec3 drift(vec2 q,vec2 v,float secs,float shift){float a=T/secs+shift,f=fract(a),g=fract(a+.5);return mix(pic(q-v*(f-.5)),pic(q-v*(g-.5)),abs(f*2.-1.));}
/** Makes small bright spots twinkle, each on its own. */
float twinkle(vec2 p,float cells){vec2 a=p*cells*.35;return .5+.5*sin(T*(1.3+1.6*sn(a+40.))+sn(a)*26.);}
/** 1 on spots that are brighter than what is around them. */
float spots(vec3 c,vec2 q,float around,float from,float to){return smoothstep(from,to,lum(c)-lum(textureLod(PIC,q,around).rgb));}
void main(){
 vec2 size=vec2(textureSize(PIC,0));W=size.x/size.y;
 float as=R.x/R.y;vec2 fit=as>W?vec2(1.,W/as):vec2(as/W,1.);
 vec2 q=.5+(gl_FragCoord.xy/R-.5)*fit/${zoom.toFixed(3)};${top ? 'q.y+=.5-.5*fit.y;' : ''}
 vec2 p=q*vec2(W,1.);vec3 c;
${move}
 o=vec4(mix(c,BG,DIM)+grain()*.012,1);}`,
  // Any picture can be put in the folder.
  bounds: () => [[0, 0, 0], [255, 255, 255]],
});

export const photos = {
  // The disc streams, light runs through it, and the stars twinkle. The ring keeps its shape.
  hole: photo('hole', 1.03, `
 vec2 d=(p-vec2(.5070*W,.4602))/.933;float an=.163;vec2 u=turn(an)*d;float rad=length(d);
 float back=smoothstep(.050,.012,abs(u.y))*smoothstep(.40,.34,abs(u.x))*smoothstep(.105,.125,abs(u.x)),front=smoothstep(.024,.010,abs(u.y))*smoothstep(.115,.10,abs(u.x));
 vec3 still=pic(q);
 c=mix(still,drift(q,vec2(cos(an)/W,sin(an))*.030,7.,sn(u*vec2(9.,30.))*.6),max(back,front));
 float w=sn(vec2(u.x*16.-T*.55,u.y*60.))+.6*sn(vec2(u.x*34.-T*.95,u.y*90.+7.));c*=1.+.34*w*max(back,front*.7);
 float ring=smoothstep(.112,.125,rad)*smoothstep(.185,.165,rad);c*=1.-.05*ring*(.5+.5*sn(turn(T*.08)*u/max(rad,.1)*3.+rad*28.-T*.04));
 c*=1.+.07*sin(T*.45)*exp(-abs(rad-.17)*9.)*(1.-ring);
 float sky=smoothstep(.05,.16,lum(still)-.10)*smoothstep(.22,.32,rad)*smoothstep(.05,.09,abs(u.y));c*=mix(1.,.55+.9*twinkle(p,60.),sky);`),
  // The gas stirs, light runs along the red crack, and the stars twinkle.
  nebula: photo('nebula', 1.05, `
 c=pic(q+(stir(p*2.2,T*.020)*.0125+stir(p*5.,T*.03)*.003)/vec2(W,1.));
 float red=smoothstep(.05,.40,c.r-c.g*1.1),run=sn(vec2(p.x*7.-T*.35,p.y*7.))+.5*sn(vec2(p.x*17.-T*.8,T*.2));c*=1.+red*(.30*run+.12*sin(T*.7));
 c*=1.+.10*smoothstep(.55,1.,q.y)*sn(p*2.+vec2(T*.06,-T*.04));
 c*=mix(1.,.55+.95*twinkle(p,55.),spots(c,q,4.,.10,.32)*(1.-red));`),
  // Waves come closer below the horizon, their glitter flickers, and the clouds drift. The sun stands still.
  sea: photo('sea', 1.03, `
 float h=.547,below=max(h-q.y,0.),z=.055/(below+.022),near=smoothstep(.0,.10,below);vec2 g=vec2((p.x-.5*W)*z*5.,z*7.);
 vec2 w=vec2(sn(g*vec2(1.2,1.)+vec2(T*.10,T*.42))+.5*sn(g*2.3+vec2(-T*.2,T*.7)),sn(g*vec2(1.1,1.1)+vec2(5.,T*.38))+.5*sn(g*2.6+vec2(T*.2,T*.66)));
 vec2 at=q+w*vec2(.010,.0125)*near*(.35+below*1.6);at.y=min(at.y,h+.012);
 float sun=length(p-vec2(.4965*W,.6548));
 vec3 sky=mix(pic(q),drift(q+stir(p*2.,T*.02)*.003,vec2(.026,.003),50.,sn(p*1.5)*.35),smoothstep(.075,.13,sun));
 c=mix(sky,pic(at),smoothstep(h+.012,h-.012,q.y));
 c*=1.+smoothstep(.45,.95,lum(c))*near*(.55*sn(vec2(p.x*46.,p.y*60.-T*1.6))+.25);
 c*=1.+.05*sin(T*.3)*exp(-sun*4.);`),
  // It turns a little back and forth around its middle, far below the window, and the clouds stir.
  earth: photo('earth', 1.075, `
 vec2 middle=vec2(.4814*W,-2.2362),v=turn(.0105*sin(T*.021))*(p-middle);q=(middle+v)/vec2(W,1.);
 c=pic(q+stir(p*3.4,T*.018)*.0042*smoothstep(3.12,3.04,length(v)));`, true),
  // The storm turns around its eye, faster at the wall of clouds than on the floor. What stirs there keeps its light and shadow.
  storm: photo('storm', 1.04, `
 vec2 eye=vec2(.532*W,.482),flat_=vec2(1.,.645),d=(p-eye)/flat_;float rad=length(d),wall=smoothstep(.16,.46,rad);
 float a=T/15.+sn(d*2.3)*.55+rad*.6,f=fract(a),g=fract(a+.5),k=abs(f*2.-1.);
 float far=mix(.050,.125,wall)*mix(1.,.72,smoothstep(.55,1.1,rad));vec2 u=stir(d*2.6,T*.03)*mix(.008,.003,wall);
 c=mix(pic((eye+flat_*(turn(far*(f-.5))*d+u))/vec2(W,1.)),pic((eye+flat_*(turn(far*(g-.5))*d+u))/vec2(W,1.)),k);
 // Two copies on top of each other are paler than one.
 vec3 around=textureLod(PIC,q,4.5).rgb;c=around+(c-around)*mix(1.,1./sqrt(k*k+(1.-k)*(1.-k)),.55);`),
  orbit: photo('orbit', 1.08, `
 c=pic(q+(stir(p*1.6,T*.020)*.0120+stir(p*4.5,T*.03)*.0024+vec2(.024,-.012)*sin(T*.016))/vec2(W,1.));`),
  dusk: photo('dusk', 1.08, `
 c=pic(q+(stir(p*1.5,T*.020)*.0120+stir(p*4.,T*.03)*.0024+vec2(.030*sin(T*.017),0.))/vec2(W,1.));
 c*=1.+.05*sn(p*1.2+vec2(T*.03,0.));`),
  // Heat glows through the clouds.
  ember: photo('ember', 1.09, `
 c=pic(q+(stir(p*1.4,T*.022)*.0200+stir(p*3.6,T*.032)*.0050+vec2(.016*sin(T*.019),.014*sin(T*.014)))/vec2(W,1.));
 c*=1.+smoothstep(.25,.75,c.r)*(.14*sn(p*1.7+vec2(-T*.09,T*.06))+.04*sin(T*.4));`),
  folds: photo('folds', 1.12, `
 vec2 w=vec2(sn(vec2(p.x*.9-T*.030,p.y*1.6+T*.018)),sn(vec2(p.x*1.1+T*.026+4.,p.y*1.5-T*.022)))*vec2(.075,.060)+vec2(sn(vec2(p.x*2.1+T*.05,p.y*2.6)),sn(vec2(p.x*2.+9.,p.y*2.8-T*.045)))*vec2(.018,.016);
 c=pic(q+w/vec2(W,1.));`),
  marble: photo('marble', 1.13, `
 c=pic(q+(stir(p*1.25,T*.026)*.046+stir(p*2.9,T*.036)*.017+stir(p*6.5,T*.05)*.005)/vec2(W,1.));
 c*=1.+.06*sn(p*1.4+vec2(T*.05,-T*.04));`),
  // The water heaves, more so close by.
  waves: photo('waves', 1.08, `
 float below=1.32-q.y,z=.62/below;vec2 g=vec2((p.x-.5*W)*z*2.1,z*5.2);
 vec2 w=vec2(sn(g*vec2(.8,.7)+vec2(T*.05,T*.17))+.45*sn(g*1.9+vec2(-T*.10,T*.29)),sn(g*vec2(.7,.8)+vec2(5.,T*.16))+.45*sn(g*vec2(1.7,2.)+vec2(T*.09,T*.30)));
 c=pic(q+w*vec2(.017,.024)*(.35+smoothstep(.2,1.3,below)));
 c*=1.+.10*sn(p*2.+vec2(T*.06,-T*.09))+smoothstep(.45,.9,lum(c))*.35*sn(vec2(p.x*30.,p.y*30.-T*1.1));`),
  mono: photo('mono', 1.09, `
 c=pic(q+(stir(p*1.3,T*.017)*.024+stir(p*3.4,T*.026)*.005)/vec2(W,1.));
 c*=1.+.12*sn(p*1.6+vec2(T*.03,-T*.05));`),
  // Light from the top right moves over the ripples, and grains glint in it.
  sand: photo('sand', 1.03, `
 c=pic(q+stir(p*vec2(3.,7.),T*.035)*vec2(.0022,.0034)/vec2(W,1.));
 vec2 g=vec2(p.x*2.2-p.y*.5,p.y*11.+p.x*1.6);float sun=exp(-length((q-vec2(1.02,.96))*vec2(1.5,1.7))*2.6);
 c*=1.+(sn(g+vec2(T*.05,T*.16))+.6*sn(g*vec2(1.7,1.9)+vec2(-T*.09,T*.22)))*(.30+.45*sun);
 float ray=atan(1.04-q.y,1.03-q.x);c*=1.+.45*sun*(sn(vec2(ray*9.,T*.10))+.5*sn(vec2(ray*21.,-T*.16)));
 c*=mix(1.,.45+1.25*twinkle(p,48.),spots(c,q,3.,.10,.30));`),
} satisfies Record<PictureId, Scene>;
