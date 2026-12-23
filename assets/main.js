(() => {
  const projects = [...document.querySelectorAll(".project")];
  const filters = document.querySelector(".filters");
  const status = document.querySelector("#project-status");
  const gallery = document.querySelector(".gallery");

  filters.hidden = false;
  const buttons = [...filters.querySelectorAll("button")];
  buttons.forEach(button => button.addEventListener("click", () => {
    const filter = button.dataset.filter;
    buttons.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
    let count = 0;
    projects.forEach(project => {
      const match = filter === "all" || project.dataset.category.split(" ").includes(filter);
      project.hidden = !match;
      if (match) count++;
    });
    status.textContent = count + " projects shown.";
  }));

  // Keep large gallery images inert in templates until a visitor requests them.
  if (typeof gallery.showModal !== "function") return;
  const title = gallery.querySelector("h3");
  const photo = gallery.querySelector(".gallery-photo");
  const caption = gallery.querySelector(".gallery-bottom span");
  const previous = gallery.querySelector(".previous");
  const next = gallery.querySelector(".next");
  let images = [];
  let index = 0;

  function show(offset) {
    index = (index + offset + images.length) % images.length;
    const image = images[index];
    photo.src = image.getAttribute("src");
    photo.alt = image.alt;
    caption.textContent = (index + 1) + " / " + images.length + " · " + image.alt;
  }

  projects.forEach(project => {
    const cover = project.querySelector(".project-cover");
    const slides = project.querySelector("template").content.querySelectorAll("img");
    const name = project.querySelector("h3").textContent;
    cover.setAttribute("aria-label", "View images for " + name);
    cover.setAttribute("aria-haspopup", "dialog");
    cover.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      images = slides;
      title.textContent = name;
      previous.hidden = next.hidden = images.length < 2;
      index = 0;
      show(0);
      gallery.showModal();
    });
  });

  gallery.querySelector(".close").addEventListener("click", () => gallery.close());
  previous.addEventListener("click", () => show(-1));
  next.addEventListener("click", () => show(1));
  gallery.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft") show(-1);
    if (event.key === "ArrowRight") show(1);
  });
  gallery.addEventListener("click", event => {
    if (event.target !== gallery) return;
    const box = gallery.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) gallery.close();
  });
})();
