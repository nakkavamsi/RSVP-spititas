"use client";

export function Snowfall() {
  const flakes = Array.from({ length: 40 }, (_, i) => i);
  return (
    <div className="snowfall" aria-hidden="true">
      {flakes.map((i) => (
        <span
          key={i}
          className="flake"
          style={{
            left: `${(i * 2.53) % 100}%`,
            animationDelay: `${(i % 14) * -0.8}s`,
            animationDuration: `${9 + (i % 9)}s`,
            opacity: 0.2 + (i % 5) * 0.12,
            width: `${2 + (i % 4)}px`,
            height: `${2 + (i % 4)}px`,
          }}
        />
      ))}
    </div>
  );
}
