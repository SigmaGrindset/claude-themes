import type { Rgb } from '../color';
import type { Scene, SceneView } from './types';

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

/** Pictures have at most this many pixels for each CSS pixel, on each side. */
export const MAX_RATIO = 1.5;

export const openContext = (canvas: HTMLCanvasElement) =>
  canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });

export const closeContext = (gl: WebGL2RenderingContext) => gl.getExtension('WEBGL_lose_context')?.loseContext();

const VERTEX = `#version 300 es
void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.,0,1);}`;

const INPUTS = ['R', 'T', 'DIM', 'LIGHT', 'BG', 'FG', 'AC'] as const;
type Inputs = Record<(typeof INPUTS)[number], WebGLUniformLocation | null>;
type Status = 'compiling' | 'ready' | { error: string };
interface Program { program: WebGLProgram; shaders: WebGLShader[]; status: Status; inputs?: Inputs }

const toUnit = (color: Rgb) => color.map((value) => value / 255);

/** Compiles scenes and draws them on a WebGL context, whoever owns its canvas. */
export function createPainter(gl: WebGL2RenderingContext) {
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const programs = new Map<Scene['id'], Program>();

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
    return { program, shaders, status: 'compiling' };
  };

  return {
    /** The first call starts compiling. Where the browser can compile in the background, no call waits for it. */
    check(scene: Scene): Status {
      const entry = programs.get(scene.id) ?? compile(scene);
      programs.set(scene.id, entry);
      const { program, shaders } = entry;
      if (entry.status !== 'compiling') return entry.status;
      if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return 'compiling';
      if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
        entry.inputs = Object.fromEntries(INPUTS.map((name) => [name, gl.getUniformLocation(program, name)])) as Inputs;
        entry.status = 'ready';
      } else {
        entry.status = { error: [gl.getProgramInfoLog(program), ...shaders.map((shader) => gl.getShaderInfoLog(shader))].filter(Boolean).join('\n') };
      }
      return entry.status;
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
