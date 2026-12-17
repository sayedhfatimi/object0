import { useCallback, useEffect, useRef } from "react";
import {
  type ColorThemeId,
  getColorTheme,
  particleColour,
  type ThemeVariant,
} from "@/lib/colorThemes";
import { useResolvedTheme, useThemeStore } from "@/stores";

/**
 * The particle colour as "r, g, b" for a colour theme's variant: the
 * theme's own (the --particle-rgb its palette sets), or Valeon's gold in
 * dark and green in light, as FleetDeck draws them.
 */
export function themeParticleColour(
  colorTheme: ColorThemeId,
  variant: ThemeVariant,
): string {
  return particleColour(
    getColorTheme(colorTheme).variants[variant]?.particleRgb ?? "",
    variant === "dark",
  );
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  opacity: number;
}

interface ParticleBackgroundProps {
  particleCount?: number;
  connectionDistance?: number;
  speed?: number;
  maxOpacity?: number;
  showConnections?: boolean;
  mouseInteraction?: boolean;
}

/**
 * Ambient canvas background — slowly drifting particles connected by faint
 * lines, with a subtle parallax response to the cursor. Mounted once at the
 * app root, fixed at z-0 so content sits over a stationary field.
 *
 * object0 palette: dark mode → cyan, light mode → mid-blue.
 * Adapted from valeon-org/ui/src/components/ParticleBackground.tsx.
 */
export function ParticleBackground({
  particleCount = 80,
  connectionDistance = 120,
  speed = 0.3,
  maxOpacity = 0.5,
  showConnections = true,
  mouseInteraction = true,
}: ParticleBackgroundProps = {}) {
  const variant = useResolvedTheme();
  const colorTheme = useThemeStore((s) => s.colorTheme);
  // Follows the colour theme and mode live: the draw loop restarts with it.
  const colour = themeParticleColour(colorTheme, variant);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const animationRef = useRef<number>(0);
  const mouseRef = useRef({ x: -1000, y: -1000 });

  const initParticles = useCallback(
    (width: number, height: number) => {
      const particles: Particle[] = [];
      for (let i = 0; i < particleCount; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * speed,
          vy: (Math.random() - 0.5) * speed,
          radius: Math.random() * 1.5 + 0.5,
          opacity: Math.random() * maxOpacity + 0.1,
        });
      }
      particlesRef.current = particles;
    },
    [particleCount, speed, maxOpacity],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const particleColor = colour;
    const connectionColor = colour;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.scale(dpr, dpr);
      if (particlesRef.current.length === 0) {
        initParticles(window.innerWidth, window.innerHeight);
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      mouseRef.current = { x: e.clientX, y: e.clientY };
    };

    const animate = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      const particles = particlesRef.current;
      const mouse = mouseRef.current;

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = w;
        if (p.x > w) p.x = 0;
        if (p.y < 0) p.y = h;
        if (p.y > h) p.y = 0;

        if (mouseInteraction) {
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 150) {
            const force = (150 - dist) / 150;
            p.vx += (dx / dist) * force * 0.02;
            p.vy += (dy / dist) * force * 0.02;
          }
        }

        const currentSpeed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        if (currentSpeed > speed * 2) {
          p.vx *= 0.98;
          p.vy *= 0.98;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${particleColor},${p.opacity})`;
        ctx.fill();
      }

      if (showConnections) {
        for (let i = 0; i < particles.length; i++) {
          for (let j = i + 1; j < particles.length; j++) {
            const dx = particles[i].x - particles[j].x;
            const dy = particles[i].y - particles[j].y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < connectionDistance) {
              const opacity = (1 - dist / connectionDistance) * 0.15;
              ctx.beginPath();
              ctx.moveTo(particles[i].x, particles[i].y);
              ctx.lineTo(particles[j].x, particles[j].y);
              ctx.strokeStyle = `rgba(${connectionColor},${opacity})`;
              ctx.lineWidth = 0.5;
              ctx.stroke();
            }
          }
        }
      }

      animationRef.current = requestAnimationFrame(animate);
    };

    resize();
    animate();
    window.addEventListener("resize", resize);
    if (mouseInteraction) {
      window.addEventListener("mousemove", handleMouseMove);
    }

    return () => {
      cancelAnimationFrame(animationRef.current);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", handleMouseMove);
    };
  }, [
    initParticles,
    showConnections,
    connectionDistance,
    mouseInteraction,
    speed,
    colour,
  ]);

  return (
    <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-0" />
  );
}
