import type { Look } from "../types/look";

const vertex = `
attribute vec2 position;
varying vec2 uv;
void main() { uv = position * 0.5 + 0.5; gl_Position = vec4(position, 0.0, 1.0); }
`;

const fragment = `
precision highp float;
varying vec2 uv;
uniform sampler2D photo;
uniform vec4 filterRows[3];
uniform float vignette;
uniform float grain;
uniform vec2 canvasSize;
uniform vec3 tone; // highlight, shadow, dynamic range
uniform float chrome;
uniform vec2 detail; // sharpness, noise reduction

vec3 at(vec2 offset) {
  float scale = max(1.0, canvasSize.y / 2400.0); // the same look at preview and at full size
  return texture2D(photo, vec2(uv.x, 1.0 - uv.y) + offset * scale / canvasSize).rgb;
}

vec3 withDetail(vec3 color) {
  vec3 blurred = color;
  vec3 smooth_ = color; // like blurred, but keeps edges
  float weights = 1.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      if (x == 0 && y == 0) continue;
      vec3 near = at(vec2(float(x), float(y)));
      vec3 difference = near - color;
      float weight = exp(-dot(difference, difference) * 40.0);
      blurred += near;
      smooth_ += near * weight;
      weights += weight;
    }
  }
  return color + (color - blurred / 9.0) * detail.x * 0.25 + (smooth_ / weights - color) * detail.y * 0.2;
}

vec3 withTone(vec3 x) {
  x = max(x, 0.0);
  if (tone.z > 0.0) {
    // A soft shoulder: from the knee up, highlights are squeezed instead of cut off.
    float knee = 1.0 - 0.35 * tone.z;
    float top = (1.0 + 0.15 * tone.z - knee) / (1.0 - knee);
    vec3 over = max(x - knee, 0.0) / (1.0 - knee);
    x = min(x, knee) + (1.0 - knee) * over * (1.0 + over / (top * top)) / (1.0 + over);
  }
  x = min(x, 1.0);
  return x + 0.15 * (tone.x * x * x * (1.0 - x) - tone.y * x * (1.0 - x) * (1.0 - x));
}

void main() {
  vec3 color = at(vec2(0.0));
  if (detail != vec2(0.0)) color = withDetail(color);
  color = withTone(vec3(
    dot(filterRows[0].xyz, color) + filterRows[0].w,
    dot(filterRows[1].xyz, color) + filterRows[1].w,
    dot(filterRows[2].xyz, color) + filterRows[2].w
  ));
  float vivid = max(color.r, max(color.g, color.b)) - min(color.r, min(color.g, color.b));
  color *= 1.0 - chrome * 0.25 * smoothstep(0.2, 0.8, vivid);
  color *= 1.0 - vignette * smoothstep(0.3, 0.85, distance(uv, vec2(0.5)));
  if (grain > 0.0) {
    // Grain cells scale with the canvas; mod keeps the sin hash precise on weaker GPUs.
    vec2 cell = mod(floor(gl_FragCoord.xy / max(1.0, canvasSize.y / 720.0)), 1024.0);
    float noise = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
    color = clamp(color + (noise - 0.5) * grain, 0.0, 1.0);
  }
  gl_FragColor = vec4(color, 1.0);
}`;

export function outputSize(width: number, height: number, maxEdge: number) {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

function createProgram(gl: WebGLRenderingContext) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`Could not start the photo filters: ${gl.getProgramInfoLog(program)}`);
  }
  return program;
}

export function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not save the photo."))),
      "image/jpeg",
      0.92,
    ),
  );
}

export function createRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", {
    preserveDrawingBuffer: true,
    antialias: false,
    alpha: false,
  });
  if (!gl) throw new Error("This browser cannot show photo filters (WebGL is off).");
  const maxEdge = Math.min(
    gl.getParameter(gl.MAX_TEXTURE_SIZE),
    gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
    ...(gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array),
  );
  const program = createProgram(gl);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [name, value] of [
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
  ]) {
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  }
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  let loaded: ImageBitmap | null = null;

  /** A photo larger than the graphics limit is scaled down first. */
  function upload(image: ImageBitmap) {
    const { width, height } = outputSize(image.width, image.height, maxEdge);
    canvas.width = width;
    canvas.height = height;
    let source: TexImageSource = image;
    if (width !== image.width) {
      const scaled = new OffscreenCanvas(width, height);
      const context = scaled.getContext("2d")!;
      context.imageSmoothingQuality = "high";
      context.drawImage(image, 0, 0, width, height);
      source = scaled;
    }
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGB, gl!.RGB, gl!.UNSIGNED_BYTE, source);
    gl!.viewport(0, 0, width, height);
    gl!.uniform2f(uniform("canvasSize"), width, height);
    loaded = image;
  }

  return {
    draw(image: ImageBitmap, look: Look) {
      if (image !== loaded) upload(image);
      gl.uniform4fv(uniform("filterRows"), look.rows);
      gl.uniform1f(uniform("vignette"), look.vignette);
      gl.uniform1f(uniform("grain"), look.grain);
      const { highlight, shadow, range } = look.tone ?? { highlight: 0, shadow: 0, range: 0 };
      gl.uniform3f(uniform("tone"), highlight, shadow, range);
      gl.uniform1f(uniform("chrome"), look.chrome ?? 0);
      gl.uniform2f(uniform("detail"), look.sharpness ?? 0, look.noise ?? 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (gl.getError() !== gl.NO_ERROR || gl.isContextLost())
        throw new Error("Could not apply the photo filter.");
    },
    toJpeg: () => toJpeg(canvas),
    /** Frees the graphics memory at once; browsers allow only a few of these at a time. */
    destroy() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
