import { withBasePath } from "@/lib/paths";

/**
 * The bay of the home hero, drawn by one WebGL shader from the layers of `hero-sketch.jpg` (public/images/hero/):
 * - bay: the drawing without boats and clouds
 * - masks: red = water, green = what hides the boats (1 both, 0.5 only the small one), blue = sky
 * - clouds: ink of the clouds, top 410 rows of the drawing
 * - boats: big boat (72×60) and small boat (40×32) side by side
 * All positions are pixels of the drawing. A new drawing needs new layers and new positions.
 */
const LAYERS = ["bay", "masks", "clouds", "boats"];
const WIDTH = 1376;
const HEIGHT = 768;
const HORIZON = 450;

/** The drawing has no more detail than this to show */
const MAX_CANVAS_WIDTH = 2064;

const MAX_RIPPLES = 12;
const RIPPLE_SECONDS = 3.6;
/** A moving cursor leaves a ripple every so many screen pixels, and not more often than this */
const RIPPLE_DISTANCE = 90;
const RIPPLE_INTERVAL = 0.16;

const VERTEX = `
attribute vec2 corner;
varying vec2 p;
void main() {
  p = vec2(corner.x + 1.0, 1.0 - corner.y) * 0.5 * vec2(${WIDTH}.0, ${HEIGHT}.0);
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

const FRAGMENT = `
precision highp float;
varying vec2 p;
uniform sampler2D bay, masks, clouds, boats;
uniform float time;
uniform float rippleScale;
uniform vec3 ripples[${MAX_RIPPLES}]; // x, y, age in seconds (negative = none)

const vec2 SIZE = vec2(${WIDTH}.0, ${HEIGHT}.0);
const float TURN = 6.28318;
const vec3 INK = vec3(0.27);

// box: x, y, width, height inside the boats image. Boats roll a little around their waterline.
vec4 boat(vec2 centre, vec4 box, float phase) {
  float bob = sin(time * TURN / 5.0 + phase);
  float roll = 0.022 * sin(time * TURN / 6.5 + phase);
  vec2 d = p - centre - vec2(0.0, bob * 0.9);
  d = vec2(d.x + d.y * roll, d.y - d.x * roll);
  vec2 q = d + box.zw * vec2(0.5, 0.85);
  if (q.x < 0.5 || q.y < 0.5 || q.x > box.z - 0.5 || q.y > box.w - 0.5) return vec4(0.0);
  return texture2D(boats, (box.xy + q) / vec2(112.0, 60.0));
}

