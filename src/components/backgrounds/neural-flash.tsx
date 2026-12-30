"use client";

import { useEffect, useRef } from "react";

const FALLBACK_COLOR = "#ff2056";
const MAX_DPR = 2;
const MIN_NODES = 28;
const MAX_NODES = 130;
const PIXEL_PER_NODE = 12_000;
const LINK_DISTANCE = 0.22;
const MAX_PULSES = 110;
const LINK_REFRESH_MIN = 1.8;
const LINK_REFRESH_JITTER = 1.2;

type Neuron = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  energy: number;
};

type Connection = { from: number; to: number; curvature: number };

type Pulse = {
  from: number;
  to: number;
  t: number;
  speed: number;
  strength: number;
  curvature: number;
};

function initialNodeCount(width: number, height: number) {
  const target = Math.round((width * height) / PIXEL_PER_NODE);
  return Math.min(MAX_NODES, Math.max(MIN_NODES, target));
}

function usableColor(sample: string | undefined) {
  if (!sample) return FALLBACK_COLOR;
  const probe = document.createElement("canvas").getContext("2d");
  if (!probe) return FALLBACK_COLOR;
  const sentinel = "#010203";
  probe.strokeStyle = sentinel;
  probe.strokeStyle = sample;
  return probe.strokeStyle === sentinel ? FALLBACK_COLOR : sample;
}

function curvatureBetween(from: number, to: number) {
  const low = Math.min(from, to);
  const high = Math.max(from, to);
  const curve = Math.sin((low + 1) * 12.9898 + (high + 1) * 78.233) * 0.32;
  return from < to ? curve : -curve;
}

