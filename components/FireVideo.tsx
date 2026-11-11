"use client";

import { useEffect, useRef } from "react";

/**
 * Feuer-Animation (public/fire.mp4). Das Video läuft unsichtbar und wird auf ein Canvas gezeichnet:
 * So blendet der Browser keinen Pop-out-/Minimieren-Knopf für Videos ein. Schwarz wird durch
 * mix-blend-mode: screen unsichtbar (siehe .fire-video in globals.css).
 * Wichtig: Kein Vorfahre darf einen eigenen Stacking-Context erzeugen, sonst wird das Schwarz sichtbar.
 */
export function FireVideo() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    let running = true;

    const draw = () => {
      if (!running) return;
      if (video.readyState >= 2) {
        if (canvas.width !== video.videoWidth && video.videoWidth) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      }
      raf = requestAnimationFrame(draw);
    };

    const start = () => {
      video.play().catch(() => {});
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    };
    start();

    const onVis = () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(raf);
        video.pause();
      } else if (!running) {
        running = true;
        start();
      }
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVis);
      video.pause();
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className="fire-video" width={880} height={334} aria-hidden="true" />
      <video
        ref={videoRef}
        src="/fire.mp4"
        muted
        loop
        playsInline
        preload="auto"
        disablePictureInPicture
        disableRemotePlayback
        tabIndex={-1}
        aria-hidden="true"
        style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none", left: 0, top: 0 }}
      />
    </>
  );
}
