// Test harness only: prevents the CLI's feature-flag (statsig) fetches from hanging
// when Atlassian endpoints are unreachable. The CLI catches these failures and uses
// its built-in defaults; lint, packaging and upload code are untouched.
const realFetch = globalThis.fetch;
globalThis.fetch = function offlineFetch(input, init) {
  const url = typeof input === 'string' ? input : (input && input.url) || String(input);
  if (url.includes('api.atlassian.com/flags/') || url.includes('api.stg.atlassian.com/flags/')) {
    return Promise.reject(new TypeError('offline test harness: feature-flag service blocked'));
  }
  return realFetch(input, init);
};
