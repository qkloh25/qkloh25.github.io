const timeline = document.querySelector(".scroll-timeline");
const progress = document.querySelector(".timeline-progress");
const milestones = Array.from(document.querySelectorAll(".milestone"));

const updateProgress = () => {
  if (!timeline || !progress) return;

  const rect = timeline.getBoundingClientRect();
  const viewportMiddle = window.innerHeight * 0.55;
  const traversed = viewportMiddle - rect.top;
  const total = rect.height;
  const percentage = Math.min(Math.max((traversed / total) * 100, 0), 100);

  progress.style.setProperty("--timeline-progress", `${percentage}%`);
};

window.updateTimelineProgress = updateProgress;

const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      entry.target.classList.toggle("in-view", entry.isIntersecting);
    });
  },
  {
    root: null,
    rootMargin: "-18% 0px -42% 0px",
    threshold: 0.12,
  }
);

milestones.forEach((milestone) => observer.observe(milestone));

window.addEventListener("scroll", updateProgress, { passive: true });
window.addEventListener("resize", updateProgress);
updateProgress();
