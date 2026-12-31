import type { Rgb } from '../color';
import { loadPicture, NOISE_SIZE, noiseTable } from './textures';
import type { Picture, Scene, SceneView } from './types';

/** The start of every scene's fragment shader: the inputs `createPainter` fills in, and shared noise. */
export const HEAD = `#version 300 es
precision highp float;
uniform vec2 R; uniform float T,DIM,LIGHT; uniform vec3 BG,FG,AC; out vec4 o;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p*=2.02;a*=.5;}return v;}
vec2 g2(vec2 i){float a=6.2831*hash(i);return vec2(cos(a),sin(a));}
float gn(vec2 p){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(dot(g2(i),f),dot(g2(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(g2(i+vec2(0,1)),f-vec2(0,1)),dot(g2(i+vec2(1,1)),f-1.),u.x),u.y);}
float grain(){return hash(gl_FragCoord.xy*.731+3.)-.5;}
`;

/** Noise from a table, for scenes that need a lot of it. Working it out in the shader would make them take seconds to compile. */
export const TABLE = `
uniform sampler2D NOISE;
vec2 r2(vec2 i){return texelFetch(NOISE,ivec2(i)&${NOISE_SIZE - 1},0).xy;}
float sn(vec2 p){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);
 #define G(c) dot(r2(i+c)*2.-1.,f-c)
 return mix(mix(G(vec2(0)),G(vec2(1,0)),u.x),mix(G(vec2(0,1)),G(vec2(1)),u.x),u.y);}
`;

/** Pictures have at most this many pixels for each CSS pixel, on each side. */
export const MAX_RATIO = 1.5;

export const openContext = (canvas: HTMLCanvasElement) =>
  canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });

export const closeContext = (gl: WebGL2RenderingContext) => gl.getExtension('WEBGL_lose_context')?.loseContext();

const VERTEX = `#version 300 es
void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.,0,1);}`;

const INPUTS = ['R', 'T', 'DIM', 'LIGHT', 'BG', 'FG', 'AC'] as const;
type Inputs = Record<(typeof INPUTS)[number], WebGLUniformLocation | null>;
type Status = 'waiting' | 'ready' | { error: string };
interface Program { program: WebGLProgram; shaders: WebGLShader[]; status: Status; inputs?: Inputs }
interface LoadedPicture { path: string; status: Status; loaded?: ImageBitmap; texture?: WebGLTexture }
/** What the shaders call their textures, in the order of the texture units. */
const TEXTURES = ['NOISE', 'PIC'] as const;

const toUnit = (color: Rgb) => color.map((value) => value / 255);

/** Compiles scenes and draws them on a WebGL context, whoever owns its canvas. */
export function createPainter(gl: WebGL2RenderingContext) {
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const programs = new Map<Scene['id'], Program>();
  let noise: WebGLTexture | null = null;
  /** The one of the last scene. They are large, so none is kept for later. */
  let picture: LoadedPicture | null = null;

  /** Makes a texture for one of the names in the shaders. */
  const texture = (name: (typeof TEXTURES)[number], { wrap, filter }: { wrap: number; filter: number }) => {
    const made = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + TEXTURES.indexOf(name));
    gl.bindTexture(gl.TEXTURE_2D, made);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? filter : gl.LINEAR);
    return made;
  };

  const addNoise = () => {
    noise = texture('NOISE', { wrap: gl.REPEAT, filter: gl.NEAREST });
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, NOISE_SIZE, NOISE_SIZE, 0, gl.RG, gl.UNSIGNED_BYTE, noiseTable());
  };

  /** The first call starts loading it, and lets go of the one before it. */
  const checkPicture = (wanted: Picture | undefined): Status => {
    if (picture?.path !== wanted?.path) {
      if (picture?.texture) gl.deleteTexture(picture.texture);
      picture?.loaded?.close();
      picture = null;
    }
    if (!wanted) return 'ready';
    const { path, edges } = wanted;
    if (!picture) {
      const next: LoadedPicture = { path, status: 'waiting' };
      picture = next;
      // WebGL has the first row at the bottom.
      loadPicture(path, { imageOrientation: 'flipY' }).then(
        (loaded) => (picture === next ? void (next.loaded = loaded) : loaded.close()),
        (error) => void (next.status = { error: `${path} did not load: ${error}` }),
      );
    }
    if (picture.loaded) {
      picture.texture = texture('PIC', { wrap: edges === 'mirrored' ? gl.MIRRORED_REPEAT : gl.REPEAT, filter: gl.LINEAR_MIPMAP_LINEAR });
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture.loaded);
      gl.generateMipmap(gl.TEXTURE_2D);
      picture.loaded.close();
      delete picture.loaded;
      picture.status = 'ready';
    }
    return picture.status;
  };

  const compile = (scene: Scene): Program => {
    const program = gl.createProgram();
    const shaders = ([[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, scene.fragment]] as const).map(([type, source]) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      return shader;
    });
    gl.linkProgram(program);
    // Or Chrome may send this only after 100 more commands. Each `check` is one, which can take 6 seconds.
    gl.flush();
    return { program, shaders, status: 'waiting' };
  };

  const checkProgram = (scene: Scene): Status => {
    const entry = programs.get(scene.id) ?? compile(scene);
    programs.set(scene.id, entry);
    const { program, shaders } = entry;
    if (entry.status !== 'waiting') return entry.status;
    if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return 'waiting';
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
      entry.inputs = Object.fromEntries(INPUTS.map((name) => [name, gl.getUniformLocation(program, name)])) as Inputs;
      gl.useProgram(program);
      TEXTURES.forEach((name, unit) => gl.uniform1i(gl.getUniformLocation(program, name), unit));
      if (!noise && gl.getUniformLocation(program, 'NOISE')) addNoise();
      entry.status = 'ready';
    } else {
      entry.status = { error: [gl.getProgramInfoLog(program), ...shaders.map((shader) => gl.getShaderInfoLog(shader))].filter(Boolean).join('\n') };
    }
    return entry.status;
  };

  return {
    /** The first call starts compiling and loading. Where the browser can compile in the background, no call waits for it. */
    check(scene: Scene): Status {
      // Both start at once.
      const all = [checkProgram(scene), checkPicture(scene.picture)];
      return all.find((status) => typeof status === 'object') ?? all.find((status) => status === 'waiting') ?? 'ready';
    },
    /** Fills the canvas. Only for a scene that `check` calls ready. */
    draw(scene: Scene, { colors, dim }: Pick<SceneView, 'colors' | 'dim'>, time: number) {
      const { program, inputs } = programs.get(scene.id)!;
      const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
      const { R, T, DIM, LIGHT, BG, FG, AC } = inputs!;
      gl.viewport(0, 0, width, height);
      gl.useProgram(program);
      gl.uniform2f(R, width, height);
      gl.uniform1f(T, time);
      gl.uniform1f(DIM, dim);
      gl.uniform1f(LIGHT, colors.light ? 1 : 0);
      gl.uniform3fv(BG, toUnit(colors.bg));
      gl.uniform3fv(FG, toUnit(colors.text));
      gl.uniform3fv(AC, toUnit(colors.accent));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
export type Painter = ReturnType<typeof createPainter>;