void main() {
  vec4 mask = texture2D(masks, p / SIZE);
  float depth = clamp((p.y - ${HORIZON}.0) / 318.0, 0.0, 1.0);

  // The pencil strokes of the sea sway, more in the foreground; every wave comes back after 8 seconds or less
  float slow = time * TURN / 8.0;
  vec2 shift = vec2(
    sin(p.y * 0.11 + p.x * 0.006 + slow) + 0.5 * sin(p.y * 0.21 - p.x * 0.013 - 2.0 * slow),
    0.7 * sin(p.x * 0.045 + p.y * 0.07 - slow)
  ) * mix(0.5, 2.3, depth);

  // Ripples: rings seen from low above, so flattened, that bend the drawing and leave a thin pencil line
  float pencil = 0.0;
  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    float age = ripples[i].z;
    if (age < 0.0) continue;
    vec2 d = (p - ripples[i].xy) * vec2(1.0, 2.6) / (rippleScale * mix(0.6, 1.0, depth));
    float r = length(d);
    float front = 6.0 + age * 42.0;
    float fade = exp(-age * 0.55) * (1.0 - age / ${RIPPLE_SECONDS.toFixed(1)});
    float ring = (r - front) / 16.0;
    shift += d / max(r, 1.0) * sin(ring * 4.0) * exp(-ring * ring) * fade * 7.0 * rippleScale;

    float angle = atan(d.y, d.x);
    float wobble = sin(angle * 3.0 + ripples[i].x) * 0.8 + sin(angle * 7.0 + age) * 0.4;
    for (int k = 0; k < 3; k++) {
      float radius = front - float(k) * 14.0;
      if (radius < 2.0) continue;
      float gaps = smoothstep(-0.5, 0.3, sin(angle * (2.0 + float(k)) + ripples[i].y + float(k) * 2.0));
      pencil += (1.0 - smoothstep(0.9, 2.5, abs(r - radius + wobble))) * gaps * fade * (1.0 - 0.25 * float(k));
    }
  }
  shift *= mask.r;
  vec2 at = p + shift;
  if (texture2D(masks, at / SIZE).r < 0.02) at = p; // never pull land into the sea
  vec3 colour = texture2D(bay, at / SIZE).rgb;
  colour = mix(colour, vec3(0.08), clamp(pencil, 0.0, 0.9) * mask.r);

  // Clouds drift behind the mountains and come back from the other side
  vec2 cloud = vec2(mod(p.x - time * 3.0, 1440.0), p.y);
  if (cloud.x < SIZE.x && cloud.y < 410.0)
    colour = mix(colour, INK, texture2D(clouds, cloud / vec2(SIZE.x, 410.0)).r * mask.b);

  // Boats start where they are drawn and cross the bay in 80 and 90 seconds, in opposite directions
  vec4 small = boat(vec2(1416.0 - mod(142.0 + time * 1456.0 / 90.0, 1456.0), 465.0), vec4(72.0, 0.0, 40.0, 32.0), 2.0);
  colour = mix(colour, small.rgb / max(small.a, 0.01), small.a * (1.0 - smoothstep(0.1, 0.4, mask.g)));
  vec4 big = boat(vec2(mod(576.0 + time * 1496.0 / 80.0, 1496.0) - 60.0, 471.0), vec4(0.0, 0.0, 72.0, 60.0), 0.0);
  colour = mix(colour, big.rgb / max(big.a, 0.01), big.a * (1.0 - smoothstep(0.6, 0.9, mask.g)));

  gl_FragColor = vec4(colour, 1.0);
}`;

function compile(gl: WebGLRenderingContext): WebGLProgram {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("Hero scene: no shader");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    const logs = gl.getAttachedShaders(program)?.map((shader) => gl.getShaderInfoLog(shader));
    throw new Error(`Hero scene: ${gl.getProgramInfoLog(program)} ${logs?.join(" ")}`);
  }
  return program;
}

async function loadImage(name: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = withBasePath(`/images/hero/${name}.webp`);
  await image.decode();
  return image;
}

function addTexture(gl: WebGLRenderingContext, unit: number, image: HTMLImageElement) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

/**
 * Loads the layers and animates them on the canvas while `hero` is on screen. Cursor and touches on the water are
 * read from `hero` without stopping them. Without WebGL the canvas stays hidden, over the still drawing.
 */
export function startHeroScene(canvas: HTMLCanvasElement, hero: HTMLElement): () => void {
  const context = canvas.getContext("webgl", { alpha: false, antialias: false });
  if (!context) return () => {};
  const gl = context;

  const cleanup = new AbortController();
  const { signal } = cleanup;
  const ripples: { x: number; y: number; born: number }[] = [];
  let time = 0;
  let frame = 0;
  let last = { x: 0, y: 0, time: -1 };

  function addRipple(event: PointerEvent) {
    const box = canvas.getBoundingClientRect();
    const y = ((event.clientY - box.top) / box.height) * HEIGHT;
    if (y < HORIZON) return;
    ripples.push({ x: ((event.clientX - box.left) / box.width) * WIDTH, y, born: time });
    if (ripples.length > MAX_RIPPLES) ripples.shift();
    last = { x: event.clientX, y: event.clientY, time };
  }

  function followCursor(event: PointerEvent) {
    if (event.pointerType === "touch") return;
    const distance = Math.hypot(event.clientX - last.x, event.clientY - last.y);
    if (distance > RIPPLE_DISTANCE && time - last.time > RIPPLE_INTERVAL) addRipple(event);
  }

  function animate(program: WebGLProgram) {
    const timeAt = gl.getUniformLocation(program, "time");
    const scaleAt = gl.getUniformLocation(program, "rippleScale");
    const ripplesAt = gl.getUniformLocation(program, "ripples");
    const values = new Float32Array(MAX_RIPPLES * 3);
    let before = 0;

    function draw(now: number) {
      // After a pause the scene goes on from where it was
      time += before ? Math.min((now - before) / 1000, 0.1) : 0;
      before = now;
      while (ripples.length && time - ripples[0].born > RIPPLE_SECONDS) ripples.shift();
      values.fill(-1);
      ripples.forEach(({ x, y, born }, i) => values.set([x, y, time - born], i * 3));
      gl.uniform1f(timeAt, time);
      gl.uniform3fv(ripplesAt, values);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      frame = requestAnimationFrame(draw);
    }

    function resize() {
      const width = Math.min(Math.round(canvas.clientWidth * devicePixelRatio), MAX_CANVAS_WIDTH);
      canvas.width = width;
      canvas.height = Math.round((width * HEIGHT) / WIDTH);
      gl.viewport(0, 0, canvas.width, canvas.height);
      // On a phone the drawing is small: ripples keep a size one can see
      gl.uniform1f(scaleAt, Math.max(1, 760 / canvas.clientWidth));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    const resizing = new ResizeObserver(resize);
    resizing.observe(canvas);
    const visibility = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      before = 0;
      if (entry.isIntersecting) frame = requestAnimationFrame(draw);
    });
    visibility.observe(hero);
    signal.addEventListener("abort", () => {
      resizing.disconnect();
      visibility.disconnect();
      cancelAnimationFrame(frame);
    });

    hero.addEventListener("pointermove", followCursor, { signal, passive: true });
    hero.addEventListener("pointerdown", addRipple, { signal, passive: true });
    canvas.addEventListener("webglcontextlost", () => canvas.removeAttribute("data-ready"), { signal });
    canvas.setAttribute("data-ready", "");
  }

  async function prepare() {
    const images = await Promise.all(LAYERS.map(loadImage));
    if (signal.aborted) return;
    const program = compile(gl);
    gl.useProgram(program);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    images.forEach((image, unit) => {
      addTexture(gl, unit, image);
      gl.uniform1i(gl.getUniformLocation(program, LAYERS[unit]), unit);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, "corner");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    gl.uniform3fv(gl.getUniformLocation(program, "ripples"), new Float32Array(MAX_RIPPLES * 3).fill(-1));
    animate(program);
  }

  prepare().catch((error) => {
    // The page may be left while the layers are loading
    if (!signal.aborted) console.error(error);
  });

  return () => cleanup.abort();
}
