"use client";

import { useEffect, useRef, useState } from "react";

const VERTEX_SHADER = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// Raymarched liquid-chrome metaball sculptures in the top-right and bottom-left
// corners on pure #000000, matching the studio chrome aesthetic with mouse reactivity.
const FRAGMENT_SHADER = `
precision highp float;

uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_mouse;

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

mat2 rot(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}

float map(vec3 p) {
  float t = u_time * 0.45;
  vec2 m = (u_mouse - 0.5) * 0.45;

  // Top-right organic chrome sculpture
  vec3 p1 = p - vec3(1.55 + m.x * 0.45, 0.92 - m.y * 0.4, -0.2);
  p1.xy *= rot(t * 0.55 + m.x * 0.6);
  p1.yz *= rot(t * 0.42 + m.y * 0.5);
  float tr1 = sdTorus(p1, vec2(0.72, 0.25));
  float tr2 = sdTorus(p1.yzx - vec3(0.18 * sin(t), 0.14 * cos(t * 1.1), 0.0), vec2(0.56, 0.22));
  float sp1 = length(p1 - vec3(0.45 * sin(t * 0.9), 0.32 * cos(t * 0.7), 0.22)) - 0.42;
  float sp2 = length(p1 + vec3(0.35 * cos(t * 0.8), 0.25 * sin(t * 1.2), -0.15)) - 0.36;
  float topRight = smin(smin(tr1, tr2, 0.35), smin(sp1, sp2, 0.38), 0.32);

  // Bottom-left organic chrome sculpture
  vec3 p2 = p - vec3(-1.58 + m.x * 0.35, -0.95 - m.y * 0.35, -0.15);
  p2.xz *= rot(-t * 0.48 - m.x * 0.5);
  p2.xy *= rot(t * 0.36 + m.y * 0.45);
  float bl1 = sdTorus(p2, vec2(0.68, 0.24));
  float bl2 = sdTorus(p2.zxy + vec3(0.16 * cos(t * 0.85), -0.15 * sin(t), 0.0), vec2(0.52, 0.20));
  float bsp = length(p2 - vec3(-0.38 * sin(t * 0.75), 0.36 * cos(t * 0.9), 0.18)) - 0.38;
  float botLeft = smin(smin(bl1, bl2, 0.36), bsp, 0.34);

  return min(topRight, botLeft);
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.0025, -0.0025);
  return normalize(
    e.xyy * map(p + e.xyy) +
    e.yyx * map(p + e.yyx) +
    e.yxy * map(p + e.yxy) +
    e.xxx * map(p + e.xxx)
  );
}

// High-contrast studio chrome environment reflection
vec3 studioEnv(vec3 r) {
  float band1 = smoothstep(0.15, 0.75, sin(r.y * 5.2 + r.x * 2.4));
  float band2 = smoothstep(0.55, 0.96, sin(r.x * 7.5 - r.z * 3.1));
  float topLight = smoothstep(0.2, 0.95, r.y);
  float rimLight = pow(clamp(1.0 - abs(r.z), 0.0, 1.0), 3.0);

  vec3 base = vec3(0.03, 0.032, 0.038);
  vec3 silver = vec3(0.84, 0.86, 0.90) * band1 * 0.55;
  vec3 bright = vec3(1.0, 1.0, 1.0) * band2 * 0.85;
  vec3 overhead = vec3(0.92, 0.94, 0.98) * topLight * 0.45;
  vec3 rim = vec3(0.72, 0.76, 0.84) * rimLight * 0.35;

  return base + silver + bright + overhead + rim;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);
  uv.x *= (u_res.x / u_res.y) / max(1.0, u_res.x / u_res.y);
  // Keep aspect proportional on ultrawide and portrait screens
  vec2 p = (gl_FragCoord.xy - 0.5 * u_res) / (u_res.y * 0.5);

  vec3 ro = vec3(0.0, 0.0, 3.6);
  vec3 rd = normalize(vec3(p, -1.85));

  float dist = 0.0;
  float hit = 0.0;
  for (int i = 0; i < 64; i++) {
    vec3 pos = ro + rd * dist;
    float d = map(pos);
    if (d < 0.0025) {
      hit = 1.0;
      break;
    }
    if (dist > 8.5) break;
    dist += d;
  }

  vec3 col = vec3(0.0);
  if (hit > 0.5) {
    vec3 pos = ro + rd * dist;
    vec3 n = calcNormal(pos);
    vec3 v = -rd;
    vec3 r = reflect(-v, n);

    float fresnel = pow(1.0 - max(dot(n, v), 0.0), 3.2);
    vec3 env = studioEnv(r);

    // Subtle crisp specular highlights
    vec3 l1 = normalize(vec3(0.6, 0.8, 0.7));
    vec3 l2 = normalize(vec3(-0.7, -0.5, 0.6));
    float spec1 = pow(max(dot(r, l1), 0.0), 42.0);
    float spec2 = pow(max(dot(r, l2), 0.0), 28.0);

    col = env * (0.68 + 0.55 * fresnel) + vec3(1.0) * (spec1 * 0.95 + spec2 * 0.4);
    // Subtle dark metallic falloff
    float ao = clamp(0.45 + 0.55 * n.z, 0.12, 1.0);
    col *= ao;
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

export function LiquidChromeCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl", {
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });

    if (!gl) {
      setWebglFailed(true);
      return;
    }

    const compile = (type: number, source: string): WebGLShader | null => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      setWebglFailed(true);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      setWebglFailed(true);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setWebglFailed(true);
      return;
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, "a_pos");
    const resLoc = gl.getUniformLocation(program, "u_res");
    const timeLoc = gl.getUniformLocation(program, "u_time");
    const mouseLoc = gl.getUniformLocation(program, "u_mouse");

    gl.useProgram(program);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    let targetX = 0.5;
    let targetY = 0.5;
    let curX = 0.5;
    let curY = 0.5;

    const handlePointer = (e: PointerEvent) => {
      targetX = e.clientX / Math.max(window.innerWidth, 1);
      targetY = e.clientY / Math.max(window.innerHeight, 1);
    };
    window.addEventListener("pointermove", handlePointer, { passive: true });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener("resize", resize);

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let rafId = 0;

    const render = (now: number) => {
      const elapsed = reducedMotion ? 1.2 : (now - start) / 1000;
      curX += (targetX - curX) * 0.06;
      curY += (targetY - curY) * 0.06;

      gl.uniform2f(resLoc, canvas.width, canvas.height);
      gl.uniform1f(timeLoc, elapsed);
      gl.uniform2f(mouseLoc, curX, curY);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      if (!reducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };
    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", handlePointer);
      window.removeEventListener("resize", resize);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  if (webglFailed) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden bg-black"
      >
        <div
          className="absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full opacity-75 blur-2xl"
          style={{
            background:
              "radial-gradient(circle at 35% 35%, #ffffff 0%, #9ca3af 28%, #1f2937 62%, transparent 78%)",
          }}
        />
        <div
          className="absolute -bottom-28 -left-24 h-[420px] w-[420px] rounded-full opacity-70 blur-2xl"
          style={{
            background:
              "radial-gradient(circle at 65% 65%, #f3f4f6 0%, #6b7280 30%, #111827 65%, transparent 80%)",
          }}
        />
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 h-full w-full bg-black"
    />
  );
}
