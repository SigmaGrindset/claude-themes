import type { Hex } from '../color';
import { parseHex } from '../color';

/** For pixel art with few colors. `bayer` is a pattern of thresholds that turns a smooth change into dots, which look like the colors in between. */
export const BAYER = `
float bayer(ivec2 p){int v=0;for(int i=0;i<3;i++){int x=(p.x>>i)&1,y=(p.y>>i)&1;v|=((x^y)<<(5-2*i))|(y<<(4-2*i));}return (float(v)+.5)/64.;}
`;

/** Colors from dark to bright as the array NAME, and NAME_(brightness, threshold) to pick one. */
export const palette = (name: string, colors: Hex[]) => `
const vec3 ${name}[${colors.length}]=vec3[](${colors.map((color) => `vec3(${parseHex(color).map((value) => (value / 255).toFixed(4)).join()})`).join()});
vec3 ${name}_(float l,float t){float n=${colors.length - 1}.;return ${name}[int(clamp(floor(clamp(l,0.,1.)*n+t),0.,n))];}`;
