import React from 'react';

/**
 * BackgroundEffects provides the cosmic dark-purple SaaS atmosphere
 * with delicate grid lines, glowing ambient radial orbs, and faint geometric arcs.
 */
function BackgroundEffects() {
  return (
    <div className="ambient-background" aria-hidden="true">
      {/* Delicate grid pattern overlay */}
      <div className="ambient-grid" />

      {/* Ambient gradient glow orbs */}
      <div className="ambient-glow ambient-glow--top" />
      <div className="ambient-glow ambient-glow--bottom" />
      <div className="ambient-glow ambient-glow--left" />
      <div className="ambient-glow ambient-glow--right" />

      {/* Decorative geometric cosmic rings matching the reference image */}
      <div className="ambient-rings">
        <div className="ambient-ring ambient-ring--1" />
        <div className="ambient-ring ambient-ring--2" />
        <div className="ambient-ring ambient-ring--3" />
      </div>
    </div>
  );
}

export default BackgroundEffects;
