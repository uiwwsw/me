import React, { useLayoutEffect, useRef } from "react";

export function Icon({ name, size = 18, ...props }) {
  const paths = {
    arrow: (
      <>
        <path d="M5 12h14M13 6l6 6-6 6" />
      </>
    ),
    external: (
      <>
        <path d="M7 17 17 7M7 7h10v10" />
      </>
    ),
    close: (
      <>
        <path d="m6 6 12 12M18 6 6 18" />
      </>
    ),
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 4 4" />
      </>
    ),
    star: (
      <>
        <path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z" />
      </>
    ),
    list: (
      <>
        <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
      </>
    ),
    github: (
      <>
        <path
          d="M9 19c-4 1-4-2-6-2m12 5v-4a3.5 3.5 0 0 0-1-2.8c3.3-.4 6.7-1.6 6.7-7.3a5.7 5.7 0 0 0-1.5-4 5.2 5.2 0 0 0-.1-4S17.9-.5 15 2a14 14 0 0 0-6 0C6.1-.5 4.9.9 4.9.9a5.2 5.2 0 0 0-.1 4 5.7 5.7 0 0 0-1.5 4c0 5.7 3.4 6.9 6.7 7.3A3.5 3.5 0 0 0 9 19v3"
          transform="translate(0 1) scale(.9)"
        />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {paths[name] || paths.star}
    </svg>
  );
}

// Keep this inside the modal top layer. Its fixed coordinates match the sky
// because the dialog itself stays stationary during the handoff.
function animateReadingStar(dialog, origin) {
  if (!origin || !dialog.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const heading = dialog.querySelector("h2").getBoundingClientRect();
  const dot = document.createElement("span");
  dot.className = "reading-spark";
  dot.setAttribute("aria-hidden", "true");
  dot.style.color = origin.color;
  dialog.appendChild(dot);
  const from = `translate(${origin.x}px, ${origin.y}px)`;
  const to = `translate(${heading.left - 10}px, ${heading.top + 16}px)`;
  const motion = dot.animate([
    { transform: from, opacity: 1 },
    { transform: to, opacity: 1, offset: .8 },
    { transform: to + " scale(.2)", opacity: 0 },
  ], { duration: 460, easing: "cubic-bezier(.25,.55,.35,1)" });
  motion.onfinish = () => dot.remove();
  return () => {
    motion.cancel();
    dot.remove();
  };
}

export function Panel({ name, title, onClose, children, className = "", origin = null }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    dialog.showModal();

    const stop = animateReadingStar(dialog, origin);
    return () => {
      stop?.();
      dialog.close();
      // The canvas and its HTML labels commit separately from the dialog.
      // Wait for the original button, without taking focus from a new target.
      const deadline = performance.now() + 700;
      function restoreFocus() {
        if (!opener?.isConnected || document.activeElement !== document.body ||
            document.querySelector("dialog[open]")) return;
        if (!opener.matches('.star-label[aria-hidden="true"]')) opener.focus({ preventScroll: true });
        if (opener.matches(".star-label") && document.activeElement === document.body &&
            performance.now() < deadline) requestAnimationFrame(restoreFocus);
      }
      requestAnimationFrame(restoreFocus);
    };
  }, [origin]);
  return (
    <dialog
      ref={ref}
      className={`panel ${className}`}
      aria-labelledby={`${name}-title`}
      data-origin={origin ? "star" : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      <div className="panel-shell">
        <div className="panel-top">
          <button className="icon-button" onClick={onClose} aria-label="닫기">
            <Icon name="close" />
          </button>
        </div>
        <h2 id={`${name}-title`}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

export class SceneBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
