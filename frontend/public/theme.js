// A separate file, because our security policy (vercel.json) blocks scripts inside the page.
// Keep the key in step with src/context/theme.tsx.
try {
  var saved = localStorage.getItem("taskmind.theme");
  var osPrefersDark = matchMedia("(prefers-color-scheme: dark)").matches;
  var dark = saved === "dark" || (saved !== "light" && osPrefersDark);
  document.documentElement.classList.toggle("dark", dark);
} catch {
  // Storage is blocked: React applies the default theme.
}
