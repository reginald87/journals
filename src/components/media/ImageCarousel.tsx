"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { mediaHref, type ImageItem } from "@/lib/image-url";

export function ImageCarousel({
  images,
  label,
  className,
  interval = 6000,
}: {
  images: ImageItem[];
  label: string;
  className?: string;
  interval?: number;
}) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (images.length < 2 || paused) return;
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % images.length);
    }, interval);
    return () => window.clearInterval(timer);
  }, [images.length, interval, paused]);

  if (!images.length) return null;

  const activeImage = images[Math.min(active, images.length - 1)];

  const go = (delta: number) => {
    setActive((current) => (current + delta + images.length) % images.length);
  };

  const style = {
    "--carousel-interval": `${interval}ms`,
  } as CSSProperties;

  return (
    <div
      className={`image-carousel${className ? ` ${className}` : ""}${paused ? " is-paused" : ""}`}
      style={style}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className="image-carousel-frame">
        {images.map((image, index) => (
          <figure
            key={`${image.key}-${index}`}
            className={`image-carousel-slide${index === active ? " active" : ""}`}
            aria-hidden={index !== active}
          >
            <img
              src={mediaHref(image.key) ?? ""}
              alt={image.alt}
              loading={index === 0 ? "eager" : "lazy"}
              style={{
                objectPosition: `${image.focalX}% ${image.focalY}%`,
              }}
            />
          </figure>
        ))}

        {images.length > 1 ? (
          <div className="carousel-hud">
            <div className="carousel-hud-row">
              <span className="carousel-folio" aria-hidden="true">
                <b key={`folio-${active}`}>
                  {String(active + 1).padStart(2, "0")}
                </b>
                <i>/</i>
                <span>{String(images.length).padStart(2, "0")}</span>
              </span>

              <div className="carousel-rail" role="tablist" aria-label={label}>
                {images.map((image, index) => (
                  <button
                    key={`${image.key}-seg-${index}`}
                    type="button"
                    role="tab"
                    aria-selected={index === active}
                    aria-label={`Show image ${index + 1} of ${images.length}`}
                    className={`carousel-notch${index === active ? " is-active" : ""}`}
                    onClick={() => setActive(index)}
                  >
                    <span
                      key={
                        index === active ? `fill-${active}` : `idle-${index}`
                      }
                      className="carousel-notch-fill"
                    />
                  </button>
                ))}
              </div>

              <div className="carousel-steer">
                <button
                  type="button"
                  onClick={() => go(-1)}
                  aria-label="Previous image"
                >
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M12.5 4.5 7 10l5.5 5.5" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => go(1)}
                  aria-label="Next image"
                >
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <path d="m7.5 4.5 5.5 5.5-5.5 5.5" />
                  </svg>
                </button>
              </div>
            </div>
            {activeImage?.caption ? (
              <p className="carousel-caption" key={`caption-${active}`}>
                {activeImage.caption}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}
