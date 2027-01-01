(function () {
  var preference;
  try {
    preference = localStorage.getItem("areca-pulse-theme");
  } catch (error) {
    console.warn("Theme preference could not be read.", error);
  }
  // Light unless the reader has chosen dark here; the device's own setting is not followed.
  var theme = preference === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
  // Scripts run here, so the app will draw the page: the plain copy written into the page for search engines and
  // checkers (vite.config.ts) is hidden, and readers see the screen exactly as the app draws it.
  document.documentElement.dataset.js = "on";
})();
