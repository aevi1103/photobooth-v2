import type { Look } from "../types/look";

const SMALL_EDGE = 64;

const vertex = `
attribute vec2 position;
varying vec2 uv;
void main() { uv = position * 0.5 + 0.5; gl_Position = vec4(position, 0.0, 1.0); }
`;

const fragment = `
precision highp float;
varying vec2 uv;
uniform sampler2D photo;
uniform sampler2D small;
uniform vec2 smallSize;
uniform vec4 filterRows[3];
uniform float vignette;
uniform float grain;
uniform bool fineGrain;
uniform float glare;
uniform vec2 canvasSize;
uniform vec3 tone; // highlight, shadow, dynamic range
uniform float chrome;
uniform float chromeBlue;
uniform float clarity;
uniform vec2 detail; // sharpness, noise reduction

vec3 at(vec2 offset) {
  float scale = max(1.0, min(canvasSize.x, canvasSize.y) / 2400.0); // the same look at preview and at full size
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

float brightness(vec3 color) {
  return dot(color, vec3(0.299, 0.587, 0.114));
}

float surroundings() {
  float sum = 0.0;
  float weights = 0.0;
  for (int y = -2; y <= 2; y++) {
    for (int x = -2; x <= 2; x++) {
      vec2 away = vec2(float(x), float(y));
      float weight = exp(-dot(away, away) / 2.4);
      sum += brightness(texture2D(small, vec2(uv.x, 1.0 - uv.y) + away / smallSize).rgb) * weight;
      weights += weight;
    }
  }
  return sum / weights;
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

// Light that leaked onto the film from the right. A little light turns film red, more turns it orange, then yellow.
vec3 withGlare(vec3 color) {
  float wave = 0.05 * sin(uv.y * 2.6 + 0.8) + 0.02 * sin(uv.y * 7.3 + 2.0) + 0.008 * sin(uv.y * 17.0);
  float start = 0.95 - 0.27 * glare + wave;
  float inside = clamp((uv.x - start) / (1.0 - start), 0.0, 1.0);
  float band = smoothstep(0.0, 0.75, inside) * (0.8 + 0.25 * sin(uv.y * 3.7 + 1.0)) + 0.5 * inside * inside * inside;
  float across = (uv.x - 0.56 - 0.03 * uv.y) / 0.05;
  float streak = 0.22 * exp(-across * across) * smoothstep(0.35, 1.0, uv.y);
  float light = (band + streak) * (0.3 + 0.6 * glare);
  vec3 film = exp(-vec3(2.4 * light, 0.9 * pow(light, 1.5), 0.16 * light * light));
  color *= mix(vec3(1.0), vec3(1.0, 0.8, 0.45), min(1.0, light)); // keeps the light orange on a bright photo
  return 1.0 - (1.0 - color) * film;
}

float random(vec2 cell) {
  vec3 mixed = fract(cell.xyx * 0.1031);
  mixed += dot(mixed, mixed.yzx + 33.33);
  return fract((mixed.x + mixed.y) * mixed.z);
}

float filmGrain(vec2 place) {
  float sum = 0.0;
  float squares = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 cell = floor(place) + vec2(float(x), float(y));
      vec2 away = place - cell - 0.5;
      float weight = pow(max(0.0, 1.0 - dot(away, away) / 2.25), 3.0);
      sum += (random(cell) - 0.5) * weight;
      squares += weight * weight;
    }
  }
  return sum / sqrt(squares);
}

void main() {
  vec3 color = at(vec2(0.0));
  float local = clarity == 0.0 ? 0.0 : brightness(color) - surroundings();
  if (detail != vec2(0.0)) color = withDetail(color);
  color += clarity * 0.045 * local;
  color = withTone(vec3(
    dot(filterRows[0].xyz, color) + filterRows[0].w,
    dot(filterRows[1].xyz, color) + filterRows[1].w,
    dot(filterRows[2].xyz, color) + filterRows[2].w
  ));
  float vivid = max(color.r, color.g) - color.b;
  float blue = max(0.0, min(color.b - color.r, 6.0 * (color.b - color.g)));
  color -= chrome * 0.04 * smoothstep(0.0, 0.5, vivid) + chromeBlue * 0.3 * blue;
  color *= 1.0 - vignette * smoothstep(0.3, 0.85, distance(uv, vec2(0.5)));
  if (glare > 0.0) color = withGlare(clamp(color, 0.0, 1.0));
  if (grain > 0.0) {
    float size = min(canvasSize.x, canvasSize.y) / (fineGrain ? 2160.0 : 1080.0);
    float strength = fineGrain ? 2.0 * min(1.0, size) : 1.0;
    color = clamp(color + filmGrain(gl_FragCoord.xy / max(1.0, size)) * strength * grain, 0.0, 1.0);
  }
  gl_FragColor = vec4(color, 1.0);
}`;

export function outputSize(width: number, height: number, maxEdge: number) {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

function scaled(image: ImageBitmap, width: number, height: number) {
  const copy = new OffscreenCanvas(width, height);
  const context = copy.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, width, height);
  return copy;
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
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  for (const [unit, name] of ["small", "photo"].entries()) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.uniform1i(uniform(name), unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [setting, value] of [
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    ]) {
      gl.texParameteri(gl.TEXTURE_2D, setting, value);
    }
  }
  let loaded: ImageBitmap | null = null;
  let loadedSmall: ImageBitmap | null = null;

  function send(unit: number, source: TexImageSource) {
    gl!.activeTexture(gl!.TEXTURE0 + unit);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGB, gl!.RGB, gl!.UNSIGNED_BYTE, source);
  }

  /** Clarity compares each pixel with its surroundings, which are quick to find in a small copy. */
  function uploadSmall(image: ImageBitmap) {
    const scale = SMALL_EDGE / Math.min(image.width, image.height);
    const copy = scaled(image, Math.round(image.width * scale), Math.round(image.height * scale));
    send(0, copy);
    gl!.uniform2f(uniform("smallSize"), copy.width, copy.height);
    loadedSmall = image;
  }

  /** A photo larger than the graphics limit is scaled down first. */
  function upload(image: ImageBitmap) {
    const { width, height } = outputSize(image.width, image.height, maxEdge);
    canvas.width = width;
    canvas.height = height;
    send(1, width === image.width ? image : scaled(image, width, height));
    gl!.viewport(0, 0, width, height);
    gl!.uniform2f(uniform("canvasSize"), width, height);
    loaded = image;
  }

  return {
    draw(image: ImageBitmap, look: Look) {
      if (image !== loaded) upload(image);
      if (look.clarity && image !== loadedSmall) uploadSmall(image);
      gl.uniform4fv(uniform("filterRows"), look.rows);
      gl.uniform1f(uniform("vignette"), look.vignette);
      gl.uniform1f(uniform("grain"), look.grain);
      gl.uniform1i(uniform("fineGrain"), look.fineGrain ? 1 : 0);
      gl.uniform1f(uniform("glare"), look.glare ?? 0);
      const { highlight, shadow, range } = look.tone ?? { highlight: 0, shadow: 0, range: 0 };
      gl.uniform3f(uniform("tone"), highlight, shadow, range);
      gl.uniform1f(uniform("chrome"), look.chrome ?? 0);
      gl.uniform1f(uniform("chromeBlue"), look.chromeBlue ?? 0);
      gl.uniform1f(uniform("clarity"), look.clarity ?? 0);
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