export function NeuralFlashBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const color = usableColor(
      getComputedStyle(document.documentElement)
        .getPropertyValue("--primary")
        .trim(),
    );

    let width = 0;
    let height = 0;
    let neurons: Neuron[] = [];
    let connections: Connection[] = [];
    let neighbors: number[][] = [];
    let pulses: Pulse[] = [];
    let linkTimer = 0;
    let spawnTimer = 0.4;
    let frameId = 0;
    let lastTime = 0;
    let running = false;

    const resetNetwork = () => {
      const count = initialNodeCount(width, height);
      neurons = Array.from({ length: count }, () => ({
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * 0.024,
        vy: (Math.random() - 0.5) * 0.024,
        energy: 0.15 + Math.random() * 0.35,
      }));
      pulses = [];
      rebuildConnections();
    };

    const rebuildConnections = () => {
      connections = [];
      neighbors = neurons.map(() => []);
      const seen = new Set<number>();
      const count = neurons.length;
      for (let i = 0; i < count; i++) {
        const candidates: { index: number; distance: number }[] = [];
        for (let j = 0; j < count; j++) {
          if (i === j) continue;
          const distance = Math.hypot(
            neurons[i].x - neurons[j].x,
            neurons[i].y - neurons[j].y,
          );
          if (distance < LINK_DISTANCE) candidates.push({ index: j, distance });
        }
        candidates.sort((a, b) => a.distance - b.distance);
        for (const { index } of candidates.slice(0, 2)) {
          const from = Math.min(i, index);
          const to = Math.max(i, index);
          const key = from * count + to;
          if (seen.has(key)) continue;
          seen.add(key);
          const connectionIndex = connections.length;
          connections.push({
            from,
            to,
            curvature: curvatureBetween(from, to),
          });
          neighbors[from].push(connectionIndex);
          neighbors[to].push(connectionIndex);
        }
      }
    };

    const addPulse = (from: number, to: number, strength: number) => {
      if (pulses.length >= MAX_PULSES) return;
      pulses.push({
        from,
        to,
        t: 0,
        speed: 0.34 + Math.random() * 0.56,
        strength,
        curvature: curvatureBetween(from, to),
      });
    };

    const fire = (index: number, branchChance: number, exclude?: number) => {
      neurons[index].energy = 1;
      const candidates = neighbors[index].filter((connectionIndex) => {
        const connection = connections[connectionIndex];
        const other =
          connection.from === index ? connection.to : connection.from;
        return other !== exclude;
      });
      const branches = 1 + Math.floor(Math.random() * 2);
      for (let branch = 0; branch < branches; branch++) {
        if (Math.random() > branchChance) continue;
        const connection =
          connections[
            candidates[Math.floor(Math.random() * candidates.length)] ?? -1
          ];
        if (!connection) continue;
        const to = connection.from === index ? connection.to : connection.from;
        addPulse(index, to, 0.7 + Math.random() * 0.5);
      }
    };

    const ignite = () => {
      if (neurons.length === 0) return;
      fire(Math.floor(Math.random() * neurons.length), 0.85);
    };

    const update = (delta: number) => {
      for (const neuron of neurons) {
        neuron.x += neuron.vx * delta;
        neuron.y += neuron.vy * delta;
        if (neuron.x <= 0 || neuron.x >= 1) {
          neuron.x = Math.min(1, Math.max(0, neuron.x));
          neuron.vx = -neuron.vx;
        }
        if (neuron.y <= 0 || neuron.y >= 1) {
          neuron.y = Math.min(1, Math.max(0, neuron.y));
          neuron.vy = -neuron.vy;
        }
        neuron.energy *= Math.exp(-delta * 1.4);
      }

      linkTimer -= delta;
      if (linkTimer <= 0) {
        rebuildConnections();
        linkTimer = LINK_REFRESH_MIN + Math.random() * LINK_REFRESH_JITTER;
      }

      spawnTimer -= delta;
      if (spawnTimer <= 0) {
        ignite();
        spawnTimer = 0.16 + Math.random() * 0.36;
      }

      for (let i = pulses.length - 1; i >= 0; i--) {
        const pulse = pulses[i];
        pulse.t += pulse.speed * delta;
        if (pulse.t < 1) continue;
        pulses.splice(i, 1);
        if (Math.random() < 0.6) fire(pulse.to, 0.75, pulse.from);
      }
    };

    const draw = () => {
      context.clearRect(0, 0, width, height);
      context.lineCap = "round";
      context.strokeStyle = color;
      context.fillStyle = color;
      context.globalCompositeOperation = "source-over";

      for (const connection of connections) {
        const from = neurons[connection.from];
        const to = neurons[connection.to];
        const energy = Math.max(from.energy, to.energy);
        const fromX = from.x * width;
        const fromY = from.y * height;
        const toX = to.x * width;
        const toY = to.y * height;
        context.globalAlpha = 0.12 + energy * 0.26;
        context.lineWidth = 0.8 + energy * 0.9;
        context.beginPath();
        context.moveTo(fromX, fromY);
        context.quadraticCurveTo(
          (fromX + toX) / 2 - (toY - fromY) * connection.curvature,
          (fromY + toY) / 2 + (toX - fromX) * connection.curvature,
          toX,
          toY,
        );
        context.stroke();
      }

      context.globalCompositeOperation = "lighter";

      for (const neuron of neurons) {
        const x = neuron.x * width;
        const y = neuron.y * height;
        context.globalAlpha = 0.08 + neuron.energy * 0.22;
        context.beginPath();
        context.arc(x, y, 6 + neuron.energy * 16, 0, Math.PI * 2);
        context.fill();
        context.globalAlpha = 0.3 + neuron.energy * 0.65;
        context.beginPath();
        context.arc(x, y, 1.2 + neuron.energy * 1.7, 0, Math.PI * 2);
        context.fill();
      }

      for (const pulse of pulses) {
        const from = neurons[pulse.from];
        const to = neurons[pulse.to];
        const fromX = from.x * width;
        const fromY = from.y * height;
        const toX = to.x * width;
        const toY = to.y * height;
        const controlX = (fromX + toX) / 2 - (toY - fromY) * pulse.curvature;
        const controlY = (fromY + toY) / 2 + (toX - fromX) * pulse.curvature;
        const pointAt = (t: number) => {
          const inverse = 1 - t;
          return {
            x:
              inverse * inverse * fromX +
              2 * inverse * t * controlX +
              t * t * toX,
            y:
              inverse * inverse * fromY +
              2 * inverse * t * controlY +
              t * t * toY,
          };
        };
        const head = pointAt(pulse.t);
        const tail = pointAt(Math.max(0, pulse.t - 0.14));

        context.globalAlpha = 0.55 * pulse.strength;
        context.lineWidth = 1.2 + pulse.strength * 0.7;
        context.beginPath();
        context.moveTo(tail.x, tail.y);
        context.lineTo(head.x, head.y);
        context.stroke();

        context.globalAlpha = 0.14 * pulse.strength;
        context.beginPath();
        context.arc(head.x, head.y, 9 * pulse.strength, 0, Math.PI * 2);
        context.fill();
        context.globalAlpha = 0.95 * pulse.strength;
        context.beginPath();
        context.arc(head.x, head.y, 1.8 + pulse.strength, 0, Math.PI * 2);
        context.fill();
      }

      context.globalAlpha = 1;
      context.globalCompositeOperation = "source-over";
    };

    const frame = (time: number) => {
      if (!running) return;
      const delta = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 0.016;
      lastTime = time;
      update(delta);
      draw();
      frameId = requestAnimationFrame(frame);
    };

    const stop = () => {
      running = false;
      cancelAnimationFrame(frameId);
    };

    const start = () => {
      if (running || document.hidden) return;
      if (motionQuery.matches) {
        draw();
        return;
      }
      running = true;
      lastTime = 0;
      frameId = requestAnimationFrame(frame);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width || window.innerWidth;
      height = rect.height || window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    resize();
    resetNetwork();
    draw();

    const onResize = () => {
      resize();
      draw();
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };
    const onMotionChange = () => {
      if (motionQuery.matches) {
        stop();
        draw();
      } else {
        start();
      }
    };

    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    motionQuery.addEventListener("change", onMotionChange);
    start();

    return () => {
      stop();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      motionQuery.removeEventListener("change", onMotionChange);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 size-full opacity-90"
      />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,var(--background)_90%)]" />
    </div>
  );
}
