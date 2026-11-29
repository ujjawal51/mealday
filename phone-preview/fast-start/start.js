// Ask the app host to start while this welcome page is being read.
// No account cookies, retries, timers, or permanent keep-alive traffic.
if ('fetch' in window) {
  fetch('https://mealday.onrender.com/startup.js?v=2', {
    mode: 'no-cors',
    credentials: 'omit',
    referrerPolicy: 'no-referrer'
  }).catch(() => {});
}
